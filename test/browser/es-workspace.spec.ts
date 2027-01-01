import { BILLING_OFFERS } from "../../src/shared/billing-offers";
import { expect, test, type Page } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";
import type { Snapshot } from "../../src/shared/types";
import type { AdminAnalytics } from "../../src/shared/analytics";
import type { RemoteAgentKind } from "../../src/shared/remote-agent";
import { createFakeApi } from "../support/fake-api";
import { emptyFunnelSummary } from "../../src/shared/funnel-report";

const origin = "https://es-workspace.test";
const assets = new URL("../../dist/client/", import.meta.url);
const sections = [
  "",
  "channels",
  "assistants",
  "plugins",
  "tasks",
  "wechat",
  "sessions",
  "billing",
  "credits",
  "invite",
  "notices",
  "admin",
];

async function fixture(
  page: Page,
  options: {
    admin?: boolean;
    sessionDelay?: number;
    authenticated?: boolean;
    userContent?: boolean;
    failure?: string;
    models?: boolean;
    ledger?: boolean;
    connectionError?: boolean;
    analytics?: AdminAnalytics;
    remotePlugin?: RemoteAgentKind;
  } = {},
) {
  const fake = createFakeApi();
  const snapshot = await fake<Snapshot>("/dashboard");
  snapshot.onboardingDismissedAt = Date.now();
  if (options.models) {
    snapshot.assistants = snapshot.assistants.map((model, i) => ({
      ...model,
      description: "",
      shortcut: `model${i}`,
      systemPrompt: "Respond clearly.",
    }));
  } else {
    snapshot.channels = [];
    snapshot.assistants = [];
  }
  snapshot.grokBotReady = true;
  if (options.models && options.userContent) snapshot.assistants[0].name = "通知";
  snapshot.connections = [];
  snapshot.connection = {
    status: "disconnected",
    ...(options.connectionError ? { error: "连接测试失败，请重试" } : {}),
  };
  snapshot.currentSession = null;
  snapshot.plugins = options.remotePlugin
    ? [
        {
          id: "saved-remote",
          pluginId: `wechatai/${options.remotePlugin}`,
          version: "1.0.0",
          name: "用户自定义配置",
          shortcut: "saved-bot",
          agentId: "main",
          enabled: true,
          hasKey: true,
          lastSeen: Date.now(),
          webhookReady: true,
          setupPending: false,
          allowProactive: false,
          maxInputTokens: 128000,
          maxOutputTokens: 4000,
          waitingMessageEnabled: false,
          waitingMessage: "Working...",
          createdAt: Date.now(),
        },
      ]
    : [];
  snapshot.ledger = options.ledger
    ? [
        {
          id: "usage",
          kind: "usage",
          amount: -0.548,
          note: "实际消耗 0.548 credits",
          createdAt: 1795788000000,
        },
        {
          id: "daily",
          kind: "daily",
          amount: 1000,
          note: "每日赠送；抵扣欠额 2.340 credits",
          createdAt: 1795788000000,
        },
      ]
    : [];
  const now = Date.now();
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path === "/api/auth/get-session") {
      if (options.sessionDelay) await new Promise((resolve) => setTimeout(resolve, options.sessionDelay));
      return route.fulfill({
        json:
          options.authenticated === false
            ? null
            : {
                user: { id: "fixture", name: "Alex", email: "alex@example.test" },
                session: { id: "session", userId: "fixture", token: "fixture" },
              },
      });
    }
    if (path.startsWith("/api/analytics/")) return route.fulfill({ status: 204 });
    if (path === "/api/auth/providers") return route.fulfill({ json: { providers: [] } });
    if (path === "/api/auth/email-config") return route.fulfill({ json: { delivery: "preview" } });
    if (path === "/api/referrals/attribution") return route.fulfill({ json: { active: false } });
    if (
      options.failure &&
      (path === `/api/${options.failure}` ||
        (options.failure === "models/import" && path.endsWith("/models/import")))
    )
      return route.fulfill({
        status: 500,
        json: { message: "服务器失败，不应展示原始提示", error: "fixture_failure" },
      });
    if (path === "/api/dashboard")
      return options.authenticated === false
        ? route.fulfill({ status: 401, json: { error: "unauthorized" } })
        : route.fulfill({ json: snapshot });
    if (path === "/api/admin/access")
      return route.fulfill({ json: { isAdmin: options.admin ?? false } });
    if (path.startsWith("/api/admin/") && !options.admin)
      return route.fulfill({ status: 403, json: { message: "无管理权限", error: "forbidden" } });
    if (path === "/api/notices")
      return route.fulfill({
        json: {
          items: options.userContent
            ? [
                {
                  id: "notice",
                  title: "管理员中文公告",
                  content: "保留这段中文正文。",
                  isRead: true,
                  priority: "normal",
                  status: "published",
                  revision: 1,
                  publishedRevision: 1,
                  createdAt: now,
                  updatedAt: now,
                  publishedAt: now,
                },
              ]
            : [],
          total: options.userContent ? 1 : 0,
          page: 1,
          totalPages: 1,
          unread: 0,
          readThrough: 1,
          important: null,
        },
      });
    if (path === "/api/sessions") return route.fulfill({ json: [] });
    if (path === "/api/cloud/tasks")
      return route.fulfill({ json: { tasks: [], nextCursor: null } });
    if (path === "/api/cloud/tasks/task-1")
      return route.fulfill({
        json: {
          id: "task-1",
          status: "completed",
          createdAt: now,
          updatedAt: now,
          prompt: "用户原始中文任务",
          result: "用户原始中文结果",
          pluginId: "fixture-plugin",
          pluginName: "Xiaowei",
          sessionId: "session-1",
          connectionId: "connection-1",
          delivery: "sent",
          files: [],
          credits: 12.5,
        },
      });
    if (path === "/api/cloud/storage")
      return route.fulfill({
        json: {
          usedBytes: 0,
          reservedBytes: 0,
          availableBytes: 104857600,
          maxTotalBytes: 104857600,
        },
      });
    if (path === "/api/referrals")
      return route.fulfill({
        json: {
          url: "https://wechatai.app/register?ref=test",
          reward: 500,
          registered: 0,
          completed: 0,
          earned: 0,
          received: null,
          recent: [],
        },
      });
    if (path === "/api/admin/overview")
      return route.fulfill({
        json: {
          mode: "test",
          generatedAt: now,
          coverage: { synced: 1, oldest: now, newest: now },
          summary: {
            requests: 7,
            tokens: 1234,
            credits: 12.5,
            failedRequests: 1,
            users: 1,
            plus: 1,
            links: 0,
            connected: 0,
            channels: 0,
            models: 0,
            plugins: 0,
            sessions: 0,
            purchasedCredits: 250,
            debt: 0,
            revenue: 990,
            paidOrders: 1,
            payingUsers: 1,
            membershipRevenue: 990,
            creditsRevenue: 0,
            rewardedReferrals: 0,
          },
          daily: Array.from({ length: 30 }, (_, index) => ({
            day: new Date(now - (29 - index) * 86400000).toISOString().slice(0, 10),
            requests: 0,
            tokens: 0,
            credits: 0,
            failedRequests: 0,
            activeUsers: 0,
            newUsers: 0,
            revenue: 0,
            paidOrders: 0,
          })),
          plugins: [],
        },
      });
    if (path === "/api/admin/sync")
      return route.fulfill({ json: { processed: 1, failed: 0, next: null } });
    if (path === "/api/admin/users")
      return route.fulfill({ json: { items: [], total: 0, page: 1, totalPages: 1 } });
    if (path === "/api/admin/notices")
      return route.fulfill({ json: { items: [], total: 0, page: 1, totalPages: 1 } });
    if (path === "/api/admin/server-status") return route.fulfill({ json: { configured: false } });
    if (path === "/api/admin/analytics") {
      const range = { from: "2026-11-28", to: "2026-11-28", days: 1 };
      return route.fulfill({
        json: options.analytics ?? {
          traffic: {
            range,
            totals: { pv: 0, visitorDays: 0, sessions: 0, pagesPerSession: 0 },
            daily: [],
            sources: [],
            topPages: [],
            sourceDepth: [],
            countries: [],
            devices: [],
          },
          conversions: {
            total: 0,
            unattributed: 0,
            sessions: 0,
            rate: 0,
            rows: [],
            sourceRows: [],
          },
          funnel: emptyFunnelSummary(range),
        },
      });
    }
    if (path.startsWith("/api/")) {
      try {
        const result = await fake(path.slice(4) + url.search, {
          method: route.request().method(),
          body: route.request().postData(),
        });
        if (path === "/api/channels" && route.request().method() === "POST")
          snapshot.channels.push(result as Snapshot["channels"][number]);
        return route.fulfill({ json: result });
      } catch {
        return route.fulfill({
          status: 400,
          json: { error: "fixture_failure", message: "测试操作失败" },
        });
      }
    }
    const shellPath = path.startsWith("/es/app/tasks/")
      ? "/es/app/tasks"
      : path === "/es/app/missing"
        ? "/es/app"
        : path;
    const file = shellPath.slice(1) + (extname(shellPath) ? "" : ".html");
    try {
      return route.fulfill({
        body: await readFile(new URL(file, assets)),
        contentType:
          (
            {
              ".html": "text/html",
              ".js": "text/javascript",
              ".css": "text/css",
              ".svg": "image/svg+xml",
              ".png": "image/png",
              ".webp": "image/webp",
            } as Record<string, string>
          )[extname(file)] ?? "application/octet-stream",
      });
    } catch {
      return route.fulfill({ status: 404 });
    }
  });
  return snapshot;
}

async function spanishUi(page: Page, formValues = false) {
  const text = await page
    .locator("body")
    .evaluate(
      (body, includeValues) =>
        [
          (body as HTMLElement).innerText,
          ...Array.from(
            body.querySelectorAll("[aria-label], [title], [placeholder], [alt]"),
          ).flatMap((element) =>
            ["aria-label", "title", "placeholder", "alt"].map(
              (attribute) => element.getAttribute(attribute) ?? "",
            ),
          ),
          ...(includeValues
            ? Array.from(body.querySelectorAll("input, textarea")).map(
                (input) => (input as HTMLInputElement).value,
              )
            : []),
        ].join(" "),
      formValues,
    );
  expect(text).not.toMatch(/\p{Script=Han}/u);
}

for (const width of [1280, 390]) {
  test(`Spanish private pages load and refresh at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await fixture(page);
    for (const section of sections) {
      const url = `${origin}/es/app${section ? `/${section}` : ""}`;
      expect((await page.goto(url))?.status(), section).toBe(200);
      await expect(page.locator(".workspace")).toBeVisible();
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", "es");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex, follow",
      );
      await spanishUi(page);
      expect((await page.reload())?.status()).toBe(200);
      await expect(page.locator(".workspace")).toBeVisible();
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
    }
    await page.goto(`${origin}/es/app/billing`);
    await expect(
      page.getByRole("heading", { name: "Suscripción y créditos", exact: true }),
    ).toBeVisible();
    const gaps = await page
      .locator(".balance-breakdown > div")
      .evaluateAll((rows) =>
        rows.map(
          (row) =>
            row.querySelector("b")!.getBoundingClientRect().left -
            row.querySelector("span")!.getBoundingClientRect().right,
        ),
      );
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(12);
    await mkdir("test-results/es-workspace", { recursive: true });
    await page.screenshot({
      path: `test-results/es-workspace/billing-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  });
}

for (const width of [1280, 390])
  test(`sidebar links preserve Spanish at ${width}px`, async ({ page }) => {
    await fixture(page, { admin: true });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/es/app`);
    await expect(page.locator("aside nav")).toBeAttached();
    const hrefs = await page
      .locator("aside nav a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(8);
    for (const href of hrefs) {
      expect(href).toMatch(/^\/es\/app(?:\/|$)/);
      if (width === 390)
        await page.getByRole("button", { name: "Abrir navegación", exact: true }).click();
      await page.locator(`aside nav a[href="${href}"]`).click();
      await expect(page).toHaveURL(origin + href);
      await expect(page.locator("aside nav a.active")).toHaveAttribute("href", href!);
    }
  });

test("task detail keeps its address and original user content", async ({ page }) => {
  await fixture(page);
  const url = `${origin}/es/app/tasks/task-1?source=history#result`;
  expect((await page.goto(url))?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Detalles de la tarea" })).toBeVisible();
  await expect(page.getByText("用户原始中文任务", { exact: true })).toBeVisible();
  expect((await page.reload())?.status()).toBe(200);
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("link", { name: "Volver a la lista de tareas" })).toHaveAttribute(
    "href",
    "/es/app/tasks",
  );
});

test("administrator notices preserve the original title and body", async ({ page }) => {
  await fixture(page, { userContent: true });
  await page.goto(`${origin}/es/app/notices`);
  await page.getByText("管理员中文公告", { exact: true }).click();
  await expect(
    page.getByRole("dialog").getByText("保留这段中文正文。", { exact: true }),
  ).toBeVisible();
});

test("anonymous return paths retain the Spanish child, query and fragment", async ({ page }) => {
  await fixture(page, { authenticated: false });
  await page.goto(`${origin}/es/app/billing?checkout=cancelled#plans`);
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
    "/es/app/billing?checkout=cancelled#plans",
  );
});

test("non-admin users get a Spanish denial with a localized return", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/es/app/admin`);
  await expect(page.getByText("Esta cuenta no tiene permisos de administración.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver al panel", exact: true })).toHaveAttribute(
    "href",
    "/es/app",
  );
});

test("notice failures are localized and can be retried", async ({ page }) => {
  await fixture(page, { failure: "notices" });
  await page.goto(`${origin}/es/app/notices`);
  await expect(page.locator(".notices-page [role=alert]")).toBeVisible();
  await spanishUi(page);
  await page.locator(".notices-page").getByRole("button", { name: "Volver a cargar" }).click();
  await expect(page.locator(".notices-page [role=alert]")).toBeVisible();
});

test("channel configuration and built-in provider labels use Spanish", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/es/app/channels`);
  await page.getByRole("button", { name: "Añadir canal", exact: true }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await spanishUi(page);
  await page.locator("#channel-provider").selectOption("custom");
  await spanishUi(page);
});

test("admin overview, tabs and notice editor use Spanish", async ({ page }) => {
  await fixture(page, { admin: true });
  await page.goto(`${origin}/es/app/admin`);
  await expect(page.locator(".admin-kpis")).toBeVisible();
  await spanishUi(page);
  for (const tab of ["Tráfico", "Usuarios", "Gestión de notificaciones", "Servidores"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await spanishUi(page);
  }
  await page.getByRole("button", { name: "Gestión de notificaciones", exact: true }).click();
  await page.getByRole("button", { name: "Nueva notificación", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await spanishUi(page);
});

for (const width of [1280, 390])
  test(`populated admin traffic localizes fixed labels at ${width}px`, async ({ page }) => {
    const range = { from: "2026-11-28", to: "2026-11-28", days: 1 };
    await page.setViewportSize({ width, height: 900 });
    await fixture(page, {
      admin: true,
      analytics: {
        traffic: {
          range,
          totals: { pv: 4, visitorDays: 3, sessions: 3, pagesPerSession: 1.33 },
          daily: [{ day: range.from, pv: 4, uv: 3, sessions: 3 }],
          sources: [
            { label: "utm:通知", pv: 2, visitorDays: 1 },
            { label: "google.com", pv: 1, visitorDays: 1 },
            { label: "（直接访问）", pv: 1, visitorDays: 1 },
          ],
          sourceDepth: [
            { label: "utm:通知", pv: 2, sessions: 1, pagesPerSession: 2 },
            { label: "google.com", pv: 1, sessions: 1, pagesPerSession: 1 },
            { label: "（直接访问）", pv: 1, sessions: 1, pagesPerSession: 1 },
          ],
          topPages: [{ label: "/pricing", pv: 4, visitorDays: 3 }],
          countries: [],
          devices: [],
        },
        conversions: {
          total: 0,
          unattributed: 0,
          sessions: 3,
          rate: 0,
          rows: [],
          sourceRows: [],
        },
        funnel: emptyFunnelSummary(range),
      },
    });
    await page.goto(`${origin}/es/app/admin`);
    await page.getByRole("button", { name: "Tráfico", exact: true }).click();
    const sources = page.getByRole("table", { name: "Fuentes de tráfico", exact: true });
    await expect(sources.locator("tbody tr")).toHaveText([
      "UTM · 通知2112",
      "google.com1111",
      "(Acceso directo)1111",
    ]);
    await mkdir("test-results/es-workspace", { recursive: true });
    await page.screenshot({
      path: `test-results/es-workspace/admin-traffic-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await page.goto(`${origin}/app/admin?tab=analytics`);
    await expect(
      page.getByRole("table", { name: "访问来源", exact: true }).locator("tbody tr"),
    ).toHaveText(["UTM · 通知2112", "google.com1111", "（直接访问）1111"]);
  });

test("all plugin configuration dialogs and character settings use Spanish", async ({ page }) => {
  await fixture(page, { models: true });
  await page.goto(`${origin}/es/app/plugins`);
  const configure = page.locator('.plugin-entry button[aria-label^="Configurar "]');
  await expect(configure.first()).toBeVisible();
  const count = await configure.count();
  expect(count).toBe(10);
  for (let index = 0; index < count; index++) {
    await configure.nth(index).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await spanishUi(page, true);
    const choose = page.getByRole("button", { name: "Usar este personaje", exact: true });
    if (await choose.count()) {
      await page.getByRole("button", { name: "Crear mi propio personaje", exact: true }).click();
      await page.getByRole("tab", { name: "Historia y conversación", exact: true }).click();
      await spanishUi(page, true);
      await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
      await configure.nth(index).click();
      await choose.click();
      await spanishUi(page, true);
      for (const tab of ["Historia y conversación", "Libro del mundo · 1"]) {
        await page.getByRole("tab", { name: tab, exact: true }).click();
        await spanishUi(page, true);
      }
    }
    await dialog.getByRole("button", { name: "Cerrar", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
});

for (const [kind, title, status] of [
  ["openclaw", "OpenClaw", "Conectada"],
  ["hermes", "Hermes", "Conectada"],
  ["muse", "Muse", "Conectada"],
  ["grok", "Grok Bot", "Configurado"],
] as const)
  test(`saved ${kind} configuration uses Spanish connection status`, async ({ page }) => {
    await fixture(page, { remotePlugin: kind });
    await page.goto(`${origin}/es/app/plugins`);
    await page
      .locator(`.plugin-entry[aria-label="${title}"]`)
      .getByRole("button")
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".plugin-config-selector .plugin-status")).toHaveText(status);
    await expect(dialog.getByRole("heading", { name: "用户自定义配置", exact: true })).toBeVisible();
    if (kind === "openclaw") {
      await mkdir("test-results/es-workspace", { recursive: true });
      await page.screenshot({
        path: "test-results/es-workspace/remote-status-desktop.png",
        fullPage: true,
        animations: "disabled",
      });
    }
    await page.goto(`${origin}/app/plugins`);
    await page
      .locator(`.plugin-entry[aria-label="${title}"]`)
      .getByRole("button")
      .click();
    await expect(
      page.getByRole("dialog").locator(".plugin-config-selector .plugin-status"),
    ).toHaveText(kind === "grok" ? "已配置" : "已连接");
  });

test("saved Grok editor uses Spanish connection status on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await fixture(page, { remotePlugin: "grok" });
  await page.goto(`${origin}/es/app/plugins`);
  await page
    .locator('.plugin-entry[aria-label="Grok Bot"]')
    .getByRole("button")
    .click();
  await page.getByRole("button", { name: "Editar configuración", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Conectar Grok Bot", exact: true });
  await expect(dialog.locator(".claw-connection strong")).toHaveText("Grok Bot Configurado");
  await expect(dialog.getByLabel("Nombre de configuración", { exact: true })).toHaveValue(
    "用户自定义配置",
  );
  await mkdir("test-results/es-workspace", { recursive: true });
  await page.screenshot({
    path: "test-results/es-workspace/grok-status-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("Free billing shows its one-time total, remaining grant and spendable wallet", async ({ page }) => {
  await fixture(page);
  const snapshot = await createFakeApi()<Snapshot>("/dashboard");
  snapshot.onboardingDismissedAt = Date.now();
  snapshot.plan = "free";
  snapshot.planUntil = 0;
  Object.assign(snapshot.wallet, {
    freeTotal: 500, freeRemaining: 492, referral: 500, balance: 992,
    daily: 0, dailyGrant: 0, purchased: 0, subscription: 0, debt: 0, resetsAt: null,
  });
  snapshot.ledger = [{
    id: "grant:free:total", kind: "free", amount: 500,
    note: "免费版一次性赠额；抵扣欠额 8.000 credits", createdAt: Date.now(),
  }];
  await page.route("**/api/dashboard", route => route.fulfill({ json: snapshot }));
  await page.goto(`${origin}/es/app/billing`);
  await expect(page.locator(".wallet-hero > strong")).toHaveText("992");
  const bucket = page.locator(".balance-breakdown > div").filter({ hasText: "Saldo gratuito" });
  await expect(bucket).toContainText("500 créditos en total");
  await expect(bucket.locator("b")).toContainText("492");
  await page.goto(`${origin}/es/app/credits`);
  await expect(page.locator(".ledger-row")).toContainText("Asignación gratuita única · 8,000 créditos aplicados a la deuda");
  await expect(page.locator(".ledger-row b")).toHaveText("+500");
});

test("Japanese users can read their free credit balance and ledger", async ({ page }) => {
  await fixture(page);
  const snapshot = await createFakeApi()<Snapshot>("/dashboard");
  snapshot.onboardingDismissedAt = Date.now();
  snapshot.plan = "free";
  snapshot.planUntil = 0;
  Object.assign(snapshot.wallet, {
    freeTotal: 500,
    freeRemaining: 492,
    referral: 500,
    balance: 992,
    daily: 0,
    dailyGrant: 0,
    purchased: 0,
    subscription: 0,
    debt: 0,
    resetsAt: null,
  });
  snapshot.ledger = [
    {
      id: "grant:free:total",
      kind: "free",
      amount: 500,
      note: "免费版一次性赠额；抵扣欠额 8.000 credits",
      createdAt: Date.now(),
    },
    {
      id: "usage",
      kind: "usage",
      amount: -1.25,
      note: "实际消耗 1.25 credits",
      createdAt: Date.now(),
    },
    {
      id: "referral",
      kind: "referral",
      amount: 500,
      note: "邀请好友奖励 · 永久有效",
      createdAt: Date.now(),
    },
  ];
  await page.route("**/api/dashboard", (route) => route.fulfill({ json: snapshot }));

  await page.goto(`${origin}/ja/app/billing`);
  await expect(page.locator(".billing-page h1")).toHaveText("メンバーシップとクレジット");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
  await expect(page).toHaveTitle(/メンバーシップとクレジット/);
  await expect(page.locator('aside nav a[aria-current="page"]')).toHaveAttribute("href", "/ja/app/billing");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator(".wallet-hero > strong")).toHaveText("992");
  await expect(page.locator(".balance-breakdown")).toContainText("無料クレジット残高");
  await expect(page.locator(".balance-breakdown")).toContainText("初回のみ 500 クレジット");
  await expect(page.locator(".balance-breakdown b").first()).toContainText("492");
  await expect(
    page.getByRole("link", { name: "招待してクレジットを獲得" }),
  ).toHaveCount(0);
  const creditsLink = page.locator(".billing-head-actions").getByRole("link", { name: "クレジット明細" });
  await expect(creditsLink).toHaveAttribute("href", "/ja/app/credits");
  await creditsLink.click();
  await expect(page).toHaveURL(`${origin}/ja/app/credits`);
  await expect(page.locator(".credits-page h1")).toHaveText("クレジット明細");
  await expect(page).toHaveTitle(/クレジット明細/);
  await page.reload();
  await expect(page.locator(".credits-page h1")).toHaveText("クレジット明細");
  await expect(page.locator(".ledger-row").nth(0)).toContainText(
    "無料プランの初回付与 · 未払い分に 8.000 クレジット充当",
  );
  await expect(page.locator(".ledger-row").nth(0).locator("b")).toHaveText("+500");
  await expect(page.locator(".ledger-row").nth(1)).toContainText("実際の使用量 1.25 クレジット");
  await expect(page.locator(".ledger-row").nth(2)).toContainText("招待報酬 · 有効期限なし");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".credits-page")).toBeVisible();
  await page
    .locator(".credits-page .page-head")
    .getByRole("link", { name: "メンバーシップとクレジット" })
    .click();
  await expect(page).toHaveURL(`${origin}/ja/app/billing`);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".billing-page")).toBeVisible();

  await page.goto(`${origin}/ja/app`);
  await page.getByRole("button", { name: "ナビゲーションを開く" }).click();
  const nav = page.getByRole("navigation", { name: "メインナビゲーション" });
  await expect(nav.getByRole("link", { name: "概要" })).toHaveAttribute("href", "/ja/app");
  await expect(nav.getByRole("link", { name: "メンバーシップとクレジット" })).toHaveAttribute("href", "/ja/app/billing");
  await expect(nav.getByRole("link", { name: "クレジット履歴" })).toHaveAttribute("href", "/ja/app/credits");
  await expect(nav.getByRole("link", { name: /会話履歴/ })).toHaveAttribute("href", "/ja/app/sessions");
  await expect(nav.getByRole("link", { name: "チャンネルとモデル" })).toHaveAttribute(
    "href",
    "/ja/app/channels",
  );
  for (const path of ["invite", "channels"]) {
    const response = await page.goto(`${origin}/ja/app/${path}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator(".workspace")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
  }
});

test("ledger and billing localize the same quantities and currency", async ({ page }) => {
  await fixture(page, { ledger: true });
  await page.goto(`${origin}/es/app/credits`);
  await expect(page.locator(".ledger-row")).toHaveCount(2);
  await spanishUi(page);
  const localized = await page.locator(".ledger-row").evaluateAll((rows) =>
    rows.map((row) => ({
      amount: row.querySelector("b")?.textContent,
      time: row.querySelector("time")?.getAttribute("datetime"),
    })),
  );
  await expect(page.getByText("Consumo real 0,548 credits", { exact: true })).toBeVisible();
  expect(localized.map((row) => row.amount)).toEqual(["-0,548", "+1.000"]);
  await page.goto(`${origin}/app/credits`);
  await expect(page.locator(".ledger-row")).toHaveCount(2);
  const defaultRows = await page.locator(".ledger-row").evaluateAll((rows) =>
    rows.map((row) => ({
      amount: row.querySelector("b")?.textContent,
      time: row.querySelector("time")?.getAttribute("datetime"),
    })),
  );
  expect(defaultRows.map((row) => row.amount)).toEqual(["-0.548", "+1,000"]);
  expect(defaultRows.map((row) => row.time)).toEqual(localized.map((row) => row.time));
  const priceOffers = ["plus_yearly", "pro_yearly", "credits_5000"].map((id) =>
    BILLING_OFFERS.find((offer) => offer.id === id)!,
  );
  const prices = (locale: string) =>
    priceOffers.map((offer) =>
      new Intl.NumberFormat(locale, { style: "currency", currency: "cny" }).format(
        offer.amount / 100,
      ),
    );
  await page.goto(`${origin}/es/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  const planPrices = page.locator(".plan-price").nth(1);
  await expect(planPrices).toContainText(prices("es-ES")[0]);
  await expect(page.locator(".plan-price").nth(2)).toContainText(prices("es-ES")[1]);
  await expect(page.locator(".credit-pack-options")).toContainText("5.000 credits");
  await expect(page.locator(".credit-pack-options strong").first()).toContainText(prices("es-ES")[2]);
  await page.goto(`${origin}/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await expect(planPrices).toContainText(prices("zh-CN")[0]);
  await expect(page.locator(".plan-price").nth(2)).toContainText(prices("zh-CN")[1]);
});

test("unknown workspace paths fall back to the Spanish dashboard", async ({ page }) => {
  await fixture(page);
  expect((await page.goto(`${origin}/es/app/missing`))?.status()).toBe(200);
  await expect(page).toHaveURL(`${origin}/es/app`);
  await spanishUi(page);
});

test("model names that match product labels retain their original text", async ({ page }) => {
  await fixture(page, { models: true, userContent: true });
  await page.goto(`${origin}/es/app/channels`);
  await expect(page.locator('.channel-model-name strong[title="通知"]')).toHaveText("通知");
  await page.goto(`${origin}/es/app/plugins`);
  await page
    .locator('.plugin-entry[aria-label="Interpretación de personajes"]')
    .getByRole("button")
    .click();
  await page.getByRole("button", { name: "Usar este personaje", exact: true }).click();
  await expect(
    page.getByRole("dialog").locator("option").filter({ hasText: "OpenAI / 通知" }),
  ).toHaveCount(1);
});

test("connection and post-save model import failures use Spanish", async ({ page }) => {
  await fixture(page, { connectionError: true, failure: "models/import" });
  await page.goto(`${origin}/es/app/wechat`);
  await expect(page.locator(".form-error")).toBeVisible();
  await spanishUi(page);
  await page.goto(`${origin}/es/app/channels`);
  await page.getByRole("button", { name: "Añadir canal", exact: true }).first().click();
  await page.locator("#channel-provider").selectOption("openai");
  await page.locator("#channel-api-key").fill("fixture-key");
  await page.getByRole("button", { name: "Guardar y obtener modelos", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".channel-card")).toHaveCount(1);
  await spanishUi(page);
});

for (const [section, failure] of [
  ["billing", "billing/catalog"],
  ["invite", "referrals"],
  ["tasks", "cloud/tasks"],
  ["sessions", "sessions"],
  ["admin", "admin/overview"],
]) {
  test(`Spanish ${section} load failure stays localized`, async ({ page }) => {
    await fixture(page, { failure, admin: true });
    await page.goto(`${origin}/es/app/${section}`);
    await expect(
      page.getByText("No se pudo completar la operación. Vuelve a intentarlo").first(),
    ).toBeVisible();
    await spanishUi(page);
  });
}

test("the assistants alias activates the channels navigation item", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/es/app/assistants`);
  const selected = page.locator("aside nav a.active");
  await expect(selected).toHaveAttribute("href", "/es/app/channels");
  await expect(selected).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Canales y modelos", exact: true })).toBeVisible();
});

for (const checkout of ["success&session_id=fixture", "cancelled", "cancelled&tag=one&tag=two", "portal"]) {
  test(`billing restores Spanish after ${checkout}`, async ({ page }) => {
    await fixture(page);
    if (checkout.startsWith("success")) {
      await page.route("**/api/billing/checkout-status?*", (route) =>
        route.fulfill({ json: { status: "paid", kind: "plus", credits: 0 } }),
      );
    }
    await page.goto(`${origin}/es/app/billing`);
    await expect(page.locator(".billing-page")).toBeVisible();
    await page.evaluate(() => {
      sessionStorage.setItem(
        "wechatai:billing-return:alex@example.test",
        "/es/app/billing?source=plugin#plans",
      );
      sessionStorage.setItem(
        "wechatai:plugin-upgrade:alex@example.test",
        JSON.stringify({
          kind: "wechatai/openclaw",
          action: "edit",
          id: "fixture-config",
        }),
      );
    });
    const suffix = checkout === "portal" ? "" : `?checkout=${checkout}`;
    await page.goto(`${origin}/app/billing${suffix}`);
    await expect(page).toHaveURL(
      `${origin}/es/app/billing?source=plugin${suffix ? `&${suffix.slice(1)}` : ""}#plans`,
    );
    await expect(
      page.getByRole("link", { name: "Continuar configurando el plugin" }),
    ).toHaveAttribute(
      "href",
      "/es/app/plugins?plugin=wechatai%2Fopenclaw&action=edit&config=fixture-config",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    if (checkout.startsWith("success") || checkout.includes("tag=")) {
      await page.getByRole("button", { name: "Cerrar aviso de pago", exact: true }).click();
      const retained = checkout.includes("tag=") ? "&tag=one&tag=two" : "";
      await expect(page).toHaveURL(`${origin}/es/app/billing?source=plugin${retained}#plans`);
    }
  });
}

for (const status of ["paid", "pending"]) {
  test(`ordinary billing navigation clears the ${status} checkout notice`, async ({ page }) => {
    await fixture(page);
    await page.route("**/api/billing/checkout-status?*", (route) =>
      route.fulfill({ json: { status, kind: "plus", credits: 0 } }),
    );
    await page.goto(`${origin}/es/app/billing?checkout=success&session_id=previous`);
    const notice = page.locator(".billing-page [role=status]");
    await expect(notice).toContainText(status === "paid" ? "Pago completado" : "Confirmando el pago");

    await page.locator('aside nav a[href="/es/app/billing"]').click();
    await expect(page).toHaveURL(`${origin}/es/app/billing`);
    await expect(notice).toHaveCount(0);
  });
}

for (const flow of ["checkout", "portal", "plugin", "pricing"]) {
  test(`the ${flow} action preserves return intent before leaving the site`, async ({ page }) => {
    const snapshot = await fixture(page, { models: true });
    if (flow === "plugin") snapshot.plan = "free";
    let checkoutChecks = 0;
    await page.route("**/api/billing/catalog", (route) =>
      route.fulfill({
        json: {
          mode: "test",
          offers: BILLING_OFFERS.map((offer) => ({
            ...offer,
            price: offer.amount / 100,
            currency: "cny",
            enabled: true,
          })),
        },
      }),
    );
    if (flow === "portal") {
      await page.route("**/api/billing/checkout-status?*", (route) => {
        checkoutChecks++;
        return route.fulfill({ json: { status: "paid", kind: "plus", credits: 0 } });
      });
      await page.route("**/api/billing/subscription", (route) =>
        route.fulfill({
          json: {
            id: "subscription-fixture",
            offerId: "plus_monthly",
            status: "active",
            cancelAtPeriodEnd: false,
            periodEnd: Date.now() + 86400000,
          },
        }),
      );
    }
    const paymentOrigin =
      flow === "portal" ? "https://billing.stripe.com" : "https://checkout.stripe.com";
    const paymentUrl = `${paymentOrigin}/fixture`;
    let payload: unknown;
    await page.route(`**/api/billing/${flow === "portal" ? "portal" : "checkout"}`, (route) => {
      payload = route.request().postDataJSON();
      return route.fulfill({ json: { url: paymentUrl } });
    });
    await page.route(paymentUrl, (route) =>
      route.fulfill({ contentType: "text/html", body: "<p>Fixture checkout</p>" }),
    );
    const previousPayment = flow === "portal" ? "&checkout=success&session_id=previous" : "";
    const entry =
      flow === "pricing" ? "/es/pricing" : flow === "plugin" ? "/es/app/plugins" : "/es/app/billing";
    await page.goto(`${origin}${entry}?source=fixture${previousPayment}#plans`);
    if (flow === "portal")
      await expect(
        page.getByText("Pago completado. La validez de Plus se ha actualizado.", { exact: true }),
      ).toBeVisible();
    if (flow === "plugin") {
      await page.getByRole("button", { name: "Configurar Xiaowei", exact: true }).click();
      await expect(page.getByRole("article", { name: "Plus anual", exact: true })).toBeVisible();
      await expect(page.getByRole("article", { name: "Pro anual", exact: true })).toBeVisible();
      await spanishUi(page);
      await page.getByRole("button", { name: "Activar Plus anual", exact: true }).click();
    } else if (flow === "pricing") {
      await page.locator(".plan-plus button.plan-cta").click();
    } else {
      await page
        .getByRole("button", {
          name: flow === "portal" ? "Gestionar suscripción" : "Renovar Plus · Anual",
          exact: true,
        })
        .click();
    }
    await expect(page).toHaveURL(paymentUrl);
    expect(payload).toEqual(flow === "portal" ? {} : { offerId: "plus_yearly", locale: "es" });
    const isCheckout = flow !== "portal";
    const checkoutReturn = "checkout=cancelled&offer=plus_yearly";
    await page.goto(`${origin}/app/billing${isCheckout ? `?${checkoutReturn}` : ""}`);
    const returnedPath = flow === "pricing"
      ? `/es/app/billing?${checkoutReturn}`
      : `/es/app/billing?source=fixture${isCheckout ? `&${checkoutReturn}` : ""}#plans`;
    await expect(page).toHaveURL(origin + returnedPath);
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    if (flow === "portal") {
      await expect(page.locator(".billing-page")).toBeVisible();
      await expect(
        page.getByText("Pago completado. La validez de Plus se ha actualizado.", { exact: true }),
      ).toHaveCount(0);
      expect(checkoutChecks).toBe(1);
    }
    if (flow === "plugin") {
      const returnLink = page.getByRole("link", { name: "Volver a configurar el plugin", exact: true });
      await expect(returnLink).toBeVisible();
      await page.getByRole("button", { name: "Cerrar aviso de pago", exact: true }).click();
      await expect(page).toHaveURL(`${origin}/es/app/billing?source=fixture&offer=plus_yearly#plans`);
      await returnLink.click();
      await expect(page).toHaveURL(`${origin}/es/app/plugins?plugin=wechatai%2Fcloud-agent&action=create`);
      await expect(page.getByRole("article", { name: "Plus anual", exact: true })).toBeVisible();
      expect(
        await page.evaluate(() => sessionStorage.getItem("wechatai:plugin-upgrade:alex@example.test")),
      ).toBeNull();
    }
  });
}


test("Spanish billing return waits for the account when the session arrives late", async ({ page }) => {
  const options = { sessionDelay: 0 };
  await fixture(page, options);
  await page.goto(`${origin}/es/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.setItem("wechatai:billing-return:alex@example.test", "/es/app/billing?source=plugin#plans");
  });
  options.sessionDelay = 1000;
  await page.goto(`${origin}/app/billing?checkout=cancelled`);
  await expect(page).toHaveURL(`${origin}/es/app/billing?source=plugin&checkout=cancelled#plans`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("wechatai:billing-return:alex@example.test"))).toBeNull();
});
