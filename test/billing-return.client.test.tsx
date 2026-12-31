import { afterEach, expect, it, vi } from "vitest";
import {
  billingPagePosition,
  billingReturnPath,
  clearBillingReturn,
  rememberBillingReturn,
} from "../src/client/billing-return";

const email = "billing@example.test";

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

it.each(["/app", "/pt/app", "/ko/app", "/es/app", "/en/app", "/ja/app"])("restores an exact %s billing destination", (base) => {
  rememberBillingReturn(email, base);
  expect(billingReturnPath(email)).toBe(`${base}/billing`);
  // Reads are repeatable while routing, including React StrictMode renders.
  expect(billingReturnPath(email)).toBe(`${base}/billing`);
  clearBillingReturn(email);
  expect(billingReturnPath(email)).toBeNull();
});

it("isolates return intent by account and replaces the previous departure intent", () => {
  rememberBillingReturn(email, "/pt/app");
  expect(billingReturnPath("other@example.test")).toBeNull();
  rememberBillingReturn(email, "/app");
  expect(billingReturnPath(email)).toBe("/app/billing");
});

it("preserves the Japanese billing page across checkout without retaining the result token", () => {
  const requested = "/ja/app/billing?offer=plus_yearly&checkout=success&session_id=private#plans";
  const position = "/ja/app/billing?offer=plus_yearly#plans";
  rememberBillingReturn(email, requested);
  expect(sessionStorage.getItem(`wechatai:billing-return:${email}`)).toBe(position);
  expect(billingReturnPath(email)).toBe(position);
});

it("excludes checkout results from saved and legacy Spanish billing intent", () => {
  const old = "/es/app/billing?tag=one&checkout=success&session_id=old&tag=two&offer=plus_yearly#plans";
  const position = "/es/app/billing?tag=one&tag=two&offer=plus_yearly#plans";
  const key = `wechatai:billing-return:${email}`;
  rememberBillingReturn(email, old);
  expect(sessionStorage.getItem(key)).toBe(position);
  sessionStorage.setItem(key, old);
  expect(billingReturnPath(email)).toBe(position);
  expect(billingPagePosition(new URL(old, "https://wechatai.app"))).toBe(position);
});

it("rejects tampered storage, external destinations and unsupported workspace routes", () => {
  for (const base of [
    "https://evil.example/pt/app",
    "//evil.example/pt/app",
    "/\\evil.example/pt/app",
    "/pt/app/../../login",
    "/pt/app?returnTo=https://evil.example",
    "/pt/app#other",
    "/pt/app/%2e%2e",
    "/pt/app/..%5c..",
    "/pt/app/plugins",
    "/fr/app",
    "{}",
  ]) {
    sessionStorage.setItem(`wechatai:billing-return:${email}`, base);
    expect(billingReturnPath(email), base).toBeNull();
  }
});

it("keeps the canonical billing page available when browser storage is unavailable", () => {
  for (const method of ["getItem", "setItem", "removeItem"] as const)
    vi.spyOn(sessionStorage, method).mockImplementation(() => {
      throw new Error("Storage is unavailable");
    });
  expect(() => rememberBillingReturn(email, "/pt/app")).not.toThrow();
  expect(billingReturnPath(email)).toBeNull();
  expect(() => clearBillingReturn(email)).not.toThrow();
});
