import { abortAllDurableObjects, env, SELF, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PersonalAccount } from "../src/server/personal-account";
import type { WxMessage } from "../src/server/wechat";
import { parseOpenClawPairing, parseOpenClawToken } from "../src/server/openclaw-token";
import { deliverQueuedReplies, useManualAlarms } from "./helpers/wechat-delivery";
import { countTextTokens, limitTextTokens } from "../src/server/tokenizer";
import { creditUnits } from "../src/server/wallet";

const accounts: DurableObjectStub<PersonalAccount>[] = [];
// 1x1 PNG with complete pixel data.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1XcAAAAASUVORK5CYII=",
  "base64",
);
const api = async (
  stub: DurableObjectStub<PersonalAccount>,
  action: string,
  payload: unknown = {},
) => JSON.parse(await stub.api(action, payload));
const send = (stub: DurableObjectStub<PersonalAccount>, text: string, id = crypto.randomUUID()) =>
  runInDurableObject(stub, (instance) =>
    (
      instance as unknown as {
        processWechat(id: string, message: WxMessage, link: string): Promise<string>;
      }
    ).processWechat(id, { item_list: [{ type: 1, text_item: { text } }] }, "default"),
  );
afterEach(async () => {
  for (const stub of accounts.splice(0))
    await runInDurableObject(env.ACCOUNTS.get(stub.id), (_, state) => state.storage.deleteAlarm());
  vi.restoreAllMocks();
});
async function setup(plus = true) {
  const stub = env.ACCOUNTS.getByName(crypto.randomUUID());
  accounts.push(stub);
  await runInDurableObject(stub, (_, state) => useManualAlarms(state));
  if (plus)
    await stub.applyPayment({
      id: "plus",
      kind: "subscription",
      units: 0,
      expires: Date.now() + 86400000,
    });
  await api(stub, "wechat.create", { name: "微信" });
  await runInDurableObject(stub, (_, state) =>
    state.storage.sql.exec(
      "INSERT INTO settings VALUES ('connection', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      JSON.stringify({ status: "connected", generation: "g1", contextToken: "context" }),
    ),
  );
  const saved = await api(stub, "plugin.save", {
    pluginId: "wechatai/muse",
    name: "我的 Muse",
    shortcut: "muse",
    agentId: "main",
  });
  expect(saved.ok).toBe(true);
  const id = saved.data.id;
  const pairing = await api(stub, "plugin.musePair", { id });
  expect(pairing.ok).toBe(true);
  const code = /"code":"([^"]+)"/.exec(pairing.data.command)![1];
  const auth = parseOpenClawPairing(env, `Bearer ${code}`, "muse")!;
  expect(auth.pluginId).toBe(id);
  const exchange = (proof = "b".repeat(43)) =>
    stub
      .openClawRequest(
        id,
        auth.secret,
        "pair",
        {
          proof,
          agents: [{ id: "main", name: "Muse 托管助理", isDefault: true }],
        },
        "muse",
      )
      .then(JSON.parse);
  const paired = await exchange();
  expect(paired.ok).toBe(true);
  const token = paired.data.token;
  const secret = parseOpenClawToken(env, `Bearer ${token}`, "muse")!.secret;
  const runnerId = crypto.randomUUID();
  const call = (action: string, body: Record<string, unknown> = {}) =>
    stub.openClawRequest(id, secret, action, { runnerId, ...body }, "muse").then(JSON.parse);
  return { stub, saved, id, code, exchange, token, secret, runnerId, call };
}
describe("Muse hosted hook channel", () => {
  it("pairs without a platform model and remains waiting until the hook connects", async () => {
    const ctx = await setup(false);
    const status = (await api(ctx.stub, "plugin.museStatus", { id: ctx.id })).data;
    expect(status).toMatchObject({ hasKey: true, lastSeen: 0, nativeCommands: false });
    expect(JSON.stringify(status)).not.toContain(ctx.token);
    const pair = await api(ctx.stub, "plugin.musePair", { id: ctx.id });
    expect(pair.data.command).toContain("Muse 托管环境");
    expect(pair.data.command).toContain("SETUP.md");
    expect(pair.data.command).toContain("wechatai-muse-connect.py");
    await ctx.call("heartbeat", {
      agents: [{ id: "main", name: "Muse 托管助理", isDefault: true }],
      connectorVersion: "1.0.0",
    });
    expect(
      (await api(ctx.stub, "plugin.museStatus", { id: ctx.id })).data.lastSeen,
    ).toBeGreaterThan(0);
  });

  it("separates Muse credentials and one-time pairing from other agents", async () => {
    const ctx = await setup();
    for (const kind of ["hermes", "openclaw"] as const) {
      expect(parseOpenClawPairing(env, `Bearer ${ctx.code}`, kind)).toBeNull();
      expect(parseOpenClawToken(env, `Bearer ${ctx.token}`, kind)).toBeNull();
    }
    expect((await ctx.exchange()).data.token).toBe(ctx.token);
    expect((await ctx.exchange("c".repeat(43))).ok).toBe(false);
    expect((await api(ctx.stub, "plugin.hermesStatus", { id: ctx.id })).ok).toBe(false);
    const wrong = await SELF.fetch("https://wechatai.app/api/hermes/poll", {
      method: "POST",
      headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
      body: "{}",
    });
    expect(wrong.status).toBe(401);
    const correct = await SELF.fetch("https://wechatai.app/api/muse/poll", {
      method: "POST",
      headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
      body: JSON.stringify({ runnerId: ctx.runnerId }),
    });
    expect(correct.status).toBe(200);
  });

  it("confirms a lost claim only for its original Muse runner, then delivers and settles once", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    await send(ctx.stub, "第一次");
    await send(ctx.stub, "第二次");
    type Responses = {
      poll: { jobs: { id: string; routeId: string; state: string; text: string }[] };
      claim: { claimed: boolean; owned?: boolean; maxOutputTokens?: number };
      event: { id: string; cost: number };
    };
    const request = async <K extends keyof Responses>(
      action: K,
      body: Record<string, unknown> = {},
    ) => {
      const res = await SELF.fetch(`https://wechatai.app/api/muse/${action}`, {
        method: "POST",
        headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
        body: JSON.stringify({ runnerId: ctx.runnerId, ...body }),
      });
      return { status: res.status, data: await res.json<Responses[K]>() };
    };
    const poll = async () => (await request("poll", { waitMs: 15000 })).data.jobs[0];
    const job = await poll();
    const id = job.id;
    const before = (await ctx.stub.snapshot()).wallet.balance;
    expect((await request("claim", { id })).data.claimed).toBe(true);
    expect((await request("claim", { id })).data).toEqual({ claimed: false });
    expect(
      (await request("claim", { id, runnerId: crypto.randomUUID(), confirm: true })).data,
    ).toEqual({ claimed: false });
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, maxOutputTokens: 256 });
    expect(await poll()).toMatchObject({ id, state: "claimed" });
    const confirmed = await request("claim", { id, confirm: true });
    expect(confirmed.data).toEqual({ claimed: false, owned: true, maxOutputTokens: 256 });
    expect((await ctx.stub.snapshot()).wallet.balance).toBe(before);
    const event = { eventId: crypto.randomUUID(), routeId: job.routeId, jobId: id, text: "完成" };
    const receipt = await request("event", event);
    expect(receipt.status).toBe(200);
    expect(receipt.data.cost).toBeGreaterThan(0);
    expect(await request("event", event)).toEqual(receipt);
    expect((await request("claim", { id, confirm: true })).status).toBe(409);
    expect((await poll()).text).toBe("第二次");
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - receipt.data.cost, 3);
    const attempts = await deliverQueuedReplies(ctx.stub, 1, true);
    expect(attempts.map((r) => r.text)).toEqual(["完成"]);
    const delivery = async (stub: typeof ctx.stub) =>
      (await api(stub, "plugin.museStatus", { id: ctx.id })).data.deliveries[0];
    expect(await delivery(ctx.stub)).toMatchObject({ id: receipt.data.id, state: "reply" });
    await abortAllDurableObjects();
    const restored = env.ACCOUNTS.get(ctx.stub.id);
    expect(await deliverQueuedReplies(restored)).toEqual(attempts);
    expect(await deliverQueuedReplies(restored)).toEqual([]);
    expect(await delivery(restored)).toMatchObject({ id: receipt.data.id, state: "done" });
    expect((await restored.snapshot()).wallet.balance).toBeCloseTo(before - receipt.data.cost, 3);
  });

  it("claims once and settles only accepted final text, with duplicate event protection", async () => {
    const ctx = await setup();
    const entered = await send(ctx.stub, "/use muse");
    expect(entered).toContain("Muse 托管助理");
    expect(entered).not.toContain("命令会交给");
    const text = "请整理本周计划";
    await send(ctx.stub, text);
    const job = (await ctx.call("poll")).data.jobs[0];
    expect(job.text).toBe(text);
    expect((await ctx.call("claim", { id: job.id })).data).toMatchObject({
      claimed: true,
      maxOutputTokens: 4096,
    });
    expect((await ctx.call("claim", { id: job.id })).data.claimed).toBe(false);
    const before = (await ctx.stub.snapshot()).wallet.balance;
    const event = {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      jobId: job.id,
      text: "计划已经整理完成",
    };
    const first = await ctx.call("event", event);
    expect(first.ok).toBe(true);
    expect(first.data.acceptedText).toBe(event.text);
    expect(first.data.cost).toBe(
      creditUnits(countTextTokens(text), countTextTokens(event.text)) / 1000,
    );
    expect((await ctx.call("event", event)).data).toEqual(first.data);
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - first.data.cost, 3);
    expect((await ctx.call("poll")).data.jobs).toHaveLength(0);
    const delivered = await deliverQueuedReplies(ctx.stub);
    expect(delivered[0].text).toBe(event.text);
  });

  it.each(["clear", "delete", "privacy.clear"])(
    "%s removes reply bodies after a route reset while keeping billing deduplication",
    async (action) => {
      const ctx = await setup();
      await send(ctx.stub, "/use muse");
      await send(ctx.stub, "第一段会话的要求");
      const sessionId = (await ctx.stub.snapshot()).currentSession!.id;
      const job = (await ctx.call("poll")).data.jobs[0];
      await ctx.call("claim", { id: job.id });
      const events = [
        {
          eventId: crypto.randomUUID(),
          routeId: job.routeId,
          jobId: job.id,
          text: "需要删除的最终回复",
        },
        { eventId: crypto.randomUUID(), routeId: job.routeId, text: "需要删除的主动通知" },
      ];
      const receipts: { id: string; acceptedText: string }[] = [];
      for (const event of events) {
        const accepted = await ctx.call("event", event);
        expect(accepted.ok).toBe(true);
        receipts.push(accepted.data);
      }
      // Clearing must still find receipts after their original route is gone.
      await send(ctx.stub, "/wx reset");
      await send(ctx.stub, "/wx new");
      await send(ctx.stub, "另一段会话的要求");
      const other = (await ctx.call("poll")).data.jobs[0];
      await ctx.call("claim", { id: other.id });
      const otherEvent = {
        eventId: crypto.randomUUID(),
        routeId: other.routeId,
        jobId: other.id,
        text: "其他会话保留的回复",
      };
      expect((await ctx.call("event", otherEvent)).ok).toBe(true);
      const balance = (await ctx.stub.snapshot()).wallet.balance;
      const cleared =
        action === "privacy.clear"
          ? await api(ctx.stub, "privacy.clear")
          : await api(ctx.stub, "session.action", { id: sessionId, action });
      expect(cleared.ok).toBe(true);
      for (const [i, event] of events.entries()) {
        const retry = await ctx.call("event", event);
        expect(retry.data).toEqual({ ...receipts[i], acceptedText: "", historyCleared: true });
      }
      const otherRetry = await ctx.call("event", otherEvent);
      expect(otherRetry.data.acceptedText).toBe(action === "privacy.clear" ? "" : otherEvent.text);
      expect((await ctx.stub.snapshot()).wallet.balance).toBe(balance);
      await runInDurableObject(ctx.stub, (_, state) => {
        const sql = state.storage.sql;
        expect(
          sql.exec("SELECT * FROM messages WHERE sessionId = ?", sessionId).toArray(),
        ).toHaveLength(0);
        expect(
          sql.exec("SELECT * FROM inbox WHERE sessionId = ? AND reply != ''", sessionId).toArray(),
        ).toHaveLength(0);
        for (const receipt of receipts) {
          expect(sql.exec("SELECT * FROM runs WHERE id = ?", receipt.id).toArray()).toHaveLength(0);
          const stored = sql
            .exec<{ receipt: string }>(
              "SELECT receipt FROM claw_events WHERE id = ?",
              receipt.id.slice(5),
            )
            .one();
          expect(stored.receipt).not.toContain("需要删除");
        }
      });
      expect((await ctx.call("event", { ...events[0], eventId: crypto.randomUUID() })).status).toBe(
        409,
      );
      expect((await ctx.stub.snapshot()).wallet.balance).toBe(balance);
    },
  );

  it("returns the same accepted text and bill after truncation, config changes and retries", async () => {
    const ctx = await setup();
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, maxOutputTokens: 256 });
    await send(ctx.stub, "/use muse");
    const input = "分析内容";
    await send(ctx.stub, input);
    const job = (await ctx.call("poll")).data.jobs[0];
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, maxOutputTokens: 1024 });
    expect((await ctx.call("claim", { id: job.id })).data.maxOutputTokens).toBe(256);
    const text = "这是一份完整的分析内容。".repeat(100) + "未发送的选项";
    const acceptedText = limitTextTokens(text, 256);
    const event = { eventId: crypto.randomUUID(), routeId: job.routeId, jobId: job.id, text };
    const before = (await ctx.stub.snapshot()).wallet.balance;
    const first = await ctx.call("event", event);
    expect(first.data.truncated).toBe(true);
    expect(first.data.acceptedText.startsWith("【回复已截断】")).toBe(true);
    expect(first.data.acceptedText.endsWith("\n\n" + acceptedText)).toBe(true);
    expect(first.data.acceptedText).toContain("256 tokens 回复上限");
    expect(first.data.acceptedText).toContain("此提示不计 credits");
    expect(first.data.acceptedText).not.toContain("未发送的选项");
    const cost = creditUnits(countTextTokens(input), countTextTokens(acceptedText)) / 1000;
    expect(first.data.cost).toBe(cost);
    const stored = await runInDurableObject(ctx.stub, (_, state) =>
      state.storage.sql
        .exec<{ content: string; outputTokens: number }>(
          "SELECT content,outputTokens FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1",
        )
        .one(),
    );
    expect(stored).toMatchObject({
      content: first.data.acceptedText,
      outputTokens: countTextTokens(acceptedText),
    });
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, maxOutputTokens: 1024 });
    expect((await ctx.call("event", event)).data).toEqual(first.data);
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - cost, 3);
    const delivered = await deliverQueuedReplies(ctx.stub);
    expect(delivered).toHaveLength(1);
    expect(delivered[0].text).toBe(first.data.acceptedText);
  });

  it("gives the worker the reduced reply limit in effect at claim time", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    await send(ctx.stub, "整理方案");
    const job = (await ctx.call("poll")).data.jobs[0];
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, maxOutputTokens: 256 });
    expect((await ctx.call("claim", { id: job.id })).data).toMatchObject({
      claimed: true,
      maxOutputTokens: 256,
    });
  });

  it("settles a retried proactive event once and allows the next scheduled occurrence", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    await send(ctx.stub, "建立通知会话");
    const job = (await ctx.call("poll")).data.jobs[0];
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, maxOutputTokens: 256 });
    const text = "定时通知正文。".repeat(200);
    const event = { eventId: "886313e1-3b8a-5372-9b90-0c9aee199e5d", routeId: job.routeId, text };
    const before = (await ctx.stub.snapshot()).wallet.balance;
    const first = await ctx.call("event", event);
    const cost = creditUnits(0, countTextTokens(limitTextTokens(text, 256))) / 1000;
    expect(first.ok).toBe(true);
    expect(first.data.cost).toBe(cost);
    expect(first.data.acceptedText).toContain("【回复已截断】");
    const accepted = await ctx.call("event", { ...event, text: "命令重试时生成了不同正文" });
    expect(accepted.data).toEqual(first.data);
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - cost, 3);
    const firstDelivery = await deliverQueuedReplies(ctx.stub);
    expect(firstDelivery).toHaveLength(1);
    expect(firstDelivery[0].text).toContain(first.data.acceptedText);
    expect(await deliverQueuedReplies(ctx.stub)).toHaveLength(0);
    const next = await ctx.call("event", { ...event, eventId: crypto.randomUUID() });
    expect(next.data.cost).toBe(cost);
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - cost * 2, 3);
    expect(await deliverQueuedReplies(ctx.stub)).toHaveLength(1);
  });

  it("resumes a completed result and the next queued task after temporary plugin suspension", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    await send(ctx.stub, "第一条任务");
    await send(ctx.stub, "后续任务");
    const job = (await ctx.call("poll")).data.jobs[0];
    await ctx.call("claim", { id: job.id });
    const event = {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      jobId: job.id,
      text: "第一条已完成",
    };
    const before = (await ctx.stub.snapshot()).wallet.balance;
    await api(ctx.stub, "plugin.save", { id: ctx.id, enabled: false });
    const denied = await SELF.fetch("https://wechatai.app/api/muse/event", {
      method: "POST",
      headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
      body: JSON.stringify({ ...event, runnerId: ctx.runnerId }),
    });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ error: "plugin_disabled" });
    expect((await ctx.stub.snapshot()).wallet.balance).toBe(before);
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, enabled: true });
    const accepted = await ctx.call("event", event);
    expect(accepted.data.acceptedText).toBe(event.text);
    // The first acceptance may have succeeded even if its HTTP response was lost.
    await api(ctx.stub, "plugin.save", { id: ctx.id, enabled: false });
    expect((await ctx.call("event", event)).error).toBe("plugin_disabled");
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, enabled: true });
    expect((await ctx.call("event", event)).data).toEqual(accepted.data);
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - accepted.data.cost, 3);
    const next = (await ctx.call("poll")).data.jobs[0];
    expect(next).toMatchObject({ state: "pending", text: "后续任务" });
    expect((await ctx.call("claim", { id: next.id })).data.claimed).toBe(true);
    const delivered = await deliverQueuedReplies(ctx.stub);
    expect(delivered).toHaveLength(1);
    expect(delivered[0].text).toBe(event.text);
  });

  it("retains a claimed Muse task across membership expiry and accepts it after renewal", async () => {
    const ctx = await setup();
    const second = (
      await api(ctx.stub, "plugin.save", {
        pluginId: "wechatai/muse",
        name: "工作 Muse",
        shortcut: "work",
      })
    ).data;
    const token = (await api(ctx.stub, "plugin.museToken", { id: second.id })).data.token;
    const secret = parseOpenClawToken(env, `Bearer ${token}`, "muse")!.secret;
    const call = (action: string, body: Record<string, unknown> = {}) =>
      ctx.stub
        .openClawRequest(second.id, secret, action, { runnerId: ctx.runnerId, ...body }, "muse")
        .then(JSON.parse);
    await send(ctx.stub, "/use work");
    await send(ctx.stub, "需要返回的任务");
    const job = (await call("poll")).data.jobs[0];
    await call("claim", { id: job.id });
    const event = {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      jobId: job.id,
      text: "完整任务结果",
    };
    await runInDurableObject(ctx.stub, (_, state) =>
      state.storage.sql.exec(
        "UPDATE settings SET value=? WHERE key='planUntil'",
        JSON.stringify(Date.now() - 1000),
      ),
    );
    expect(await call("event", event)).toMatchObject({
      ok: false,
      status: 403,
      error: "plugin_limit",
      reason: "membership_expired",
    });
    await ctx.stub.applyPayment({
      id: "renew",
      kind: "subscription",
      units: 0,
      expires: Date.now() + 86400000,
    });
    const before = (await ctx.stub.snapshot()).wallet.balance;
    const accepted = await call("event", event);
    expect(accepted.data.acceptedText).toBe(event.text);
    expect((await call("event", event)).data).toEqual(accepted.data);
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - accepted.data.cost, 3);
    expect((await call("poll")).data.jobs).toHaveLength(0);
  });

  it("fails interrupted tasks without billing, rejects stale routes and honors proactive settings", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    await send(ctx.stub, "执行任务");
    const job = (await ctx.call("poll")).data.jobs[0];
    await ctx.call("claim", { id: job.id });
    const before = (await ctx.stub.snapshot()).wallet.balance;
    const failed = await ctx.call("event", {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      jobId: job.id,
      status: "failed",
      text: "内部错误不应展示",
    });
    expect(failed.data.cost).toBe(0);
    expect(failed.data.acceptedText).toContain("Muse 未完成这次任务，本次未扣费。");
    expect(failed.data.acceptedText).not.toContain("内部错误不应展示");
    expect((await ctx.stub.snapshot()).wallet.balance).toBe(before);
    await api(ctx.stub, "plugin.save", { ...ctx.saved.data, allowProactive: false });
    expect(
      (
        await ctx.call("event", {
          eventId: crypto.randomUUID(),
          routeId: job.routeId,
          text: "后台通知",
        })
      ).status,
    ).toBe(403);
    await send(ctx.stub, "/wx reset");
    expect(
      (
        await ctx.call("event", {
          eventId: crypto.randomUUID(),
          routeId: job.routeId,
          text: "旧路由",
        })
      ).status,
    ).toBe(409);
  });

  it("sends a reply's uploaded images after the text, bills each and drops unlisted uploads", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    const text = "画一位穿 JK 制服的少女";
    await send(ctx.stub, text);
    const job = (await ctx.call("poll")).data.jobs[0];
    const put = (
      body: BodyInit,
      query = `job=${job.id}&runner=${ctx.runnerId}`,
      token = ctx.token,
    ) =>
      SELF.fetch(`https://wechatai.app/api/muse/uploads?${query}`, {
        method: "PUT",
        headers: { authorization: `Bearer ${token}` },
        body,
      });
    // Uploads need a claimed job of this runner.
    expect((await put(png)).status).toBe(409);
    await ctx.call("claim", { id: job.id });
    expect((await put(png, `job=${job.id}&runner=${crypto.randomUUID()}`)).status).toBe(409);
    expect((await put(png, undefined, "invalid")).status).toBe(401);
    expect((await put("not an image")).status).toBe(422);
    expect((await put(new Uint8Array(8 * 1024 * 1024 + 1))).status).toBe(413);
    const upload = async () => {
      const res = await put(png);
      expect(res.status).toBe(201);
      return (await res.json<{ imageId: string }>()).imageId;
    };
    const uploads: string[] = [];
    for (let i = 0; i < 8; i++) uploads.push(await upload());
    expect((await put(png)).status).toBe(409);
    const [imageId, ...unused] = uploads;
    const event = {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      jobId: job.id,
      text: "画好了",
      // An unknown ID is left out instead of failing the finished reply.
      images: [imageId, imageId, crypto.randomUUID()],
    };
    const before = (await ctx.stub.snapshot()).wallet.balance;
    const first = await ctx.call("event", event);
    expect(first.data).toMatchObject({ images: 1, acceptedText: "画好了" });
    expect(first.data.cost).toBe(
      (creditUnits(countTextTokens(text), countTextTokens(event.text)) + 5000) / 1000,
    );
    expect((await ctx.call("event", event)).data).toEqual(first.data);
    expect((await ctx.stub.snapshot()).wallet.balance).toBeCloseTo(before - first.data.cost, 3);
    expect((await put(png)).status).toBe(409);
    const sent = await deliverQueuedReplies(ctx.stub, 2);
    expect(sent.map((part) => part.imageBytes ?? part.text)).toEqual([event.text, png.length]);
    await runInDurableObject(ctx.stub, (_, state) => {
      const committed = (id: string) =>
        state.storage.sql.exec("SELECT committed FROM output_assets WHERE id=?", id).one()
          .committed;
      expect(committed(imageId)).toBe(1);
      expect(unused.map(committed)).toEqual(unused.map(() => -1));
      expect(
        state.storage.sql
          .exec("SELECT content FROM messages WHERE role='assistant' ORDER BY id DESC LIMIT 1")
          .one().content,
      ).toBe(`${event.text}\n\n![Muse 图片](/api/assets/${imageId})`);
    });
  });

  it("stops an expired attachment without resending accepted text", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    await send(ctx.stub, "画一只猫");
    const job = (await ctx.call("poll")).data.jobs[0];
    await ctx.call("claim", { id: job.id });
    const res = await SELF.fetch(
      `https://wechatai.app/api/muse/uploads?job=${job.id}&runner=${ctx.runnerId}`,
      { method: "PUT", headers: { authorization: `Bearer ${ctx.token}` }, body: png },
    );
    expect(res.status).toBe(201);
    const { imageId } = await res.json<{ imageId: string }>();
    const event = await ctx.call("event", {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      jobId: job.id,
      text: "画好了",
      images: [imageId],
    });
    expect(event.data.images).toBe(1);
    expect(await deliverQueuedReplies(ctx.stub)).toEqual([
      { id: event.data.id + ":0", text: "画好了" },
    ]);
    await runInDurableObject(ctx.stub, (_, state) =>
      state.storage.sql.exec(
        "UPDATE output_assets SET expiresAt=? WHERE id=?",
        Date.now() - 1,
        imageId,
      ),
    );
    const balance = (await ctx.stub.snapshot()).wallet.balance;
    expect(await deliverQueuedReplies(ctx.stub, 2)).toEqual([]);
    await runInDurableObject(ctx.stub, (_, state) => {
      const row = state.storage.sql
        .exec("SELECT state,part,attempts,replyRetryAt FROM inbox WHERE id=?", event.data.id)
        .one();
      expect(row).toMatchObject({ state: "failed", part: 1, attempts: 0, replyRetryAt: 0 });
    });
    expect(
      (await api(ctx.stub, "plugin.museStatus", { id: ctx.id })).data.deliveries[0],
    ).toMatchObject({ id: event.data.id, state: "failed" });
    expect((await ctx.stub.snapshot()).wallet.balance).toBe(balance);
  });

  it.each(["upload URL", "CDN upload"])(
    "stops a revoked Muse attachment during %s",
    async (stage) => {
      const ctx = await setup();
      await send(ctx.stub, "/use muse");
      await send(ctx.stub, "画一只猫");
      const job = (await ctx.call("poll")).data.jobs[0];
      await ctx.call("claim", { id: job.id });
      const res = await SELF.fetch(
        `https://wechatai.app/api/muse/uploads?job=${job.id}&runner=${ctx.runnerId}`,
        { method: "PUT", headers: { authorization: `Bearer ${ctx.token}` }, body: png },
      );
      expect(res.status).toBe(201);
      const { imageId } = await res.json<{ imageId: string }>();
      const event = await ctx.call("event", {
        eventId: crypto.randomUUID(),
        routeId: job.routeId,
        jobId: job.id,
        text: "画好了",
        images: [imageId],
      });
      const id = event.data.id;
      expect(await deliverQueuedReplies(ctx.stub)).toEqual([{ id: `${id}:0`, text: "画好了" }]);
      const balance = (await ctx.stub.snapshot()).wallet.balance;
      const revoke = vi.fn(async (instance: PersonalAccount) => {
        expect(JSON.parse(await instance.api("plugin.museRevoke", { id: ctx.id })).ok).toBe(true);
        const status = JSON.parse(await instance.api("plugin.museStatus", { id: ctx.id })).data;
        expect(status.hasKey).toBe(false);
        expect(status.deliveries[0]).toMatchObject({ id, state: "cancelled" });
      });
      const upload = stage === "CDN upload" ? revoke : vi.fn();
      expect(
        await deliverQueuedReplies(ctx.stub, 1, false, {
          beforeUploadResult: stage === "upload URL" ? revoke : undefined,
          beforeCdnUploadResult: upload,
        }),
      ).toEqual([]);
      expect(revoke).toHaveBeenCalledTimes(1);
      expect(upload).toHaveBeenCalledTimes(stage === "CDN upload" ? 1 : 0);
      expect(await deliverQueuedReplies(ctx.stub)).toEqual([]);
      expect(
        (await api(ctx.stub, "plugin.museStatus", { id: ctx.id })).data.deliveries[0],
      ).toMatchObject({ id, state: "cancelled" });
      expect((await ctx.stub.snapshot()).wallet.balance).toBe(balance);
    },
  );

  it("rejects images on proactive notifications and on failed replies", async () => {
    const ctx = await setup();
    await send(ctx.stub, "/use muse");
    await send(ctx.stub, "建立会话");
    const job = (await ctx.call("poll")).data.jobs[0];
    await ctx.call("claim", { id: job.id });
    const res = await SELF.fetch(
      `https://wechatai.app/api/muse/uploads?job=${job.id}&runner=${ctx.runnerId}`,
      { method: "PUT", headers: { authorization: `Bearer ${ctx.token}` }, body: png },
    );
    const { imageId } = await res.json<{ imageId: string }>();
    const push = await ctx.call("event", {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      text: "通知",
      images: [imageId],
    });
    expect(push).toMatchObject({ ok: false, error: "invalid_event" });
    const before = (await ctx.stub.snapshot()).wallet.balance;
    const failed = await ctx.call("event", {
      eventId: crypto.randomUUID(),
      routeId: job.routeId,
      jobId: job.id,
      status: "failed",
      images: [imageId],
    });
    expect(failed.data).not.toHaveProperty("images");
    expect((await ctx.stub.snapshot()).wallet.balance).toBe(before);
    await runInDurableObject(ctx.stub, (_, state) =>
      expect(
        state.storage.sql.exec("SELECT committed FROM output_assets WHERE id=?", imageId).one()
          .committed,
      ).toBe(-1),
    );
  });

  it("does not pretend Muse supports native commands", async () => {
    const ctx = await setup();
    await expect(send(ctx.stub, "@muse /stop")).rejects.toThrow("Muse 暂不支持");
    expect((await ctx.call("poll")).data.jobs).toHaveLength(0);
  });

  it("documents what happens to Muse tasks and notifications when credits run out", async () => {
    const guide = await SELF.fetch("https://wechatai.app/developers/muse.md");
    const sections = (await guide.text()).split(/^#{2,3} /m);
    for (const heading of ["4. 排错", "额度暂停时任务会丢吗？"]) {
      const section = sections.find((part) => part.startsWith(`${heading}\n`));
      expect(section, heading).toMatch(
        /余额不足[^。]*拒绝新任务[^。]*暂停主动通知[^。]*已受理任务[^。]*回传[^。]*结算/,
      );
    }
  });

  it("publishes the Muse guide and matching manifest", async () => {
    const manifest = await (
      await SELF.fetch("https://wechatai.app/api/plugins/muse")
    ).json<{ manifest: { id: string; capabilities: { commands: string } } }>();
    expect(manifest.manifest.id).toBe("wechatai/muse");
    expect(manifest.manifest.capabilities.commands).toBe("platform");
    const guide = await SELF.fetch("https://wechatai.app/developers/muse.md");
    expect(guide.headers.get("content-type")).toContain("text/markdown");
    const text = await guide.text();
    expect(text).toContain("不是 Muse Code");
    expect(
      text
        .split(/^## /m)
        .slice(1)
        .map((section) => section.split("\n")[0]),
    ).toEqual([
      "1. 前置条件",
      "2. 连接步骤",
      "3. 支持范围",
      "4. 排错",
      "5. 计费与限额",
      "6. 主动通知",
      "7. 接口和联调",
      "8. 常见问题",
    ]);
    const faq = text.split("## 8. 常见问题")[1];
    expect([...faq.matchAll(/^### (.+)$/gm)].map((match) => match[1])).toEqual([
      "插件页一直没显示「Muse 已连接」？",
      "微信收不到回复？",
      "连接指令过期了怎么办？",
      "hook 未注册或没有启用？",
      "额度暂停时任务会丢吗？",
      "可以和别人共用同一个 Muse 环境吗？",
    ]);
  });
});
