from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import uuid

import connect
from connector import Connector, RelayError, image_path, request, upload

PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010804000000b51c0c020000000b4944415478da63fcff1f0003030200ef9ad5770000000049454e44ae426082")


class Relay:
    def __init__(self):
        self.job = {"id": "message-1", "routeId": str(uuid.uuid4()), "text": "整理计划", "state": "pending"}
        self.calls = []
        self.events = []
        self.receipts = {}
        self.next_jobs = []
        self.accepted_text = None
        self.max_output_tokens = 4096

    def __call__(self, account, action, body):
        self.calls.append((action, body))
        if action == "poll":
            return {"jobs": [self.job] if self.job else []}
        if action == "claim":
            claimed = self.job["state"] == "pending"
            if claimed:
                self.owner = body["runnerId"]
            elif not body.get("confirm") or self.owner != body["runnerId"]:
                return {"claimed": False}
            self.job["state"] = "claimed"
            return {"claimed": claimed, "owned": not claimed, "maxOutputTokens": self.max_output_tokens}
        if action == "event":
            if body["eventId"] in self.receipts:
                return self.receipts[body["eventId"]]
            self.events.append(body)
            if body.get("jobId"):
                self.job = self.next_jobs.pop(0) if self.next_jobs else None
            failed = body["status"] == "failed"
            text = "Muse 未完成这次任务，本次未扣费。" if failed else (self.accepted_text if self.accepted_text is not None else body["text"])
            receipt = {"status": "queued", "acceptedText": text, "truncated": not failed and text != body["text"]}
            self.receipts[body["eventId"]] = receipt
            return receipt
        return {"ok": True}


class ConnectorTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.home = Path(self.temp.name)
        (self.home / "account.json").write_text(json.dumps({"endpoint": "https://wechatai.example", "token": "private-fixture-token"}))
        self.relay = Relay()
        self.uploads = []
        self.upload_error = None
        self.c = Connector(self.home, self.relay, self.fake_upload)

    def fake_upload(self, account, job_id, runner_id, data):
        if self.upload_error:
            error, self.upload_error = self.upload_error, None
            raise error
        self.uploads.append((job_id, runner_id, data))
        return f"00000000-0000-4000-8000-{len(self.uploads):012d}"

    def tearDown(self):
        self.c.close()
        self.temp.cleanup()

    def take(self):
        wake = self.c.watch()
        self.assertTrue(wake["wake"])
        result = self.c.take(wake["jobId"])
        self.assertTrue(result["claimed"])
        return result

    def test_duplicate_wakes_and_take_do_not_execute_twice(self):
        job = self.take()
        self.assertEqual(self.c.take(job["jobId"]), {"claimed": False})
        self.assertEqual(self.c.watch(), {"wake": False})
        self.assertEqual(sum(action == "claim" for action, _ in self.relay.calls), 1)

    def test_final_reply_is_durable_and_retry_keeps_event_id(self):
        job = self.take()
        receipt = self.c.queue(job["routeId"], "最终计划", job["jobId"])
        self.assertEqual(self.c.queue(job["routeId"], "重复结果", job["jobId"]), receipt)
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages").fetchone()[0], 0)
        self.assertEqual(dict(self.c.db.execute("SELECT state,text FROM jobs").fetchone()), {"state": "sending", "text": job["text"]})
        self.c.close()
        self.c = Connector(self.home, self.relay)
        self.c.flush()
        self.assertEqual(self.relay.events[0]["eventId"], receipt["eventId"])
        self.assertEqual(self.relay.events[0]["text"], "最终计划")
        self.assertEqual(dict(self.c.db.execute("SELECT state,text FROM jobs").fetchone()), {"state": "finished", "text": ""})
        self.c.flush()
        self.assertEqual(len(self.relay.events), 1)

    def test_timed_out_send_retries_identical_event(self):
        job = self.take()
        self.c.queue(job["routeId"], "最终结果", job["jobId"])
        original = self.c.relay
        attempts = []

        def lose_response(action, body):
            result = original(action, body)
            if action == "event":
                attempts.append(body)
                if len(attempts) == 1:
                    raise TimeoutError()
            return result

        self.c.relay = lose_response
        with self.assertRaises(TimeoutError):
            self.c.flush()
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages").fetchone()[0], 0)
        self.c.flush()
        self.assertEqual(attempts[0], attempts[1])
        self.assertEqual(len(self.relay.events), 1)
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages").fetchone()[0], 2)

    def test_deleted_history_receipt_finishes_without_restoring_a_transcript(self):
        job = self.take()
        queued = self.c.queue(job["routeId"], "已经删除的回复", job["jobId"])
        original = self.c.relay

        def lose_receipt(action, body):
            result = original(action, body)
            if action == "event":
                raise TimeoutError()
            return result

        self.c.relay = lose_receipt
        with self.assertRaises(TimeoutError):
            self.c.flush()
        # The user clears the platform history before the lost receipt is retried.
        self.relay.receipts[queued["eventId"]].update(acceptedText="", historyCleared=True)
        self.c.relay = original
        self.c.flush()
        self.assertEqual(len(self.relay.events), 1)
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages").fetchone()[0], 0)
        self.assertEqual(dict(self.c.db.execute("SELECT state,text FROM jobs").fetchone()), {"state": "finished", "text": ""})
        self.assertEqual(dict(self.c.db.execute("SELECT state,data FROM outbox").fetchone()), {"state": "sent", "data": "{}"})

    def test_permission_pause_retains_reply_and_resumes_the_next_job_after_restart(self):
        for index, code in enumerate(("plugin_disabled", "plugin_limit", None)):
            with self.subTest(code=code):
                route = str(uuid.uuid4())
                self.relay.job = {"id": f"paused-{index}", "routeId": route, "text": "整理计划", "state": "pending"}
                self.relay.next_jobs = [{"id": f"next-{index}", "routeId": route, "text": "继续", "state": "pending"}]
                job = self.take()
                queued = self.c.queue(route, "完整结果", job["jobId"])
                original = self.c.relay

                def deny_event(action, body):
                    if action == "event":
                        raise RelayError(403, code)
                    return original(action, body)

                self.c.relay = deny_event
                self.assertEqual(self.c.watch(), {"wake": False})
                row = self.c.db.execute("SELECT state,data FROM outbox WHERE id=?", (queued["eventId"],)).fetchone()
                self.assertEqual(row["state"], "pending")
                self.assertEqual(json.loads(row["data"])["text"], "完整结果")
                self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages WHERE routeId=?", (route,)).fetchone()[0], 0)
                # Even a stale wake may not start another task before this receipt.
                self.assertEqual(self.c.take(f"next-{index}"), {"claimed": False})
                self.c.close()
                self.c = Connector(self.home, self.relay)
                next_job = self.take()
                self.assertEqual(next_job["jobId"], f"next-{index}")
                self.assertEqual(next_job["history"], [{"role": "user", "text": "整理计划"}, {"role": "assistant", "text": "完整结果"}])
                self.assertEqual(self.relay.events[-1]["eventId"], queued["eventId"])
                self.c.queue(route, "下一轮已完成", next_job["jobId"])
                self.c.flush()

    def test_truncated_reply_history_uses_the_accepted_text_after_a_lost_receipt(self):
        job = self.take()
        self.relay.accepted_text = "用户实际收到的部分"
        self.c.queue(job["routeId"], "用户实际收到的部分，还有未发送的选项", job["jobId"])
        original = self.c.relay

        def lose_receipt(action, body):
            result = original(action, body)
            if action == "event":
                raise TimeoutError()
            return result

        self.c.relay = lose_receipt
        with self.assertRaises(TimeoutError):
            self.c.flush()
        self.c.relay = original
        self.c.flush()
        self.relay.job = {"id": "follow-up", "routeId": job["routeId"], "text": "继续", "state": "pending"}
        follow_up = self.take()
        self.assertEqual(follow_up["history"][-1], {"role": "assistant", "text": "用户实际收到的部分"})
        self.assertNotIn("未发送的选项", json.dumps(follow_up["history"], ensure_ascii=False))
        self.assertEqual(len(self.relay.events), 1)

    def test_overlapping_flushes_record_one_history_pair(self):
        job = self.take()
        self.c.queue(job["routeId"], "结果", job["jobId"])
        original = self.c.relay

        def overlap(action, body):
            result = original(action, body)
            if action == "event":
                other = Connector(self.home, self.relay)
                try:
                    other.flush()
                finally:
                    other.close()
            return result

        self.c.relay = overlap
        self.c.flush()
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages").fetchone()[0], 2)
        self.assertEqual(len(self.relay.events), 1)

    def test_credit_paused_pushes_do_not_starve_user_results_and_recover_with_same_ids(self):
        job = self.take()
        pushes = [self.c.queue(job["routeId"], f"通知 {index}", push_key=f"notification-{index}") for index in range(25)]
        self.c.queue(job["routeId"], "任务已完成", job["jobId"])
        original = self.c.relay
        paused_attempts = []

        def pause_pushes(action, body):
            if action == "event" and not body.get("jobId"):
                paused_attempts.append(body["eventId"])
                raise RelayError(402, "insufficient_credits")
            return original(action, body)

        self.c.relay = pause_pushes
        self.relay.next_jobs = [{"id": "next", "routeId": job["routeId"], "text": "继续", "state": "pending"}]
        next_job = self.take()
        self.assertEqual(next_job["jobId"], "next")
        self.assertEqual(next_job["history"][-1]["text"], "任务已完成")
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox WHERE state='pending'").fetchone()[0], 25)
        self.assertGreater(len(paused_attempts), 0)
        self.assertLessEqual(len(paused_attempts), 2)
        self.c.relay = original
        self.c.flush()
        self.c.flush()
        self.assertEqual({event["eventId"] for event in self.relay.events if not event.get("jobId")}, {push["eventId"] for push in pushes})
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox WHERE state='pending'").fetchone()[0], 0)

    def test_disabled_proactive_preference_does_not_replay_notifications(self):
        job = self.take()
        push = self.c.queue(job["routeId"], "后台通知", push_key="notification-1")
        original = self.c.relay
        self.c.relay = lambda *args: (_ for _ in ()).throw(RelayError(403, "claw_push_disabled"))
        self.c.flush()
        row = self.c.db.execute("SELECT state,data FROM outbox WHERE id=?", (push["eventId"],)).fetchone()
        self.assertEqual(dict(row), {"state": "rejected", "data": "{}"})
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages").fetchone()[0], 0)
        self.c.relay = original
        self.assertEqual(self.c.queue(job["routeId"], "后台通知", push_key="notification-1"), {"eventId": push["eventId"], "state": "rejected"})
        self.c.flush()
        self.assertEqual(self.relay.events, [])

    def test_expired_worker_fails_without_reexecuting_tools(self):
        job = self.take()
        self.c.db.execute("UPDATE jobs SET touched=0")
        self.c.watch()
        self.assertEqual(self.relay.events[0]["status"], "failed")
        history = self.c.db.execute("SELECT role,text FROM messages ORDER BY id").fetchall()
        self.assertEqual([dict(row) for row in history], [{"role": "user", "text": job["text"]}, {"role": "assistant", "text": "Muse 未完成这次任务，本次未扣费。"}])
        self.assertEqual(self.c.take(job["jobId"]), {"claimed": False})
        with self.assertRaises(ValueError):
            self.c.touch(job["jobId"])

    def test_lost_claim_response_recovers_after_restart_before_any_tools_ran(self):
        wake = self.c.watch()
        original = self.c.relay

        def lose_claim(action, body):
            result = original(action, body)
            if action == "claim":
                raise TimeoutError()
            return result

        self.c.relay = lose_claim
        with self.assertRaises(TimeoutError):
            self.c.take(wake["jobId"])
        self.assertFalse(self.c.take(wake["jobId"])["claimed"])
        with self.assertRaises(ValueError):
            self.c.queue(self.relay.job["routeId"], "", wake["jobId"], failed=True)
        self.c.close()
        self.c = Connector(self.home, self.relay)
        self.relay.max_output_tokens = 256
        result = self.take()
        self.assertEqual(result["maxOutputTokens"], 256)
        self.assertFalse(self.c.take(result["jobId"])["claimed"])
        self.c.close()
        self.c = Connector(self.home, self.relay)
        self.assertFalse(self.c.watch()["wake"])
        self.assertFalse(self.c.take(result["jobId"])["claimed"])
        self.c.queue(result["routeId"], "完成", result["jobId"])
        self.relay.next_jobs.append(dict(self.relay.job, id="message-2", state="pending"))
        self.assertEqual(self.c.watch()["jobId"], "message-2")
        self.assertEqual([e["status"] for e in self.relay.events], ["completed"])

    def test_history_is_scoped_to_route(self):
        job = self.take()
        self.c.queue(job["routeId"], "第一轮回复", job["jobId"])
        self.c.flush()
        self.relay.job = {"id": "message-2", "routeId": job["routeId"], "text": "继续", "state": "pending"}
        self.assertEqual(len(self.take()["history"]), 2)
        self.c.queue(job["routeId"], "第二轮回复", "message-2")
        self.c.flush()
        self.relay.job = {"id": "message-3", "routeId": str(uuid.uuid4()), "text": "新会话", "state": "pending"}
        self.assertEqual(self.take()["history"], [])

    def test_claim_that_never_reached_server_is_retried_without_waiting_for_execution_lease(self):
        wake = self.c.watch()
        original = self.c.relay
        self.c.relay = lambda *args: (_ for _ in ()).throw(TimeoutError())
        with self.assertRaises(TimeoutError):
            self.c.take(wake["jobId"])
        self.c.relay = original
        self.assertEqual(self.take()["jobId"], wake["jobId"])
        self.assertEqual(self.relay.events, [])

    def test_legacy_starting_is_closed_without_executing_tools(self):
        self.c.watch()
        self.c.db.execute("UPDATE jobs SET state='starting', touched=0")
        self.assertFalse(self.c.watch()["wake"])
        self.assertEqual(self.relay.events[0]["status"], "failed")

    def test_unverified_claim_never_grants_execution_on_an_older_server(self):
        job = self.c.watch()["jobId"]
        self.c.db.execute("UPDATE jobs SET state='claiming'")
        self.relay.job["state"] = "claimed"
        self.relay.owner = self.c.runner
        self.assertTrue(self.c.watch()["wake"])
        with patch.object(self.c, "relay", return_value={"claimed": False}):
            self.assertEqual(self.c.take(job), {"claimed": False})
        self.assertFalse(self.c.watch()["wake"])
        self.assertEqual([e["status"] for e in self.relay.events], ["failed"])

    def test_server_failure_after_grant_and_malformed_poll_preserve_unstarted_claim(self):
        def offline(account, action, body):
            response = self.relay(account, action, body)
            if action == "claim":
                raise RelayError(503, "internal_error")
            if action == "poll" and self.relay.job["state"] == "claimed":
                return {"jobs": [{}]}
            return response

        self.c.close()
        with patch("connector.time.time", return_value=10000) as clock:
            self.c = Connector(self.home, offline)
            job = self.c.watch()["jobId"]
            with self.assertRaises(RelayError) as unavailable:
                self.c.take(job)
            self.assertIn('"http":503', unavailable.exception.diagnostic)
            clock.return_value += 8
            with self.assertRaises(RelayError) as malformed:
                self.c.watch()
            self.assertIn('"code":"invalid_response"', malformed.exception.diagnostic)
            self.c.close()
            clock.return_value += 8
            self.c = Connector(self.home, self.relay)
            self.assertEqual(self.take()["jobId"], job)
            self.assertFalse(self.c.take(job)["claimed"])
            self.assertEqual(self.relay.events, [])

    def test_poll_backoff_survives_watch_process_and_resets_after_success(self):
        def offline(account, action, body):
            if action == "poll":
                raise TimeoutError()
            return self.relay(account, action, body)
        self.c.close()
        with patch("connector.time.time", return_value=10000) as clock:
            for delay in (5, 10, 20, 30):
                self.c = Connector(self.home, offline)
                with self.assertRaises(TimeoutError):
                    self.c.watch()
                self.c.close()
                self.c = Connector(self.home, offline)
                count = len(self.relay.calls)
                self.assertIn(self.c.watch()["retryAfterSeconds"], range(delay, delay + 3))
                self.assertEqual(len(self.relay.calls), count)
                self.c.close()
                clock.return_value += delay + 3
            self.c = Connector(self.home, self.relay)
            self.assertTrue(self.c.watch()["wake"])
            self.c.close()
            self.c = Connector(self.home, offline)
            with self.assertRaises(TimeoutError):
                self.c.watch()
            self.assertLessEqual(self.c.watch()["retryAfterSeconds"], 7)

    def test_denied_claim_can_be_retried_after_membership_renewal(self):
        wake = self.c.watch()
        original = self.c.relay
        self.c.relay = lambda *args: (_ for _ in ()).throw(RelayError(403))
        with self.assertRaises(RelayError):
            self.c.take(wake["jobId"])
        self.c.relay = original
        self.assertTrue(self.c.take(wake["jobId"])["claimed"])

    def test_cancel_during_claim_recovery_does_not_block_next_job(self):
        first = self.c.watch()
        with patch.object(self.c, "relay", side_effect=TimeoutError()):
            with self.assertRaises(TimeoutError):
                self.c.take(first["jobId"])
        self.relay.job = dict(self.relay.job, id="next-job")
        self.assertEqual(self.take()["jobId"], "next-job")
        self.assertEqual(self.relay.events, [])

    def test_rate_limited_claim_defers_the_hook_and_recovers_after_retry_after(self):
        def limited(account, action, body):
            if action == "claim":
                raise RelayError(429, "rate_limited", retry_after=45)
            return self.relay(account, action, body)
        self.c.close()
        with patch("connector.time.time", return_value=10000) as clock:
            self.c = Connector(self.home, limited)
            first = self.c.watch()
            with self.assertRaises(RelayError):
                self.c.take(first["jobId"])
            self.c.close()
            self.c = Connector(self.home, self.relay)
            clock.return_value += 42
            self.assertEqual(self.c.watch(), {"wake": False, "retryAfterSeconds": 3})
            clock.return_value += 3
            self.assertEqual(self.take()["jobId"], first["jobId"])
            self.assertEqual(self.relay.events, [])

    def test_new_credentials_use_a_new_runner_and_private_journal(self):
        runner = self.c.runner
        (self.home / "account.json").write_text(json.dumps({"endpoint": "https://wechatai.example", "token": "replacement-token"}))
        with_connector = Connector(self.home, self.relay)
        try:
            self.assertNotEqual(runner, with_connector.runner)
            self.assertEqual(with_connector.db.execute("SELECT count(*) FROM routes").fetchone()[0], 0)
        finally:
            with_connector.close()
        for journal in self.home.glob("journal-*.sqlite"):
            self.assertEqual(journal.stat().st_mode & 0o777, 0o600)

    def test_unknown_route_and_oversized_reply_are_not_accepted(self):
        with self.assertRaises(ValueError):
            self.c.queue(str(uuid.uuid4()), "推送")
        job = self.take()
        with self.assertRaises(ValueError):
            self.c.queue(job["routeId"], "x" * 30001, job["jobId"])
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox").fetchone()[0], 0)
        for action in ("take", "touch"):
            result = subprocess.run([sys.executable, str(Path(__file__).parent / "connector.py"), "--home", str(self.home), action], capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("需要 --job", result.stderr)
            self.assertNotIn("Traceback", result.stderr)

    def test_push_retries_keep_the_first_event_across_restart_and_lost_receipts(self):
        job = self.take()
        route = job["routeId"]
        first = self.c.queue(route, "本次定时提醒", push_key="daily-reminder:2026-11-13T09:00:00+08:00")
        # The CLI output was lost; resubmitting must preserve the original payload.
        retry = self.c.queue(route, "重试时改变的内容", push_key="daily-reminder:2026-11-13T09:00:00+08:00")
        self.assertEqual(retry, first)
        original = self.c.relay

        def lose_receipt(action, body):
            result = original(action, body)
            if action == "event":
                raise TimeoutError()
            return result

        self.c.relay = lose_receipt
        with self.assertRaises(TimeoutError):
            self.c.flush()
        self.c.close()
        self.c = Connector(self.home, self.relay)
        self.c.flush()
        self.assertEqual(self.c.queue(route, "再次重试", push_key="daily-reminder:2026-11-13T09:00:00+08:00"), {"eventId": first["eventId"], "state": "sent"})
        self.assertEqual(len(self.relay.events), 1)
        self.assertEqual(self.relay.events[0]["text"], "本次定时提醒")
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages WHERE role='assistant'").fetchone()[0], 1)
        # Even recreating the local outbox cannot generate a second remote bill.
        self.c.db.execute("DELETE FROM outbox WHERE id=?", (first["eventId"],))
        recreated = self.c.queue(route, "本次定时提醒", push_key="daily-reminder:2026-11-13T09:00:00+08:00")
        self.assertEqual(recreated["eventId"], first["eventId"])
        self.c.flush()
        self.assertEqual(len(self.relay.events), 1)
        next_run = self.c.queue(route, "本次定时提醒", push_key="daily-reminder:2026-11-14T09:00:00+08:00")
        self.assertNotEqual(next_run["eventId"], first["eventId"])
        self.c.flush()
        self.assertEqual(len(self.relay.events), 2)

    def test_push_without_a_stable_key_is_rejected_before_enqueue(self):
        job = self.take()
        for key in (None, "", "   ", "x" * 201):
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.c.queue(job["routeId"], "提醒", push_key=key)
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox").fetchone()[0], 0)
        result = subprocess.run([sys.executable, str(Path(__file__).parent / "connector.py"), "--home", str(self.home), "push", "--route", job["routeId"]], input="提醒", capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("--key", result.stderr)
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox").fetchone()[0], 0)

    def test_push_command_retries_return_the_same_event_without_reenqueueing(self):
        job = self.take()
        command = [sys.executable, str(Path(__file__).parent / "connector.py"), "--home", str(self.home), "push", "--route", job["routeId"], "--key", "reminder:2026-11-13T09:00:00+08:00"]
        first = subprocess.run(command, input="提醒正文", capture_output=True, text=True, check=True)
        retry = subprocess.run(command, input="提醒正文", capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(first.stdout), json.loads(retry.stdout))
        self.c.flush()
        sent = subprocess.run(command, input="提醒正文", capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(sent.stdout), {"eventId": json.loads(first.stdout)["eventId"], "state": "sent"})
        self.c.flush()
        self.assertEqual(len(self.relay.events), 1)
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox").fetchone()[0], 1)

    def image(self, name="cat.png", data=PNG):
        path = self.home.parent / (self.home.name + "-" + name)
        path.write_bytes(data)
        self.addCleanup(lambda: path.unlink(missing_ok=True))
        return path

    def test_reply_images_upload_once_before_the_event_and_survive_a_lost_receipt(self):
        job = self.take()
        first, second = self.image("a.png"), self.image("b.png")
        images = self.c.read_images([str(first), str(second)])
        # The worker's temporary files may vanish before the hook delivers.
        first.unlink()
        receipt = self.c.queue(job["routeId"], "画好了", job["jobId"], images=images)
        self.assertEqual(self.uploads, [])
        original = self.c.relay
        sent = []

        def lose_first_event(action, body):
            result = original(action, body)
            if action == "event":
                sent.append(json.loads(json.dumps(body)))
                if len(sent) == 1:
                    raise TimeoutError()
            return result

        self.c.relay = lose_first_event
        with self.assertRaises(TimeoutError):
            self.c.flush()
        self.c.close()
        self.c = Connector(self.home, self.relay, self.fake_upload)
        original = self.c.relay
        self.c.relay = lose_first_event
        self.c.flush()
        self.assertEqual([(j, d) for j, _, d in self.uploads], [(job["jobId"], PNG), (job["jobId"], PNG)])
        self.assertEqual({r for _, r, _ in self.uploads}, {self.c.runner})
        ids = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"]
        # The retry is the identical event, so the server settles it once.
        self.assertEqual(sent[0], sent[1])
        self.assertEqual(sent[0]["images"], ids)
        self.assertEqual(sent[0]["eventId"], receipt["eventId"])
        self.assertNotIn("imageFiles", sent[0])
        self.assertEqual(list((self.home / "outbox-media").iterdir()), [])
        self.assertEqual(dict(self.c.db.execute("SELECT state,data FROM outbox").fetchone()), {"state": "sent", "data": "{}"})

    def test_a_paused_upload_retries_later_and_a_rejected_one_is_left_out(self):
        job = self.take()
        images = self.c.read_images([str(self.image("a.png")), str(self.image("b.png"))])
        self.c.queue(job["routeId"], "两张图", job["jobId"], images=images)
        self.upload_error = RelayError(503)
        with self.assertRaises(RelayError):
            self.c.flush()
        self.assertEqual(self.relay.events, [])
        self.upload_error = RelayError(422, "image_invalid")
        self.c.flush()
        self.assertEqual(len(self.uploads), 1)
        self.assertEqual(self.relay.events[0]["images"], ["00000000-0000-4000-8000-000000000001"])

    def test_reply_images_are_checked_before_enqueue(self):
        job = self.take()
        for paths in ([str(self.image("x.txt", b"not an image"))], [str(self.home / "missing.png")], [str(self.image())] * 5):
            with self.subTest(paths=paths), self.assertRaises(ValueError):
                self.c.read_images(paths)
        with self.assertRaises(ValueError):
            self.c.queue(job["routeId"], "推送", push_key="k", images=[PNG])
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox").fetchone()[0], 0)
        command = [sys.executable, str(Path(__file__).parent / "connector.py"), "--home", str(self.home)]
        bad = subprocess.run(command + ["reply", "--job", job["jobId"], "--image", str(self.home / "missing.png")], input="画好了", capture_output=True, text=True)
        self.assertNotEqual(bad.returncode, 0)
        self.assertIn("missing.png", bad.stderr)
        self.assertNotIn("Traceback", bad.stderr)
        pushed = subprocess.run(command + ["push", "--route", job["routeId"], "--key", "k", "--image", str(self.image())], input="提醒", capture_output=True, text=True)
        self.assertIn("只有 reply", pushed.stderr)
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM outbox").fetchone()[0], 0)
        good = subprocess.run(command + ["reply", "--job", job["jobId"], "--image", str(self.image())], input="画好了", capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(good.stdout)["state"], "pending")
        self.assertEqual(len(list((self.home / "outbox-media").iterdir())), 1)

    def test_sandbox_image_paths_resolve_to_the_workspace(self):
        self.assertEqual(image_path("sandbox://workspace/imagine_media/cat.webp"), Path("/workspace/imagine_media/cat.webp"))
        self.assertEqual(image_path("/tmp/cat.png"), Path("/tmp/cat.png"))

    def test_take_returns_the_current_server_output_limit(self):
        self.c.watch()
        self.relay.max_output_tokens = 256
        result = self.c.take(self.relay.job["id"])
        self.assertEqual(result["maxOutputTokens"], 256)

    def test_rejected_route_is_not_retried_forever(self):
        job = self.take()
        self.c.queue(job["routeId"], "完成", job["jobId"])
        original = self.c.relay
        self.c.relay = lambda *args: (_ for _ in ()).throw(RelayError(409, "claw_route_gone"))
        self.c.flush()
        self.assertEqual(self.c.db.execute("SELECT state FROM outbox").fetchone()[0], "rejected")
        self.assertEqual(self.c.db.execute("SELECT count(*) FROM messages").fetchone()[0], 0)
        self.assertEqual(dict(self.c.db.execute("SELECT state,text FROM jobs").fetchone()), {"state": "finished", "text": ""})
        self.c.relay = original
        self.relay.job = {"id": "new-route", "routeId": str(uuid.uuid4()), "text": "新的任务", "state": "pending"}
        self.assertEqual(self.take()["history"], [])


class InstallTests(unittest.TestCase):
    def package(self):
        output = io.BytesIO()
        with tarfile.open(fileobj=output, mode="w:gz") as archive:
            for name in sorted(connect.FILES):
                data = (Path(__file__).parent / name).read_bytes()
                info = tarfile.TarInfo(name)
                info.size = len(data)
                archive.addfile(info, io.BytesIO(data))
        return output.getvalue()

    def test_installed_hook_recovers_dropped_ack_and_redacts_http_failures(self):
        archive = self.package()
        relay = Relay()
        rejected = [True]
        lost = [True]

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                self.send_response(200 if self.path.endswith("muse-1.1.1.tgz") else 404)
                self.end_headers()
                self.wfile.write(archive)

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                action = self.path.rsplit("/", 1)[1]
                if action == "heartbeat" and rejected:
                    rejected.pop()
                    self.send_response(429)
                    self.send_header("CF-Ray", "0123456789abcdef-SJC")
                    self.send_header("X-Request-Id", "23dd51f2-8f5e-4e04-a602-b61e84615783")
                    self.send_header("Retry-After", "45")
                    self.end_headers()
                    self.wfile.write(b'{"error":"rate_limited","message":"private-body"}')
                    return
                data = relay(None, action, body)
                if action == "claim" and lost:
                    lost.pop()
                    self.close_connection = True
                    return
                self.send_response(200)
                self.end_headers()
                self.wfile.write(json.dumps(data).encode())

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        with tempfile.TemporaryDirectory() as root:
            plugin = str(uuid.uuid4())
            home = Path(root) / "hooks" / "state" / "wechatai-muse" / plugin
            home.mkdir(parents=True)
            (home / "account.json").write_text(json.dumps({
                "token": "private-token", "endpoint": f"http://127.0.0.1:{server.server_port}",
            }))
            script = Path(root) / "wechatai-muse-connect.py"
            script.write_text(Path(connect.__file__).read_text().replace(
                "__WECHATAI_MUSE_ARCHIVE_SHA256__", hashlib.sha256(archive).hexdigest()))
            runtime = Path(root) / "runtime.sh"
            runtime.write_text('silent() { echo "SILENT:$1"; }; wake() { echo "WAKE:$1:$2"; };\n')
            env = {**os.environ, "HOME": root, "HATCH_HOOK_RUNTIME": str(runtime),
                   "HATCH_HOOK_DRY_RUN": "0", "no_proxy": "127.0.0.1"}

            def run(*command, expected=0):
                result = subprocess.run(command, text=True, capture_output=True, env=env, timeout=8)
                self.assertEqual(result.returncode, expected, result.stderr)
                for private in ("private-token", "private-body", "Bearer "):
                    self.assertNotIn(private, result.stdout + result.stderr)
                return result

            def advance_retry():
                with closing(sqlite3.connect(next(home.glob("journal-*.sqlite")))) as db, db:
                    db.execute("DELETE FROM settings WHERE id LIKE 'retry:%'")

            run(sys.executable, script, "--upgrade", plugin)
            hook = ("bash", Path(root) / "hooks" / "scripts" / f"wechatai-muse-{plugin}.sh")
            failure = run(*hook)
            for field in ('"http":429', '"code":"rate_limited"', '"action":"heartbeat"',
                          '"retryAfterSeconds":45', "0123456789abcdef-SJC", "elapsedMs",
                          '"requestId":"23dd51f2-8f5e-4e04-a602-b61e84615783"'):
                self.assertIn(field, failure.stdout)
            self.assertIn("正在等待重试", run(*hook).stdout)
            advance_retry()
            self.assertIn("WAKE:", run(*hook).stdout)
            take = (sys.executable, home / "connector.py", "--home", home, "take", "--job", relay.job["id"])
            error = run(*take, expected=1)
            self.assertIn('"action":"claim"', error.stderr)
            self.assertIn("RemoteDisconnected", error.stderr)
            self.assertNotIn(relay.job["id"], error.stderr)
            self.assertFalse(json.loads(run(*take).stdout)["claimed"])
            advance_retry()
            self.assertIn("WAKE:", run(*hook).stdout)
            # Race two independent worker processes for the recovered claim.
            with ThreadPoolExecutor(max_workers=2) as workers:
                takes = [workers.submit(run, *take) for _ in range(2)]
                self.assertCountEqual([json.loads(t.result().stdout)["claimed"] for t in takes], [True, False])
            self.assertFalse(json.loads(run(*take).stdout)["claimed"])
            self.assertNotIn("WAKE:", run(*hook).stdout)
            claims = [body for action, body in relay.calls if action == "claim"]
            self.assertEqual(len(claims), 2)
            self.assertEqual(claims[0]["runnerId"], claims[1]["runnerId"])
            self.assertTrue(claims[1]["confirm"])

    def test_upgrade_preserves_pairing_runner_and_unsent_reply_without_repairing(self):
        archive = self.package()
        plugin = str(uuid.uuid4())
        with tempfile.TemporaryDirectory() as root, patch.object(Path, "home", return_value=Path(root)):
            home = Path(root) / "hooks" / "state" / "wechatai-muse" / plugin
            home.mkdir(parents=True)
            account = home / "account.json"
            original = json.dumps({"endpoint": "https://example.test", "token": "private-test-token"})
            account.write_text(original)
            relay = Relay()
            old = Connector(home, relay)
            runner = old.runner
            wake = old.watch()
            job = old.take(wake["jobId"])
            queued = old.queue(job["routeId"], "待回传", job["jobId"])
            old.close()
            with patch.object(connect, "fetch", return_value=archive) as fetch, patch.object(
                    connect, "ARCHIVE_SHA256", hashlib.sha256(archive).hexdigest()):
                result = connect.upgrade(plugin)
                fetch.assert_called_once_with("https://example.test/downloads/wechatai-muse-1.1.1.tgz")
            self.assertTrue(Path(result["hook"]).is_file())
            self.assertEqual(account.read_text(), original)
            upgraded = Connector(home, relay)
            try:
                self.assertEqual(upgraded.runner, runner)
                upgraded.watch()
                self.assertEqual([e["eventId"] for e in relay.events], [queued["eventId"]])
            finally:
                upgraded.close()

    def test_reconnect_waits_for_running_jobs_and_all_pending_deliveries(self):
        archive = self.package()
        for state in ("running", "sending", "push", "paused", "offline"):
            with self.subTest(state=state), tempfile.TemporaryDirectory() as temp:
                plugin_id = str(uuid.uuid4())
                code = "muse-pair1." + "a" * 64 + "." + plugin_id + "." + "b" * 43 + "." + "c" * 43
                calls = []

                def fetch(url, body=None, token=None):
                    calls.append(url)
                    if url.endswith("/heartbeat"):
                        if state == "paused":
                            raise connect.RequestError(403)
                        if state == "offline":
                            raise OSError("fixture unavailable")
                    return archive if body is None else json.dumps({"accountId": plugin_id, "token": "fixture-token"}).encode()

                with patch.object(Path, "home", return_value=Path(temp)), patch.object(connect, "fetch", side_effect=fetch), patch.object(connect, "ARCHIVE_SHA256", hashlib.sha256(archive).hexdigest()):
                    result = connect.connect({"endpoint": "https://wechatai.example", "code": code})
                    home = Path(result["setup"]).parent
                    c = Connector(home, Relay())
                    try:
                        wake = c.watch()
                        job = c.take(wake["jobId"])
                        if state != "running":
                            c.queue(job["routeId"], "待回传回复", job["jobId"])
                        if state == "push":
                            c.flush()
                            c.queue(job["routeId"], "待回传通知", push_key="reminder:one")
                        # Completed replies remain protected even after ten minutes.
                        if state == "sending":
                            c.db.execute("UPDATE jobs SET touched=0")
                        before = (home / "account.json").read_bytes()
                        before_calls = len(calls)
                        with self.assertRaisesRegex(RuntimeError, "待回传结果"):
                            connect.connect({"endpoint": "https://wechatai.example", "code": code})
                        self.assertEqual(calls[before_calls:], ["https://wechatai.example/api/muse/heartbeat"])
                        self.assertEqual((home / "account.json").read_bytes(), before)
                        if state == "running":
                            c.queue(job["routeId"], "", job["jobId"], failed=True)
                        c.flush()
                        self.assertTrue(connect.connect({"endpoint": "https://wechatai.example", "code": code})["configured"])
                    finally:
                        c.close()

    def test_reconnect_allows_an_explicitly_revoked_old_credential(self):
        archive = self.package()
        plugin_id = str(uuid.uuid4())
        code = "muse-pair1." + "a" * 64 + "." + plugin_id + "." + "b" * 43 + "." + "c" * 43
        paired_token = "fixture-old-token"

        def fetch(url, body=None, token=None):
            if body is None:
                return archive
            if url.endswith("/heartbeat"):
                raise connect.RequestError(401)
            return json.dumps({"accountId": plugin_id, "token": paired_token}).encode()

        with tempfile.TemporaryDirectory() as temp, patch.object(Path, "home", return_value=Path(temp)), patch.object(connect, "fetch", side_effect=fetch), patch.object(connect, "ARCHIVE_SHA256", hashlib.sha256(archive).hexdigest()):
            result = connect.connect({"endpoint": "https://wechatai.example", "code": code})
            home = Path(result["setup"]).parent
            c = Connector(home, Relay())
            try:
                wake = c.watch()
                job = c.take(wake["jobId"])
                c.queue(job["routeId"], "旧凭据已撤销，不能再发送", job["jobId"])
                paired_token = "fixture-new-token"
                connect.connect({"endpoint": "https://wechatai.example", "code": code})
                self.assertEqual(json.loads((home / "account.json").read_text())["token"], paired_token)
                # Old, disconnected journals must not permanently block later reconnects.
                paired_token = "fixture-next-token"
                connect.connect({"endpoint": "https://wechatai.example", "code": code})
                self.assertEqual(json.loads((home / "account.json").read_text())["token"], paired_token)
            finally:
                c.close()

    def test_stale_wake_cannot_claim_during_credential_replacement(self):
        archive = self.package()
        plugin_id = str(uuid.uuid4())
        code = "muse-pair1." + "a" * 64 + "." + plugin_id + "." + "b" * 43 + "." + "c" * 43
        processes = []
        paired_token = "fixture-old-token"
        job_id = None

        def fetch(url, body=None, token=None):
            if body is None:
                return archive
            if job_id:
                process = subprocess.Popen([sys.executable, str(Path(__file__).parent / "connector.py"), "--home", str(home), "take", "--job", job_id], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                processes.append(process)
                with self.assertRaises(subprocess.TimeoutExpired):
                    process.communicate(timeout=0.2)
            return json.dumps({"accountId": plugin_id, "token": paired_token}).encode()

        try:
            with tempfile.TemporaryDirectory() as temp, patch.object(Path, "home", return_value=Path(temp)), patch.object(connect, "fetch", side_effect=fetch), patch.object(connect, "ARCHIVE_SHA256", hashlib.sha256(archive).hexdigest()):
                result = connect.connect({"endpoint": "https://wechatai.example", "code": code})
                home = Path(result["setup"]).parent
                c = Connector(home, Relay())
                try:
                    job_id = c.watch()["jobId"]
                    paired_token = "fixture-new-token"
                    connect.connect({"endpoint": "https://wechatai.example", "code": code})
                    output, errors = processes[0].communicate(timeout=5)
                    self.assertEqual(processes[0].returncode, 0, errors)
                    self.assertEqual(json.loads(output), {"claimed": False})
                    self.assertEqual(c.db.execute("SELECT state FROM jobs").fetchone()[0], "pending")
                finally:
                    c.close()
        finally:
            for process in processes:
                if process.poll() is None:
                    process.kill()
                process.communicate(timeout=5)

    def test_installer_hook_wake_and_dry_run_contract(self):
        archive = self.package()
        plugin_id = str(uuid.uuid4())
        code = "muse-pair1." + "a" * 64 + "." + plugin_id + "." + "b" * 43 + "." + "c" * 43
        calls = []

        def fetch(url, body=None, token=None):
            calls.append((url, body, token))
            if body is None:
                return archive
            return json.dumps({"accountId": plugin_id, "token": "private-token"}).encode()

        with tempfile.TemporaryDirectory(prefix="muse hook ' test") as temp, patch.object(Path, "home", return_value=Path(temp)), patch.object(connect, "fetch", side_effect=fetch), patch.object(connect, "ARCHIVE_SHA256", hashlib.sha256(archive).hexdigest()):
            result = connect.connect({"endpoint": "https://wechatai.example", "code": code})
            home = Path(result["setup"]).parent
            self.assertEqual((home / "account.json").stat().st_mode & 0o777, 0o600)
            self.assertFalse(list(home.glob("journal-*.sqlite")))
            proof = calls[-1][1]["proof"]
            connect.connect({"endpoint": "https://wechatai.example", "code": code})
            self.assertEqual(calls[-1][1]["proof"], proof)
            runtime = Path(temp) / "runtime.sh"
            runtime.write_text('silent() { echo "SILENT:$1"; }; wake() { echo "WAKE:$1:$2"; };\n')
            environment = {**os.environ, "HATCH_HOOK_RUNTIME": str(runtime), "HATCH_HOOK_DRY_RUN": "1"}
            dry = subprocess.run(["bash", result["hook"]], env=environment, capture_output=True, text=True, check=True)
            self.assertIn("SILENT:", dry.stdout)
            self.assertFalse(list(home.glob("journal-*.sqlite")))
            self.assertNotIn("private-token", dry.stdout + dry.stderr)
            # Exercise the actual shell wrapper against a minimal connector output.
            (home / "connector.py").write_text('import json; print(json.dumps({"wake":True,"jobId":"test-job","home":"fixture"}))\n')
            environment["HATCH_HOOK_DRY_RUN"] = "0"
            live = subprocess.run(["bash", result["hook"]], env=environment, capture_output=True, text=True, check=True)
            self.assertIn("WAKE:wechatai_message:", live.stdout)
            self.assertIn('"jobId": "test-job"', live.stdout)

    def test_request_uses_muse_scope_and_refuses_redirects(self):
        requests = []

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                requests.append((self.path, self.headers.get("Authorization"), self.headers.get("User-Agent")))
                self.rfile.read(int(self.headers["Content-Length"]))
                if self.path.endswith("heartbeat"):
                    self.send_response(302)
                    self.send_header("Location", "/stolen")
                    self.end_headers()
                elif self.path.endswith("event"):
                    self.send_response(403)
                    self.end_headers()
                    self.wfile.write(b'{"error":"plugin_disabled","message":"fixture"}')
                elif self.path.endswith("claim"):
                    self.send_response(403)
                    self.end_headers()
                    self.wfile.write(b'<html>Temporarily forbidden</html>')
                else:
                    self.send_response(200)
                    self.end_headers()
                    self.wfile.write(b'{"jobs":[]}')

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            account = {"endpoint": f"http://127.0.0.1:{server.server_port}", "token": "fixture"}
            self.assertEqual(request(account, "poll", {}), {"jobs": []})
            with self.assertRaises(RelayError):
                request(account, "heartbeat", {})
            with self.assertRaises(RelayError) as denied:
                request(account, "event", {})
            self.assertEqual((denied.exception.status, denied.exception.code), (403, "plugin_disabled"))
            with self.assertRaises(RelayError) as temporary:
                request(account, "claim", {})
            self.assertEqual((temporary.exception.status, temporary.exception.code), (403, None))
            self.assertEqual([r[0] for r in requests], ["/api/muse/poll", "/api/muse/heartbeat", "/api/muse/event", "/api/muse/claim"])
            self.assertTrue(all(r[1] == "Bearer fixture" and r[2] == "Wechatai-Muse/1.1.1" for r in requests))
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_upload_puts_the_image_with_the_channel_token_and_job_scope(self):
        requests = []

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_PUT(self):
                body = self.rfile.read(int(self.headers["Content-Length"]))
                requests.append((self.path, self.headers.get("Authorization"), body))
                if body == PNG:
                    self.send_response(201)
                    self.end_headers()
                    self.wfile.write(b'{"imageId":"00000000-0000-4000-8000-000000000001"}')
                else:
                    self.send_response(422)
                    self.end_headers()
                    self.wfile.write(b'{"error":"image_invalid","message":"fixture"}')

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            account = {"endpoint": f"http://127.0.0.1:{server.server_port}", "token": "fixture"}
            runner = str(uuid.uuid4())
            self.assertEqual(upload(account, "message 1", runner, PNG), "00000000-0000-4000-8000-000000000001")
            with self.assertRaises(RelayError) as rejected:
                upload(account, "message 1", runner, b"broken")
            self.assertEqual((rejected.exception.status, rejected.exception.code), (422, "image_invalid"))
            self.assertEqual(requests[0], (f"/api/muse/uploads?job=message+1&runner={runner}", "Bearer fixture", PNG))
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == "__main__":
    unittest.main()
