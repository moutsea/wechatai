import { env, runInDurableObject } from "cloudflare:test";
import { expect, vi } from "vitest";
import type { WxMessage } from "../../src/server/wechat";
type Account = ReturnType<typeof env.ACCOUNTS.getByName>;
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1XcAAAAASUVORK5CYII=";
export function sendWechat(s: Account, text: string, id: string = crypto.randomUUID()) {
  return runInDurableObject(s, (instance) =>
    (
      instance as unknown as {
        processWechat(id: string, message: WxMessage, link: string): Promise<string>;
      }
    ).processWechat(id, { item_list: [{ type: 1, text_item: { text } }] }, "default"),
  );
}
export function mockManagedModels(
  fail = false,
  usage: object | null = {
    prompt_tokens: 3000,
    prompt_cache_hit_tokens: 0,
    prompt_cache_miss_tokens: 3000,
    completion_tokens: 500,
  },
) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const u = new URL(url);
      if (u.hostname === "cloudflare-dns.com")
        return Response.json({ Answer: [{ type: 1, data: "1.1.1.1" }] });
      calls.push(u.hostname);
      const body = JSON.parse(String(init.body));
      if (u.hostname === "api.costper1m.com") {
        expect(u.pathname).toBe("/v1/chat/completions");
        expect(new Headers(init.headers).get("authorization")).toBe("Bearer managed-text-test");
        expect(body.model).toBe("deepseek-v4.1-flash-1214");
        return Response.json({ choices: [{ message: { content: "测试回复" } }], usage });
      }
      expect(u.hostname).toBe("image.example.com");
      expect(u.pathname).toBe("/v1/images/generations");
      expect(body.model).toBe("private-image-model-test");
      expect(new Headers(init.headers).get("authorization")).toBe("Bearer managed-image-test");
      return fail
        ? Response.json({ error: { message: body.model } }, { status: 400 })
        : Response.json({ data: [{ b64_json: png }] });
    }),
  );
  return calls;
}
