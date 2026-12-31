import { expect, test, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { DASHBOARD_PATH, LOCALE_DEFINITIONS, localizedPath } from "../../src/shared/i18n";
import { dashboardCopy } from "../../src/shared/i18n/dashboard";
import type { Snapshot } from "../../src/shared/types";
import { WORKSPACE_ACCOUNT_CHANGED, WORKSPACE_USER_HEADER } from "../../src/shared/auth";
import { createFakeApi } from "../support/fake-api";

const origin = "http://dashboard-i18n.test";
const assets = new URL("../../dist/client/", import.meta.url);
const locales = ["en", "ja", "ko", "es", "pt"] as const;
const chineseUi =
  /微伴|工作台|新手引导|选择用途|准备服务|连接微信|添加渠道|微信待连接|新的对话|我的微信|已删除插件/;

test.beforeEach(async ({ context }) => {
  const snapshot = await createFakeApi()<Snapshot>("/dashboard");
  Object.assign(snapshot, {
    channels: [],
    assistants: [],
    connections: [],
    currentSession: null,
    plugins: [],
    plan: "free",
    planUntil: Date.now() - 24 * 60 * 60 * 1000,
    stats: { sessions: 0, messages: 0, tokens: 0 },
    onboardingDismissedAt: 0,
  });
  snapshot.connection = { status: "disconnected" };
  snapshot.wallet.dailyGrant = 0;
  snapshot.wallet.resetsAt = null;
  snapshot.cloudAgent.ready = true;
  await context.route("**/*", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/api/dashboard") return route.fulfill({ json: snapshot });
    if (pathname === "/api/auth/get-session") {
      return route.fulfill({
        json: {
          user: { id: "fixture", name: "Alex", email: "alex@example.test" },
          session: { id: "session", userId: "fixture", token: "fixture" },
        },
      });
    }
    if (pathname === "/api/notices") {
      return route.fulfill({ json: { unread: 0, items: [], important: null } });
    }
    if (pathname === "/api/admin/access") return route.fulfill({ json: { isAdmin: false } });
    if (pathname === "/api/onboarding/dismiss") {
      snapshot.onboardingDismissedAt = Date.now();
      return route.fulfill({ json: { ok: true } });
    }
    if (pathname.startsWith("/api/analytics/")) return route.fulfill({ status: 204 });
    const file = pathname.slice(1) + (extname(pathname) ? "" : ".html");
    try {
      const body = await readFile(new URL(file, assets));
      const contentType =
        {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".png": "image/png",
          ".svg": "image/svg+xml",
        }[extname(file)] ?? "application/octet-stream";
      return route.fulfill({ body, contentType });
    } catch {
      return route.fulfill({ status: 404 });
    }
  });
});

test("holds separate workspace accounts when a snapshot arrives before the session refresh", async ({
  context,
  page,
}) => {
  const snapshot = await createFakeApi()<Snapshot>("/dashboard");
  snapshot.onboardingDismissedAt = 1;
  snapshot.connections = [];
  const beaSnapshot = {
    ...snapshot,
    activation: { firstModelTestAt: null, firstWechatConnectedAt: 1, firstWechatReplyAt: 2 },
    firstReplyNoticePending: true,
  };
  const alex = { id: "a", name: "Alex", email: "alex@example.test" };
  const bea = { id: "b", name: "Bea", email: "bea@example.test" };
  let user: typeof alex | null = alex;
  const session = () => user && {
    user, session: { id: user.id, userId: user.id, token: user.id },
  };
  let holdSession = false;
  let pendingSession: Route | undefined;
  await context.route("**/api/auth/get-session*", (route) => {
    if (holdSession && route.request().frame().page() === page) {
      pendingSession = route;
      return;
    }
    return route.fulfill({ json: session() });
  });
  await context.route("**/api/auth/sign-out", (route) => {
    user = null;
    return route.fulfill({ json: { success: true } });
  });
  await context.route("**/api/auth/sign-in/email", (route) => {
    expect(route.request().postDataJSON().email).toBe(bea.email);
    user = bea;
    return route.fulfill({ json: { token: bea.id, user } });
  });
  let staleReads = 0;
  let pendingSnapshot: Route | undefined;
  await context.route("**/api/dashboard", (route) => {
    if (!user) return route.fulfill({ status: 401, json: { error: "unauthorized" } });
    if (route.request().headers()[WORKSPACE_USER_HEADER] !== user.id) {
      staleReads++;
      return route.fulfill({ status: 409, json: { error: WORKSPACE_ACCOUNT_CHANGED } });
    }
    if (user === bea && route.request().frame().page() === page) {
      pendingSnapshot = route;
      return;
    }
    return route.fulfill({ json: user === alex ? snapshot : beaSnapshot });
  });
  let claims = 0;
  await context.route("**/api/dashboard/first-reply-notice", (route) => {
    expect(route.request().headers()[WORKSPACE_USER_HEADER]).toBe(bea.id);
    claims++;
    const show = beaSnapshot.firstReplyNoticePending;
    beaSnapshot.firstReplyNoticePending = false;
    return route.fulfill({ json: { show } });
  });
  const states = page.locator(".onboarding-strip small");
  await page.clock.install();
  await page.goto(origin + "/app");
  await expect(states).toHaveText(["待完成", "待完成", "待完成"]);
  const other = await context.newPage();
  await other.goto(origin + "/app");
  await other.locator("button.user-row").click();
  holdSession = true;
  await other.getByRole("button", { name: "退出登录" }).click();
  await other.waitForURL(origin + "/");
  await other.goto(origin + "/login?returnTo=%2Fapp%2Fwechat");
  await other.locator("input[type=email]").fill(bea.email);
  await other.locator("input[type=password]").fill("fixture-password");
  await other.getByRole("button", { name: "登录工作台" }).click();
  await other.waitForURL(origin + "/app/wechat");

  await page.bringToFront();
  // Keep the auth lookup pending while the visible dashboard runs its normal polling timer.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(() => Boolean(pendingSession)).toBe(true);
  await page.clock.fastForward(31_000);
  await expect.poll(() => staleReads).toBeGreaterThan(0);
  await expect(states).toHaveCount(0);
  expect(claims).toBe(0);
  expect(beaSnapshot.firstReplyNoticePending).toBe(true);

  holdSession = false;
  await pendingSession!.fulfill({ json: session() });
  await expect.poll(() => Boolean(pendingSnapshot)).toBe(true);
  await expect(states).toHaveCount(0);
  await pendingSnapshot!.fulfill({ json: beaSnapshot });
  await expect(page.locator(".dashboard h1")).toContainText(bea.name);
  await expect(states).toHaveText(["待完成", "已完成", "已完成"]);
  await expect(page.getByRole("status").filter({ hasText: dashboardCopy["zh-CN"].dashboard.firstReplyNotice }))
    .toBeVisible();
  expect(claims).toBe(1);
});

for (const locale of locales) {
  test(`opens ${locale} dashboard and renders each setup path in that language`, async ({
    page,
  }) => {
    const { dashboard, onboarding, shell, membership } = dashboardCopy[locale];
    const response = await page.goto(origin + localizedPath(locale, DASHBOARD_PATH));
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", LOCALE_DEFINITIONS[locale].htmlLang);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    await expect(page.locator('link[rel="canonical"], link[hreflang]')).toHaveCount(0);

    const dialog = page.getByRole("dialog", { name: onboarding.title });
    await expect(dialog.getByRole("heading", { name: onboarding.purposeTitle })).toBeVisible();
    await expect(dialog.getByRole("button", { name: shell.close, exact: true })).toBeVisible();
    for (const [title, cost] of [
      [onboarding.modelTitle, onboarding.modelSetup],
      [onboarding.agentTitle, onboarding.agentCosts],
      [onboarding.cloudTitle, onboarding.cloudCosts],
      [onboarding.notificationTitle, onboarding.notificationCosts],
    ]) {
      await dialog.getByRole("button", { name: title }).click();
      await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
      await expect(dialog.getByText(cost, { exact: true })).toBeVisible();
      await expect(dialog).not.toContainText(chineseUi);
      await dialog.getByRole("button", { name: onboarding.continueWechat }).click();
      await expect(dialog.getByRole("heading", { name: onboarding.scan })).toBeVisible();
      await expect(dialog.locator("code").filter({ hasText: /^\/wx help$/ })).toBeVisible();
      await expect(dialog).not.toContainText(chineseUi);
      await dialog.getByRole("button", { name: onboarding.choosePurpose }).click();
    }
    await dialog.getByRole("button", { name: onboarding.later }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".dashboard h1")).toContainText("Alex");
    const steps = page.locator(".onboarding-strip a");
    await expect(steps).toHaveCount(3);
    const labels = [dashboard.setupModelTest, dashboard.setupWechat, dashboard.setupFirstReply];
    for (const [index, label] of labels.entries()) {
      await expect(steps.nth(index)).toContainText(label);
      await expect(steps.nth(index).locator("small")).toHaveText(dashboard.stepPending);
    }
    const ai = locale === "es" || locale === "pt" ? "IA" : "AI";
    await expect(steps.nth(2)).toContainText(ai);
    expect(dashboard.firstReplyNotice).toContain(ai);
    await expect(page.getByRole("heading", { name: dashboard.firstSessionTitle })).toBeVisible();
    await expect(page.getByRole("status", { name: membership.label })).toBeVisible();
    await expect(page.locator(".topbar .site-language button")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(chineseUi);
    if (locale !== "ja") await expect(page.locator("body")).not.toContainText(/\p{Script=Han}/u);
  });
}

test("keeps completed steps on a mobile dashboard after showing the first reply once", async ({ page }) => {
  const snapshot = await createFakeApi()<Snapshot>("/dashboard");
  snapshot.plan = "free";
  snapshot.onboardingDismissedAt = 1;
  snapshot.activation = { firstModelTestAt: null, firstWechatConnectedAt: 1, firstWechatReplyAt: 2 };
  snapshot.firstReplyNoticePending = true;
  await page.route("**/api/dashboard", (route) => route.fulfill({ json: snapshot }));
  await page.route("**/api/dashboard/first-reply-notice", (route) => {
    const show = snapshot.firstReplyNoticePending;
    snapshot.firstReplyNoticePending = false;
    return route.fulfill({ json: { show } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + DASHBOARD_PATH);
  const copy = dashboardCopy["zh-CN"].dashboard;
  const notice = page.getByRole("status").filter({ hasText: copy.firstReplyNotice });
  const strip = page.locator(".onboarding-strip");
  await expect(notice).toBeVisible();
  const states = [copy.stepPending, copy.stepComplete, copy.stepComplete];
  await expect(strip.locator("small")).toHaveText(states);
  await expect(notice).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "test-results/onboarding-checklist/mobile-first-reply.png" });
  await page.reload();
  await expect(strip.locator("small")).toHaveText(states);
  await expect(notice).toHaveCount(0);
});

test("switching languages keeps the open onboarding step, query, and fragment", async ({
  page,
}) => {
  const suffix = "?source=fixture#setup";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + DASHBOARD_PATH + suffix);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "接收服务通知" }).click();
  for (const locale of [...locales, "zh-CN"] as const) {
    const switcher = dialog.locator(".site-language");
    await switcher.getByRole("button").click();
    await switcher.locator(`[hreflang="${LOCALE_DEFINITIONS[locale].htmlLang}"]`).click();
    const { onboarding } = dashboardCopy[locale];
    await expect(page).toHaveURL(origin + localizedPath(locale, DASHBOARD_PATH) + suffix);
    await expect(dialog.getByRole("heading", { name: onboarding.notificationTitle })).toBeVisible();
    await expect(dialog.getByText(onboarding.notificationCosts, { exact: true })).toBeVisible();
    await expect(dialog.locator('[aria-current="step"]')).toContainText(onboarding.prepareService);
  }
  await dialog.getByRole("button", { name: "稍后设置" }).click();
  const switcher = page.locator(".topbar .site-language");
  await switcher.getByRole("button").click();
  await switcher.getByRole("menuitem", { name: "English" }).click();
  await expect(page).toHaveURL(origin + "/en/app" + suffix);
  await expect(page.getByRole("heading", { name: "Hello, Alex." })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("localizes KimiSeek errors and import results without losing recovery links or counts", async ({
  page,
}) => {
  let failure = true;
  await page.route("**/api/kimiseek/start", (route) =>
    route.fulfill({ json: { flowId: "fixture", url: "about:blank" } }),
  );
  await page.route("**/api/kimiseek/status/fixture", (route) =>
    route.fulfill({
      json: failure
        ? {
            status: "failed",
            errorCode: "EMAIL_DOMAIN_BLOCKED",
            message: "KimiSeek 暂不支持此邮箱注册",
          }
        : {
            status: "complete",
            message: "已关联 KimiSeek，导入 2 个模型",
            modelImport: { total: 4, imported: 2, existing: 1, limited: 1, invalid: 0 },
          },
    }),
  );
  await page.goto(origin + "/en/app");
  const { onboarding } = dashboardCopy.en;
  const dialog = page.getByRole("dialog", { name: onboarding.title });
  await dialog.getByRole("button", { name: onboarding.modelTitle }).click();
  await dialog.getByRole("button", { name: onboarding.linkAndRecharge }).click();
  await expect(dialog.getByRole("alert")).toContainText(onboarding.kimiseekDomain);
  await expect(dialog.getByRole("link", { name: onboarding.manualSetup })).toHaveAttribute(
    "href",
    "/en/docs/model-providers#kimiseek",
  );

  failure = false;
  await dialog.getByRole("button", { name: onboarding.linkAndRecharge }).click();
  await expect(dialog.getByRole("heading", { name: onboarding.scan })).toBeVisible();
  await expect(page.locator(".toast")).toContainText("Models imported: 2");
  await expect(page.locator(".toast")).toContainText("Already present: 1");
  await expect(page.locator(".toast")).toContainText("Skipped due to the model limit: 1");
});
