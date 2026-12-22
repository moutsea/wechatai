import { env, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, it, expect, vi } from "vitest";
import { Wallet } from "../src/server/wallet";
import { appendProTerms, ManagedMeter } from "../src/server/managed";
import { BUILTIN_CHAT_ID, BUILTIN_IMAGE_ID } from "../src/shared/credits";
import { chatSetupIssue } from "../src/shared/wechat-readiness";
import { sendWechat as send, mockManagedModels as mock } from "./helpers/pro";
type Account = ReturnType<typeof env.ACCOUNTS.getByName>;
const accounts: Account[] = [];
async function create() {
  const s = env.ACCOUNTS.getByName(crypto.randomUUID());
  accounts.push(s);
  await s.applyPayment({ id: "payment", kind: "pro", months: 12 });
  await s.api("wechat.create", { name: "微信" });
  return s;
}
afterEach(async () => {
  for (const s of accounts.splice(0))
    await runInDurableObject(s, async (_, state) => {
      await state.storage.deleteAlarm();
    });
  vi.unstubAllGlobals();
});
describe("Pro", () => {
  it("anchors annual grants at the original Beijing anniversary", () => {
    const jan = Date.parse("2027-01-31T23:00:00+08:00");
    const { terms } = appendProTerms([], jan, 12);
    expect(terms).toHaveLength(12);
    const monthly = appendProTerms([], jan, 1).terms;
    const renewed = appendProTerms(monthly, jan + 10000, 1).terms;
    expect(renewed.at(-1)?.end).toBe(terms[1].end);
    expect(terms[0].end).toBe(Date.parse("2027-02-28T23:00:00+08:00"));
    expect(terms[1].end).toBe(Date.parse("2027-03-31T23:00:00+08:00"));
    expect(terms[11].end).toBe(Date.parse("2028-01-31T23:00:00+08:00"));
  });
  it("grants a new period once and removes built-in access on downgrade, keeping top-ups", async () => {
    const s = await create();
    await s.applyPayment({
      id: "pack",
      kind: "purchase",
      units: 750000,
      expires: Number.MAX_SAFE_INTEGER,
    });
    const now = Date.now();
    const changePeriod = async (active: boolean) =>
      runInDurableObject(s, (_, state) => {
        state.storage.sql.exec("UPDATE credit_buckets SET expires=1 WHERE kind='subscription'");
        state.storage.sql.exec(
          "UPDATE settings SET value=? WHERE key='proTerms'",
          JSON.stringify(active ? [{ start: now - 86400000, end: now + 86400000 }] : []),
        );
        if (!active) state.storage.sql.exec("UPDATE settings SET value='0' WHERE key='planUntil'");
      });
    const calls = mock();
    await send(s, "@画图 雪");
    expect((await s.snapshot()).wallet).toMatchObject({
      freeRemaining: 500,
      balance: 51050,
      purchased: 750,
      subscription: 49800,
    });
    await changePeriod(true);
    expect((await s.snapshot()).wallet).toMatchObject({
      freeRemaining: 500,
      balance: 51250,
      purchased: 750,
      subscription: 50000,
      daily: 0,
    });
    await send(s, "你好");
    expect((await s.snapshot()).wallet.balance).toBe(51230);
    await changePeriod(false);
    const expired = await s.snapshot();
    expect(expired.plan).toBe("free");
    expect(expired.wallet).toMatchObject({ purchased: 750, subscription: 0 });
    expect(expired.assistants).toHaveLength(0);
    expect(expired.imageShortcut).toBeUndefined();
    expect(JSON.parse(await s.api("assistant.test", { id: BUILTIN_CHAT_ID })).ok).toBe(false);
    expect(calls).toHaveLength(2);
  });
  it("lists the built-in channel and makes it switchable in WeChat", async () => {
    const s = await create();
    expect(await send(s, "/wx channels")).toContain("微伴内置");
    expect(await send(s, "/wx channel 1")).toContain("DeepSeek Flash");
    expect(await send(s, "/wx help")).toContain("200 credits");
    expect(await send(s, "/wx balance")).toContain("50500.000");
  });
  it("rounds across multiple model calls once and releases interrupted reservations", async () => {
    const s = await create();
    await runInDurableObject(s, (_, state) => {
      const wallet = new Wallet(state.storage);
      const meter = new ManagedMeter(wallet, "turn", () => {});
      for (let i = 0; i < 2; i++) {
        meter.prepare({ messages: [] }, 64);
        meter.record({
          usage: { prompt_tokens: 1, prompt_cache_hit_tokens: 1, completion_tokens: 1 },
        });
      }
      expect(meter.units).toBe(33);
      wallet.finishManaged("turn", meter.units);
      expect(wallet.balance()).toBe(50500000 - 33);
      wallet.holdManaged("drop", 200000);
      wallet.releaseInterrupted();
      wallet.releaseInterrupted();
      expect(wallet.balance()).toBe(50500000 - 33);
    });
  });
  it("warns when crossing low balance thresholds without making the balance negative", async () => {
    mock();
    const s = await create();
    await runInDurableObject(s, (_, state) => {
      state.storage.sql.exec(
        "UPDATE credit_buckets SET remaining=2010000 WHERE kind='subscription'",
      );
    });
    expect(await send(s, "你好")).toContain("/wx balance");
    expect(await send(s, "继续")).not.toContain("/wx balance");
    expect((await s.snapshot()).wallet.balance).toBe(2470);
  });
  it("uses one balance for first chat and images without a channel and keeps model settings private", async () => {
    const calls = mock();
    const s = await create();
    const before = await s.snapshot();
    expect(before.channels).toHaveLength(0);
    expect(chatSetupIssue(before)).toBeNull();
    expect(before.defaultModelId).toBe(BUILTIN_CHAT_ID);
    expect(before.imageShortcut).toBe("画图");
    expect(await send(s, "你好", "a")).toBe("测试回复");
    expect(await send(s, "你好", "a")).toBe("测试回复");
    const img = await send(s, "@画图 蓝色的小鸟", "b");
    expect(img).toContain("/api/assets/");
    expect(await send(s, "@画图 蓝色的小鸟", "b")).toBe(img);
    expect(calls).toEqual(["api.costper1m.com", "image.example.com"]);
    const after = await s.snapshot();
    expect(after.wallet.balance).toBe(50280);
    expect(after.wallet.spentToday).toBe(220);
    expect(after.wallet.debt).toBe(0);
    expect(after.currentSession?.assistantId).toBe(BUILTIN_CHAT_ID);
    const messages = await runInDurableObject(s, (_, state) =>
      state.storage.sql.exec("SELECT * FROM messages").toArray(),
    );
    expect(
      JSON.stringify([before, after, messages, img, await send(s, "/wx plugins")]),
    ).not.toMatch(
      /private-image-model-test|image.example.com|managed-image-test|managed-text-test/,
    );
    expect(JSON.stringify(messages)).toContain("前沿顶级生图模型");
  });
  it("refunds failed images and invalid usage without a second charge", async () => {
    mock(true, null);
    const s = await create();
    await expect(send(s, "@画图 小猫")).rejects.toThrow("内置生图未完成");
    await expect(send(s, "你好")).rejects.toThrow("未返回有效用量");
    expect((await s.snapshot()).wallet.balance).toBe(50500);
  });
  it("rejects ambiguous usage without charging the higher uncached rate", async () => {
    mock(false, { prompt_tokens: 3000, completion_tokens: 500 });
    const s = await create();
    await expect(send(s, "你好")).rejects.toThrow("用量异常");
    expect((await s.snapshot()).wallet.balance).toBe(50500);
  });
  it.each([
    [64, 0, 2, 0.288],
    [925, 896, 34, 0.732],
  ])(
    "meters CostPer1M's nested usage with %i input and %i cached tokens",
    async (input, cached, output, spent) => {
      mock(false, {
        prompt_tokens: input,
        prompt_tokens_details: { cached_tokens: cached, cache_write_tokens: 0 },
        completion_tokens: output,
        completion_tokens_details: { reasoning_tokens: output - 2 },
        total_tokens: input + output,
      });
      const s = await create();
      expect(await send(s, "你好")).toBe("测试回复");
      expect((await s.snapshot()).wallet.spentToday).toBe(spent);
    },
  );
  it("releases the reservation on a platform balance error without asking Pro users to pay the provider", async () => {
    const s = await create();
    vi.stubGlobal("fetch", async (url: string) =>
      new URL(url).hostname === "cloudflare-dns.com"
        ? Response.json({ Answer: [{ type: 1, data: "1.1.1.1" }] })
        : Response.json({ error: { code: "insufficient_balance" } }, { status: 402 }),
    );
    await expect(send(s, "你好")).rejects.toThrow(
      "内置聊天暂不可用，请稍后重试。本次未扣 credits。",
    );
    expect((await s.snapshot()).wallet).toMatchObject({ balance: 50500, spentToday: 0 });
  });
  it("uses actual cached input and completion counts, including reasoning exactly once", async () => {
    mock(false, {
      prompt_tokens: 3000,
      prompt_cache_hit_tokens: 2000,
      prompt_cache_miss_tokens: 1000,
      completion_tokens: 500,
      completion_tokens_details: { reasoning_tokens: 200 },
    });
    const s = await create();
    await send(s, "你好");
    expect((await s.snapshot()).wallet.spentToday).toBe(12.16);
  });
  it("blocks unpaid image requests before the upstream call and never grants Pro for a top-up", async () => {
    const calls = mock();
    const s = await create();
    await runInDurableObject(s, (_, state) => {
      state.storage.sql.exec(
        "UPDATE credit_buckets SET remaining=CASE WHEN kind='subscription' THEN 199999 ELSE 0 END",
      );
    });
    await expect(send(s, "@画图 小猫")).rejects.toThrow("余额不足");
    expect(calls).toHaveLength(0);
    const free = env.ACCOUNTS.getByName(crypto.randomUUID());
    accounts.push(free);
    await free.applyPayment({
      id: "pack",
      kind: "purchase",
      units: 50000000,
      expires: Number.MAX_SAFE_INTEGER,
    });
    for (const id of [BUILTIN_CHAT_ID, BUILTIN_IMAGE_ID])
      expect(JSON.parse(await free.api("assistant.test", { id })).ok).toBe(false);
    expect((await free.snapshot()).plan).toBe("free");
  });
});
