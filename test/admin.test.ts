import budgetMigration from "../migrations/0020_analytics_budget.sql?raw";
import accountRoutes from "../migrations/0019_account_backend_routes.sql?raw";
import { authEmailMigration, verifiedFixtureCookie } from "./auth-fixtures";
import { env, runInDurableObject, createExecutionContext } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import authMigration from "../migrations/0001_auth.sql?raw";
import billingMigration from "../migrations/0002_billing.sql?raw";
import referralMigration from "../migrations/0003_referrals.sql?raw";
import prepaidMigration from "../migrations/0004_prepaid_membership.sql?raw";
import adminMigration from "../migrations/0005_admin.sql?raw";
import adminExpiryMigration from "../migrations/0017_admin_expiry.sql?raw";
import serverStatusMigration from "../migrations/0013_server_status.sql?raw";
import pageViewsMigration from "../migrations/0014_page_views.sql?raw";
import signupMigration from "../migrations/0015_signup_attributions.sql?raw";
import funnelMigration from "../migrations/0016_funnel_events.sql?raw";
import { recordPageView, recordSignupConversion } from "../src/server/analytics";
import type { AdminAnalytics } from "../src/shared/analytics";
import worker from "../src/server/index";
import {
  adminOverview,
  adminUsers,
  isAdmin,
  saveAdminStats,
  syncAdminStats,
} from "../src/server/admin";
import { readAdminAccountStats } from "../src/server/admin-account";
import { dayWindow } from "../src/server/wallet";
import { extendMembership } from "../src/shared/billing";
import type { AdminAccountStats, AdminGiftResult, AdminMembership } from "../src/shared/admin";

const syncGrant = { userId: "fixture-admin", adminUntil: Number.MAX_SAFE_INTEGER };
beforeAll(async () => {
  await env.DB.exec(accountRoutes.replace(/^--.*$/gm, "").replace(/\n/g, " "));
  for (const migration of [
    authMigration,
    billingMigration,
    referralMigration,
    prepaidMigration,
    adminMigration,
    authEmailMigration,
    serverStatusMigration,
    pageViewsMigration,
    budgetMigration,
    signupMigration,
    funnelMigration,
    adminExpiryMigration,
  ])
    await env.DB.exec(migration.replace(/^--.*$/gm, "").replace(/\n/g, " "));
});
beforeEach(async () => {
  await env.DB.batch(
    [
      "page_views",
      "signup_attributions",
      "admin_account_stats",
      "admin_user",
      "billing_order",
      "referral",
      "referral_code",
      "session",
      "account",
      "user",
    ].map((t) => env.DB.prepare(`DELETE FROM ${t}`)),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("Unexpected external request"))),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function user(
  id: string = crypto.randomUUID(),
  email = `${id}@example.test`,
  createdAt = Date.now(),
) {
  await env.DB.prepare(
    "INSERT INTO user(id,name,email,emailVerified,createdAt,updatedAt) VALUES (?,?,?,0,?,?)",
  )
    .bind(id, `User ${id}`, email, createdAt, createdAt)
    .run();
  return id;
}
const blankStats = (extra: Partial<AdminAccountStats> = {}): AdminAccountStats => ({
  sampledAt: Date.now(),
  planUntil: 0,
  links: 0,
  connected: 0,
  channels: 0,
  models: 0,
  plugins: 0,
  sessions: 0,
  requests: 0,
  tokens: 0,
  credits: 0,
  purchasedCredits: 0,
  debt: 0,
  lastActiveAt: null,
  failedRequests: 0,
  lastFailureAt: null,
  lastFailureCode: null,
  lastFailureStatus: null,
  daily: [],
  pluginUsage: [],
  ...extra,
});
async function order(
  id: string,
  uid: string,
  amount: number,
  mode: string,
  status: string,
  kind: string,
  paidAt: number,
  currency = "cny",
) {
  await env.DB.prepare(`INSERT INTO billing_order(id,user_id,mode,offer_id,kind,price_id,amount,currency,credits,customer_id,status,created_at,paid_at)
    VALUES (?,?,?,'offer',?,'price',?,?,0,'customer',?,?,?)`)
    .bind(id, uid, mode, kind, amount, currency, status, paidAt, paidAt)
    .run();
}
const request = (path: string, options?: RequestInit) =>
  worker.fetch(new Request(`${env.APP_URL}${path}`, options), env, createExecutionContext());
let authTestIp = 170;
async function login() {
  const response = await request("/api/auth/sign-up/email", {
    method: "POST",
    headers: {
      origin: env.APP_URL,
      "content-type": "application/json",
      "cf-connecting-ip": `198.51.100.${++authTestIp}`,
    },
    body: JSON.stringify({
      name: "Admin test",
      email: `test-${crypto.randomUUID()}@example.test`,
      password: "test-password-only",
      isAdmin: true,
      role: "admin",
    }),
  });
  expect(response.status).toBe(200);
  const { user: account } = await response.json<{ user: { id: string } }>();
  return {
    id: account.id,
    cookie: await verifiedFixtureCookie(account.id, "test-password-only"),
  };
}

describe("admin authorization", () => {
  it("requires authentication and a server-side role on every protected endpoint", async () => {
    for (const path of [
      "/api/admin/access",
      "/api/admin/overview",
      "/api/admin/users",
      "/api/admin/server-status",
      "/api/admin/analytics",
    ])
      expect((await request(path)).status).toBe(401);
    const account = await login();
    const headers = {
      cookie: account.cookie,
      origin: env.APP_URL,
      "content-type": "application/json",
    };
    expect(await (await request("/api/admin/access", { headers })).json()).toEqual({
      isAdmin: false,
    });
    for (const path of [
      "/api/admin/overview",
      "/api/admin/users?q=admin",
      "/api/admin/unknown",
      "/api/admin/server-status",
      "/api/admin/analytics",
    ])
      expect((await request(path, { headers })).status).toBe(403);
    expect((await request("/api/admin/sync", { method: "POST", headers, body: "{}" })).status).toBe(
      403,
    );
    await env.DB.prepare("INSERT INTO admin_user(user_id,created_at) VALUES (?,?)")
      .bind(account.id, Date.now())
      .run();
    const allowed = await request("/api/admin/overview", { headers });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("cache-control")).toBe("no-store");
    expect(allowed.headers.get("x-robots-tag")).toContain("noindex");
    const serverStatus = await request("/api/admin/server-status", { headers });
    expect(serverStatus.status).toBe(200);
    expect(serverStatus.headers.get("cache-control")).toBe("no-store");
    expect(serverStatus.headers.get("x-robots-tag")).toContain("noindex");
    // Admin cookies cannot publish host metrics; the reporter cannot read admin data.
    expect(
      (await request("/api/internal/server-status", { method: "POST", headers, body: "{}" }))
        .status,
    ).toBe(401);
    expect(
      (
        await request("/api/admin/server-status", {
          headers: { authorization: "Bearer monitor-secret" },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await request("/api/admin/sync", {
          method: "POST",
          headers: { ...headers, origin: "https://evil.example" },
          body: "{}",
        })
      ).status,
    ).toBe(403);
    expect(
      (await request("/api/admin/sync", { method: "POST", headers, body: '{"cursor":{}}' })).status,
    ).toBe(400);
    expect((await request("/api/admin/sync", { method: "POST", headers, body: "{}" })).status).toBe(
      200,
    );
    await env.DB.prepare("DELETE FROM admin_user WHERE user_id=?").bind(account.id).run();
    expect((await request("/api/admin/overview", { headers })).status).toBe(403);
    expect((await request("/api/admin/analytics", { headers })).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("expires a timed grant for existing sessions and removes the administrator badge", async () => {
    const account = await login();
    const headers = {
      cookie: account.cookie,
      origin: env.APP_URL,
      "content-type": "application/json",
    };
    const expires = Date.now() + 60000;
    await env.DB.prepare("INSERT INTO admin_user(user_id,created_at,expires_at) VALUES (?,?,?)")
      .bind(account.id, Date.now(), expires)
      .run();
    expect(await (await request("/api/admin/access", { headers })).json()).toEqual({
      isAdmin: true,
    });
    expect((await request("/api/admin/overview", { headers })).status).toBe(200);
    expect((await adminUsers(env, {})).items.find((item) => item.id === account.id)?.isAdmin).toBe(
      1,
    );
    const clock = vi.spyOn(Date, "now").mockReturnValue(expires - 1);
    try {
      expect(await isAdmin(env, account.id)).toBe(true);
      clock.mockReturnValue(expires);
      expect(await isAdmin(env, account.id)).toBe(false);
      expect(await (await request("/api/admin/access", { headers })).json()).toEqual({
        isAdmin: false,
      });
      for (const path of [
        "/api/admin/overview",
        "/api/admin/users",
        "/api/admin/server-status",
        "/api/admin/analytics",
      ])
        expect((await request(path, { headers })).status).toBe(403);
      expect(
        (await request("/api/admin/sync", { method: "POST", headers, body: "{}" })).status,
      ).toBe(403);
      expect(
        (await adminUsers(env, {})).items.find((item) => item.id === account.id)?.isAdmin,
      ).toBe(0);
    } finally {
      clock.mockRestore();
    }
  });
  it("preserves permanent grants and accepts a renewed expiry", async () => {
    const permanent = await user();
    const timed = await user();
    await env.DB.prepare("INSERT INTO admin_user(user_id,created_at) VALUES (?,?)")
      .bind(permanent, 1)
      .run();
    await env.DB.prepare("INSERT INTO admin_user(user_id,created_at,expires_at) VALUES (?,?,?)")
      .bind(timed, 1, Date.now() - 1)
      .run();
    expect(await isAdmin(env, permanent)).toBe(true);
    expect(await isAdmin(env, timed)).toBe(false);
    await env.DB.prepare("UPDATE admin_user SET expires_at=? WHERE user_id=?")
      .bind(Date.now() + 60000, timed)
      .run();
    expect(await isAdmin(env, timed)).toBe(true);
  });
});

describe("admin analytics", () => {
  async function headers() {
    const account = await login();
    await env.DB.prepare("INSERT INTO admin_user(user_id,created_at) VALUES (?,?)")
      .bind(account.id, Date.now())
      .run();
    return { cookie: account.cookie };
  }

  it("returns an uncached empty report for an authorized administrator", async () => {
    const response = await request("/api/admin/analytics", { headers: await headers() });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    const data = await response.json<AdminAnalytics>();
    expect(data.traffic.range.days).toBe(7);
    expect(data.traffic.totals).toEqual({ pv: 0, visitorDays: 0, sessions: 0, pagesPerSession: 0 });
    expect(data.conversions).toEqual({
      total: 0,
      unattributed: 0,
      sessions: 0,
      rate: 0,
      rows: [],
      sourceRows: [],
    });
  });

  it("validates the range instead of silently accepting invalid or unbounded queries", async () => {
    const auth = await headers();
    for (const days of ["", "0", "-1", "91", "1.5", "NaN", "Infinity", "7 OR 1=1", "7days"]) {
      const response = await request(`/api/admin/analytics?${new URLSearchParams({ days })}`, {
        headers: auth,
      });
      expect(response.status, days).toBe(400);
      expect(await response.json()).toMatchObject({ error: "invalid_analytics_range" });
    }
    for (const days of [1, 7, 30, 90]) {
      const response = await request(`/api/admin/analytics?days=${days}`, { headers: auth });
      expect(response.status).toBe(200);
      expect((await response.json<AdminAnalytics>()).traffic.range.days).toBe(days);
    }
  });

  it("serves real PV, daily visitors, source priority and deduplicated conversions through the route", async () => {
    const auth = await headers();
    const now = Date.now();
    const visit = (
      sessionId: string,
      pathname: string,
      ip: string,
      referrer = "",
      utmSource = "",
      at = now,
    ) =>
      recordPageView(env, {
        payload: {
          eventId: crypto.randomUUID(),
          sessionId,
          pathname,
          referrer,
          utmSource,
          utmMedium: "",
          utmCampaign: "",
        },
        ip,
        userAgent: "Mozilla/5.0",
        country: "CN",
        now: at,
      });
    const signup = (sessionId: string) =>
      recordSignupConversion(env, {
        payload: { eventId: crypto.randomUUID(), sessionId },
        userAgent: "Mozilla/5.0",
        now,
      });
    await visit(
      "session-google",
      "/pricing",
      "203.0.113.1",
      "https://www.google.com",
      "",
      now - 86_400_000,
    );
    await visit("session-google", "/pricing", "203.0.113.1", "https://www.google.com");
    await visit("session-google", "/register", "203.0.113.1", "https://www.google.com");
    await visit(
      "session-newsletter",
      "/docs",
      "203.0.113.2",
      "https://www.google.com",
      "Newsletter",
    );
    await visit("session-direct", "/", "203.0.113.1");
    await visit("session-old", "/old", "203.0.113.3", "", "", now - 100 * 86_400_000);
    await signup("session-google");
    await signup("session-google");
    await signup("session-orphan");
    const today = await (
      await request("/api/admin/analytics?days=1", { headers: auth })
    ).json<AdminAnalytics>();
    expect(today.traffic.totals).toEqual({
      pv: 4,
      visitorDays: 2,
      sessions: 3,
      pagesPerSession: 1.33,
    });
    expect(today.traffic.daily).toHaveLength(1);
    expect(today.traffic.sources).toEqual([
      { label: "google.com", pv: 2, visitorDays: 1 },
      { label: "（直接访问）", pv: 1, visitorDays: 1 },
      { label: "utm:newsletter", pv: 1, visitorDays: 1 },
    ]);
    expect(today.conversions).toMatchObject({ total: 2, unattributed: 1, sessions: 4, rate: 0.5 });
    expect(today.conversions.rows).toContainEqual({
      label: "/pricing",
      sessions: 1,
      signups: 1,
      rate: 1,
    });
    // 同一份归因驱动来源×落地页：UTM 会话不会同时算到 google.com 名下，
    // 未识别来源保持空串而不是被写成「直接访问」。
    expect(today.conversions.sourceRows).toEqual([
      { source: "google.com", landingPath: "/pricing", sessions: 1, signups: 1, rate: 1 },
      { source: "", landingPath: "/", sessions: 1, signups: 0, rate: 0 },
      { source: "utm:newsletter", landingPath: "/docs", sessions: 1, signups: 0, rate: 0 },
    ]);
    const week = await (
      await request("/api/admin/analytics?days=7", { headers: auth })
    ).json<AdminAnalytics>();
    expect(week.traffic.totals).toMatchObject({ pv: 5, visitorDays: 3, sessions: 3 });
    expect(week.traffic.daily).toHaveLength(2);
    expect(week.conversions).toEqual(today.conversions);
    for (const privateValue of [
      "203.0.113",
      "session-google",
      "visitor_hash",
      "session_id",
      "event_id",
    ])
      expect(JSON.stringify(week)).not.toContain(privateValue);
  });

  it("reports a storage failure as an error instead of plausible zero statistics", async () => {
    const auth = await headers();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    await env.DB.exec("ALTER TABLE signup_attributions RENAME TO unavailable_signup_attributions");
    try {
      const response = await request("/api/admin/analytics", { headers: auth });
      expect(response.status).toBe(500);
      expect(await response.json()).toMatchObject({ error: "internal_error" });
    } finally {
      await env.DB.exec(
        "ALTER TABLE unavailable_signup_attributions RENAME TO signup_attributions",
      );
      logged.mockRestore();
    }
  });
});

describe("admin membership gifts", () => {
  async function setup() {
    const admin = await login();
    await env.DB.prepare("INSERT INTO admin_user(user_id,created_at) VALUES (?,?)")
      .bind(admin.id, Date.now())
      .run();
    const target = await user();
    const headers = {
      cookie: admin.cookie,
      origin: env.APP_URL,
      "content-type": "application/json",
    };
    const gift = (body: unknown, recipient = target, extra: Record<string, string> = {}) =>
      request(`/api/admin/users/${recipient}/gift-plus`, {
        method: "POST",
        headers: { ...headers, ...extra },
        body: JSON.stringify(body),
      });
    return { admin, target, headers, gift, account: env.ACCOUNTS.getByName(target) };
  }
  it("requires a current admin role and same-origin session, including for Plus users", async () => {
    const { admin, target, headers, gift, account } = await setup();
    const input = { id: crypto.randomUUID(), reason: "Test" };
    expect(
      (
        await request(`/api/admin/users/${target}/gift-plus`, {
          method: "POST",
          headers: { origin: env.APP_URL },
          body: JSON.stringify(input),
        })
      ).status,
    ).toBe(401);
    expect((await gift(input, target, { origin: "https://evil.example" })).status).toBe(403);
    expect((await gift(input, target, { origin: "" })).status).toBe(403);
    await env.ACCOUNTS.getByName(admin.id).applyPayment({
      id: "test-paid",
      kind: "membership",
      months: 1,
    });
    await env.DB.prepare("DELETE FROM admin_user WHERE user_id=?").bind(admin.id).run();
    expect((await gift(input)).status).toBe(403);
    expect((await request(`/api/admin/users/${target}/membership`, { headers })).status).toBe(403);
    expect((await account.adminMembership()).gifts).toHaveLength(0);
    expect(JSON.parse(await account.api("adminGiftPlus", input)).ok).toBe(false);
  });
  it("grants exactly one calendar month, tops up today's allowance once and leaves revenue unchanged", async () => {
    const { admin, target, headers, gift, account } = await setup();
    const other = env.ACCOUNTS.getByName(await user());
    const free = await account.snapshot();
    const input = { id: crypto.randomUUID(), reason: " 注册问题补偿 " };
    const before = Date.now();
    const first = await gift(input);
    expect(first.status).toBe(200);
    const receipt = await first.json<AdminGiftResult>();
    expect(receipt.gift).toMatchObject({
      id: input.id,
      actorId: admin.id,
      reason: "注册问题补偿",
      previousPlanUntil: 0,
    });
    expect(receipt.planUntil).toBeGreaterThanOrEqual(extendMembership(before, 1));
    expect(receipt.planUntil).toBeLessThanOrEqual(extendMembership(Date.now(), 1));
    const plus = await account.snapshot();
    expect(plus.plan).toBe("plus");
    expect(plus.wallet.dailyGrant).toBe(1000);
    expect(plus.wallet.balance - free.wallet.balance).toBe(1000 - free.wallet.dailyGrant);
    const retry = await gift(input);
    expect(await retry.json()).toEqual(receipt);
    expect((await account.snapshot()).wallet).toEqual(plus.wallet);
    const membership = await request(`/api/admin/users/${target}/membership`, { headers });
    expect(await membership.json<AdminMembership>()).toEqual({
      planUntil: receipt.planUntil,
      gifts: [receipt.gift],
    });
    expect((await adminUsers(env, { q: target })).items[0].planUntil).toBe(receipt.planUntil);
    const summary = (await adminOverview(env)).summary;
    expect(summary).toMatchObject({ plus: 1, revenue: 0, paidOrders: 0, payingUsers: 0 });
    expect((await other.adminMembership()).planUntil).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects invalid data, missing recipients and conflicting retries without granting time", async () => {
    const { target, gift, account } = await setup();
    for (const input of [
      null,
      {},
      { id: "invalid" },
      { id: crypto.randomUUID(), months: 12 },
      { id: crypto.randomUUID(), reason: "x".repeat(201) },
      { id: crypto.randomUUID(), actorId: "forged" },
    ])
      expect((await gift(input)).status).toBe(400);
    expect((await gift({ id: crypto.randomUUID() }, "missing-user")).status).toBe(404);
    expect((await account.adminMembership()).gifts).toHaveLength(0);
    const id = crypto.randomUUID();
    expect((await gift({ id, reason: "original" })).status).toBe(200);
    const previous = await account.adminMembership();
    expect((await gift({ id, reason: "changed" }, target)).status).toBe(409);
    expect(await account.adminMembership()).toEqual(previous);
  });
  it("serializes concurrent gifts and payments, deduplicates repeated submissions, and handles month end", async () => {
    const { admin, account } = await setup();
    const previous = Date.parse("2028-01-31T02:00:00Z");
    await runInDurableObject(account, (_, state) => {
      state.storage.sql.exec(
        "INSERT INTO settings VALUES ('planUntil',?)",
        JSON.stringify(previous),
      );
    });
    const input = { id: crypto.randomUUID(), reason: "Concurrent gift" };
    const responses = await Promise.all(
      Array.from({ length: 3 }, () => account.adminGiftPlus(admin.id, input)),
    );
    expect(responses[0]).toMatchObject({ ok: true, planUntil: Date.parse("2028-02-29T02:00:00Z") });
    expect(responses[1]).toEqual(responses[0]);
    expect(responses[2]).toEqual(responses[0]);
    const until = extendMembership(previous, 1);
    await Promise.all([
      account.adminGiftPlus(admin.id, { id: crypto.randomUUID() }),
      account.applyPayment({ id: "concurrent-paid", kind: "membership", months: 1 }),
    ]);
    expect((await account.adminMembership()).planUntil).toBe(
      extendMembership(extendMembership(until, 1), 1),
    );
    expect((await account.adminMembership()).gifts).toHaveLength(2);
  });
  it("starts expired membership from now and atomically rolls back if the audit write fails", async () => {
    const { admin, account } = await setup();
    await runInDurableObject(account, (_, state) => {
      state.storage.sql.exec("INSERT INTO settings VALUES ('planUntil',1)");
      state.storage.sql.exec(
        "CREATE TRIGGER gift_fail BEFORE INSERT ON membership_gifts BEGIN SELECT RAISE(ABORT, 'test audit failure'); END",
      );
    });
    const before = await account.snapshot();
    const input = { id: crypto.randomUUID(), reason: "Atomic gift" };
    await runInDurableObject(account, async (instance) => {
      await expect(instance.adminGiftPlus(admin.id, input)).rejects.toThrow("test audit failure");
    });
    expect((await account.snapshot()).wallet).toEqual(before.wallet);
    expect(await account.adminMembership()).toEqual({ planUntil: 1, gifts: [] });
    await runInDurableObject(account, (_, state) => {
      state.storage.sql.exec("DROP TRIGGER gift_fail");
    });
    const start = Date.now();
    await account.adminGiftPlus(admin.id, input);
    expect((await account.adminMembership()).planUntil).toBeGreaterThanOrEqual(
      extendMembership(start, 1),
    );
    await runInDurableObject(account, (_, state) => {
      expect(() => state.storage.sql.exec("DELETE FROM membership_gifts")).toThrow(
        "immutable membership gift",
      );
    });
  });
});

describe("admin aggregates", () => {
  it("separates failed attempts from settled usage and active users, preserving unknown legacy snapshots", async () => {
    const now = Date.now();
    const day = dayWindow(now).day;
    const failed = await user("failed-only");
    await saveAdminStats(
      env,
      failed,
      blankStats({
        sampledAt: now,
        failedRequests: 3,
        lastFailureAt: now,
        lastFailureCode: "kimiseek_insufficient_balance",
        lastFailureStatus: 402,
        daily: [{ day, requests: 0, failedRequests: 3, tokens: 0, credits: 0 }],
      }),
    );
    const legacy = await user("old-snapshot");
    await env.DB.prepare("INSERT INTO admin_account_stats VALUES (?,?,?)")
      .bind(legacy, now, JSON.stringify({ requests: 0, credits: 0, daily: [] }))
      .run();
    const summary = await adminOverview(env, now);
    expect(summary.summary).toMatchObject({
      requests: 0,
      failedRequests: 3,
      tokens: 0,
      credits: 0,
    });
    expect(summary.daily.at(-1)).toMatchObject({ activeUsers: 0, failedRequests: 3, requests: 0 });
    const list = await adminUsers(env, {});
    expect(list.items.find((u) => u.id === failed)).toMatchObject({
      failedRequests: 3,
      lastFailureAt: now,
      lastFailureCode: "kimiseek_insufficient_balance",
      lastFailureStatus: 402,
      requests: 0,
      credits: 0,
      lastActiveAt: null,
    });
    expect(list.items.find((u) => u.id === legacy)?.failedRequests).toBeNull();
  });

  it("uses Beijing days, ignores unpaid/other currencies, separates test payments, and counts distinct active users", async () => {
    const now = Date.parse("2026-10-10T01:00:00Z");
    const beforeMidnight = Date.parse("2026-10-09T15:59:59Z");
    const afterMidnight = beforeMidnight + 1000;
    const a = await user("a", "a@example.test", afterMidnight / 1000);
    const b = await user("b", "b@example.test", beforeMidnight);
    expect((await adminUsers(env, {})).items.map((item) => item.id)).toEqual([a, b]);
    await saveAdminStats(
      env,
      a,
      blankStats({
        sampledAt: now,
        planUntil: now + 1000,
        credits: 1.234,
        requests: 2,
        tokens: 300,
        daily: [{ day: "2026-10-10", requests: 2, failedRequests: 0, tokens: 300, credits: 1.234 }],
        pluginUsage: [
          {
            pluginId: "wechatai/llm-chat",
            day: "2026-10-10",
            requests: 2,
            tokens: 300,
            credits: 1.234,
          },
        ],
      }),
    );
    await saveAdminStats(
      env,
      b,
      blankStats({
        sampledAt: now,
        planUntil: now - 1,
        requests: 1,
        tokens: 100,
        credits: 0.2,
        daily: [{ day: "2026-10-10", requests: 1, failedRequests: 0, tokens: 100, credits: 0.2 }],
        pluginUsage: [
          {
            pluginId: "wechatai/llm-chat",
            day: "2026-10-10",
            requests: 1,
            tokens: 100,
            credits: 0.2,
          },
        ],
      }),
    );
    await order("live", a, 990, "live", "paid", "plus", afterMidnight);
    await order("test", a, 8800, "test", "paid", "plus", afterMidnight);
    await order("credits", b, 2900, "live", "paid", "credits", beforeMidnight);
    await order("pending", a, 5900, "live", "open", "credits", afterMidnight);
    await order("foreign", a, 990, "live", "paid", "plus", afterMidnight, "usd");
    const live = { ...env, STRIPE_SECRET_KEY: "sk_live_test_fixture" };
    const result = await adminOverview(live, now);
    expect(result.summary).toMatchObject({
      users: 2,
      plus: 1,
      requests: 3,
      revenue: 38.9,
      paidOrders: 2,
      payingUsers: 2,
      membershipRevenue: 9.9,
      creditsRevenue: 29,
    });
    expect(result.summary.credits).toBeCloseTo(1.434);
    expect(result.daily).toHaveLength(30);
    expect(result.daily.at(-1)).toMatchObject({
      day: "2026-10-10",
      newUsers: 1,
      activeUsers: 2,
      requests: 3,
      tokens: 400,
      revenue: 9.9,
    });
    expect(result.daily.at(-2)).toMatchObject({ newUsers: 1, revenue: 29 });
    expect(result.daily[0]).toMatchObject({ requests: 0, revenue: 0, activeUsers: 0 });
    expect(result.plugins[0]).toMatchObject({
      pluginId: "wechatai/llm-chat",
      requests: 3,
      users: 2,
    });
    expect((await adminOverview(env, now)).summary.revenue).toBe(88);
  });
  it("keeps all-time payments independent of daily bounds and snapshot coverage", async () => {
    const now = Date.parse("2026-10-10T01:00:00Z");
    const start = dayWindow(now).start - 29 * 86400000;
    const id = await user();
    await order("before-window", id, 101, "test", "paid", "plus", start - 1);
    await order("at-start", id, 102, "test", "paid", "credits", start);
    await order("fallback", id, 103, "test", "paid", "credits", now);
    await env.DB.prepare("UPDATE billing_order SET paid_at=NULL WHERE id='fallback'").run();
    await order("after-now", id, 104, "test", "paid", "plus", now + 1);

    const result = await adminOverview(env, now);
    expect(result.coverage).toEqual({ synced: 0, oldest: null, newest: null });
    expect(result.summary).toMatchObject({
      revenue: 4.1,
      paidOrders: 4,
      payingUsers: 1,
      membershipRevenue: 2.05,
      creditsRevenue: 2.05,
    });
    expect(result.daily).toHaveLength(30);
    expect(result.daily[0]).toMatchObject({ revenue: 1.02, paidOrders: 1 });
    expect(result.daily.at(-1)).toMatchObject({ revenue: 1.03, paidOrders: 1 });
    expect(result.daily.reduce((count, day) => count + day.paidOrders, 0)).toBe(2);
  });
  it("does not let a delayed sync overwrite a newer sample, and reports coverage", async () => {
    const id = await user();
    await user();
    await saveAdminStats(env, id, blankStats({ sampledAt: 200, requests: 2 }));
    await saveAdminStats(env, id, blankStats({ sampledAt: 100, requests: 1 }));
    const result = await adminOverview(env);
    expect(result.coverage).toEqual({ synced: 1, oldest: 200, newest: 200 });
    expect(result.summary).toMatchObject({ users: 2, requests: 2 });
  });
  it("paginates and escapes literal searches; unknown membership remains unknown", async () => {
    for (let i = 0; i < 23; i++) await user(`list-${String(i).padStart(2, "0")}`);
    const special = await user("special", "under_score%@example.test");
    await saveAdminStats(env, special, blankStats({ planUntil: Date.now() + 60000 }));
    const first = await adminUsers(env, {});
    expect(first.items).toHaveLength(20);
    const last = await adminUsers(env, { page: "999999" });
    expect(last).toMatchObject({ total: 24, page: 2, totalPages: 2 });
    expect(last.items).toHaveLength(4);
    expect(new Set([...first.items, ...last.items].map((u) => u.id)).size).toBe(24);
    expect((await adminUsers(env, { q: "_%" })).total).toBe(0);
    expect((await adminUsers(env, { q: "score%" })).items[0].id).toBe(special);
    expect((await adminUsers(env, { q: "' OR 1=1 --" })).total).toBe(0);
    expect((await adminUsers(env, { plan: "plus" })).total).toBe(1);
    expect((await adminUsers(env, { plan: "free" })).total).toBe(0);
    expect(first.items.find((u) => u.id !== special)?.syncedAt).toBeNull();
  });
  it("counts Pro once and resumes Plus at the Pro deadline without another sync", async () => {
    const id = await user();
    const account = env.ACCOUNTS.getByName(id);
    await account.applyPayment({ id: "plus", kind: "membership", months: 1 });
    await account.applyPayment({ id: "annual", kind: "pro", months: 12 });
    await account.applyPayment({ id: "renewal", kind: "pro", months: 1 });
    const { planUntil: proUntil, accessUntil } = await account.snapshot();
    expect(accessUntil).toBeGreaterThan(proUntil);
    expect(await syncAdminStats(env, null, syncGrant)).toMatchObject({ processed: 1, failed: 0 });
    const members = await adminUsers(env, { plan: "pro" });
    expect(members.items).toMatchObject([{ id, proUntil, planUntil: accessUntil }]);
    expect((await adminUsers(env, { plan: "plus" })).total).toBe(0);
    expect((await adminUsers(env, { plan: "free" })).total).toBe(0);
    expect((await adminOverview(env, proUntil - 1)).summary).toMatchObject({ pro: 1, plus: 0 });
    expect((await adminOverview(env, proUntil)).summary).toMatchObject({ pro: 0, plus: 1 });
    expect((await adminOverview(env, accessUntil)).summary).toMatchObject({ pro: 0, plus: 0 });
    await runInDurableObject(account, (_, state) => state.storage.deleteAlarm());
  });
  it("bounds sync batches and continues with a cursor", async () => {
    for (let i = 0; i < 11; i++) await user(`sync-${i.toString().padStart(2, "0")}`);
    const first = await syncAdminStats(env, null, syncGrant);
    expect(first).toMatchObject({ processed: 10, failed: 0 });
    expect(first.next).not.toBeNull();
    expect((await adminOverview(env)).coverage.synced).toBe(10);
    expect(await syncAdminStats(env, first.next, syncGrant)).toEqual({
      next: null,
      processed: 1,
      failed: 0,
    });
    expect((await adminOverview(env)).coverage.synced).toBe(11);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("retains a failed account's old snapshot while syncing the other accounts", async () => {
    const broken = await user("broken");
    const good = await user("good");
    await saveAdminStats(env, broken, blankStats({ sampledAt: 1, requests: 9 }));
    await runInDurableObject(env.ACCOUNTS.getByName(broken), (_, state) => {
      state.storage.sql.exec("INSERT INTO settings VALUES ('planUntil','invalid-json')");
    });
    expect(await syncAdminStats(env, null, syncGrant)).toEqual({
      next: null,
      processed: 2,
      failed: 1,
    });
    expect((await adminOverview(env)).summary.requests).toBe(9);
    expect((await adminUsers(env, { q: good })).items[0].syncedAt).toBeGreaterThan(1);
  });
});

describe("read-only per-account statistics", () => {
  it("uses durable usage rather than chat content, classifies remote plugins, and never grants credits or touches alarms", async () => {
    const stub = env.ACCOUNTS.getByName(crypto.randomUUID());
    const now = Date.now();
    const today = dayWindow(now).day;
    await runInDurableObject(stub, (_, state) => {
      const sql = state.storage.sql;
      sql.exec(
        "INSERT INTO usage VALUES ('normal',?,100,1250),('claw:remote',?,200,750)",
        now,
        now,
      );
      sql.exec(
        "INSERT INTO platform_metering VALUES ('normal','wechatai/llm-chat','1','', '{}',?)",
        now,
      );
      sql.exec(
        "INSERT INTO plugins VALUES ('agent',?)",
        JSON.stringify({
          pluginId: "wechatai/hermes",
          encryptedKey: "never-expose-key",
          name: "private-plugin-name",
        }),
      );
      sql.exec(
        "INSERT INTO claw_events (id,pluginId,receipt,createdAt) VALUES ('remote','agent','{}',?)",
        now,
      );
      sql.exec(
        "INSERT INTO messages(sessionId,role,content,createdAt) VALUES ('s','user','private conversation',?)",
        now,
      );
      sql.exec(
        "INSERT INTO settings VALUES ('connection',?)",
        JSON.stringify({ status: "connected", encryptedCredentials: "secret-token" }),
      );
    });
    const before = await runInDurableObject(stub, async (_, state) => ({
      alarm: await state.storage.getAlarm(),
      ledger: state.storage.sql.exec("SELECT * FROM credit_ledger").toArray(),
      settings: state.storage.sql.exec("SELECT * FROM settings").toArray(),
    }));
    const stats = await stub.adminStats();
    expect(stats).toMatchObject({ requests: 2, tokens: 300, credits: 2, links: 1, connected: 1 });
    expect(stats.daily).toEqual([
      { day: today, requests: 2, failedRequests: 0, tokens: 300, credits: 2 },
    ]);
    expect(stats.pluginUsage.find((p) => p.pluginId === "wechatai/hermes")).toMatchObject({
      requests: 1,
      credits: 0.75,
    });
    expect(JSON.stringify(stats)).not.toMatch(/private|secret|encrypted|content|apiKey/);
    await runInDurableObject(stub, async (_, state) => {
      expect(await state.storage.getAlarm()).toBe(before.alarm);
      expect(state.storage.sql.exec("SELECT * FROM credit_ledger").toArray()).toEqual(
        before.ledger,
      );
      expect(state.storage.sql.exec("SELECT * FROM settings").toArray()).toEqual(before.settings);
      state.storage.sql.exec("DELETE FROM messages");
      expect(readAdminAccountStats(state.storage.sql).requests).toBe(2);
    });
  });
});
