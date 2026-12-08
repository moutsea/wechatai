import { buildRequest } from "../src/server/llm";
import japaneseImageModel from "./helpers/kimiseek-ja-image-model.json";
import accountRoutes from "../migrations/0019_account_backend_routes.sql?raw";
import { authEmailMigration, verifiedFixtureCookie } from "./auth-fixtures";
import { env, runInDurableObject, createExecutionContext } from "cloudflare:test";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { secret } from "../src/server/config";
import { kimiseekEmailError } from "../src/shared/kimiseek-errors";
import { callKimiseek, type KimiseekFlow } from "../src/server/kimiseek";
import { integrationNonce, kimiseekRequest, type KimiseekResponse } from "../src/server/kimiseek";
import { validateModelBaseUrl, validateModelDNS } from "../src/server/security";
import { inferModelKind } from "../src/shared/model-kind";
import { parseAvailableModel } from "../src/server/model-catalog";
import worker from "../src/server/index";
import migration from "../migrations/0001_auth.sql?raw";
import referrals from "../migrations/0003_referrals.sql?raw";

const api = async (
  stub: DurableObjectStub<import("../src/server/personal-account").PersonalAccount>,
  action: string,
  data = {},
) => JSON.parse(await stub.api(action, data));
const result: KimiseekResponse = {
  apiKey: "ks-test-secret-not-public",
  code: "x".repeat(43),
  balance: { amount: 12.5, currency: "CNY", checkedAt: Date.now() },
  models: [
    { id: "qwen-image-3.0", kind: "image" },
    { id: "qwen3.8-max", kind: "chat", name: "千问 Max", context_window: 262144 },
  ],
};
afterEach(() => vi.unstubAllGlobals());
describe("KimiSeek import", () => {
  it.each(["EMAIL_DOMAIN_BLOCKED", "EMAIL_VERIFICATION_REQUIRED"])(
    "preserves %s as a recoverable policy error",
    async (code) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          Response.json({ code, message: "untrusted upstream text" }, { status: 403 }),
        ),
      );
      const policy = kimiseekEmailError(code)!;
      await expect(
        kimiseekRequest(
          env,
          { id: "new-user", email: "test@example.com", emailVerified: true, name: "Test" },
          "connect",
        ),
      ).rejects.toMatchObject({ code, status: 403, message: policy.message });
      expect(policy.message).not.toContain("稍后重试");
      expect(policy.message).not.toContain("untrusted");
    },
  );
  it("keeps unknown, malformed and oversized errors generic without trusting upstream messages", async () => {
    for (const [status, body] of [
      [403, '{"code":"OTHER_ERROR","message":"secret-upstream-detail"}'],
      [403, "<html>Gateway error</html>"],
      [403, '{"code":"EMAIL_DOMAIN_BLOCKED","padding":"' + "x".repeat(4096) + '"}'],
      [503, '{"code":"EMAIL_DOMAIN_BLOCKED"}'],
    ] as const) {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(body, { status })),
      );
      await expect(
        kimiseekRequest(
          env,
          { id: "new-user", email: "test@example.com", emailVerified: true, name: "Test" },
          "connect",
        ),
      ).rejects.toMatchObject({
        code: "kimiseek_unavailable",
        status: 502,
        message: "KimiSeek 关联服务暂不可用，请稍后重试",
      });
    }
  });
  it("imports once, selects text before images, encrypts the key and preserves model settings on reconnect", async () => {
    const account = env.ACCOUNTS.getByName(crypto.randomUUID());
    const flow = await callKimiseek<KimiseekFlow>(account, {
      action: "start",
      operation: "connect",
    });
    await callKimiseek(account, { action: "claim", id: flow.id });
    await callKimiseek(account, { action: "complete", id: flow.id, result });
    expect(
      (await callKimiseek<KimiseekFlow>(account, { action: "status", id: flow.id })).modelImport,
    ).toMatchObject({ imported: 2, existing: 0 });
    const before = await account.snapshot();
    expect(before.channels).toHaveLength(1);
    expect(before.channels[0]).toMatchObject({
      integration: "kimiseek",
      hasKey: true,
      description: "国产大模型 · KimiSeek",
    });
    expect(before.assistants.map((a) => a.kind)).toEqual(["text", "image"]);
    expect(before.currentSession?.model).toBe("qwen3.8-max");
    expect(before.assistants[0].contextTokens).toBe(262144);
    expect(before.assistants[0].maxOutputTokens).toBe(8192);
    expect(JSON.stringify(before)).not.toMatch(/ks-test-secret|encryptedKey|keyContext/);
    const model = before.assistants[0];
    await api(account, "channel.save", { ...before.channels[0], description: "我的渠道备注" });
    await api(account, "model.save", {
      ...model,
      systemPrompt: "用户的提示词",
      maxInputTokens: 4096,
      maxOutputTokens: 2048,
    });
    const again = await callKimiseek<KimiseekFlow>(account, {
      action: "start",
      operation: "connect",
      locale: "en",
    });
    await callKimiseek(account, { action: "claim", id: again.id });
    await callKimiseek(account, { action: "complete", id: again.id, result });
    expect(
      (await callKimiseek<KimiseekFlow>(account, { action: "status", id: again.id })).modelImport,
    ).toMatchObject({ imported: 0, existing: 2 });
    const after = await account.snapshot();
    expect(after.channels[0]).toMatchObject({ id: before.channels[0].id, description: "我的渠道备注" });
    expect(after.assistants).toHaveLength(2);
    expect(after.assistants[0]).toMatchObject({
      id: model.id,
      systemPrompt: "用户的提示词",
      maxInputTokens: 4096,
      maxOutputTokens: 2048,
    });
    expect(after.currentSession).toEqual(before.currentSession);
    await expect(callKimiseek(account, { action: "claim", id: again.id })).rejects.toThrow();
  });
  it.each([
    ["ja", "中国のAIモデル · KimiSeek"],
    [undefined, "国产大模型 · KimiSeek"],
  ] as const)("imports once with locale %s and preserves custom settings on reconnect", async (locale, description) => {
    const account = env.ACCOUNTS.getByName(crypto.randomUUID());
    const flow = await callKimiseek<KimiseekFlow>(account, {
      action: "start",
      operation: "connect",
      locale,
    });
    await callKimiseek(account, { action: "claim", id: flow.id });
    await callKimiseek(account, { action: "complete", id: flow.id, result });
    expect(
      (await callKimiseek<KimiseekFlow>(account, { action: "status", id: flow.id })).modelImport,
    ).toMatchObject({ imported: 2, existing: 0 });
    const before = await account.snapshot();
    expect(before.channels).toHaveLength(1);
    expect(before.channels[0]).toMatchObject({ integration: "kimiseek", hasKey: true });
    expect(before.assistants.map((a) => a.kind)).toEqual(["text", "image"]);
    expect(before.currentSession?.model).toBe("qwen3.8-max");
    const model = before.assistants[0];
    expect(model.systemPrompt).toContain(locale === "ja" ? "日本語で回答" : "中文回答");
    expect(buildRequest(model, [], 64).body).toMatchObject({
      messages: [{ role: "system", content: model.systemPrompt }],
    });
    const image = before.assistants[1];
    expect(image.systemPrompt).toBe(model.systemPrompt);
    if (locale === "ja") expect(image).toMatchObject(japaneseImageModel);
    expect(before.assistants[0].contextTokens).toBe(262144);
    expect(before.assistants[0].maxOutputTokens).toBe(8192);
    expect(JSON.stringify(before)).not.toMatch(/ks-test-secret|encryptedKey|keyContext/);
    expect(before.channels[0].description).toBe(description);
    expect((await api(account, "channel.save", {
      ...before.channels[0],
      description: "自分のチャンネル",
    })).ok).toBe(true);
    await api(account, "model.save", {
      ...model,
      systemPrompt: "用户的提示词",
      maxInputTokens: 4096,
      maxOutputTokens: 2048,
    });
    const savedImage = await api(account, "model.save", {
      ...image,
      systemPrompt: "自分の画像モデル設定",
    });
    expect(savedImage.ok).toBe(true);
    const again = await callKimiseek<KimiseekFlow>(account, {
      action: "start",
      operation: "connect",
      locale,
    });
    await callKimiseek(account, { action: "claim", id: again.id });
    await callKimiseek(account, { action: "complete", id: again.id, result });
    expect(
      (await callKimiseek<KimiseekFlow>(account, { action: "status", id: again.id })).modelImport,
    ).toMatchObject({ imported: 0, existing: 2 });
    const after = await account.snapshot();
    expect(after.channels[0]).toMatchObject({
      id: before.channels[0].id,
      description: "自分のチャンネル",
    });
    expect(after.assistants).toHaveLength(2);
    expect(after.assistants[0]).toMatchObject({
      id: model.id,
      systemPrompt: "用户的提示词",
      maxInputTokens: 4096,
      maxOutputTokens: 2048,
    });
    expect(after.assistants.find((item) => item.id === image.id)?.systemPrompt).toBe(
      "自分の画像モデル設定",
    );
    expect(after.currentSession).toEqual(before.currentSession);
    await expect(callKimiseek(account, { action: "claim", id: again.id })).rejects.toThrow();
  });
  it("reports empty catalogs honestly and does not attach import counts to recharge flows", async () => {
    const account = env.ACCOUNTS.getByName(crypto.randomUUID());
    for (const operation of ["connect", "recharge"] as const) {
      const flow = await callKimiseek<KimiseekFlow>(account, { action: "start", operation });
      await callKimiseek(account, { action: "claim", id: flow.id });
      await callKimiseek(account, {
        action: "complete",
        id: flow.id,
        result: { ...result, models: [] },
      });
      const finished = await callKimiseek<KimiseekFlow>(account, { action: "status", id: flow.id });
      expect(finished.status).toBe("complete");
      if (operation === "connect")
        expect(finished.modelImport).toMatchObject({ imported: 0, existing: 0 });
      else expect(finished.modelImport).toBeUndefined();
    }
  });
  it("rejects expired, cross-account and unclaimed flows and enforces channel limits", async () => {
    const a = env.ACCOUNTS.getByName(crypto.randomUUID());
    const b = env.ACCOUNTS.getByName(crypto.randomUUID());
    const flow = await callKimiseek<KimiseekFlow>(a, { action: "start", operation: "connect" });
    await expect(callKimiseek(b, { action: "complete", id: flow.id, result })).rejects.toThrow();
    await expect(callKimiseek(a, { action: "complete", id: flow.id, result })).rejects.toThrow();
    await runInDurableObject(a, (_, state) =>
      state.storage.sql.exec(
        "UPDATE settings SET value=? WHERE key='kimiseekFlow'",
        JSON.stringify({ ...flow, expires: 1 }),
      ),
    );
    await expect(callKimiseek(a, { action: "claim", id: flow.id })).rejects.toThrow();
    for (let i = 0; i < 3; i++)
      await api(a, "channel.save", {
        name: `channel ${i}`,
        baseUrl: "https://api.example.com",
        protocol: "chat-completions",
        apiKey: "key",
      });
    await expect(
      callKimiseek<KimiseekFlow>(a, { action: "start", operation: "connect", locale: "en" }),
    ).rejects.toMatchObject({ code: "channel_limit", status: 403 });
  });
  it("signs only server identity and never follows a service redirect", async () => {
    const identity = {
      id: "user-a",
      name: "Name",
      email: "test@example.com",
      emailVerified: false,
    };
    let captured: Request | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (request: Request) => {
        captured = request;
        return Response.json(result);
      }),
    );
    await kimiseekRequest(env, identity, "connect", {
      id: integrationNonce(),
      state: integrationNonce(),
      challenge: integrationNonce(),
    });
    const body = await captured!.text();
    expect(captured?.redirect).toBe("manual");
    expect(JSON.parse(body)).toMatchObject({
      sub: identity.id,
      emailVerified: false,
      operation: "connect",
      aud: "https://kimiseek.example.com",
    });
    expect(captured!.headers.get("x-wechatai-signature")).toBe(
      createHmac("sha256", secret(env, "KIMISEEK_CONNECT_SECRET")).update(body).digest("hex"),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(null, {
            status: 302,
            headers: { location: "https://attacker.example.com" },
          }),
      ),
    );
    await expect(kimiseekRequest(env, identity, "balance")).rejects.toThrow("暂不可用");
  });
  it("limits the local HTTP exception to the configured development service", async () => {
    const local: Env = { ...env, KIMISEEK_API_URL: "http://localhost:3000" };
    expect(validateModelBaseUrl(local, "http://localhost:3000")).toBe("http://localhost:3000");
    await validateModelDNS(local, "http://localhost:3000/v1/models");
    for (const url of [
      "http://localhost:8080",
      "http://localhost:3000/private",
      "http://user:secret@localhost:3000",
      "http://localhost:3000?foo=1",
    ])
      expect(() => validateModelBaseUrl(local, url)).toThrow();
    expect(() =>
      validateModelBaseUrl({ ...local, APP_URL: "https://wechatai.app" }, "http://localhost:3000"),
    ).toThrow();
  });
});
describe("model classification", () => {
  it("uses output capability and explicit upstream metadata without confusing vision input with generation", () => {
    for (const id of [
      "qwen-image-3.0",
      "wan2.7-image-pro",
      "openai/gpt-image-1",
      "flux.1-schnell",
      "z-image-turbo",
    ])
      expect(inferModelKind(id)).toBe("image");
    for (const id of ["qwen3-vl", "deepseek-v4-flash-vision-exp", "gpt-4o", "kimi-k3"])
      expect(inferModelKind(id)).toBe("text");
    expect(inferModelKind("custom", { kind: "image" })).toBe("image");
    expect(
      inferModelKind("custom", { architecture: { output_modalities: ["text", "image"] } }),
    ).toBe("image");
    expect(inferModelKind("qwen-image-3.0", { kind: "chat" })).toBe("text");
    expect(inferModelKind("text-embedding-3-large")).toBe("other");
    expect(parseAvailableModel({ id: "custom", name: "自定义画图", kind: "image" })).toMatchObject({
      name: "自定义画图",
      kind: "image",
    });
  });
});
describe("browser flow boundary", () => {
  beforeAll(async () => {
    await env.DB.exec(accountRoutes.replace(/^--.*$/gm, "").replace(/\n/g, " "));
    await env.DB.exec(migration);
    await env.DB.exec(referrals);
    await env.DB.exec(authEmailMigration.replace(/^--.*$/gm, "").replace(/\n/g, " "));
  });
  const request = (path: string, init?: RequestInit) =>
    worker.fetch(new Request(`${env.APP_URL}${path}`, init), env, createExecutionContext());
  let signupIp = 0;
  async function failedCallback(
    locale: "ja" | "en" | undefined,
    upstream: Response,
    operation: "connect" | "recharge" = "connect",
  ) {
    const headers = {
      origin: env.APP_URL,
      "content-type": "application/json",
      "cf-connecting-ip": `192.0.2.${++signupIp}`,
    };
    const registered = await request("/api/auth/sign-up/email", {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: `callback-${crypto.randomUUID()}@example.com`,
        password: "test-password-long",
        name: "Test",
      }),
    });
    expect(registered.status).toBe(200);
    const { user } = await registered.json<{ user: { id: string } }>();
    const cookie = await verifiedFixtureCookie(user.id, "test-password-long");
    if (operation === "recharge") {
      const account = env.ACCOUNTS.getByName(user.id);
      const link = await callKimiseek<KimiseekFlow>(account, { action: "start", operation: "connect" });
      await callKimiseek(account, { action: "claim", id: link.id });
      await callKimiseek(account, { action: "complete", id: link.id, result });
    }
    const start = () =>
      request("/api/kimiseek/start", {
        method: "POST",
        headers: { ...headers, cookie },
        body: JSON.stringify({ operation, locale }),
      });
    const first = await start();
    expect(first.status).toBe(200);
    const flow = await first.json<{ flowId: string }>();
    const flowCookie = first.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => upstream),
    );
    const url = `/api/kimiseek/callback?flow=${flow.flowId}&state=${integrationNonce()}&challenge=${integrationNonce()}`;
    const callback = await request(url, { headers: { cookie: `${cookie}; ${flowCookie}` } });
    return { callback, start, flow, cookie, url };
  }
  it.each([
    ["EMAIL_DOMAIN_BLOCKED", undefined],
    ["EMAIL_VERIFICATION_REQUIRED", undefined],
    ["EMAIL_DOMAIN_BLOCKED", "en"],
    ["EMAIL_VERIFICATION_REQUIRED", "en"],
  ] as const)(
    "shows recovery for %s in the %s callback and polling flow, then permits a new attempt",
    async (code, locale) => {
      const { callback, start, flow, cookie } = await failedCallback(
        locale,
        Response.json({ code }, { status: 403 }),
      );
      expect(callback.status).toBe(403);
      expect(callback.headers.get("content-type")).toContain("text/html");
      const policy = kimiseekEmailError(code)!;
      const html = await callback.text();
      expect(html).toContain(`<html lang="${locale ?? "zh-CN"}">`);
      if (locale === "en") {
        const verify = code === "EMAIL_VERIFICATION_REQUIRED";
        const href = verify
          ? "/verify-email?returnTo=%2Fen%2Fapp%2Fchannels%3Fnew%3D1"
          : "/en/docs/model-providers#kimiseek";
        expect(html).toContain(`href="${href}">${verify ? "Verify email" : "View manual setup"}</a>`);
        expect(html).toContain(verify ? "Verify your Wechatai email" : "supported address");
        expect(html).toContain('href="/en/app/channels?new=1"');
        expect(html).not.toMatch(/\p{Script=Han}/u);
      } else {
        expect(html).toContain(policy.message);
        expect(html).toContain(`href="${policy.href}"`);
        expect(html).toContain(policy.label);
      }
      expect(html).not.toContain("稍后重试");
      expect(html).not.toContain(result.apiKey);
      const status = await request(`/api/kimiseek/status/${flow.flowId}`, { headers: { cookie } });
      expect(await status.json()).toMatchObject({
        status: "failed",
        errorCode: code,
        message: policy.message,
      });
      const next = await start();
      expect(next.status).toBe(200);
      const nextFlow = await next.json<{ flowId: string }>();
      expect(nextFlow.flowId).not.toBe(flow.flowId);
      const nextStatus = await request(`/api/kimiseek/status/${nextFlow.flowId}`, {
        headers: { cookie },
      });
      expect(await nextStatus.json()).not.toHaveProperty("errorCode");
    },
  );
  it.each([
    [
      "connect",
      "en",
      "The KimiSeek connection is unavailable. Close this window and try again from Channels and models in Wechatai.",
    ],
    [
      "recharge",
      "en",
      "Could not open the KimiSeek top-up page. Return to Channels and models and select Top-up to try again.",
    ],
    ["recharge", "ja", "KimiSeekのチャージ手続きが完了しませんでした。「チャンネルとモデル」の「チャージ」からもう一度お試しください。"],
    ["connect", undefined, "KimiSeek 关联服务暂不可用，请稍后重试。你可以关闭此页面，回微伴重新操作。"],
  ] as const)(
    "returns retry instructions for the %s callback in %s when KimiSeek returns 503",
    async (operation, locale, expected) => {
      const { callback, start, flow, cookie, url } = await failedCallback(
        locale,
        new Response("upstream detail", { status: 503 }),
        operation,
      );
      expect(callback.status).toBe(400);
      const body = await callback.text();
      if (locale === "en") {
        expect(callback.headers.get("content-type")).toContain("text/html");
        expect(body).toContain('<html lang="en">');
        expect(body).toContain('content="width=device-width,initial-scale=1"');
        expect(body).toContain(`<p>${expected}</p>`);
        expect(body).not.toContain("upstream detail");
      } else expect(body).toBe(expected);
      if (locale === "ja") {
        // Reopening the callback after the flow cookie expires still identifies the operation.
        const expired = await request(url, { headers: { cookie } });
        expect(expired.status).toBe(400);
        expect(await expired.text()).toBe(expected);
      }
      const status = await request(`/api/kimiseek/status/${flow.flowId}`, { headers: { cookie } });
      expect(await status.json()).toMatchObject({ status: "failed", operation });
      expect((await start()).status).toBe(200);
    },
  );
  let fixtureIp = 75;
  async function startImport(locale: "ja" | undefined) {
    const headers = {
      origin: env.APP_URL,
      "content-type": "application/json",
      "cf-connecting-ip": `192.0.2.${fixtureIp++}`,
    };
    const registered = await request("/api/auth/sign-up/email", {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: `policy-${crypto.randomUUID()}@example.com`,
        password: "test-password-long",
        name: "Test",
      }),
    });
    expect(registered.status).toBe(200);
    const { user } = await registered.json<{ user: { id: string } }>();
    const cookie = await verifiedFixtureCookie(user.id, "test-password-long");
    const start = () =>
      request("/api/kimiseek/start", {
        method: "POST",
        headers: { ...headers, cookie },
        body: JSON.stringify({ operation: "connect", locale }),
      });
    const first = await start();
    expect(first.status).toBe(200);
    const flow = await first.json<{ flowId: string }>();
    const flowCookie = first.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const url = `/api/kimiseek/callback?flow=${flow.flowId}&state=${integrationNonce()}&challenge=${integrationNonce()}`;
    return { flow, cookie, flowCookie, url, start, userId: user.id };
  }
  async function runImportCallback(locale: "ja" | undefined, response: Response) {
    const { flow, cookie, flowCookie, url, start } = await startImport(locale);
    vi.stubGlobal("fetch", vi.fn(async () => response));
    const callback = await request(url, { headers: { cookie: `${cookie}; ${flowCookie}` } });
    return { callback, flow, cookie, start };
  }

  it.each([
    ["ja", "連携リクエストの有効期限が切れました。"],
    [undefined, "关联请求已失效，请回微伴重新点击一键导入。"],
  ] as const)("shows the expired callback in its starting locale (%s)", async (locale, reason) => {
    const { cookie, flowCookie, url, userId } = await startImport(locale);
    await runInDurableObject(env.ACCOUNTS.getByName(userId), (_, state) =>
      state.storage.sql.exec("UPDATE settings SET value=json_set(value, '$.expires', 1) WHERE key='kimiseekFlow'"),
    );
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    // A suspended tab can return after both the flow and its five-minute browser cookie expire.
    const expired = await request(url, { headers: { cookie } });
    expect(expired.status).toBe(400);
    expect(await expired.text()).toContain(reason);
    if (locale === "ja") {
      const delayed = await request(url, { headers: { cookie: `${cookie}; ${flowCookie}` } });
      expect(delayed.status).toBe(400);
      expect(await delayed.text()).toContain(reason);
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it.each([
    [503, "ja", "KimiSeekの連携サービスを一時的に利用できません"],
    [404, "ja", "KimiSeekがまだ連携されていません"],
    [503, undefined, "KimiSeek 关联服务暂不可用，请稍后重试"],
  ] as const)("localizes the ordinary callback for upstream %d (locale %s)", async (upstream, locale, reason) => {
    const { callback, flow, cookie } = await runImportCallback(locale, new Response("upstream detail", { status: upstream }));
    expect(callback.status).toBe(400);
    expect(callback.headers.get("content-type")).toContain("text/plain");
    const body = await callback.text();
    expect(body).toContain(reason);
    expect(body).toContain(locale === "ja" ? "このページを閉じ" : "你可以关闭此页面");
    expect(body).not.toContain("upstream detail");
    const status = await request(`/api/kimiseek/status/${flow.flowId}`, { headers: { cookie } });
    expect(await status.json()).toMatchObject({
      status: "failed",
      message: upstream === 404 ? "尚未关联 KimiSeek，请先一键导入" : "KimiSeek 关联服务暂不可用，请稍后重试",
    });
  });

  it.each([
    ["EMAIL_DOMAIN_BLOCKED", undefined],
    ["EMAIL_VERIFICATION_REQUIRED", undefined],
    ["EMAIL_DOMAIN_BLOCKED", "ja"],
    ["EMAIL_VERIFICATION_REQUIRED", "ja"],
  ] as const)(
    "shows recovery for %s (locale %s) in the callback and polling flow, then permits a new attempt",
    async (code, locale) => {
      const { callback, flow, cookie, start } = await runImportCallback(
        locale, Response.json({ code }, { status: 403 }),
      );
      expect(callback.status).toBe(403);
      expect(callback.headers.get("content-type")).toContain("text/html");
      const policy = kimiseekEmailError(code)!;
      const html = await callback.text();
      const japanese = locale === "ja";
      const verify = code === "EMAIL_VERIFICATION_REQUIRED";
      expect(html).toContain(`<html lang="${japanese ? "ja-JP" : "zh-CN"}">`);
      expect(html).toContain(japanese ? "<title>メールアドレスの設定 · Wechatai</title>" : "<title>完成邮箱设置 · 微伴</title>");
      expect(html).toContain(japanese ? "<h1>KimiSeekとの連携が完了していません</h1>" : "<h1>KimiSeek 关联未完成</h1>");
      const explanation = verify ? "メールアドレスを確認してから" : "このメールアドレスを使用できません";
      expect(html).toContain(japanese ? explanation : policy.message);
      const channels = locale === "ja" ? "/ja/app/channels?new=1" : "/app/channels?new=1";
      const recovery = verify
        ? `/verify-email?returnTo=${encodeURIComponent(channels)}`
        : "/docs/model-providers#kimiseek";
      const action = verify ? "メールアドレスを確認" : "手動設定の手順を見る";
      expect(html).toContain(`href="${recovery}">${japanese ? action : policy.label}</a>`);
      expect(html).toContain(`href="${channels}">${japanese ? "チャンネルとモデルに戻る" : "返回渠道与模型"}</a>`);
      expect(html).not.toContain("稍后重试");
      expect(html).not.toContain(result.apiKey);
      const status = await request(`/api/kimiseek/status/${flow.flowId}`, { headers: { cookie } });
      expect(await status.json()).toMatchObject({
        status: "failed",
        errorCode: code,
        message: policy.message,
      });
      const next = await start();
      expect(next.status).toBe(200);
      const nextFlow = await next.json<{ flowId: string }>();
      expect(nextFlow.flowId).not.toBe(flow.flowId);
      const nextStatus = await request(`/api/kimiseek/status/${nextFlow.flowId}`, {
        headers: { cookie },
      });
      expect(await nextStatus.json()).not.toHaveProperty("errorCode");
    },
  );
  it("requires login, Origin and a browser-bound flow before issuing a KimiSeek assertion", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(result)),
    );
    const headers = { origin: env.APP_URL, "content-type": "application/json" };
    expect(
      (
        await request("/api/kimiseek/start", {
          method: "POST",
          headers,
          body: '{"operation":"connect"}',
        })
      ).status,
    ).toBe(401);
    const registered = await request("/api/auth/sign-up/email", {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: `connect-${crypto.randomUUID()}@example.com`,
        password: "test-password-long",
        name: "Test",
      }),
    });
    expect(registered.status).toBe(200);
    const { user } = await registered.json<{ user: { id: string } }>();
    const cookie = await verifiedFixtureCookie(user.id, "test-password-long");
    expect(
      (
        await request("/api/kimiseek/start", {
          method: "POST",
          headers: { ...headers, cookie, origin: "https://evil.example" },
          body: '{"operation":"connect"}',
        })
      ).status,
    ).toBe(403);
    const start = await request("/api/kimiseek/start", {
      method: "POST",
      headers: { ...headers, cookie },
      body: '{"operation":"connect","locale":"en"}',
    });
    const flow = await start.json<{ flowId: string; url: string }>();
    expect(start.status).toBe(200);
    const url = `/api/kimiseek/callback?flow=${flow.flowId}&state=${integrationNonce()}&challenge=${integrationNonce()}`;
    const missingCookie = await request(url, { headers: { cookie } });
    expect(missingCookie.status).toBe(400);
    expect(await missingCookie.text()).toBe("The KimiSeek link timed out. Start the import again.");
    expect(fetch).not.toHaveBeenCalled();
    const flowCookie = start.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const account = env.ACCOUNTS.getByName(user.id);
    const pending = await callKimiseek<KimiseekFlow>(account, { action: "status", id: flow.flowId });
    expect(pending.status).toBe("pending");
    const callback = await request(url, { headers: { cookie: `${cookie}; ${flowCookie}` } });
    expect(callback.status).toBe(303);
    const dashboard = await request("/api/dashboard", { headers: { cookie } });
    expect(await dashboard.json()).toMatchObject({
      channels: [{ integration: "kimiseek", description: "Chinese AI models · KimiSeek" }],
      assistants: expect.arrayContaining([
        expect.objectContaining({ kind: "text", systemPrompt: expect.stringContaining("English") }),
      ]),
    });
    expect(callback.headers.get("location")).toContain("/api/integrations/wechatai/finish?code=");
    expect(callback.headers.get("location")).not.toContain(result.apiKey);
    const replay = await request(url, { headers: { cookie: `${cookie}; ${flowCookie}` } });
    expect(replay.status).toBe(400);
    expect(await replay.text()).toBe("The KimiSeek link timed out. Start the import again.");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(
      (await request(`/api/kimiseek/status/${flow.flowId}`, { headers: { cookie } })).status,
    ).toBe(200);
  });
});
