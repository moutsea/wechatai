import accountRoutes from "../migrations/0019_account_backend_routes.sql?raw";
import { sendWechat, mockManagedModels } from "./helpers/pro";
import {
  env,
  runInDurableObject,
  createExecutionContext,
  waitOnExecutionContext,
} from "cloudflare:test";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import authMigration from "../migrations/0001_auth.sql?raw";
import billingMigration from "../migrations/0002_billing.sql?raw";
import returnPathMigration from "../migrations/0023_billing_return_path.sql?raw";
import prepaidMigration from "../migrations/0004_prepaid_membership.sql?raw";
import notificationMigration from "../migrations/0006_billing_notifications.sql?raw";
import funnelMigration from "../migrations/0016_funnel_events.sql?raw";
import checkoutLocaleMigration from "../migrations/0022_billing_checkout_locale.sql?raw";
import { ANALYTICS_SESSION_HEADER } from "../src/shared/analytics";
import { pauseAnalyticsWrites } from "./helpers/analytics-write";
import { dispatchPaymentNotices } from "../src/server/billing-notifications";
import {
  webhook,
  catalog,
  checkout,
  checkoutStatus,
  portal,
  subscriptionInfo,
} from "../src/server/billing";
import { BILLING_OFFERS, extendMembership, type BillingOfferId } from "../src/shared/billing";
const testEnv = {
  ...env,
  STRIPE_SECRET_KEY: "sk_test_fake_not_live",
  STRIPE_WEBHOOK_SECRET: "whsec_test_only",
  STRIPE_PORTAL_CONFIG_ID: "bpc_test",
  ...Object.fromEntries(BILLING_OFFERS.map((o) => [o.priceEnv, `price_${o.id}`])),
};
let legacyReturnOrderId: string;
let legacySpanishOrderId: string;
beforeAll(async () => {
  await env.DB.exec(accountRoutes.replace(/^--.*$/gm, "").replace(/\n/g, " "));
  await env.DB.exec(authMigration);
  await env.DB.exec(funnelMigration.replace(/^--.*$/gm, "").replace(/\n/g, " "));
  await env.DB.batch(
    (billingMigration + "\n" + prepaidMigration + "\n" + notificationMigration)
      .split(";")
      .filter((s) => s.trim())
      .map((s) => env.DB.prepare(s)),
  );
  legacyReturnOrderId = (await seed()).id;
  await env.DB.prepare(checkoutLocaleMigration).run();
  legacySpanishOrderId = (await seed()).id;
  await env.DB.prepare("UPDATE billing_order SET checkout_locale = 'es' WHERE id = ?")
    .bind(legacySpanishOrderId)
    .run();
  await env.DB.exec(returnPathMigration.replace(/^--.*$/gm, "").replace(/\n/g, " "));
});
beforeEach(async () => {
  await env.DB.prepare("DELETE FROM funnel_events").run();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("Unexpected external request"))),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const metadata = (order: Awaited<ReturnType<typeof seed>>) => ({
  service: "wechatai",
  app: "wechatai",
  environment: "test",
  orderId: order.id,
  userId: order.userId,
  kind: order.offer.kind,
  offerId: order.offer.id,
});
async function seed(offerId: BillingOfferId = "credits_5000") {
  const userId: string = crypto.randomUUID();
  const id: string = crypto.randomUUID();
  const offer = BILLING_OFFERS.find((o) => o.id === offerId)!;
  const customer = `cus_${id}`;
  const session = `cs_${id}`;
  await env.DB.prepare(
    "INSERT INTO user (id, name, email, createdAt, updatedAt) VALUES (?, 'Tester', ?, ?, ?)",
  )
    .bind(userId, `${userId}@example.test`, Date.now(), Date.now())
    .run();
  await env.DB.prepare("INSERT INTO billing_customer VALUES (?, 'test', ?)")
    .bind(userId, customer)
    .run();
  await env.DB.prepare(
    "INSERT INTO billing_order (id, user_id, mode, offer_id, kind, price_id, amount, currency, credits, customer_id, session_id, status, created_at) VALUES (?, ?, 'test', ?, ?, ?, ?, 'cny', ?, ?, ?, 'open', ?)",
  )
    .bind(
      id,
      userId,
      offerId,
      offer.kind,
      `price_${offer.id}`,
      offer.amount,
      offer.credits,
      customer,
      session,
      Date.now(),
    )
    .run();
  return { userId, id, offer, customer, session };
}
type Order = Awaited<ReturnType<typeof seed>>;
const successEvents = async () =>
  (await env.DB.prepare("SELECT * FROM funnel_events WHERE name='checkout_success'").all()).results;
const analyticsRequest = (extra: Record<string, string> = {}) =>
  new Request("https://example.test/api/billing/checkout-status", {
    headers: {
      [ANALYTICS_SESSION_HEADER]: "billing-analytics-session",
      "cf-connecting-ip": "203.0.113.1",
      "user-agent": "Mozilla/5.0",
      ...extra,
    },
  });

async function trackedCheckoutStatus(
  userId: string,
  sessionId: string,
  request = analyticsRequest(),
) {
  const context = createExecutionContext();
  const result = await checkoutStatus(testEnv, userId, sessionId, { request, context });
  await waitOnExecutionContext(context);
  return result;
}

describe("checkout return analytics", () => {
  it("counts a real paid order once across concurrent and next-day revisits", async () => {
    const order = await seed();
    vi.mocked(fetch).mockImplementation(async (url) =>
      Response.json(String(url).includes("line_items") ? items(order) : paidSession(order)),
    );
    expect((await trackedCheckoutStatus(order.userId, order.session)).status).toBe("paid");
    const first = await successEvents();
    expect(first).toHaveLength(1);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + 86400_000);
    await Promise.all(
      Array.from({ length: 3 }, () => trackedCheckoutStatus(order.userId, order.session)),
    );
    expect(await successEvents()).toEqual(first);
    expect(JSON.stringify(first)).not.toContain(order.id);
    expect(JSON.stringify(first)).not.toContain(order.session);
    expect(JSON.stringify(first)).not.toContain(order.userId);
  });

  it("ignores unpaid and other-user orders", async () => {
    const order = await seed();
    vi.mocked(fetch).mockResolvedValue(
      Response.json({ ...paidSession(order), status: "open", payment_status: "unpaid" }),
    );
    expect((await trackedCheckoutStatus(order.userId, order.session)).status).toBe("pending");
    await expect(trackedCheckoutStatus("other-user", order.session)).rejects.toThrow("没有找到");
    expect(await successEvents()).toEqual([]);
  });

  it.each(["missing-context", "dnt", "sec-gpc", "bot"])(
    "does not record %s requests",
    async (mode) => {
      const order = await seed();
      await env.DB.prepare("UPDATE billing_order SET status='paid',paid_at=? WHERE id=?")
        .bind(Date.now(), order.id)
        .run();
      const request =
        mode === "missing-context"
          ? new Request("https://example.test")
          : analyticsRequest(mode === "bot" ? { "user-agent": "Googlebot/2.1" } : { [mode]: "1" });
      expect((await trackedCheckoutStatus(order.userId, order.session, request)).status).toBe(
        "paid",
      );
      expect(await successEvents()).toEqual([]);
    },
  );

  it("does not reinsert a historical order after analytics retention expires", async () => {
    const order = await seed();
    const now = Date.now();
    await env.DB.prepare("UPDATE billing_order SET status='paid',paid_at=? WHERE id=?")
      .bind(now, order.id)
      .run();
    await trackedCheckoutStatus(order.userId, order.session);
    expect(await successEvents()).toHaveLength(1);
    // Match the retention deletion while keeping this test independent of PV migrations.
    await env.DB.prepare("DELETE FROM funnel_events").run();
    vi.spyOn(Date, "now").mockReturnValue(now + 181 * 86400_000);
    await trackedCheckoutStatus(order.userId, order.session);
    expect(await successEvents()).toEqual([]);
  });

  it("keeps paid status available if analytics storage fails", async () => {
    const order = await seed();
    await env.DB.prepare("UPDATE billing_order SET status='paid',paid_at=? WHERE id=?")
      .bind(Date.now(), order.id)
      .run();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await env.DB.prepare("DROP TABLE funnel_events").run();
    try {
      expect((await trackedCheckoutStatus(order.userId, order.session)).status).toBe("paid");
      expect(log).toHaveBeenCalledWith(
        JSON.stringify({ event: "analytics.server_event_failed", name: "checkout_success" }),
      );
    } finally {
      await env.DB.exec(funnelMigration.replace(/^--.*$/gm, "").replace(/\n/g, " "));
    }
  });

  it.each([
    ["paid", "resolve"],
    ["paid", "reject"],
    ["open", "resolve"],
    ["open", "reject"],
  ])("returns %s orders while analytics hangs, then handles a late %s", async (state, outcome) => {
    const order = await seed();
    if (state === "paid") {
      await env.DB.prepare("UPDATE billing_order SET status='paid',paid_at=? WHERE id=?")
        .bind(Date.now(), order.id)
        .run();
    } else {
      vi.mocked(fetch).mockImplementation(async (url) =>
        Response.json(String(url).includes("line_items") ? items(order) : paidSession(order)),
      );
    }
    const paused = pauseAnalyticsWrites(env.DB);
    const context = createExecutionContext();
    const waitUntil = vi.spyOn(context, "waitUntil");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    let status: Awaited<ReturnType<typeof checkoutStatus>> | undefined;
    const reading = checkoutStatus(
      { ...testEnv, DB: paused.database },
      order.userId,
      order.session,
      {
        request: analyticsRequest(),
        context,
      },
    ).then((result) => {
      status = result;
    });
    let background: Promise<void> | undefined;
    try {
      await paused.started;
      await expect.poll(() => status).toEqual({ status: "paid", kind: "credits", credits: 5000 });
      expect(waitUntil).toHaveBeenCalledTimes(1);
      expect(await successEvents()).toEqual([]);
      let backgroundFinished = false;
      background = waitOnExecutionContext(context).then(() => {
        backgroundFinished = true;
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(backgroundFinished).toBe(false);
    } finally {
      paused.release(outcome === "reject" ? new Error("Delayed analytics failure") : undefined);
      await reading;
      await (background ?? waitOnExecutionContext(context));
    }
    expect(await successEvents()).toHaveLength(outcome === "resolve" ? 1 : 0);
    if (outcome === "reject")
      expect(log).toHaveBeenCalledWith(
        JSON.stringify({ event: "analytics.server_event_failed", name: "checkout_success" }),
      );
    else expect(log).not.toHaveBeenCalled();
    expect(
      await env.DB.prepare("SELECT status FROM billing_order WHERE id=?")
        .bind(order.id)
        .first("status"),
    ).toBe("paid");
  });
});
function paidSession(o: Order) {
  return {
    id: o.session,
    object: "checkout.session",
    livemode: false,
    status: "complete",
    mode: o.offer.kind === "plus" ? "subscription" : "payment",
    payment_status: "paid",
    currency: "cny",
    amount_total: Number(o.offer.amount),
    customer: o.customer,
    client_reference_id: o.id,
    payment_intent: `pi_${o.id}`,
    metadata: metadata(o),
  };
}
function subscription(o: Order, end: number) {
  return {
    id: `sub_${o.id}`,
    object: "subscription",
    livemode: false,
    metadata: metadata(o),
    customer: o.customer,
    status: "active",
    cancel_at_period_end: false,
    items: {
      data: [
        {
          quantity: 1,
          current_period_end: end,
          price: { id: `price_${o.offer.id}`, recurring: { interval: o.offer.interval } },
        },
      ],
    },
  };
}
function invoice(o: Order, end: number, id = `in_${o.id}`) {
  return {
    id,
    object: "invoice",
    livemode: false,
    status: "paid",
    customer: o.customer,
    currency: "cny",
    amount_paid: o.offer.amount,
    billing_reason: "subscription_cycle",
    parent: { subscription_details: { subscription: `sub_${o.id}`, metadata: metadata(o) } },
    lines: {
      has_more: false,
      data: [
        {
          quantity: 1,
          amount: o.offer.amount,
          pricing: { price_details: { price: `price_${o.offer.id}` } },
          period: { start: end - 1000, end },
        },
      ],
    },
  };
}
async function send(type: string, object: object, livemode = false, bindings: Env = testEnv) {
  const body = JSON.stringify({
    id: crypto.randomUUID(),
    object: "event",
    type,
    livemode,
    data: { object },
  });
  const time = Math.floor(Date.now() / 1000);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(testEnv.STRIPE_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${time}.${body}`),
  );
  return webhook(bindings, body, `t=${time},v1=${Buffer.from(signature).toString("hex")}`);
}
function items(o: Order, price = `price_${o.offer.id}`) {
  return {
    object: "list",
    has_more: false,
    data: [{ price: { id: price }, quantity: 1, amount_total: o.offer.amount }],
  };
}

describe("isolated Stripe fulfillment", () => {
  it.each([
    ["2027-01-31T10:00:00+08:00", 1, "2027-02-28T10:00:00+08:00"],
    ["2028-01-31T00:30:00+08:00", 1, "2028-02-29T00:30:00+08:00"],
    ["2028-02-29T23:00:00+08:00", 12, "2029-02-28T23:00:00+08:00"],
  ] as const)("extends calendar months with month-end clamping: %s", (from, months, to) => {
    expect(extendMembership(Date.parse(from), months)).toBe(Date.parse(to));
  });
  it.each(["plus_monthly", "plus_yearly"] as const)(
    "fulfills prepaid %s once and extends existing membership",
    async (offerId) => {
      const o = await seed(offerId);
      const months = offerId === "plus_yearly" ? 12 : 1;
      await env.DB.prepare(
        "UPDATE billing_order SET checkout_mode = 'payment', membership_months = ? WHERE id = ?",
      )
        .bind(months, o.id)
        .run();
      const account = env.ACCOUNTS.getByName(o.userId);
      const until = Date.now() + 10 * 86400000;
      await account.applyPayment({
        id: "existing",
        kind: "subscription",
        units: 0,
        expires: until,
      });
      const session = {
        ...paidSession(o),
        mode: "payment",
        metadata: { ...metadata(o), membershipMonths: "999" },
      };
      vi.mocked(fetch).mockImplementation(async (url) =>
        Response.json(String(url).includes("line_items") ? items(o) : session),
      );
      // Wallets can complete asynchronously; unpaid completion must not grant time.
      await send("checkout.session.completed", { ...session, payment_status: "unpaid" });
      expect((await account.snapshot()).planUntil).toBe(until);
      await send("checkout.session.async_payment_succeeded", session);
      await send("checkout.session.completed", session);
      expect((await checkoutStatus(testEnv, o.userId, o.session)).status).toBe("paid");
      const snap = await account.snapshot();
      expect(snap.planUntil).toBe(extendMembership(until, months));
      expect(snap.wallet.daily).toBe(1000);
      expect(snap.wallet.subscription).toBe(0);
      expect(snap.wallet.purchased).toBe(0);
      expect(snap.ledger.filter((l) => l.kind === "daily")).toHaveLength(1);
    },
  );
  it.each(["pro_monthly", "pro_yearly"] as const)(
    "fulfills %s only once, preserving Plus time and wallet purchases",
    async (offerId) => {
      const o = await seed(offerId);
      const months = offerId === "pro_yearly" ? 12 : 1;
      await env.DB.prepare(
        "UPDATE billing_order SET checkout_mode='payment',membership_months=? WHERE id=?",
      )
        .bind(months, o.id)
        .run();
      const account = env.ACCOUNTS.getByName(o.userId);
      const until = Date.now() + 10 * 86400000;
      await account.applyPayment({ id: "old", kind: "subscription", units: 0, expires: until });
      await account.applyPayment({
        id: "pack",
        kind: "purchase",
        units: 5000000,
        expires: Number.MAX_SAFE_INTEGER,
      });
      const session = { ...paidSession(o), mode: "payment" };
      vi.mocked(fetch).mockImplementation(async (url) =>
        Response.json(String(url).includes("line_items") ? items(o) : session),
      );
      await send("checkout.session.completed", { ...session, payment_status: "unpaid" });
      expect((await account.snapshot()).plan).toBe("plus");
      await send("checkout.session.async_payment_succeeded", session);
      await send("checkout.session.completed", session);
      expect(await checkoutStatus(testEnv, o.userId, o.session)).toMatchObject({
        kind: "pro",
        status: "paid",
      });
      const snap = await account.snapshot();
      expect(snap.plan).toBe("pro");
      expect(snap.wallet).toMatchObject({
        daily: 0,
        dailyGrant: 0,
        subscription: 50000,
        purchased: 5000,
        balance: 55500,
        freeRemaining: 500,
      });
      expect(snap.planUntil).toBeGreaterThan(Date.now() + months * 26 * 86400000);
      expect(snap.accessUntil! - snap.planUntil).toBeGreaterThan(9 * 86400000);
      expect(snap.ledger.filter((l) => l.kind === "subscription")).toHaveLength(1);
      await account.applyPayment({ id: "renew", kind: "pro", months: 1 });
      const renewed = await account.snapshot();
      expect(renewed.planUntil).toBe(extendMembership(snap.planUntil, 1));
      expect(renewed.wallet).toEqual(snap.wallet);
    },
  );
  it("activates a new prepaid member and serializes simultaneous renewals", async () => {
    const account = env.ACCOUNTS.getByName(crypto.randomUUID());
    const before = Date.now();
    await account.applyPayment({ id: "first", kind: "membership", months: 1 });
    const first = await account.snapshot();
    expect(first.plan).toBe("plus");
    expect(first.planUntil).toBeGreaterThanOrEqual(extendMembership(before, 1));
    expect(first.planUntil).toBeLessThanOrEqual(extendMembership(Date.now(), 1));
    await Promise.all(
      [1, 2, 1].map((id) =>
        account.applyPayment({ id: `renewal-${id}`, kind: "membership", months: 1 }),
      ),
    );
    expect((await account.snapshot()).planUntil).toBe(
      extendMembership(extendMembership(first.planUntil, 1), 1),
    );
  });
  it.each(["mode", "months", "amount", "intent"])(
    "rejects mismatched prepaid %s",
    async (field) => {
      const o = await seed("plus_monthly");
      await env.DB.prepare(
        "UPDATE billing_order SET checkout_mode = 'payment', membership_months = ? WHERE id = ?",
      )
        .bind(field === "months" ? 12 : 1, o.id)
        .run();
      const session = { ...paidSession(o), mode: field === "mode" ? "subscription" : "payment" };
      if (field === "amount") session.amount_total = 1;
      if (field === "intent") session.payment_intent = "";
      vi.mocked(fetch).mockImplementation(async () => Response.json(items(o)));
      await expect(send("checkout.session.completed", session)).rejects.toThrow("校验未通过");
      expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).plan).toBe("free");
    },
  );
  it("shows the agreed catalog but disables unconfigured billing", async () => {
    const disabledEnv = { ...env, STRIPE_SECRET_KEY: "" };
    const result = await catalog(disabledEnv);
    expect(result.offers.every((o) => !o.enabled)).toBe(true);
    expect(result.offers.map((o) => o.price)).toEqual([9.9, 88, 99, 888, 9.9, 29, 59]);
    expect(result.offers.filter((o) => o.kind === "credits").map((o) => o.credits)).toEqual([
      5000, 20000, 50000,
    ]);
  });
  it.each([false, true])(
    "replaces an unpaid old-price checkout after repricing (no session: %s)",
    async (noSession) => {
      const o = await seed("plus_monthly");
      await env.DB.prepare(
        "UPDATE billing_order SET price_id = 'price_old', amount = 1900, session_id = ?, status = ?, pending_key = ? WHERE id = ?",
      )
        .bind(
          noSession ? null : o.session,
          noSession ? "created" : "open",
          `test:${o.userId}:plus`,
          o.id,
        )
        .run();
      let expired = 0;
      let newPrice = "";
      vi.mocked(fetch).mockImplementation(async (url, init) => {
        const path = new URL(String(url)).pathname;
        if (path.includes("/prices/"))
          return Response.json({
            id: "price_plus_monthly",
            active: true,
            livemode: false,
            currency: "cny",
            unit_amount: 990,
            type: "one_time",
            metadata: { service: "wechatai", environment: "test", offerId: "plus_monthly" },
            product: {
              id: "prod_plus",
              active: true,
              metadata: { service: "wechatai", environment: "test" },
            },
          });
        if (path.includes("/customers/"))
          return Response.json({
            id: o.customer,
            metadata: { service: "wechatai", environment: "test", userId: o.userId },
          });
        if (path === "/v1/subscriptions") return Response.json({ data: [], has_more: false });
        if (path.endsWith("/expire")) {
          expired++;
          return Response.json({ id: o.session, status: "expired" });
        }
        if (path.endsWith(o.session))
          return Response.json({
            id: o.session,
            status: "open",
            url: "https://checkout.stripe.com/old-price",
          });
        if (init?.method === "POST") {
          newPrice = new URLSearchParams(String(init.body)).get("line_items[0][price]") ?? "";
          return Response.json({
            id: `cs_new_${o.id}`,
            status: "open",
            url: "https://checkout.stripe.com/new-price",
          });
        }
        throw new Error("Unexpected mock endpoint");
      });
      const result = await checkout(
        testEnv,
        { id: o.userId, email: "test@example.test" },
        "plus_monthly",
      );
      expect(result.url).toContain("new-price");
      expect(newPrice).toBe("price_plus_monthly");
      expect(expired).toBe(noSession ? 0 : 1);
      expect(
        await env.DB.prepare("SELECT status, pending_key FROM billing_order WHERE id = ?")
          .bind(o.id)
          .first(),
      ).toMatchObject({ status: "expired", pending_key: null });
      expect(
        await env.DB.prepare(
          "SELECT amount, price_id FROM billing_order WHERE user_id = ? AND pending_key IS NOT NULL",
        )
          .bind(o.userId)
          .first(),
      ).toMatchObject({ amount: 990, price_id: "price_plus_monthly" });
    },
  );
  it("fulfills a historical paid invoice using its original order price", async () => {
    const o = await seed("plus_monthly");
    await env.DB.prepare(
      "UPDATE billing_order SET price_id = 'price_old', amount = 1900 WHERE id = ?",
    )
      .bind(o.id)
      .run();
    const end = Math.floor(Date.now() / 1000) + 86400;
    const oldSub = subscription(o, end);
    oldSub.items.data[0].price.id = "price_old";
    vi.mocked(fetch).mockImplementation(async () => Response.json(oldSub));
    const oldInvoice = invoice(o, end);
    await send("invoice.paid", {
      ...oldInvoice,
      amount_paid: 1900,
      lines: {
        has_more: false,
        data: [
          {
            ...oldInvoice.lines.data[0],
            amount: 1900,
            pricing: { price_details: { price: "price_old" } },
          },
        ],
      },
    });
    expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).plan).toBe("plus");
  });
  it("rejects forged signatures", async () => {
    await expect(webhook(testEnv, "{}", "forged")).rejects.toThrow("签名无效");
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "requires canceling legacy automatic renewal before prepaid checkout (cancelled: %s)",
    async (cancelled) => {
      const o = await seed("plus_monthly");
      let created = 0;
      vi.mocked(fetch).mockImplementation(async (url, init) => {
        const path = new URL(String(url)).pathname;
        if (path.includes("/prices/"))
          return Response.json({
            id: `price_${o.offer.id}`,
            active: true,
            livemode: false,
            currency: "cny",
            unit_amount: 990,
            type: "one_time",
            metadata: { service: "wechatai", environment: "test", offerId: o.offer.id },
            product: {
              id: "prod_plus",
              active: true,
              metadata: { service: "wechatai", environment: "test" },
            },
          });
        if (path.includes("/customers/"))
          return Response.json({
            id: o.customer,
            metadata: { service: "wechatai", environment: "test", userId: o.userId },
          });
        if (path === "/v1/subscriptions")
          return Response.json({
            data: [
              {
                ...subscription(o, Math.floor(Date.now() / 1000) + 86400),
                cancel_at_period_end: cancelled,
              },
            ],
            has_more: false,
          });
        if (init?.method === "POST" && path === "/v1/checkout/sessions") {
          created++;
          return Response.json({
            id: `cs_new_${o.id}`,
            url: "https://checkout.stripe.com/new-session",
          });
        }
        throw new Error("Unexpected request");
      });
      const result = checkout(
        testEnv,
        { id: o.userId, email: "test@example.test" },
        "plus_monthly",
      );
      if (cancelled) {
        await expect(result).resolves.toHaveProperty("url");
        expect(created).toBe(1);
      } else {
        await expect(result).rejects.toThrow("先通过「管理订阅」取消自动续费");
        expect(created).toBe(0);
      }
    },
  );
  it("replaces a card-only pending credits checkout when wallets are enabled", async () => {
    const o = await seed();
    await env.DB.prepare("UPDATE billing_order SET pending_key = ? WHERE id = ?")
      .bind(`test:${o.userId}:credits_5000`, o.id)
      .run();
    let expired = false;
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      const path = new URL(String(url)).pathname;
      if (path.includes("/prices/"))
        return Response.json({
          id: `price_${o.offer.id}`,
          active: true,
          livemode: false,
          currency: "cny",
          unit_amount: 990,
          type: "one_time",
          metadata: { service: "wechatai", environment: "test", offerId: o.offer.id },
          product: {
            id: "prod_credits",
            active: true,
            metadata: { service: "wechatai", environment: "test" },
          },
        });
      if (path.includes("/customers/"))
        return Response.json({
          id: o.customer,
          metadata: { service: "wechatai", environment: "test", userId: o.userId },
        });
      if (path.endsWith("/expire")) {
        expired = true;
        return Response.json({ id: o.session, status: "expired" });
      }
      if (path.endsWith(o.session))
        return Response.json({
          id: o.session,
          mode: "payment",
          payment_method_types: ["card"],
          status: "open",
          url: "https://checkout.stripe.com/old",
        });
      if (init?.method === "POST")
        return Response.json({ id: `cs_new_${o.id}`, url: "https://checkout.stripe.com/new" });
      throw new Error("Unexpected request");
    });
    expect(
      (await checkout(testEnv, { id: o.userId, email: "test@example.test" }, "credits_5000")).url,
    ).toBe("https://checkout.stripe.com/new");
    expect(expired).toBe(true);
  });
  it.each(["kimiseek", "koinote", ""])(
    "ignores %s events before contacting Stripe or the database",
    async (service) => {
      await send("checkout.session.completed", {
        metadata: { service, type: "recharge" },
        payment_status: "paid",
      });
      await send("invoice.paid", {
        status: "paid",
        parent: { subscription_details: { metadata: { service } } },
      });
      expect(fetch).not.toHaveBeenCalled();
    },
  );
  it("ignores foreign Stripe modes and app environments", async () => {
    const o = await seed();
    await send("checkout.session.completed", paidSession(o), true);
    await send("checkout.session.completed", {
      ...paidSession(o),
      metadata: { ...metadata(o), environment: "live" },
    });
    expect(fetch).not.toHaveBeenCalled();
    expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).wallet.purchased).toBe(0);
  });
  it("fulfills a recharge exactly once across different event types and ignores client-supplied credit amounts", async () => {
    const o = await seed();
    vi.mocked(fetch).mockResolvedValue(Response.json(items(o)));
    const session = { ...paidSession(o), metadata: { ...metadata(o), credits: "99999999" } };
    await send("checkout.session.completed", session);
    vi.mocked(fetch).mockResolvedValue(Response.json(items(o)));
    await send("checkout.session.async_payment_succeeded", session);
    const snap = await env.ACCOUNTS.getByName(o.userId).snapshot();
    expect(snap.wallet.purchased).toBe(5000);
    expect(snap.ledger.filter((l) => l.kind === "purchase")).toHaveLength(1);
  });
  it.each(["amount", "currency", "customer", "user", "order", "price"])(
    "rejects mismatched %s without granting credits",
    async (field) => {
      const o = await seed();
      const session = paidSession(o);
      if (field === "amount") session.amount_total = 1;
      if (field === "currency") session.currency = "usd";
      if (field === "customer") session.customer = "cus_other";
      if (field === "user") session.metadata.userId = "other-user";
      if (field === "order") session.metadata.orderId = "other-order";
      vi.mocked(fetch).mockImplementation(async () =>
        Response.json(items(o, field === "price" ? "price_kimiseek" : undefined)),
      );
      await expect(send("checkout.session.completed", session)).rejects.toThrow("校验未通过");
      expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).wallet.purchased).toBe(0);
    },
  );
  it("does not grant unpaid, failed or expired payments", async () => {
    const o = await seed();
    await send("checkout.session.completed", { ...paidSession(o), payment_status: "unpaid" });
    await send("checkout.session.async_payment_failed", paidSession(o));
    await send("checkout.session.expired", paidSession(o));
    expect(fetch).not.toHaveBeenCalled();
    expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).wallet.purchased).toBe(0);
  });
  it.each(["plus_monthly", "plus_yearly"] as const)(
    "activates %s once, extends on renewal, and never grants a whole month of credits",
    async (offerId) => {
      const o = await seed(offerId);
      const end = Math.floor(Date.now() / 1000) + (offerId === "plus_yearly" ? 365 : 30) * 86400;
      vi.mocked(fetch).mockImplementation(async () => Response.json(subscription(o, end)));
      const paid = invoice(o, end);
      await send("invoice.paid", paid);
      await send("invoice.paid", paid);
      let snap = await env.ACCOUNTS.getByName(o.userId).snapshot();
      expect(snap.plan).toBe("plus");
      expect(snap.planUntil).toBe(end * 1000);
      expect(snap.wallet.subscription).toBe(0);
      expect(snap.wallet.daily).toBe(1000);
      await send("invoice.paid", invoice(o, end + 86400, `in_renewal_${o.id}`));
      await send("invoice.paid", paid);
      snap = await env.ACCOUNTS.getByName(o.userId).snapshot();
      expect(snap.planUntil).toBe((end + 86400) * 1000);
      expect(snap.ledger.filter((l) => l.kind === "daily")).toHaveLength(1);
    },
  );
  it("ignores failed renewals and prorations", async () => {
    const o = await seed("plus_monthly");
    const end = Math.floor(Date.now() / 1000) + 86400;
    await send("invoice.payment_failed", invoice(o, end));
    await send("invoice.paid", { ...invoice(o, end), billing_reason: "subscription_update" });
    expect(fetch).not.toHaveBeenCalled();
    expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).plan).toBe("free");
  });
  it.each(["period_end", "cancel_at"])(
    "keeps paid membership when renewal is cancelled with %s",
    async (mode) => {
      const o = await seed("plus_yearly");
      const end = Math.floor(Date.now() / 1000) + 86400;
      vi.mocked(fetch).mockImplementation(async () => Response.json(subscription(o, end)));
      await send("invoice.paid", invoice(o, end));
      vi.mocked(fetch).mockImplementation(async () =>
        Response.json({
          ...subscription(o, end),
          cancel_at_period_end: mode === "period_end",
          cancel_at: mode === "cancel_at" ? end : null,
        }),
      );
      await send("customer.subscription.updated", subscription(o, end));
      expect((await subscriptionInfo(testEnv, o.userId))?.cancelAtPeriodEnd).toBe(true);
      expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).plan).toBe("plus");
      expect(
        await env.DB.prepare("SELECT cancel_at_period_end FROM billing_subscription WHERE id = ?")
          .bind(`sub_${o.id}`)
          .first("cancel_at_period_end"),
      ).toBe(1);
    },
  );
  it("does not reveal another user's checkout status", async () => {
    const o = await seed();
    await expect(checkoutStatus(testEnv, "other-user", o.session)).rejects.toThrow("没有找到");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("recovers fulfillment from a verified Stripe session if the webhook is delayed", async () => {
    const o = await seed();
    vi.mocked(fetch).mockImplementation(async (url) =>
      Response.json(String(url).includes("line_items") ? items(o) : paidSession(o)),
    );
    expect(await checkoutStatus(testEnv, o.userId, o.session)).toEqual({
      status: "paid",
      kind: "credits",
      credits: 5000,
    });
    expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).wallet.purchased).toBe(5000);
  });
  it("activates Pro on the verified checkout return when the webhook comes later", async () => {
    const o = await seed("pro_monthly");
    await env.DB.prepare(
      "UPDATE billing_order SET checkout_mode='payment', membership_months=1 WHERE id=?",
    )
      .bind(o.id)
      .run();
    const account = env.ACCOUNTS.getByName(o.userId);
    const session = paidSession(o);
    vi.mocked(fetch).mockImplementation(async (url) =>
      Response.json(String(url).includes("line_items") ? items(o) : session),
    );
    expect(await checkoutStatus(testEnv, o.userId, o.session)).toMatchObject({
      status: "paid",
      kind: "pro",
    });
    const first = await account.snapshot();
    expect(first.plan).toBe("pro");
    expect(first.wallet.subscription).toBe(50000);
    await send("checkout.session.completed", session);
    const second = await account.snapshot();
    expect(second.planUntil).toBe(first.planUntil);
    expect(second.wallet.balance).toBe(first.wallet.balance);
  });
  it("reconciles Pro once when the account committed before the order write failed", async () => {
    const o = await seed("pro_yearly");
    await env.DB.prepare(
      "UPDATE billing_order SET checkout_mode='payment', membership_months=12 WHERE id=?",
    )
      .bind(o.id)
      .run();
    const session = paidSession(o);
    const account = env.ACCOUNTS.getByName(o.userId);
    vi.mocked(fetch).mockImplementation(async (url) =>
      Response.json(String(url).includes("line_items") ? items(o) : session),
    );
    // The account and the order live in separate databases. Fail only the second commit.
    await env.DB.prepare(
      `CREATE TRIGGER interrupt_payment BEFORE UPDATE OF status ON billing_order
       WHEN NEW.status='paid' BEGIN SELECT RAISE(ABORT, 'interrupted payment'); END`,
    ).run();
    try {
      await expect(send("checkout.session.completed", session)).rejects.toThrow(
        /interrupted payment/,
      );
    } finally {
      await env.DB.prepare("DROP TRIGGER interrupt_payment").run();
    }
    const orderStatus = () =>
      env.DB.prepare("SELECT status FROM billing_order WHERE id=?").bind(o.id).first("status");
    expect(await orderStatus()).toBe("open");
    const activated = await account.snapshot();
    expect(activated.plan).toBe("pro");
    expect(activated.wallet.subscription).toBe(50000);
    const [result] = await Promise.all([
      checkoutStatus(testEnv, o.userId, o.session),
      send("checkout.session.completed", session),
      send("checkout.session.async_payment_succeeded", session),
    ]);
    expect(result).toMatchObject({ status: "paid", kind: "pro" });
    await send("checkout.session.async_payment_failed", session);
    expect(await orderStatus()).toBe("paid");
    const recovered = await account.snapshot();
    expect(recovered.planUntil).toBe(activated.planUntil);
    expect(recovered.wallet).toEqual(activated.wallet);
    expect(recovered.ledger.filter((entry) => entry.kind === "subscription")).toHaveLength(1);
  });
  it("rejects a migrated Pro buyer before contacting Stripe", async () => {
    const o = await seed("pro_monthly");
    await env.DB.prepare("INSERT INTO account_backend_routes VALUES (?, ?, 'go', 1)")
      .bind(o.userId, "a".repeat(64))
      .run();
    await expect(
      checkout(testEnv, { id: o.userId, email: "tester@example.test" }, o.offer.id),
    ).rejects.toMatchObject({ code: "pro_unavailable" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("disables Pro checkout without private service settings", async () => {
    const order = await seed("pro_monthly");
    const unconfigured = { ...testEnv, PRO_IMAGE_MODEL: "" };
    await expect(
      checkout(unconfigured, { id: order.userId, email: "tester@example.test" }, "pro_monthly"),
    ).rejects.toThrow("尚未开放购买");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects a customer owned by another service before opening the portal", async () => {
    const o = await seed();
    vi.mocked(fetch).mockResolvedValue(
      Response.json({
        id: o.customer,
        metadata: { service: "kimiseek", environment: "test", userId: o.userId },
      }),
    );
    await expect(portal(testEnv, { id: o.userId, email: "tester@example.test" })).rejects.toThrow(
      "校验未通过",
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it.each([
    [false, "credits_5000", "zh"],
    [true, "credits_5000", "zh"],
    [false, "plus_monthly", "zh"],
    [false, "plus_yearly", "zh"],
    [false, "credits_5000", "es"],
    [false, "plus_monthly", "es"],
    [false, "plus_yearly", "es"],
    [false, "pro_monthly", "zh"],
    [false, "pro_yearly", "zh"],
  ] as const)(
    "creates and reuses checkout (abandoned: %s, offer: %s, locale: %s)",
    async (abandoned, offerId, locale) => {
      const o = await seed(offerId);
      if (o.offer.kind === "plus")
        await env.ACCOUNTS.getByName(o.userId).applyPayment({
          id: "prepaid-existing",
          kind: "membership",
          months: 1,
        });
      if (abandoned) {
        await env.DB.prepare(
          "UPDATE billing_order SET session_id = NULL, status = 'created', pending_key = ?, created_at = ? WHERE id = ?",
        )
          .bind(`test:${o.userId}:credits_5000`, Date.now() - 25 * 60 * 60 * 1000, o.id)
          .run();
      }
      let body: URLSearchParams | undefined;
      let created = 0;
      vi.mocked(fetch).mockImplementation(async (url, init) => {
        const target = String(url);
        if (target.includes("/prices/"))
          return Response.json({
            id: `price_${o.offer.id}`,
            active: true,
            livemode: false,
            currency: "cny",
            unit_amount: o.offer.amount,
            type: "one_time",
            metadata: { service: "wechatai", environment: "test", offerId: o.offer.id },
            product: {
              id: "prod_credits",
              active: true,
              metadata: { service: "wechatai", environment: "test" },
            },
          });
        if (target.includes("/subscriptions")) return Response.json({ data: [], has_more: false });
        if (target.includes("/customers/"))
          return Response.json({
            id: o.customer,
            metadata: { service: "wechatai", environment: "test", userId: o.userId },
          });
        if (init?.method === "POST") {
          body = new URLSearchParams(String(init.body));
          created++;
        }
        return Response.json({
          id: `cs_new_${o.id}`,
          mode: "payment",
          payment_method_types: ["card", "alipay", "wechat_pay"],
          status: "open",
          url: "https://checkout.stripe.com/test-session",
        });
      });
      const user = { id: o.userId, email: "tester@example.test" };
      await checkout(testEnv, user, offerId, locale);
      await checkout(testEnv, user, offerId, locale);
      expect(created).toBe(1);
      expect(body!.get("locale")).toBe(locale);
      if (locale === "es") {
        const expected =
          o.offer.kind === "credits"
            ? "Recibirás 5.000 créditos"
            : `Plus durante ${o.offer.interval === "year" ? "un año" : "un mes"}, con 1.000 créditos al día. Pago único sin renovación automática.`;
        expect(body!.get("custom_text[submit][message]")).toContain(expected);
        expect(body!.get("custom_text[submit][message]")).toContain(
          "El coste de la API del modelo se paga por separado.",
        );
      }
      expect(body!.get("mode")).toBe("payment");
      expect([0, 1, 2].map((i) => body!.get(`payment_method_types[${i}]`))).toEqual([
        "card",
        "alipay",
        "wechat_pay",
      ]);
      expect(body!.get("payment_method_options[wechat_pay][client]")).toBe("web");
      expect(body!.has("subscription_data[metadata][service]")).toBe(false);
      expect(body!.get("metadata[service]")).toBe("wechatai");
      expect(body!.get("payment_intent_data[metadata][service]")).toBe("wechatai");
      expect(body!.get("metadata[environment]")).toBe("test");
      expect(body!.get("success_url")).toContain("session_id={CHECKOUT_SESSION_ID}");
      expect(new URL(body!.get("success_url")!).searchParams.get("offer")).toBe(offerId);
      expect(new URL(body!.get("cancel_url")!).searchParams.get("offer")).toBe(offerId);
      expect(body!.get("branding_settings[display_name]")).toBe("微伴 Wechatai");
      if (o.offer.kind === "pro") {
        // Follow the order actually created by Checkout through signed callbacks and first use.
        const order = { ...o, id: body!.get("metadata[orderId]")!, session: `cs_new_${o.id}` };
        const session = paidSession(order);
        const account = env.ACCOUNTS.getByName(o.userId);
        expect((await account.snapshot()).plan).toBe("free");
        vi.mocked(fetch).mockImplementation(async (url) =>
          Response.json(String(url).includes("line_items") ? items(order) : session),
        );
        await send("checkout.session.completed", { ...session, payment_status: "unpaid" });
        expect((await account.snapshot()).plan).toBe("free");
        await send("checkout.session.async_payment_succeeded", session);
        expect((await account.snapshot()).plan).toBe("pro");
        await send("checkout.session.completed", session);
        expect(await checkoutStatus(testEnv, o.userId, order.session)).toMatchObject({
          kind: "pro",
          status: "paid",
        });
        const snap = await account.snapshot();
        expect(snap.channels).toHaveLength(0);
        expect(snap.wallet.subscription).toBe(50000);
        expect(snap.ledger.filter((entry) => entry.kind === "subscription")).toHaveLength(1);
        try {
          await account.api("wechat.create", { name: "微信" });
          const calls = mockManagedModels();
          expect(await sendWechat(account, "你好")).toBe("测试回复");
          expect(await sendWechat(account, "@画图 一朵花")).toContain("/api/assets/");
          expect(calls).toEqual(["api.costper1m.com", "image.example.com"]);
          expect((await account.snapshot()).wallet.subscription).toBe(49780);
        } finally {
          await runInDurableObject(account, async (_, state) => {
            await state.storage.deleteAlarm();
          });
        }
      }
      if (abandoned) {
        const old = await env.DB.prepare(
          "SELECT status, pending_key FROM billing_order WHERE id = ?",
        )
          .bind(o.id)
          .first();
        expect(old).toMatchObject({ status: "expired", pending_key: null });
      }
    },
  );
  it.each(["open", "created"] as const)(
    "switches a legacy %s checkout to Spanish without changing an in-flight request",
    async (status) => {
      const o = await seed();
      const pendingKey = `test:${o.userId}:credits_5000`;
      const spanishSession = `cs_es_${o.id}`;
      await env.DB.prepare(
        "UPDATE billing_order SET pending_key = ?, status = ?, session_id = ?, checkout_mode = 'payment' WHERE id = ?",
      )
        .bind(pendingKey, status, status === "open" ? o.session : null, o.id)
        .run();

      const creates: { locale: string | null; key: string | null; message: string | null }[] = [];
      let expired = 0;
      vi.mocked(fetch).mockImplementation(async (url, init) => {
        const path = new URL(String(url)).pathname;
        if (path.includes("/prices/"))
          return Response.json({
            id: "price_credits_5000",
            active: true,
            livemode: false,
            currency: "cny",
            unit_amount: o.offer.amount,
            type: "one_time",
            metadata: { service: "wechatai", environment: "test", offerId: o.offer.id },
            product: {
              id: "prod_credits",
              active: true,
              metadata: { service: "wechatai", environment: "test" },
            },
          });
        if (path.includes("/customers/"))
          return Response.json({
            id: o.customer,
            metadata: { service: "wechatai", environment: "test", userId: o.userId },
          });
        if (path.endsWith("/expire")) {
          expired++;
          expect(path).toContain(o.session);
          return Response.json({ id: o.session, status: "expired" });
        }
        let sessionId = path.split("/").at(-1);
        if (path === "/v1/checkout/sessions" && init?.method === "POST") {
          const body = new URLSearchParams(String(init.body));
          creates.push({
            locale: body.get("locale"),
            key: new Headers(init.headers).get("idempotency-key"),
            message: body.get("custom_text[submit][message]"),
          });
          sessionId = body.get("client_reference_id") === o.id ? o.session : spanishSession;
        }
        return Response.json({
          id: sessionId,
          mode: "payment",
          payment_method_types: ["card", "alipay", "wechat_pay"],
          status: "open",
          url: `https://checkout.stripe.com/${sessionId}`,
        });
      });

      const user = { id: o.userId, email: "tester@example.test" };
      if (status === "created") {
        const recovered = await checkout(testEnv, user, o.offer.id, "es");
        expect(recovered.url).toBe(`https://checkout.stripe.com/${o.session}`);
        expect(creates).toEqual([
          {
            locale: "zh",
            key: `wechatai:checkout:test:${o.id}`,
            message: "到账 5,000 credits，不随每日刷新清零。模型 API 费用另付。",
          },
        ]);
      }
      const replacement = await checkout(testEnv, user, o.offer.id, "es");
      expect(replacement.url).toBe(`https://checkout.stripe.com/${spanishSession}`);
      expect(await checkout(testEnv, user, o.offer.id, "es")).toEqual(replacement);
      expect(creates.map((request) => request.locale)).toEqual(
        status === "created" ? ["zh", "es"] : ["es"],
      );
      expect(expired).toBe(1);

      const order = await env.DB.prepare(
        "SELECT id, checkout_locale FROM billing_order WHERE pending_key = ?",
      )
        .bind(pendingKey)
        .first<{ id: string; checkout_locale: string }>();
      expect(order?.checkout_locale).toBe("es");
      expect(creates.at(-1)?.key).toBe(`wechatai:checkout:test:${order?.id}`);
      expect(order?.id).not.toBe(o.id);
    },
  );
});

describe("localized billing returns", () => {
  it("preserves an existing Spanish checkout locale when adding the return path", async () => {
    const order = await env.DB.prepare(
      "SELECT checkout_locale, return_path, amount, currency, credits FROM billing_order WHERE id = ?",
    )
      .bind(legacySpanishOrderId)
      .first();
    const offer = BILLING_OFFERS.find((item) => item.id === "credits_5000")!;
    expect(order).toEqual({
      checkout_locale: "es",
      return_path: "/app/billing",
      amount: offer.amount,
      currency: "cny",
      credits: offer.credits,
    });
  });

  it("keeps existing orders on their original return path after migration", async () => {
    const order = await env.DB.prepare("SELECT return_path FROM billing_order WHERE id = ?")
      .bind(legacyReturnOrderId)
      .first();
    expect(order).toEqual({ return_path: "/app/billing" });
  });

  it.each(["/app/billing", "/ko/app/billing"])(
    "allows the persisted billing return path %s",
    async (returnPath) => {
      const order = await seed();
      await env.DB.prepare("UPDATE billing_order SET return_path = ? WHERE id = ?")
        .bind(returnPath, order.id)
        .run();
      expect(
        await env.DB.prepare("SELECT return_path, amount, credits FROM billing_order WHERE id = ?")
          .bind(order.id)
          .first(),
      ).toEqual({
        return_path: returnPath,
        amount: order.offer.amount,
        credits: order.offer.credits,
      });
    },
  );

  it.each(["https://evil.example/billing", "/ko/app/billing?next=evil", null])(
    "rejects invalid persisted return paths %j",
    async (returnPath) => {
      const order = await seed();
      await expect(
        env.DB.prepare("UPDATE billing_order SET return_path = ? WHERE id = ?")
          .bind(returnPath, order.id)
          .run(),
      ).rejects.toThrow(/constraint failed/i);
      expect(
        await env.DB.prepare("SELECT return_path FROM billing_order WHERE id = ?")
          .bind(order.id)
          .first(),
      ).toEqual({ return_path: "/app/billing" });
    },
  );

  async function setup() {
    const order = await seed("plus_monthly");
    const requests: { key: string; body: string }[] = [];
    const sessions = new Map<
      string,
      { id: string; status: string; mode: string; payment_method_types: string[]; url: string }
    >();
    const expired: string[] = [];
    let loseResponse = false;
    let portalBody: URLSearchParams | undefined;
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      const path = new URL(String(url)).pathname;
      if (path.includes("/prices/")) {
        const offer = BILLING_OFFERS.find((item) => path.endsWith("/price_" + item.id))!;
        return Response.json({
          id: `price_${offer.id}`,
          active: true,
          livemode: false,
          currency: "cny",
          unit_amount: offer.amount,
          type: "one_time",
          metadata: { service: "wechatai", environment: "test", offerId: offer.id },
          product: {
            id: `prod_${offer.kind}`,
            active: true,
            metadata: { service: "wechatai", environment: "test" },
          },
        });
      }
      if (path.includes("/customers/"))
        return Response.json({
          id: order.customer,
          metadata: { service: "wechatai", environment: "test", userId: order.userId },
        });
      if (path === "/v1/subscriptions") return Response.json({ data: [] });
      if (path === "/v1/checkout/sessions") {
        const key = new Headers(init?.headers).get("idempotency-key")!;
        const body = String(init?.body);
        const original = requests.find((request) => request.key === key);
        if (original) expect(body).toBe(original.body);
        requests.push({ key, body });
        if (!sessions.has(key))
          sessions.set(key, {
            id: `cs_${order.id}_${sessions.size}`,
            status: "open",
            mode: "payment",
            payment_method_types: ["card", "alipay", "wechat_pay"],
            url: `https://checkout.stripe.com/localized_${sessions.size}`,
          });
        if (loseResponse) throw new TypeError("Checkout response lost");
        return Response.json(sessions.get(key));
      }
      if (path.startsWith("/v1/checkout/sessions/")) {
        const session = [...sessions.values()].find((item) => item.id === path.split("/")[4]);
        if (!session) throw new Error(`Unknown session ${path}`);
        if (path.endsWith("/line_items")) return Response.json(items(order));
        if (path.endsWith("/expire")) {
          session.status = "expired";
          expired.push(session.id);
        }
        return Response.json(session);
      }
      if (path.includes("/billing_portal/configurations/"))
        return Response.json({
          active: true,
          metadata: { service: "wechatai", environment: "test" },
        });
      if (path === "/v1/billing_portal/sessions") {
        portalBody = new URLSearchParams(String(init?.body));
        return Response.json({ url: "https://billing.stripe.com/localized" });
      }
      throw new Error(`Unexpected request ${path}`);
    });
    return {
      order,
      requests,
      sessions,
      expired,
      user: { id: order.userId, email: "tester@example.test" },
      loseResponse: (value: boolean) => {
        loseResponse = value;
      },
      portalBody: () => portalBody!,
    };
  }

  it.each([
    [undefined, "/app/billing"],
    ["/ko/app/billing", "/ko/app/billing"],
    ["https://evil.example/ko/app/billing", "/app/billing"],
    ["//evil.example/ko/app/billing", "/app/billing"],
    ["/ko/app/billing/../../../evil", "/app/billing"],
    ["/ko/app/billing?next=https://evil.example", "/app/billing"],
    [{ returnPath: "/ko/app/billing" }, "/app/billing"],
  ])("validates checkout and portal return intent %j", async (intent, expectedPath) => {
    const fixture = await setup();
    await checkout(testEnv, fixture.user, "plus_monthly", "zh", intent);
    const body = new URLSearchParams(fixture.requests[0].body);
    expect(body.get("success_url")).toBe(
      `${env.APP_URL}${expectedPath}?checkout=success&session_id={CHECKOUT_SESSION_ID}&offer=plus_monthly`,
    );
    expect(body.get("cancel_url")).toBe(
      `${env.APP_URL}${expectedPath}?checkout=cancelled&offer=plus_monthly`,
    );
    await portal(testEnv, fixture.user, intent);
    expect(fixture.portalBody().get("return_url")).toBe(`${env.APP_URL}${expectedPath}`);
  });

  it.each([
    ["plus_monthly", "pro_yearly"],
    ["pro_yearly", "plus_monthly"],
    ["pro_monthly", "pro_yearly"],
  ] as const)("recovers lost %s before switching to %s", async (first, next) => {
    const f = await setup();
    f.loseResponse(true);
    await expect(checkout(testEnv, f.user, first)).rejects.toThrow();
    f.loseResponse(false);
    const result = await checkout(testEnv, f.user, next);
    expect(result.url).toBe("https://checkout.stripe.com/localized_1");
    expect(f.sessions.size).toBe(2);
    expect(f.expired).toEqual([`cs_${f.order.id}_0`]);
    expect(f.requests.at(-2)).toEqual(f.requests[0]);
    expect(f.requests.at(-1)!.key).not.toBe(f.requests[0].key);
    expect(new URLSearchParams(f.requests.at(-1)!.body).get("line_items[0][price]")).toBe(
      "price_" + next,
    );
    expect(await checkout(testEnv, f.user, next)).toEqual(result);
    expect(f.sessions.size).toBe(2);
  });

  it("fulfills a recovered paid order without creating another checkout", async () => {
    const f = await setup();
    f.loseResponse(true);
    await expect(checkout(testEnv, f.user, "plus_monthly")).rejects.toThrow();
    f.loseResponse(false);
    const session = [...f.sessions.values()][0];
    const id = new URLSearchParams(f.requests[0].body).get("client_reference_id")!;
    Object.assign(session, paidSession({ ...f.order, id, session: session.id }), { mode: "payment" });
    await expect(checkout(testEnv, f.user, "pro_monthly")).rejects.toMatchObject({
      code: "payment_processing",
    });
    expect(f.sessions.size).toBe(1);
    expect(f.expired).toHaveLength(0);
    expect((await env.ACCOUNTS.getByName(f.user.id).snapshot()).plan).toBe("plus");
    expect(await env.DB.prepare("SELECT status, pending_key FROM billing_order WHERE id=?")
      .bind(id).first()).toEqual({ status: "paid", pending_key: null });
  });

  it("reuses Korean sessions and replaces an open session when the return language changes", async () => {
    const fixture = await setup();
    const chinese = await checkout(testEnv, fixture.user, "plus_monthly");
    const korean = await checkout(testEnv, fixture.user, "plus_monthly", "zh", "/ko/app/billing");
    expect(korean.url).not.toBe(chinese.url);
    expect(fixture.expired).toEqual([`cs_${fixture.order.id}_0`]);
    expect(await checkout(testEnv, fixture.user, "plus_monthly", "zh", "/ko/app/billing")).toEqual(
      korean,
    );
    expect(fixture.requests).toHaveLength(2);
    expect(new URLSearchParams(fixture.requests[1].body).get("cancel_url")).toContain(
      "/ko/app/billing?",
    );
  });

  it("recovers Spanish checkout parameters before switching to the Korean return path", async () => {
    const fixture = await setup();
    fixture.loseResponse(true);
    await expect(checkout(testEnv, fixture.user, "plus_monthly", "es")).rejects.toThrow();
    fixture.loseResponse(false);
    await checkout(testEnv, fixture.user, "plus_monthly", "zh", "/ko/app/billing");

    const first = new URLSearchParams(fixture.requests[0].body);
    const last = new URLSearchParams(fixture.requests.at(-1)!.body);
    expect(first.get("locale")).toBe("es");
    expect(first.get("custom_text[submit][message]")).toContain("Plus durante un mes");
    expect(first.get("cancel_url")).toContain("/app/billing?");
    expect(last.get("locale")).toBe("zh");
    expect(last.get("cancel_url")).toContain("/ko/app/billing?");
    expect(fixture.sessions.size).toBe(2);
    expect(fixture.expired).toEqual([`cs_${fixture.order.id}_0`]);
    expect(fixture.requests.at(-1)!.key).not.toBe(fixture.requests[0].key);
  });

  it.each(["/app/billing", "/ko/app/billing"])(
    "recovers a lost creation response with frozen parameters before returning to %s",
    async (returnPath) => {
      const fixture = await setup();
      fixture.loseResponse(true);
      await expect(checkout(testEnv, fixture.user, "plus_monthly")).rejects.toThrow();
      fixture.loseResponse(false);
      await checkout(testEnv, fixture.user, "plus_monthly", "zh", returnPath);
      const changed = returnPath === "/ko/app/billing";
      expect(fixture.sessions.size).toBe(changed ? 2 : 1);
      expect(fixture.expired).toEqual(changed ? [`cs_${fixture.order.id}_0`] : []);
      const body = new URLSearchParams(fixture.requests.at(-1)!.body);
      expect(body.get("cancel_url")).toContain(`${returnPath}?`);
    },
  );
});

describe("durable administrator payment notices", () => {
  const liveEnv = {
    ...testEnv,
    APP_URL: "https://wechatai.app" as const,
    STRIPE_SECRET_KEY: "sk_live_fixture_not_real",
    BILLING_NOTIFY_TOKEN: "fixture-notification-token",
  };
  async function liveOrder(offerId: BillingOfferId = "credits_5000") {
    const o = await seed(offerId);
    await env.DB.prepare(
      "UPDATE billing_order SET mode='live',checkout_mode='payment',membership_months=? WHERE id=?",
    )
      .bind(o.offer.kind === "plus" ? (o.offer.interval === "year" ? 12 : 1) : 0, o.id)
      .run();
    return o;
  }
  function session(o: Order) {
    return {
      ...paidSession(o),
      livemode: true,
      mode: "payment",
      metadata: { ...metadata(o), environment: "live" },
    };
  }
  async function notice(id: string) {
    return env.DB.prepare("SELECT * FROM billing_notification WHERE payment_id=?").bind(id).first<{
      state: string;
      data: string;
      attempts: number;
      next_at: number;
      error: string;
      delivery_id: string;
    }>();
  }
  function upstream(
    o: Order,
    receive: (init: RequestInit) => Response | Promise<Response> = () =>
      Response.json({ id: crypto.randomUUID(), status: "pending" }, { status: 202 }),
  ) {
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      const path = new URL(String(url)).pathname;
      if (path === "/api/notify") return receive(init!);
      if (path.endsWith("/line_items")) return Response.json(items(o));
      if (path.endsWith(o.session)) return Response.json(session(o));
      throw new Error(`Unexpected fixture path: ${path}`);
    });
  }
  const posts = () =>
    vi.mocked(fetch).mock.calls.filter(([url]) => new URL(String(url)).pathname === "/api/notify");

  it.each(["plus_monthly", "plus_yearly", "credits_5000"] as const)(
    "queues %s only after verified fulfillment, and deduplicates callbacks",
    async (offerId) => {
      const o = await liveOrder(offerId);
      upstream(o);
      await send("checkout.session.completed", session(o), true, liveEnv);
      expect(await notice(o.session)).toMatchObject({ state: "pending", attempts: 0 });
      expect(posts()).toHaveLength(0);
      await dispatchPaymentNotices(liveEnv, fetch);
      expect(await notice(o.session)).toMatchObject({ state: "accepted", data: "", attempts: 1 });
      const request = posts()[0][1]!;
      expect(new Headers(request.headers).get("authorization")).toBe(
        "Bearer fixture-notification-token",
      );
      expect(new Headers(request.headers).get("idempotency-key")).toBe(
        `wechatai:payment:${o.session}`,
      );
      const body = JSON.parse(String(request.body));
      expect(body.title).toBe("微伴收款成功");
      expect(body.text).toContain(`实付：¥${(o.offer.amount / 100).toFixed(2)}`);
      expect(body.text).toContain("首次付款");
      expect(body.text).toContain(o.id);
      await send("checkout.session.async_payment_succeeded", session(o), true, liveEnv);
      expect((await checkoutStatus(liveEnv, o.userId, o.session)).status).toBe("paid");
      await dispatchPaymentNotices(liveEnv, fetch);
      expect(posts()).toHaveLength(1);
    },
  );
  it("ignores unpaid, failed, foreign-business and test events; rejects mismatches", async () => {
    const o = await liveOrder();
    upstream(o);
    await send(
      "checkout.session.completed",
      { ...session(o), payment_status: "unpaid" },
      true,
      liveEnv,
    );
    await send("checkout.session.async_payment_failed", session(o), true, liveEnv);
    await send(
      "checkout.session.completed",
      { ...session(o), metadata: { ...session(o).metadata, service: "kimiseek", app: "kimiseek" } },
      true,
      liveEnv,
    );
    await send("checkout.session.completed", session(o), false, liveEnv);
    await expect(
      send("checkout.session.completed", { ...session(o), amount_total: 1 }, true, liveEnv),
    ).rejects.toThrow();
    await expect(webhook(liveEnv, "{}", "invalid")).rejects.toThrow("签名无效");
    expect(await notice(o.session)).toBeNull();
    expect(posts()).toHaveLength(0);
    const test = await seed();
    upstream(test);
    await send("checkout.session.completed", paidSession(test), false, {
      ...testEnv,
      BILLING_NOTIFY_TOKEN: "fixture",
    } as Env);
    expect(await notice(test.session)).toBeNull();
  });
  it("recovers through checkout status and retries with the same frozen content and key", async () => {
    const o = await liveOrder();
    upstream(o, () => new Response("unavailable", { status: 503 }));
    expect((await checkoutStatus(liveEnv, o.userId, o.session)).status).toBe("paid");
    await dispatchPaymentNotices(liveEnv, fetch);
    expect(await notice(o.session)).toMatchObject({
      state: "pending",
      attempts: 1,
      error: "http_503",
    });
    const original = posts()[0][1]!;
    await env.DB.prepare("UPDATE user SET name='Changed' WHERE id=?").bind(o.userId).run();
    await send("checkout.session.completed", session(o), true, liveEnv);
    await dispatchPaymentNotices(liveEnv, fetch);
    expect(posts()).toHaveLength(1); // Backoff is respected.
    await env.DB.prepare("UPDATE billing_notification SET next_at=0 WHERE payment_id=?")
      .bind(o.session)
      .run();
    upstream(o);
    await dispatchPaymentNotices(liveEnv, fetch);
    expect(await notice(o.session)).toMatchObject({ state: "accepted", attempts: 2 });
    const retried = posts()[1][1]!;
    expect(retried.body).toBe(original.body);
    expect(retried.headers).toEqual(original.headers);
    expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).wallet.purchased).toBe(
      o.offer.credits,
    );
  });
  it("leases jobs across concurrent dispatchers and recovers an interrupted delivery", async () => {
    const o = await liveOrder();
    upstream(o);
    await send("checkout.session.completed", session(o), true, liveEnv);
    await env.DB.prepare(
      "UPDATE billing_notification SET state='sending',attempts=1,next_at=? WHERE payment_id=?",
    )
      .bind(Date.now() + 60_000, o.session)
      .run();
    await dispatchPaymentNotices(liveEnv, fetch);
    expect(posts()).toHaveLength(0);
    await env.DB.prepare("UPDATE billing_notification SET next_at=0 WHERE payment_id=?")
      .bind(o.session)
      .run();
    await Promise.all([
      dispatchPaymentNotices(liveEnv, fetch),
      dispatchPaymentNotices(liveEnv, fetch),
    ]);
    expect(posts()).toHaveLength(1);
    expect(await notice(o.session)).toMatchObject({ state: "accepted", attempts: 2 });
  });
  it("expires unavailable notices after 24 hours while retaining their deduplication ids", async () => {
    const o = await liveOrder();
    upstream(o);
    await send("checkout.session.completed", session(o), true, liveEnv);
    await env.DB.prepare("UPDATE billing_notification SET created_at=? WHERE payment_id=?")
      .bind(Date.now() - 25 * 3600000, o.session)
      .run();
    await dispatchPaymentNotices(liveEnv, fetch);
    await send("checkout.session.completed", session(o), true, liveEnv);
    expect(await notice(o.session)).toMatchObject({
      state: "failed",
      data: "",
      error: "delivery_expired",
    });
    expect(posts()).toHaveLength(0);
  });
  it("supports first-payment-only scope without sending repeat purchases", async () => {
    const first = await liveOrder();
    const scoped = { ...liveEnv, BILLING_NOTIFY_SCOPE: "first_payment" };
    upstream(first);
    await send("checkout.session.completed", session(first), true, scoped);
    const next = await liveOrder();
    await env.DB.prepare("UPDATE billing_order SET user_id=? WHERE id=?")
      .bind(first.userId, next.id)
      .run();
    next.userId = first.userId;
    upstream(next);
    await send("checkout.session.completed", session(next), true, scoped);
    expect(await notice(first.session)).toMatchObject({ state: "pending" });
    expect(await notice(next.session)).toBeNull();
    expect((await checkoutStatus(scoped, next.userId, next.session)).status).toBe("paid");
  });
  it("queues each legacy subscription invoice exactly once", async () => {
    const o = await liveOrder("plus_monthly");
    await env.DB.prepare("UPDATE billing_order SET checkout_mode=NULL WHERE id=?").bind(o.id).run();
    const end = Math.floor(Date.now() / 1000) + 30 * 86400;
    const sub = { ...subscription(o, end), livemode: true, metadata: session(o).metadata };
    vi.mocked(fetch).mockImplementation(async () => Response.json(sub));
    for (const n of [1, 2, 2]) {
      const paid = invoice(o, end + n * 30 * 86400, `in_${o.id}_${n}`);
      await send(
        "invoice.paid",
        {
          ...paid,
          livemode: true,
          parent: { subscription_details: { subscription: sub.id, metadata: sub.metadata } },
        },
        true,
        liveEnv,
      );
    }
    expect(JSON.parse((await notice(`in_${o.id}_1`))!.data).firstPayment).toBe(1);
    expect(JSON.parse((await notice(`in_${o.id}_2`))!.data)).toMatchObject({
      firstPayment: 0,
      renewal: 1,
    });
    const count = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM billing_notification WHERE order_id=?",
    )
      .bind(o.id)
      .first<{ n: number }>();
    expect(count!.n).toBe(2);
  });
  it("commits notice and paid status together and safely resumes after a database failure", async () => {
    const o = await liveOrder();
    upstream(o);
    await env.DB.exec(
      "CREATE TRIGGER reject_notice BEFORE INSERT ON billing_notification BEGIN SELECT RAISE(ABORT, 'fixture_failure'); END;",
    );
    try {
      await expect(send("checkout.session.completed", session(o), true, liveEnv)).rejects.toThrow(
        "fixture_failure",
      );
      expect(await notice(o.session)).toBeNull();
      expect(
        await env.DB.prepare("SELECT status FROM billing_order WHERE id=?").bind(o.id).first(),
      ).toMatchObject({ status: "open" });
    } finally {
      await env.DB.exec("DROP TRIGGER reject_notice");
    }
    await send("checkout.session.completed", session(o), true, liveEnv);
    expect(await notice(o.session)).toMatchObject({ state: "pending" });
    expect((await env.ACCOUNTS.getByName(o.userId).snapshot()).wallet.purchased).toBe(
      o.offer.credits,
    );
  });
});
