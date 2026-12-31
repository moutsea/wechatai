"""Muse hook transport: durable claims and final replies, Python standard library only."""
import argparse
import contextlib
import email.utils
import fcntl
import hashlib
import http.client
import json
import math
import os
import random
import re
from pathlib import Path
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

VERSION = "1.1.1"
LEASE_SECONDS = 600
MAX_IMAGES = 4
MAX_IMAGE_BYTES = 8 * 1024 * 1024
AGENTS = [{"id": "main", "name": "Muse 托管助理", "isDefault": True}]


class InputError(ValueError):
    """Actionable local validation text that is safe for the worker to read."""


class RelayError(Exception):
    def __init__(self, status, code=None, ray=None, retry_after=0, request_id=None):
        self.status = status
        self.code = code
        self.ray = ray
        self.retry_after = retry_after
        self.request_id = request_id
        super().__init__(f"微伴连接请求失败（HTTP {status}）")

    @property
    def transient(self):
        return self.status in (408, 425, 429) or self.status >= 500 or self.code == "invalid_response"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def origin(value):
    u = urllib.parse.urlsplit(value)
    if u.scheme != "https" and not (u.scheme == "http" and u.hostname in ("localhost", "127.0.0.1", "::1")):
        raise InputError("仅支持 HTTPS 或本机回环 HTTP")
    if not u.hostname or u.username or u.password or u.query or u.fragment or u.path not in ("", "/"):
        raise InputError("站点地址必须为 origin")
    return f"{u.scheme}://{u.netloc}"


def retry_seconds(value):
    if not value:
        return 0
    try:
        if len(value) <= 9 and value.isascii() and value.isdecimal():
            return int(value)
        return max(0, math.ceil(email.utils.parsedate_to_datetime(value).timestamp() - time.time()))
    except (TypeError, ValueError, OverflowError, OSError):
        return 0


def exchange(req, timeout, limit):
    # Never include URLs, response bodies or authentication headers in diagnostics.
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=timeout) as response:
            data = response.read(limit + 1)
            if len(data) > limit:
                raise RelayError(response.status, "response_too_large", response.headers.get("CF-Ray"))
            try:
                result = json.loads(data)
            except ValueError:
                result = None
            if not isinstance(result, dict):
                raise RelayError(response.status, "invalid_response", response.headers.get("CF-Ray"))
            return result
    except urllib.error.HTTPError as error:
        code = None
        try:
            data = json.loads(error.read(8192))
            if isinstance(data, dict) and isinstance(data.get("error"), str):
                code = data["error"]
        except (OSError, ValueError, http.client.HTTPException):
            pass
        finally:
            error.close()
        raise RelayError(error.code, code, error.headers.get("CF-Ray"),
                         retry_seconds(error.headers.get("Retry-After")), error.headers.get("X-Request-Id")) from None


def request(account, action, body):
    req = urllib.request.Request(
        origin(account["endpoint"]) + "/api/muse/" + action,
        data=json.dumps(body, ensure_ascii=False).encode(), method="POST",
        headers={"Authorization": "Bearer " + account["token"], "Content-Type": "application/json", "User-Agent": "Wechatai-Muse/" + VERSION},
    )
    return exchange(req, 20, 4 * 1024 * 1024)


def upload(account, job_id, runner_id, data):
    query = urllib.parse.urlencode({"job": job_id, "runner": runner_id})
    req = urllib.request.Request(
        origin(account["endpoint"]) + "/api/muse/uploads?" + query, data=data, method="PUT",
        headers={"Authorization": "Bearer " + account["token"], "Content-Type": "application/octet-stream", "User-Agent": "Wechatai-Muse/" + VERSION},
    )
    result = exchange(req, 60, 65536)
    if not isinstance(result.get("imageId"), str):
        raise RelayError(200, "invalid_response")
    return result["imageId"]


def diagnostic(action, error, started, delay=0):
    info = {"time": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "action": action,
            "elapsedMs": round((time.monotonic() - started) * 1000),
            "type": type(error).__name__}
    if isinstance(error, urllib.error.URLError):
        info["type"] = type(error.reason).__name__ if isinstance(error.reason, Exception) else "URLError"
    if isinstance(error, RelayError):
        info["http"] = error.status
        if error.code in {"rate_limited", "unauthorized", "plugin_limit", "plugin_missing",
                          "plugin_type", "plugin_disabled", "invalid_request", "invalid_response",
                          "claw_job_gone", "claw_route_gone", "claw_push_disabled", "insufficient_credits",
                          "connector_upgrade_required", "connection_paused", "response_too_large",
                          "image_invalid", "image_size", "muse_upload_limit", "not_found",
                          "invalid_event", "empty_result", "internal_error"}:
            info["code"] = error.code
        if error.ray and re.fullmatch("[a-fA-F0-9]{16,32}(-[A-Z]{3})?", error.ray):
            info["ray"] = error.ray
        if error.request_id and re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", error.request_id):
            info["requestId"] = error.request_id
    if delay:
        info["retryAfterSeconds"] = math.ceil(delay)
    return "Muse 连接器未完成操作 " + json.dumps(info, separators=(",", ":"))


def image_path(path):
    # Muse image tools may report sandbox://workspace/x for the file /workspace/x.
    return Path("/" + path[len("sandbox://"):] if path.startswith("sandbox://") else path).expanduser()


def image_kind(data):
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


class Connector:
    def __init__(self, home, relay=request, uploader=upload):
        self.home = Path(home).resolve()
        self.account = json.loads((self.home / "account.json").read_text())
        self.relay = lambda action, body: self.call(action, relay, self.account, action, body)
        self.upload = lambda job_id, data: self.call("upload", uploader, self.account, job_id, self.runner, data)
        fingerprint = hashlib.sha256((self.account["endpoint"] + "\0" + self.account["token"]).encode()).hexdigest()
        journal = self.home / ("journal-" + fingerprint + ".sqlite")
        self.db = sqlite3.connect(journal, isolation_level=None, timeout=10)
        os.chmod(journal, 0o600)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
          PRAGMA journal_mode=WAL;
          PRAGMA synchronous=FULL;
          CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, value TEXT NOT NULL);
          CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, routeId TEXT NOT NULL, text TEXT NOT NULL, state TEXT NOT NULL, touched REAL NOT NULL);
          CREATE TABLE IF NOT EXISTS routes (id TEXT PRIMARY KEY);
          CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY, routeId TEXT NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL);
          CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, jobId TEXT UNIQUE, data TEXT NOT NULL, state TEXT NOT NULL);
        """)
        self.db.execute("INSERT OR IGNORE INTO settings VALUES ('runnerId',?)", (str(uuid.uuid4()),))
        self.runner = self.db.execute("SELECT value FROM settings WHERE id='runnerId'").fetchone()[0]

    def call(self, action, transport, *args):
        # Hooks are independent processes. Persist the next eligible attempt
        # rather than sleeping under the watch lock or exceeding the hook deadline.
        key = "retry:" + action
        retry = self.db.execute("SELECT value FROM settings WHERE id=?", (key,)).fetchone()
        started = time.monotonic()
        try:
            result = transport(*args)
            if action == "claim":
                granted = result.get("claimed")
                limit = result.get("maxOutputTokens")
                if (not isinstance(granted, bool) or
                        ((granted or result.get("owned") is True) and (type(limit) is not int or limit <= 0))):
                    raise RelayError(200, "invalid_response")
            if action == "heartbeat" and result.get("ok") is not True:
                raise RelayError(200, "invalid_response")
            if action == "poll":
                jobs = result.get("jobs")
                if not isinstance(jobs, list) or any(
                    not isinstance(job, dict) or job.get("state") not in ("pending", "claimed")
                    or not all(isinstance(job.get(k), str) for k in ("id", "routeId", "text"))
                    for job in jobs
                ):
                    raise RelayError(200, "invalid_response")
            if action == "event" and not isinstance(result.get("acceptedText"), str):
                raise RelayError(200, "invalid_response")
        except (OSError, http.client.HTTPException, RelayError) as error:
            delay = 0
            if not isinstance(error, RelayError) or error.transient:
                step = json.loads(retry["value"])["step"] if retry else 0
                delay = min(30, 5 * 2 ** step + random.uniform(0, 1.5))
                delay = max(delay, getattr(error, "retry_after", 0))
                value = {"step": min(3, step + 1), "until": time.time() + delay}
                self.db.execute("INSERT OR REPLACE INTO settings VALUES (?,?)", (key, json.dumps(value)))
            elif retry:
                self.db.execute("DELETE FROM settings WHERE id=?", (key,))
            error.diagnostic = diagnostic(action, error, started, delay)
            raise
        if retry:
            self.db.execute("DELETE FROM settings WHERE id=?", (key,))
        return result

    def retry_remaining(self):
        rows = self.db.execute("SELECT value FROM settings WHERE id LIKE 'retry:%'")
        until = max((json.loads(r["value"])["until"] for r in rows), default=0)
        return max(0, math.ceil(until - time.time()))

    @contextlib.contextmanager
    def transaction(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
            self.db.execute("COMMIT")
        except BaseException:
            self.db.execute("ROLLBACK")
            raise

    def close(self):
        self.db.close()

    def read_images(self, paths):
        if len(paths) > MAX_IMAGES:
            raise InputError(f"一条回复最多附带 {MAX_IMAGES} 张图片")
        images = []
        for path in paths:
            file = image_path(path)
            if not file.is_file() or file.stat().st_size > MAX_IMAGE_BYTES:
                raise InputError("图片不存在或超过 8 MB：" + str(path))
            data = file.read_bytes()
            if not data or len(data) > MAX_IMAGE_BYTES or not image_kind(data):
                raise InputError("只支持完整的 PNG、JPEG 或 WebP 图片：" + str(path))
            images.append(data)
        return images

    def queue(self, route_id, text, job_id=None, failed=False, expired_only=False, push_key=None, images=()):
        if not self.db.execute("SELECT 1 FROM routes WHERE id=?", (route_id,)).fetchone():
            raise InputError("未知返回路由，请先从微信发起对话")
        if not failed and (not text.strip() or len(text) > 30000):
            raise InputError("最终回复需为 1–30000 字符，请先精简后再提交")
        if images and not job_id:
            raise InputError("主动通知不能附带图片")
        if not job_id:
            if not isinstance(push_key, str) or not 1 <= len(push_key.strip()) <= 200:
                raise InputError("主动通知需要 1–200 字符的单次发送标识 --key；同一次发送重试须沿用原标识")
            # Stable across command retries, process restarts and local journal loss.
            event_id = str(uuid.uuid5(uuid.NAMESPACE_URL, "wechatai-muse-push:" + route_id + "\0" + push_key.strip()))
        else:
            event_id = str(uuid.uuid4())
        with self.transaction():
            if job_id:
                previous = self.db.execute("SELECT id,state FROM outbox WHERE jobId=?", (job_id,)).fetchone()
                if previous:
                    return {"eventId": previous["id"], "state": previous["state"]}
                job = self.db.execute("SELECT * FROM jobs WHERE id=? AND routeId=?", (job_id, route_id)).fetchone()
                legacy_expired = failed and expired_only and job and job["state"] == "starting"
                if not job or (job["state"] != "running" and not legacy_expired):
                    raise InputError("任务未领取或已结束")
                if expired_only and job["touched"] >= time.time() - LEASE_SECONDS:
                    return {"state": job["state"]}
                if not failed and job["touched"] < time.time() - LEASE_SECONDS:
                    raise InputError("任务处理租约已过期，不能提交成功结果")
            else:
                previous = self.db.execute("SELECT state FROM outbox WHERE id=?", (event_id,)).fetchone()
                if previous:
                    return {"eventId": event_id, "state": previous["state"]}
            event = {"eventId": event_id, "routeId": route_id, "status": "failed" if failed else "completed", "text": "" if failed else text.strip()}
            if job_id:
                event.update(jobId=job_id, runnerId=self.runner)
            if images and not failed:
                # Private copies survive the worker's temporary files until delivery.
                media = self.home / "outbox-media"
                media.mkdir(mode=0o700, exist_ok=True)
                event["imageFiles"] = []
                for index, data in enumerate(images):
                    file = media / f"{event_id}-{index}"
                    file.write_bytes(data)
                    os.chmod(file, 0o600)
                    event["imageFiles"].append(file.name)
                event["images"] = []
            self.db.execute("INSERT INTO outbox VALUES (?,?,?,'pending')", (event["eventId"], job_id, json.dumps(event)))
            if job_id:
                # Tools are done, but the job and its input remain until relay acknowledgement.
                self.db.execute("UPDATE jobs SET state='sending' WHERE id=?", (job_id,))
        return {"eventId": event["eventId"], "state": "pending"}

    def flush(self):
        # Paused proactive notifications must not starve a completed user task.
        for row in self.db.execute("SELECT id,jobId,data FROM outbox WHERE state='pending' ORDER BY jobId IS NULL,rowid LIMIT 20").fetchall():
            event = json.loads(row["data"])
            receipt = None
            try:
                files = event.pop("imageFiles", [])
                for name in files[len(event.get("images", [])):]:
                    try:
                        image_id = self.upload(row["jobId"], (self.home / "outbox-media" / name).read_bytes())
                    except RelayError as error:
                        # Pauses, rate limits and server errors retry later. Otherwise the
                        # file is dropped and the event itself decides the outcome.
                        if error.status in (402, 403) or error.transient or error.status < 400:
                            raise
                        image_id = None
                    except FileNotFoundError:
                        image_id = None
                    event.setdefault("images", []).append(image_id)
                    # Record each upload so a retry does not upload it again.
                    self.db.execute("UPDATE outbox SET data=? WHERE id=? AND state='pending'", (json.dumps({**event, "imageFiles": files}), row["id"]))
                event["images"] = [image for image in event.get("images", []) if image]
                if not event["images"]:
                    event.pop("images", None)
                receipt = self.relay("event", event)
                state = "sent"
            except RelayError as error:
                if error.status in (402, 403) and error.code != "claw_push_disabled":
                    # Membership, plugin access and credit pauses can recover.
                    # Retain both payload and event ID; never execute tools again.
                    # The same pause also affects the remaining notifications.
                    break
                if error.status not in (400, 401, 403, 409, 413, 422) and error.code != "plugin_missing":
                    raise
                state = "rejected"
            with self.transaction():
                # watch and a manual flush can receive the same idempotent receipt.
                if not self.db.execute("SELECT 1 FROM outbox WHERE id=? AND state='pending'", (row["id"],)).fetchone():
                    continue
                if state == "sent" and not receipt.get("historyCleared"):
                    if row["jobId"]:
                        job = self.db.execute("SELECT text FROM jobs WHERE id=?", (row["jobId"],)).fetchone()
                        self.db.execute("INSERT INTO messages(routeId,role,text) VALUES (?,'user',?)", (event["routeId"], job["text"]))
                    self.db.execute("INSERT INTO messages(routeId,role,text) VALUES (?,'assistant',?)", (event["routeId"], receipt["acceptedText"]))
                    self.db.execute("DELETE FROM messages WHERE routeId=? AND id NOT IN (SELECT id FROM messages WHERE routeId=? ORDER BY id DESC LIMIT 20)", (event["routeId"], event["routeId"]))
                if row["jobId"]:
                    self.db.execute("UPDATE jobs SET state='finished',text='' WHERE id=?", (row["jobId"],))
                self.db.execute("UPDATE outbox SET state=?,data='{}' WHERE id=?", (state, row["id"]))
            for name in files:
                with contextlib.suppress(FileNotFoundError):
                    (self.home / "outbox-media" / name).unlink()

    def watch(self):
        delay = self.retry_remaining()
        if delay:
            return {"wake": False, "retryAfterSeconds": delay}
        self.flush()
        self.relay("heartbeat", {"agents": AGENTS, "nativeCommands": False, "connectorVersion": VERSION})
        for job in self.db.execute("SELECT * FROM jobs WHERE state IN ('starting','running') AND touched<?", (time.time() - LEASE_SECONDS,)).fetchall():
            if job["state"] == "starting":
                # A v1.1.0 journal has no recovery handshake. Close it as
                # failed after expiry, never hand it to a new worker.
                try:
                    self.relay("claim", {"id": job["id"], "runnerId": self.runner, "nativeCommands": False})
                except RelayError as error:
                    if error.status != 409:
                        raise
                    self.db.execute("UPDATE jobs SET state='finished',text='' WHERE id=?", (job["id"],))
                    continue
            self.queue(job["routeId"], "", job["id"], failed=True, expired_only=True)
        self.flush()
        if self.db.execute("SELECT 1 FROM jobs WHERE state IN ('starting','running','sending')").fetchone():
            return {"wake": False}
        result = self.relay("poll", {"runnerId": self.runner, "waitMs": 15000, "nativeCommands": False})
        # A successful poll returns the single head of Muse's ordered queue.
        # A missing head was cancelled, expired or claimed by another runner.
        job = result["jobs"][0] if result["jobs"] else None
        with self.transaction():
            self.db.execute("""
                UPDATE jobs SET state='finished', text=''
                WHERE state IN ('pending','claiming','retry') AND id IS NOT ?
            """, (job["id"] if job else None,))
            if not job:
                return {"wake": False}
            self.db.execute("INSERT OR IGNORE INTO routes VALUES (?)", (job["routeId"],))
            self.db.execute("INSERT OR IGNORE INTO jobs VALUES (?,?,?,'pending',0)",
                            (job["id"], job["routeId"], job["text"]))
            # watch has the exclusive file lock, so no take is still in flight.
            # Only a claim that never committed running may be resumed.
            self.db.execute("UPDATE jobs SET state='retry',touched=0 WHERE id=? AND state='claiming'", (job["id"],))
            if job["state"] == "claimed":
                # No matching local attempt means we cannot rule out prior execution.
                self.db.execute("UPDATE jobs SET state='starting',touched=0 WHERE id=? AND state='pending'", (job["id"],))
            current = self.db.execute("SELECT state,touched FROM jobs WHERE id=?", (job["id"],)).fetchone()
            if current["state"] in ("pending", "retry") and current["touched"] < time.time() - 30:
                self.db.execute("UPDATE jobs SET touched=? WHERE id=?", (time.time(), job["id"]))
                return {"wake": True, "jobId": job["id"], "home": str(self.home), "instructions": str(self.home / "WORKER.md")}
        if current["state"] == "starting":
            self.queue(job["routeId"], "", job["id"], failed=True, expired_only=True)
            self.flush()
        return {"wake": False}

    def take(self, job_id):
        with self.transaction():
            if self.db.execute("SELECT 1 FROM jobs WHERE state IN ('starting','claiming','running','sending')").fetchone():
                return {"claimed": False}
            job = self.db.execute("SELECT * FROM jobs WHERE id=? AND state IN ('pending','retry')", (job_id,)).fetchone()
            if not job:
                return {"claimed": False}
            self.db.execute("UPDATE jobs SET state='claiming',touched=? WHERE id=?", (time.time(), job_id))
        confirm = job["state"] == "retry"
        try:
            result = self.relay("claim", {"id": job_id, "runnerId": self.runner, "nativeCommands": False, "confirm": confirm})
        except RelayError as error:
            if error.status == 409 and error.code in ("claw_job_gone", "claw_route_gone"):
                self.db.execute("UPDATE jobs SET state='finished',text='' WHERE id=?", (job_id,))
            elif error.status in (400, 401, 402, 403, 404, 422):
                self.db.execute("UPDATE jobs SET state=?,touched=0 WHERE id=?", (job["state"], job_id))
            raise
        if result.get("claimed") is not True and not (confirm and result.get("owned") is True):
            # Older servers cannot prove ownership. Do not execute tools.
            self.db.execute("UPDATE jobs SET state='starting',touched=0 WHERE id=?", (job_id,))
            return {"claimed": False}
        self.db.execute("UPDATE jobs SET state='running',touched=? WHERE id=?", (time.time(), job_id))
        history = self.db.execute("SELECT role,substr(text,1,3000) AS text FROM messages WHERE routeId=? ORDER BY id DESC LIMIT 10", (job["routeId"],)).fetchall()
        return {"claimed": True, "jobId": job_id, "routeId": job["routeId"], "text": job["text"], "maxOutputTokens": result["maxOutputTokens"], "history": [dict(row) for row in reversed(history)]}

    def touch(self, job_id):
        changed = self.db.execute("UPDATE jobs SET touched=? WHERE id=? AND state='running' AND touched>=?", (time.time(), job_id, time.time() - LEASE_SECONDS)).rowcount
        if not changed:
            raise InputError("任务已结束或处理租约已过期")
        return {"ok": True}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--home", required=True)
    parser.add_argument("action", choices=("watch", "take", "touch", "reply", "fail", "push", "flush"))
    parser.add_argument("--job")
    parser.add_argument("--route")
    parser.add_argument("--key", help="主动通知的单次发送标识；同一次发送重试沿用，不同次发送使用不同标识")
    parser.add_argument("--image", action="append", default=[], help="随 reply 回传的本机图片路径（PNG/JPEG/WebP，可重复，最多 4 张）")
    args = parser.parse_args()
    if args.action == "push" and (not args.route or not args.key or not 1 <= len(args.key.strip()) <= 200):
        parser.error("push 需要 --route 和 1–200 字符的 --key；同一次发送重试须沿用原标识")
    if args.action in ("take", "touch") and not args.job:
        parser.error("需要 --job")
    if args.image and args.action != "reply":
        parser.error("只有 reply 可以附带 --image")
    os.umask(0o077)
    # Pairing holds this lock exclusively; open account.json only after acquiring it.
    with open(Path(args.home) / "watch.lock", "a") as lock:
        flags = fcntl.LOCK_EX | fcntl.LOCK_NB if args.action == "watch" else fcntl.LOCK_SH
        try:
            fcntl.flock(lock, flags)
        except BlockingIOError:
            print(json.dumps({"wake": False}))
            return 0
        return run(args)


def run(args):
    started = time.monotonic()
    connector = None
    try:
        connector = Connector(args.home)
        if args.action == "watch":
            result = connector.watch()
        elif args.action in ("take", "touch"):
            result = getattr(connector, args.action)(args.job)
        elif args.action == "flush":
            connector.flush()
            result = {"ok": True}
        elif args.action == "push":
            result = connector.queue(args.route, sys.stdin.read(30001), push_key=args.key)
        else:
            job = connector.db.execute("SELECT routeId FROM jobs WHERE id=?", (args.job,)).fetchone()
            if not job:
                raise InputError("未知任务")
            failed = args.action == "fail"
            images = [] if failed else connector.read_images(args.image)
            result = connector.queue(job["routeId"], "" if failed else sys.stdin.read(30001), args.job, failed, images=images)
        print(json.dumps(result, ensure_ascii=False))
    except (OSError, http.client.HTTPException, sqlite3.Error, RelayError, ValueError) as error:
        message = getattr(error, "diagnostic", None) or diagnostic(args.action, error, started)
        print(message, file=sys.stderr)
        if args.action == "watch":
            # The hook runtime captures stdout and may discard stderr.
            print(message)
        elif isinstance(error, InputError):
            print(str(error), file=sys.stderr)
        return 1
    finally:
        if connector:
            connector.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
