import { cloudServiceStatusText } from "../../src/shared/i18n/en/copy/cloud-agent";
import { BILLING_OFFERS } from "../../src/shared/billing-offers";
import { expect, test, type Page } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";
import type { CloudAgentTask } from "../../src/shared/cloud-agent";
import {
  cloudAgentFailureMessage,
  cloudAgentRetryMessage,
} from "../../src/server/cloud-agent-failure";
import { prepareCloudAgentResult } from "../../src/server/cloud-agent-result";
import { parseJob } from "../../src/server/cloud-agent-client";
import { upstreamPaymentError } from "../../src/server/upstream-error";
import type { CloudAgentStore, CloudTask } from "../../src/server/cloud-agent-store";
import { MAX_OUTPUT_TOKENS } from "../../src/shared/context";
import type { Snapshot } from "../../src/shared/types";
import type { UserPlugin } from "../../src/shared/image-generation";
import type { AdminAnalytics } from "../../src/shared/analytics";
import type { RemoteAgentKind } from "../../src/shared/remote-agent";
import { createFakeApi } from "../support/fake-api";
import { emptyFunnelSummary } from "../../src/shared/funnel-report";

const origin = "https://en-workspace.test";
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

function taskDetail(overrides: Partial<CloudAgentTask> = {}): CloudAgentTask {
  const now = Date.now();
  return {
    id: "task-1",
    status: "completed",
    pluginInstanceId: "fixture-plugin",
    pluginName: "Xiaowei",
    sessionId: "session-1",
    sessionTitle: "Session",
    createdAt: now,
    updatedAt: now,
    prompt: "用户原始中文任务",
    result: "用户原始中文结果",
    delivery: "sent",
    files: [],
    credits: 12.5,
    ...overrides,
  };
}

async function fixture(
  page: Page,
  options: {
    cloudTask?: CloudAgentTask;
    admin?: boolean;
    sessionHistory?: boolean;
    sessionDelay?: number;
    authenticated?: boolean;
    userContent?: boolean;
    failure?: string;
    models?: boolean;
    ledger?: boolean;
    connectionError?: boolean;
    analytics?: AdminAnalytics;
    remotePlugin?: RemoteAgentKind;
    personal?: boolean;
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
  if (options.personal) {
    snapshot.plugins = [
      await fake<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
        method: "POST",
        body: JSON.stringify({
          pluginId: "wechatai/personal-assistant",
          name: "My assistant",
          shortcut: "assistant",
          modelId: snapshot.assistants[0].id,
          enabled: true,
        }),
      }),
    ];
  }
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
  const task = options.cloudTask ?? taskDetail();
  await page.context().route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path === "/api/auth/get-session") {
      if (options.sessionDelay)
        await new Promise((resolve) => setTimeout(resolve, options.sessionDelay));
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
    if (path === "/api/dashboard") {
      if (options.sessionHistory)
        snapshot.currentSession = (await fake<Snapshot>("/dashboard")).currentSession;
      return options.authenticated === false
        ? route.fulfill({ status: 401, json: { error: "unauthorized" } })
        : route.fulfill({ json: snapshot });
    }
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
    if (path === "/api/sessions" && !options.sessionHistory) return route.fulfill({ json: [] });
    if (path === "/api/cloud/tasks")
      return route.fulfill({ json: { tasks: [], nextCursor: null } });
    if (path === "/api/cloud/tasks/task-1")
      return route.fulfill({ json: task });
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
    const shellPath = path.startsWith("/en/app/tasks/")
      ? "/en/app/tasks"
      : path === "/en/app/missing"
        ? "/en/app"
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

async function englishUi(page: Page, formValues = false) {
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
  test(`English private pages load and refresh at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await fixture(page);
    for (const section of sections) {
      const url = `${origin}/en/app${section ? `/${section}` : ""}`;
      expect((await page.goto(url))?.status(), section).toBe(200);
      await expect(page.locator(".workspace")).toBeVisible();
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex, follow",
      );
      await englishUi(page);
      expect((await page.reload())?.status()).toBe(200);
      await expect(page.locator(".workspace")).toBeVisible();
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
    }
    await page.goto(`${origin}/en/app/billing`);
    await expect(
      page.getByRole("heading", { name: "Membership and credits", exact: true }),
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
    await mkdir("test-results/en-workspace", { recursive: true });
    await page.screenshot({
      path: `test-results/en-workspace/billing-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  });
}

for (const width of [1280, 390])
  test(`sidebar links preserve English at ${width}px`, async ({ page }) => {
    await fixture(page, { admin: true });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/en/app`);
    await expect(page.locator("aside nav")).toBeAttached();
    const hrefs = await page
      .locator("aside nav a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(8);
    for (const href of hrefs) {
      expect(href).toMatch(/^\/en\/app(?:\/|$)/);
      if (width === 390)
        await page.getByRole("button", { name: "Open navigation", exact: true }).click();
      await page.locator(`aside nav a[href="${href}"]`).click();
      await expect(page).toHaveURL(origin + href);
      await expect(page.locator("aside nav a.active")).toHaveAttribute("href", href!);
    }
  });

test("a first model session without a WeChat link shows its unlinked status after refresh", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  const now = Date.now();
  await page.route("**/api/sessions", (route) => route.fulfill({ json: [{
    id: "first-session", connectionId: "default", assistantId: snapshot.assistants[0].id,
    title: "新的对话", autoTitle: true, archived: false, messageCount: 0,
    createdAt: now, updatedAt: now, resetAt: 0,
  }] }));
  await page.route("**/api/sessions/first-session/messages", (route) => route.fulfill({ json: [] }));
  await page.goto(origin + "/en/app/sessions");
  const row = page.locator(".session-item");
  const status = "No linked WeChat connection";
  await expect(row).toContainText(status);
  await row.click();
  const heading = page.locator(".session-heading");
  await expect(heading).toContainText(status);
  await page.reload();
  await expect(heading).toBeVisible();
  await expect(heading).toContainText(status);
});

test("blank conversation names use the English default and identical custom names stay verbatim", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, { models: true, sessionHistory: true });
  await page.goto(`${origin}/en/app/sessions`);
  const heading = page.locator(".session-heading h2");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "New conversation", exact: true }).click();
  await expect(dialog.getByRole("textbox")).toHaveValue("");
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(heading).toHaveText("New conversation");

  await page.getByRole("button", { name: "Back to conversations" }).click();
  await page.getByRole("textbox", { name: "Search conversation names" }).fill("New conversation");
  const row = page.locator(".session-item");
  await expect(row.locator("strong")).toHaveText("New conversation");
  await row.click();
  await page.reload();
  await expect(heading).toHaveText("New conversation");
  await page.locator(".session-detail-head").screenshot({ path: "test-results/en-workspace/session-default-title-en.png" });

  await page.getByRole("button", { name: "Conversation actions" }).click();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(dialog.getByRole("textbox")).toHaveValue("New conversation");
  await dialog.getByRole("textbox").fill("新的对话");
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(heading).toHaveText("新的对话");
  await page.reload();
  await expect(heading).toHaveText("新的对话");
  await page.goto(`${origin}/en/app`);
  await expect(page.locator(".recent-row strong").first()).toHaveText("新的对话");
  await page.goto(`${origin}/en/app/wechat`);
  await expect(page.getByText("新的对话", { exact: true })).toBeVisible();
});

test("reset context shows the English divider and keeps conversation history after reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, { models: true, sessionHistory: true });
  await page.goto(`${origin}/en/app/sessions?id=s1`);
  const history = page.locator(".chat-message .message-content");
  await expect(history).toHaveCount(4);
  const original = await history.allTextContents();
  expect(original[0]).toContain("这周有点累");
  expect(original[1]).toContain("三个很小的期待");

  await page.getByRole("button", { name: "Conversation actions" }).click();
  await page.getByRole("button", { name: "Reset context", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  const divider = page.locator(".context-divider");
  const resetMessage = "Context reset. Earlier messages will no longer be sent to the model.";
  await expect(divider).toHaveText(resetMessage);
  await expect(history).toHaveText(original);

  await page.reload();
  await expect(divider).toHaveText(resetMessage);
  await expect(history).toHaveText(original);
  await page.locator(".session-messages").screenshot({ path: "test-results/en-workspace/session-reset-en.png" });
});

test("native command history localizes system dividers and preserves identical message text", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, { models: true, sessionHistory: true });
  const dialogText = "OpenClaw 原生命令 /new 已返回；微伴历史记录保留。";
  const messages = [
    { role: "user", content: dialogText },
    { role: "assistant", content: dialogText },
    { role: "system", content: dialogText },
    { role: "system", content: "OpenClaw 原生命令 /reset 已返回；微伴历史记录保留。" },
  ].map((message, i) => ({
    ...message, id: i + 1, sessionId: "s1", createdAt: Date.now() + i,
    inputTokens: 0, outputTokens: 0, cost: 0, model: "", estimated: false,
  }));
  await page.route("**/api/sessions/s1/messages", (route) => route.fulfill({ json: messages }));
  await page.goto(`${origin}/en/app/sessions?id=s1`);
  const dividers = page.locator(".context-divider");
  const labels = [
    "OpenClaw responded to /new. Your Wechatai conversation history is preserved.",
    "OpenClaw responded to /reset. Your Wechatai conversation history is preserved.",
  ];
  await expect(dividers).toHaveText(labels);
  await page.reload();
  await expect(dividers).toHaveText(labels);
  await expect(page.locator(".chat-message .message-content")).toHaveText([dialogText, dialogText]);
  await page.locator(".session-messages").screenshot({ path: "test-results/en-workspace/session-native-command-en.png" });
});

test("task detail keeps its address and original user content", async ({ page }) => {
  await fixture(page);
  const url = `${origin}/en/app/tasks/task-1?source=history#result`;
  expect((await page.goto(url))?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Task details" })).toBeVisible();
  await expect(page.getByText("用户原始中文任务", { exact: true })).toBeVisible();
  expect((await page.reload())?.status()).toBe(200);
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("link", { name: "Back to tasks" })).toHaveAttribute(
    "href",
    "/en/app/tasks",
  );
});

for (const scenario of [
  {
    status: "running",
    button: "Stop",
    acknowledgement: "已请求停止云端任务，等待确认。已发生的外部操作无法撤销。",
    guidance: /waiting for cloud confirmation.*cannot be undone/i,
    terminal: "用户请求停止云端任务。\n\n云端任务已停止，本次未扣 credits。",
  },
  {
    status: "finalizing",
    button: "Cancel file reception",
    acknowledgement: "正在取消生成文件的接收，本次不扣 credits。",
    guidance: /cancelling file reception.*no credits.*provider/i,
    terminal: "已取消生成文件的接收，本次未扣 credits；已发生的模型 API 费用以服务商账单为准。",
  },
] as const) {
  test(`cloud task shows the acknowledged ${scenario.button} request after refresh`, async ({ page }) => {
    const task = taskDetail({
      status: scenario.status,
      canCancelFiles: scenario.status === "finalizing",
      result: undefined,
      credits: undefined,
      delivery: "pending",
    });
    await fixture(page, { cloudTask: task });
    await page.goto(origin + "/en/app/tasks/task-1");
    await page.route("**/api/cloud/tasks/task-1/cancel", (route) => {
      expect(route.request().method()).toBe("POST");
      Object.assign(task, { stopping: true, error: scenario.acknowledgement });
      return route.fulfill({ json: task });
    });
    const stop = page.getByRole("button", { name: scenario.button, exact: true });
    await stop.click();
    await expect(stop).toBeDisabled();
    const message = page.locator(".cloud-task .cloud-task-notice, .cloud-task .cloud-task-error");
    await expect(message).toHaveText(scenario.guidance);
    await expect(page.locator(".cloud-task-error")).toHaveCount(0);
    await page.reload();
    await expect(message).toHaveText(scenario.guidance);
    await expect(stop).toBeDisabled();

    Object.assign(task, {
      status: "cancelled",
      stopping: false,
      canCancelFiles: false,
      error: scenario.terminal,
    });
    await page.reload();
    await expect(message).toContainText(/no credits/i);
    await expect(stop).toHaveCount(0);
  });
}

test("cloud task model authentication failure explains recovery and charges", async ({ page }) => {
  const reason = cloudAgentFailureMessage("model_auth");
  const task = taskDetail({
    status: "failed",
    result: undefined,
    credits: undefined,
    error: reason,
  });
  await fixture(page, { cloudTask: task });
  await page.goto(origin + "/en/app/tasks/task-1");
  const error = page.locator(".cloud-task-error");
  await expect(error).toContainText(/check or update.*API key/i);
  await expect(error).toContainText(/no Wechatai credits were charged.*provider.s bill/i);
  await error.screenshot({ path: "test-results/en-workspace/cloud-auth-en.png" });
  task.error = cloudAgentRetryMessage(reason, { hasAttachments: true });
  await page.reload();
  await expect(error).toContainText(/check or update.*API key/i);
  await expect(error).toContainText(/no Wechatai credits were charged.*provider.s bill/i);
  await expect(error).toContainText(/resend.*attachments/i);
});

// Use the server's result preparation and metering with an in-memory task record.
async function showTaskSettlement(
  page: Page,
  outcome: Pick<NonNullable<CloudTask["outcome"]>, "finishReason" | "text" | "task" | "refusal" | "invalidAttachments">,
  maxOutputTokens = MAX_OUTPUT_TOKENS,
  creditUnits: number | null = null,
) {
  const id = "task-1";
  const record = {
    id,
    state: "accepted",
    modelConnection: { maxOutputTokens },
    outcome: { status: "completed", text: "a word".repeat(100), ...outcome },
    invocation: {
      protocolVersion: "1.0",
      runId: id,
      instanceId: "plugin-one",
      pluginId: "wechatai/cloud-agent",
      pluginVersion: "1.0.0",
      sessionId: "session-1",
      messages: [{ role: "user", content: [{ type: "text", text: "Hello" }] }],
      limits: { inputTokens: 1000, outputTokens: 64, outputImages: 0, creditUnits },
    },
  } as CloudTask;
  const store: Pick<CloudAgentStore, "get" | "patch"> = {
    get: () => record,
    patch: (task, changes) => Object.assign(task, changes),
  };
  const prepared = (await prepareCloudAgentResult(store as CloudAgentStore, id))!;
  await fixture(page, {
    cloudTask: taskDetail({
      status: prepared.state,
      error: prepared.error,
      result: prepared.result,
      credits: prepared.meter ? prepared.meter.units / 1000 : undefined,
    }),
  });
  await page.goto(origin + "/en/app/tasks/" + id);
  return prepared;
}

test("a completed clipped result explains the settled charge", async ({ page }) => {
  const result = await showTaskSettlement(page, { finishReason: "stop" });
  expect(result).toMatchObject({
    truncated: true,
    meter: { inputTokens: 1, outputTokens: 64, units: 103 },
  });
  await expect(page.locator(".cloud-task-status")).toHaveText("Completed");
  await expect(page.locator(".cloud-task-result")).toHaveText(result.result);
  await expect(page.locator(".cloud-task-meta")).toContainText("Settled · 0.103 credits");
  await expect(page.locator(".cloud-task-notice")).toContainText(
    /output or credit limit.*charged for the input and the truncated result/i,
  );
  await expect(page.locator(".cloud-task-error")).toHaveCount(0);
  await page.locator(".cloud-task").screenshot({ path: "test-results/en-workspace/task-settlement-en.png" });
});

for (const limit of [2048, MAX_OUTPUT_TOKENS]) {
  test(`an unbilled task at the model output limit (${limit}) gives the available adjustments`, async ({ page }) => {
    const result = await showTaskSettlement(page, { finishReason: "length" }, limit);
    expect(result).toMatchObject({ state: "failed", meter: null });
    const message = page.locator(".cloud-task-error");
    await expect(message).toContainText(/output limit.*no Wechatai credits were charged/i);
    await expect(message).toContainText(/less output.*split the task/i);
    await expect(message).toContainText(/provider.s bill/i);
    if (limit < MAX_OUTPUT_TOKENS)
      await expect(message).toContainText(/increase.*output token limit.*Channels and models/i);
    else await expect(message).not.toContainText(/increase/i);
  });
}

test("an unbilled task over the credit limit explains how to resend", async ({ page }) => {
  const result = await showTaskSettlement(page, { finishReason: "stop" }, MAX_OUTPUT_TOKENS, 0);
  expect(result).toMatchObject({ state: "failed", meter: null });
  await expect(page.locator(".cloud-task-error")).toContainText(
    /per-task credit limit.*no Wechatai credits were charged.*reduce the input.*fewer images.*raise the limit.*resend/i,
  );
});

for (const [outcome, text, guidance] of [
  ["clarification_required", "", /more information.*no Wechatai credits were charged.*add.*resend/i],
  ["partial", "已整理前两章。", /only part of the task.*no Wechatai credits were charged/i],
] as const) {
  test(`unbilled cloud task explains ${outcome}`, async ({ page }) => {
    const prepared = await showTaskSettlement(page, { finishReason: "stop", text, task: { outcome } });
    expect(prepared).toMatchObject({ state: "failed", result: text, meter: null });
    await expect(page.locator(".cloud-task-request pre")).toHaveText("用户原始中文任务");
    await expect(page.locator(".cloud-task-meta")).toContainText("No charges recorded");
    if (text) await expect(page.locator(".cloud-task-result")).toHaveText(text);
    await expect(page.locator(".cloud-task-error")).toHaveText(guidance);
    await page.locator(".cloud-task").screenshot({
      path: `test-results/en-workspace/task-${outcome}.png`,
    });
  });
}

for (const [reason, outcome, result, guidance] of [
  ["refusal", { finishReason: "stop", text: "", refusal: "无法完成这个请求。" }, "无法完成这个请求。", /adjust your request/i],
  ["content_filter", { finishReason: "content_filter", text: "中断的草稿" }, "", /narrow the task scope or adjust your request/i],
] as const) {
  test(`unbilled cloud task explains how to revise the request after ${reason}`, async ({ page }) => {
    const prepared = await showTaskSettlement(page, outcome);
    expect(prepared).toMatchObject({ state: "failed", result, meter: null });
    const output = page.locator(".cloud-task-result");
    if (result) await expect(output).toHaveText(result);
    else await expect(output).toHaveCount(0);
    const feedback = page.locator(".cloud-task-error");
    await expect(feedback).toContainText(guidance);
    await expect(feedback).toContainText("No Wechatai credits were charged");
    await expect(page.locator(".cloud-task-meta")).toContainText("No charges recorded");
    await feedback.screenshot({ path: `test-results/en-workspace/task-${reason}.png` });
  });
}

test("an unbilled cloud task with too many output files explains how to retry", async ({ page }) => {
  const files = Array.from({ length: 5 }, (_, i) => ({
    path: "/outbound/results/" + String(i + 1).repeat(64),
    name: `chapter-${i + 1}.txt`,
    contentType: "text/plain",
    size: 1024,
  }));
  const job = { id: "task-1", workspaceId: "workspace-1", status: "completed" };
  expect(parseJob({ ...job, result: { attachments: files.slice(0, 4) } }).attachments).toHaveLength(4);
  const outcome = parseJob({ ...job, result: { attachments: files } });
  expect(outcome.invalidAttachments).toBe(true);
  const result = await showTaskSettlement(page, outcome);
  expect(result).toMatchObject({ state: "failed", result: "", meter: null });
  const feedback = page.locator(".cloud-task-error");
  await expect(feedback).toContainText(/fewer files.*adjust.*request/i);
  await expect(feedback).toContainText(/no Wechatai credits were charged.*provider.s bill/i);
  await expect(page.locator(".cloud-task-meta")).toContainText("No charges recorded");
  await feedback.screenshot({ path: "test-results/en-workspace/task-output-files.png" });
});

test("administrator notices preserve the original title and body", async ({ page }) => {
  await fixture(page, { userContent: true });
  await page.goto(`${origin}/en/app/notices`);
  await page.getByText("管理员中文公告", { exact: true }).click();
  await expect(
    page.getByRole("dialog").getByText("保留这段中文正文。", { exact: true }),
  ).toBeVisible();
});

test("anonymous return paths retain the English child, query and fragment", async ({ page }) => {
  await fixture(page, { authenticated: false });
  await page.goto(`${origin}/en/app/billing?checkout=cancelled#plans`);
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
    "/en/app/billing?checkout=cancelled#plans",
  );
});

for (const tab of ["overview", "notices", "analytics", "server"]) {
  test(`non-admin users can return to the English workspace from ${tab}`, async ({ page }) => {
    await fixture(page);
    await page.goto(`${origin}/en/app/admin${tab === "overview" ? "" : `?tab=${tab}`}`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Administrators only" })).toBeVisible();
    await expect(main.getByText("Your account does not have administrator access.")).toBeVisible();
    await expect(main.getByRole("button", { name: "New notice" })).toHaveCount(0);
    await main.getByRole("link", { name: "Back to workspace" }).click();
    await expect(page).toHaveURL(`${origin}/en/app`);
  });
}

test("notice failures are localized and can be retried", async ({ page }) => {
  await fixture(page, { failure: "notices" });
  await page.goto(`${origin}/en/app/notices`);
  await expect(page.locator(".notices-page [role=alert]")).toBeVisible();
  await englishUi(page);
  await page.locator(".notices-page").getByRole("button", { name: "Reload" }).click();
  await expect(page.locator(".notices-page [role=alert]")).toBeVisible();
});

test("KimiSeek import explains how to recover when a Free account reaches its channel limit", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  snapshot.plan = "free";
  snapshot.limits.channels = 3;
  expect(snapshot.channels).toHaveLength(3);
  await page.route("**/api/kimiseek/start", (route) => {
    expect(route.request().postDataJSON()).toEqual({ operation: "connect", locale: "en" });
    return route.fulfill({
      status: 403,
      json: { error: "channel_limit", message: "已达到当前会员的渠道数量上限" },
    });
  });
  await page.goto(origin + "/en/app/channels");
  await page.getByRole("button", { name: "Add channel", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Import from KimiSeek", exact: true }).click();
  const guidance = "You have reached your plan's channel limit. Delete an unused channel or review your plan.";
  await expect(dialog.getByRole("alert")).toHaveText(guidance);
  await expect(page.locator(".toast.error")).toContainText(guidance);
  await dialog.screenshot({ path: "test-results/en-workspace/kimiseek-channel-limit.png" });
});

test("KimiSeek email verification returns to the English add channel dialog", async ({ page }) => {
  await fixture(page, { models: true });
  await page.route("**/api/kimiseek/start", (route) =>
    route.fulfill({ status: 403, json: { error: "EMAIL_VERIFICATION_REQUIRED" } }),
  );
  await page.goto(`${origin}/en/app/channels?new=1`);
  await page.getByRole("button", { name: "Import from KimiSeek", exact: true }).click();
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Verify email", exact: true }).click();
  const verify = await popup;
  await verify.waitForURL("**/verify-email?**");
  const callback = new URL(verify.url());
  expect.soft(callback.searchParams.get("returnTo")).toBe("/en/app/channels?new=1");
  callback.searchParams.set("verified", "1");
  await verify.goto(callback.href);
  await verify.getByRole("link", { name: "进入工作台" }).click();
  await expect(verify).toHaveURL(`${origin}/en/app/channels`);
  await expect(verify.locator("html")).toHaveAttribute("lang", "en");
  await expect(verify.getByRole("dialog").getByRole("heading", { name: "Add channel" })).toBeVisible();
});

test("channel configuration and built-in provider labels use English", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/en/app/channels`);
  await page.getByRole("button", { name: "Add channel", exact: true }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await englishUi(page);
  await page.locator("#channel-provider").selectOption("custom");
  await englishUi(page);
});

test("admin overview, tabs and notice editor use English", async ({ page }) => {
  await fixture(page, { admin: true });
  await page.goto(`${origin}/en/app/admin`);
  await expect(page.locator(".admin-kpis")).toBeVisible();
  await englishUi(page);
  for (const tab of ["Traffic", "Users", "Manage notices", "Servers"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await englishUi(page);
  }
  await page.getByRole("button", { name: "Manage notices", exact: true }).click();
  await page.getByRole("button", { name: "New notice", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await englishUi(page);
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
    await page.goto(`${origin}/en/app/admin`);
    await page.getByRole("button", { name: "Traffic", exact: true }).click();
    const sources = page.getByRole("table", { name: "Traffic sources", exact: true });
    await expect(sources.locator("tbody tr")).toHaveText([
      "UTM · 通知2112",
      "google.com1111",
      "(Direct visit)1111",
    ]);
    await mkdir("test-results/en-workspace", { recursive: true });
    await page.screenshot({
      path: `test-results/en-workspace/admin-traffic-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await page.goto(`${origin}/app/admin?tab=analytics`);
    await expect(
      page.getByRole("table", { name: "访问来源", exact: true }).locator("tbody tr"),
    ).toHaveText(["UTM · 通知2112", "google.com1111", "（直接访问）1111"]);
  });

test("all plugin configuration dialogs and character settings use English", async ({ page }) => {
  await fixture(page, { models: true });
  await page.goto(`${origin}/en/app/plugins`);
  const configure = page.locator('.plugin-entry button[aria-label^="Configure "]');
  await expect(configure.first()).toBeVisible();
  const count = await configure.count();
  expect(count).toBe(10);
  for (let index = 0; index < count; index++) {
    await configure.nth(index).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await englishUi(page, true);
    const choose = page.getByRole("button", { name: "Use this character", exact: true });
    if (await choose.count()) {
      await page.getByRole("button", { name: "Create your own character", exact: true }).click();
      await page.getByRole("tab", { name: "Story & dialogue", exact: true }).click();
      await englishUi(page, true);
      await dialog.getByRole("button", { name: "Close", exact: true }).click();
      await configure.nth(index).click();
      await choose.click();
      await englishUi(page, true);
      for (const tab of ["Story & dialogue", "Lorebook · 1"]) {
        await page.getByRole("tab", { name: tab, exact: true }).click();
        await englishUi(page, true);
      }
    }
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
});

for (const [kind, title, status] of [
  ["openclaw", "OpenClaw", "Connected"],
  ["hermes", "Hermes", "Connected"],
  ["muse", "Muse", "Connected"],
  ["grok", "Grok Bot", "Configured"],
] as const)
  test(`saved ${kind} configuration uses English connection status`, async ({ page }) => {
    await fixture(page, { remotePlugin: kind });
    await page.goto(`${origin}/en/app/plugins`);
    await page.locator(`.plugin-entry[aria-label="${title}"]`).getByRole("button").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".plugin-config-selector .plugin-status")).toHaveText(status);
    await expect(
      dialog.getByRole("heading", { name: "用户自定义配置", exact: true }),
    ).toBeVisible();
    if (kind === "openclaw") {
      await mkdir("test-results/en-workspace", { recursive: true });
      await page.screenshot({
        path: "test-results/en-workspace/remote-status-desktop.png",
        fullPage: true,
        animations: "disabled",
      });
    }
    await page.goto(`${origin}/app/plugins`);
    await page.locator(`.plugin-entry[aria-label="${title}"]`).getByRole("button").click();
    await expect(
      page.getByRole("dialog").locator(".plugin-config-selector .plugin-status"),
    ).toHaveText(kind === "grok" ? "已配置" : "已连接");
  });

test("personal assistant test requests an English preview notice and preserves the reply", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true, personal: true });
  const path = `/api/plugins/${snapshot.plugins![0].id}/test`;
  const notice = "Test mode: Notes, transactions, and reminders were not saved. No reminders will be sent.";
  await page.route(origin + path, (route) =>
    route.fulfill({ json: { text: `模型原文\n\n${notice}`, cost: 0.219 } }),
  );
  await page.goto(origin + "/en/app/plugins");
  await page.locator('.plugin-entry[aria-label="Personal assistant"]').getByRole("button").click();
  await page.getByRole("button", { name: "Test configuration", exact: true }).click();
  await page.getByLabel("Test question").fill("Show today's tasks.");
  const posted = page.waitForRequest(origin + path);
  await page.getByRole("button", { name: "Start test", exact: true }).click();
  expect((await posted).postDataJSON()).toEqual({ query: "Show today's tasks.", locale: "en" });
  const result = page.locator(".research-test-result");
  await expect(result).toContainText("模型原文");
  await expect(result).toContainText(notice);
  await expect(result).toContainText("0.219 credits");
  await result.screenshot({ path: "test-results/en-workspace/personal-preview-en.png" });
});

test("image preview requests English and exposes the generated image name", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  snapshot.plugins = [{
    id: "art", pluginId: "wechatai/image-generation", version: "1.2.0", name: "Art",
    shortcut: "art", modelId: snapshot.assistants[0].id, hasKey: true, enabled: true,
    createdAt: 1, waitingMessageEnabled: false, waitingMessage: "",
  }];
  const asset = "/api/assets/52adc0b1-b9cf-43a8-a7ec-b36186b59e22";
  const path = origin + "/api/plugins/art/test";
  await page.route(path, (route) => route.fulfill({
    json: { text: `![AI-generated image](${asset})`, cost: 5.005 },
  }));
  await page.route(origin + asset, (route) => route.fulfill({ path: "public/favicon.svg" }));
  await page.goto(origin + "/en/app/plugins");
  await page.locator('.plugin-entry[aria-label="AI image generation"]').getByRole("button").click();
  await page.getByRole("button", { name: "Test configuration", exact: true }).click();
  await page.getByLabel("Image description").fill("cat");
  const posted = page.waitForRequest(path);
  await page.getByRole("button", { name: "Start test", exact: true }).click();
  expect((await posted).postDataJSON()).toEqual({ query: "cat", locale: "en" });
  await expect(page.getByRole("img", { name: "AI-generated image" })).toHaveAttribute("src", asset);
});

test("DS Chat requests English sources and displays the API charge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  snapshot.plugins = [
    {
      id: "research",
      pluginId: "wechatai/web-research",
      version: "1.3.0",
      name: "Research",
      shortcut: "research",
      modelId: snapshot.assistants[0].id,
      searchProvider: "tavily",
      searchEndpoint: "https://search.example.com",
      searchModel: "",
      maxSearches: 3,
      maxReads: 3,
      enabled: true,
      hasKey: true,
      createdAt: 1,
    },
  ];
  const path = origin + "/api/plugins/research/test";
  await page.route(path, (route) =>
    route.fulfill({
      json: {
        text: "Verified answer [1].\n\nSources:\n[1. 官方资料](https://docs.example.com/article)",
        cost: 0.035,
      },
    }),
  );
  await page.goto(origin + "/en/app/plugins");
  await page.locator('.plugin-entry[aria-label="DS Chat"]').getByRole("button").click();
  await page.getByRole("button", { name: "Test configuration", exact: true }).click();
  const query = "Find the official source.";
  await page.getByLabel("Test question").fill(query);
  const posted = page.waitForRequest(path);
  await page.getByRole("button", { name: "Start test", exact: true }).click();
  expect((await posted).postDataJSON()).toEqual({ query, locale: "en" });
  const result = page.locator(".research-test-result");
  await expect(result).toContainText("Verified answer [1].");
  await expect(result).toContainText("Sources:");
  await expect(result.getByRole("link", { name: "1. 官方资料" })).toHaveAttribute(
    "href",
    "https://docs.example.com/article",
  );
  await expect(result).toContainText("0.035 credits");
});

test("Check service status requests English and shows the latest cloud usage", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  snapshot.plugins = [
    {
      id: "saved-cloud",
      pluginId: "wechatai/cloud-agent",
      version: "1.0.0",
      name: "My cloud assistant",
      shortcut: "cloud",
      modelId: snapshot.assistants[0].id,
      enabled: true,
      hasKey: true,
      waitingMessageEnabled: false,
      waitingMessage: "",
      status: snapshot.cloudAgent,
      createdAt: Date.now(),
    },
  ];
  const status = { ...snapshot.cloudAgent, usedToday: 3, active: 1, maxActive: 2 };
  await page.route("**/api/plugins/saved-cloud/test", (route) => {
    const text = route.request().postDataJSON()?.locale === "en"
      ? cloudServiceStatusText(status)
      : "云端服务已配置";
    return route.fulfill({ json: { cost: 0, text } });
  });
  await page.goto(origin + "/en/app/plugins?plugin=wechatai%2Fcloud-agent&config=saved-cloud");
  await page.getByRole("button", { name: "Check service status" }).click();
  const result = page.getByRole("dialog").getByRole("status").filter({ hasText: "Send a task in WeChat" });
  await expect(result).toContainText("3 of 30 tasks used today. 1 of 2 running.");
  await result.click({ trial: true });
  await result.screenshot({ path: "test-results/en-workspace/cloud-service-status-en.png" });
  await page.getByRole("button", { name: "Edit configuration" }).click();
  await expect(page.getByRole("dialog").getByText(/Xiaowei is available to Plus members/)).toContainText(
    "Execution limits apply separately. Internal model and tool usage",
  );
});

test("saved Grok editor uses English connection status on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await fixture(page, { remotePlugin: "grok" });
  await page.goto(`${origin}/en/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Grok Bot"]').getByRole("button").click();
  await page.getByRole("button", { name: "Edit configuration", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Connect Grok Bot", exact: true });
  await expect(dialog.locator(".claw-connection strong")).toHaveText("Grok Bot Configured");
  await expect(dialog.getByLabel("Configuration name", { exact: true })).toHaveValue(
    "用户自定义配置",
  );
  await mkdir("test-results/en-workspace", { recursive: true });
  await page.screenshot({
    path: "test-results/en-workspace/grok-status-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("ledger and billing localize the same quantities and currency", async ({ page }) => {
  await fixture(page, { ledger: true });
  await page.goto(`${origin}/en/app/credits`);
  await expect(page.locator(".ledger-row")).toHaveCount(2);
  await expect(page.locator(".credits-page .page-head p")).toHaveText(
    "View plan credits, model usage, top-ups, and other changes to your balance.",
  );
  await englishUi(page);
  const localized = await page.locator(".ledger-row").evaluateAll((rows) =>
    rows.map((row) => ({
      amount: row.querySelector("b")?.textContent,
      time: row.querySelector("time")?.getAttribute("datetime"),
    })),
  );
  await expect(page.getByText("Actual usage 0.548 credits", { exact: true })).toBeVisible();
  expect(localized.map((row) => row.amount)).toEqual(["-0.548", "+1,000"]);
  const rules = page.locator(".credit-rules");
  await rules.locator("summary").click();
  await expect(rules.getByText(
    "Your balance can become negative after settlement. Credits from your plan, top-ups, and referral rewards first repay outstanding debt. Any remaining debt carries forward. Referral rewards never expire.",
    { exact: true },
  )).toBeVisible();
  await expect(rules).toContainText("View billing guide.");
  await expect(rules.locator("small")).toContainText(
    "Execution limits apply separately. Cloud tasks are charged",
  );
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
  await page.goto(`${origin}/en/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  const expectPrices = async (locale: string) => {
    const [plus, pro, pack] = prices(locale);
    await expect(page.locator(".plan-plus .plan-price")).toContainText(plus);
    await expect(page.locator(".plan-pro .plan-price")).toContainText(pro);
    await expect(page.locator(".credit-pack-options strong").first()).toContainText(pack);
  };
  await expectPrices("en-US");
  await expect(page.locator(".credit-pack-options")).toContainText("5,000 credits");
  await expect(page.locator(".billing-footnote")).toContainText(
    "membership and credits. Xiaowei is available to Plus members when the operator enables the service. It uses your configured text model.",
  );
  await page.goto(`${origin}/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await expectPrices("zh-CN");
});

test("unknown workspace paths fall back to the English dashboard", async ({ page }) => {
  await fixture(page);
  expect((await page.goto(`${origin}/en/app/missing`))?.status()).toBe(200);
  await expect(page).toHaveURL(`${origin}/en/app`);
  await englishUi(page);
});

test("model names that match product labels retain their original text", async ({ page }) => {
  await fixture(page, { models: true, userContent: true });
  await page.goto(`${origin}/en/app/channels`);
  await expect(page.locator('.channel-model-name strong[title="通知"]')).toHaveText("通知");
  await page.goto(`${origin}/en/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Roleplay"]').getByRole("button").click();
  await page.getByRole("button", { name: "Use this character", exact: true }).click();
  await expect(
    page.getByRole("dialog").locator("option").filter({ hasText: "OpenAI / 通知" }),
  ).toHaveCount(1);
});

test("a blank channel name saves the displayed provider default and preserves custom names", async ({ page }) => {
  await fixture(page);
  await page.goto(origin + "/en/app/channels");
  for (const custom of ["", "我的 Qwen"]) {
    await page.getByRole("button", { name: "Add channel", exact: true }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#channel-provider").selectOption("qwen");
    await dialog.locator(".provider-advanced summary").click();
    const name = dialog.getByLabel("Channel name", { exact: true });
    const preset = "Qwen (Alibaba Cloud Bailian)";
    await expect(name).toHaveAttribute("placeholder", preset);
    await name.fill(custom);
    await dialog.getByLabel("API Key", { exact: true }).fill("fixture-key");
    const post = page.waitForRequest(
      (r) => r.method() === "POST" && new URL(r.url()).pathname === "/api/channels",
    );
    await dialog.getByRole("button", { name: "Save and fetch models" }).click();
    expect((await post).postDataJSON().name).toBe(custom || preset);
    await expect(page.getByRole("heading", { name: custom || preset, exact: true })).toBeVisible();
  }
  await page.locator(".channel-card-grid").screenshot({
    path: "test-results/en-workspace/channel-names-en.png",
  });
});

test("fetching models uses the English default shown by Add model", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  const channel = snapshot.channels[0];
  const imported = { ...snapshot.assistants[0], id: "atlas", name: "Atlas", model: "atlas" };
  snapshot.assistants = [];
  await page.goto(origin + "/en/app/channels");
  await page.getByRole("button", { name: `Add a model to ${channel.name}` }).click();
  const prompt = page.getByLabel("System prompt (optional)");
  const manualDefault = await prompt.inputValue();
  expect(manualDefault).toContain("clear, concise English");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.route("**/api/channels/*/models/import", async (route) => {
    const locale = route.request().postDataJSON()?.locale;
    imported.systemPrompt = locale === "en" ? manualDefault : "请用清晰简洁的中文回答。";
    snapshot.assistants = [imported];
    await route.fulfill({ json: { total: 1, imported: 1, limited: 0, invalid: 0, existing: 0 } });
  });
  await page.getByRole("button", { name: `Fetch available models for ${channel.name}` }).click();
  await page.getByRole("button", { name: "Edit model Atlas" }).click();
  await expect(prompt).toHaveValue(manualDefault);
  await prompt.locator("..").screenshot({ path: "test-results/en-workspace/imported-model-prompt.png" });
});

test("channel catalog access explains a rejected API key on save and refetch", async ({ page }) => {
  await fixture(page);
  const catalog = "**/api/channels/*/models/import";
  await page.route(catalog, (route) =>
    route.fulfill({
      status: 502,
      json: {
        error: "models_unauthorized",
        message: "获取模型失败，请检查渠道 API Key 是否有效及是否有查看模型的权限",
      },
    }),
  );
  await page.goto(`${origin}/en/app/channels`);
  await page.getByRole("button", { name: "Add channel", exact: true }).first().click();
  await page.locator("#channel-provider").selectOption("openai");
  await page.locator("#channel-api-key").fill("fixture-invalid");
  await page.getByRole("button", { name: "Save and fetch models" }).click();

  const result = page.locator(".channel-import-result");
  const guidance = /check.*API key.*valid.*permission to list models/i;
  await expect(result).toContainText(/Channel saved/);
  await expect.soft(result).toContainText(guidance);
  const refetch = page.getByRole("button", { name: "Fetch available models for OpenAI" });
  await refetch.click();
  await expect(result).not.toContainText("Channel saved");
  await expect(result).toContainText(guidance);
  await page.locator(".channel-card").screenshot({ path: "test-results/en-workspace/channel-key-en.png" });

  await page.getByRole("button", { name: "Edit channel OpenAI" }).click();
  await page.locator("#channel-api-key").fill("fixture-authorized");
  const saved = page.waitForRequest((request) => request.method() === "PATCH" && request.url().includes("/api/channels/"));
  await page.getByRole("button", { name: "Save channel", exact: true }).click();
  expect((await saved).postDataJSON().apiKey).toBe("fixture-authorized");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.unroute(catalog);
  await refetch.click();
  await expect(result).toContainText(/Imported [1-9]\d* models/);
  await expect(page.locator(".channel-card")).toHaveCount(1);
});

test("a redirected model catalog points to the provider's final API URL", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const channel = snapshot.channels[0];
  const catalog = `**/api/channels/${channel.id}/models/import`;
  await page.route(catalog, (route) => route.fulfill({
    status: 502,
    json: { error: "models_redirect", message: "上游返回了跳转，请将渠道地址改为供应商提供的最终 API 地址" },
  }));
  await page.goto(origin + "/en/app/channels");
  const fetchModels = page.getByRole("button", { name: `Fetch available models for ${channel.name}` });
  await fetchModels.click();
  const result = page.locator(".channel-import-result.is-error");
  await expect(result).toHaveText(/redirect.*provider.s final API URL/i);
  await result.screenshot({ path: "test-results/en-workspace/catalog-redirect-en.png" });

  await page.getByRole("button", { name: `Edit channel ${channel.name}` }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Custom endpoint" }).click();
  const finalUrl = "https://final.example.com/v1";
  await dialog.getByLabel("Base URL").fill(finalUrl);
  await dialog.getByLabel("API Key", { exact: true }).fill("fixture-key");
  const saved = page.waitForRequest((r) => r.method() === "PATCH" && r.url().endsWith(`/channels/${channel.id}`));
  await dialog.getByRole("button", { name: "Save channel" }).click();
  expect((await saved).postDataJSON().baseUrl).toBe(finalUrl);
  await expect(dialog).toHaveCount(0);
  await page.unroute(catalog);
  await fetchModels.click();
  await expect(page.locator(".channel-import-result")).toHaveText(/Imported [1-9]\d* models/i);
});

for (const [reason, message, guidance] of [
  ["unsupported", "上游未提供模型列表接口，请手动添加模型", /does not provide a model list.*Add model/i],
  ["format", "上游返回的模型列表格式不正确，请手动添加模型", /model list.*format.*Add model/i],
] as const) {
  test(`catalog error models_${reason} points to Add model`, async ({ page }) => {
    const snapshot = await fixture(page, { models: true });
    const channel = snapshot.channels[0];
    await page.route(`**/api/channels/${channel.id}/models/import`, (route) =>
      route.fulfill({
        status: 502,
        json: { error: `models_${reason}`, message },
      }),
    );
    await page.goto(origin + "/en/app/channels");
    await page.getByRole("button", { name: `Fetch available models for ${channel.name}` }).click();
    const result = page.locator(".channel-import-result.is-error");
    await expect(result).toHaveText(guidance);
    await result.screenshot({ path: `test-results/en-workspace/model-list-${reason}.png` });
    await page.getByRole("button", { name: `Add a model to ${channel.name}` }).click();
    await expect(page.getByRole("dialog").getByLabel("Model ID", { exact: true })).toBeEditable();
  });
}

test("Test model sends the English locale and displays the successful reply and charge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { assistants } = await fixture(page, { models: true });
  const model = assistants[0];
  const url = origin + `/api/models/${model.id}/test`;
  await page.route(url, (route) =>
    route.fulfill({ json: { text: "Connection successful", cost: 0.006 } }),
  );
  await page.goto(origin + "/en/app/channels");
  const posted = page.waitForRequest(url);
  await page.getByRole("button", { name: `Test model ${model.name}`, exact: true }).click();
  expect((await posted).postDataJSON()).toEqual({ locale: "en" });
  const notice = page.locator(".toast");
  await expect(notice).toContainText("Connection successful · Used 0.006 credits");
  await notice.screenshot({ path: "test-results/en-workspace/test-model-success-en.png" });
});

for (const [status, message, guidance] of [
  [401, "模型服务返回 401，请检查 Key、模型名称和余额", /401.*API key.*model.*balance/i],
  [404, "模型服务返回 404，请检查渠道 Base URL、接口协议和模型 ID 是否匹配服务商文档", /404.*Base URL.*protocol.*model ID/i],
] as const) {
  test(`Test model explains how to correct an upstream ${status}`, async ({ page }) => {
    const { assistants } = await fixture(page, { models: true });
    const model = assistants[0];
    await page.route(`**/api/models/${model.id}/test`, (route) =>
      route.fulfill({ status: 502, json: { error: "model_http_error", message } }),
    );
    await page.goto(origin + "/en/app/channels");
    await page.getByRole("button", { name: `Test model ${model.name}`, exact: true }).click();
    const notice = page.locator(".toast.error");
    await expect(notice).toContainText(guidance);
    await notice.screenshot({ path: `test-results/en-workspace/test-model-${status}.png` });
  });
}

for (const kind of ["model", "channel"] as const) {
  test(`deleting a ${kind} explains which personal assistant data survives`, async ({ page }) => {
    const { assistants, channels } = await fixture(page, { models: true, personal: true });
    const model = assistants[0];
    const channel = channels.find((item) => item.id === model.channelId)!;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + "/en/app/channels");
    await page.getByRole("button", {
      name: `Delete ${kind} ${kind === "model" ? model.name : channel.name}`,
      exact: true,
    }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(/personal assistant configurations and their records are kept/i);
    await expect(dialog).toContainText(/select a new answer model/i);
    await expect(dialog).toContainText(/other linked plugin configurations are permanently deleted/i);
    await expect(dialog).toContainText(/permanently deletes.*related conversation messages/i);
    await dialog.screenshot({ path: `test-results/en-workspace/delete-${kind}-en.png` });
  });
}

test("Test model explains billing for an ordinary provider 402", async ({ page }) => {
  const { assistants } = await fixture(page, { models: true });
  const model = assistants[0];
  const error = upstreamPaymentError({ APP_URL: origin } as Env, model.baseUrl, 402)!;
  expect(error.code).toBe("upstream_payment_required");
  await page.route(`**/api/models/${model.id}/test`, (route) =>
    route.fulfill({ status: error.status, json: { error: error.code, message: error.message } }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/en/app/channels");
  await page.getByRole("button", { name: `Test model ${model.name}`, exact: true }).click();
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText(/check your balance and billing status with your model provider/i);
  await expect(notice).toContainText(/provider bills.*separately/i);
  await expect(notice).toContainText("No Wechatai credits were charged");
  await notice.screenshot({ path: "test-results/en-workspace/test-model-provider-402.png" });
});

for (const [code, message, guidance] of [
  ["model_test_cooldown", "该渠道刚刚测试失败，请稍后再试。", /test on this channel just failed.*wait.*before testing/i],
  ["model_test_limit", "过去一小时的模型测试次数已用完，请稍后再试。", /hourly model test limit.*try again.*hour/i],
] as const) {
  test(`Test model explains the wait for ${code}`, async ({ page }) => {
    const { assistants } = await fixture(page, { models: true });
    const model = assistants[0];
    await page.route(`**/api/models/${model.id}/test`, (route) =>
      route.fulfill({ status: 429, json: { error: code, message } }),
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + "/en/app/channels");
    await page.getByRole("button", { name: `Test model ${model.name}`, exact: true }).click();
    const notice = page.locator(".toast.error");
    await expect(notice).toContainText(guidance);
    await notice.screenshot({ path: `test-results/en-workspace/${code}.png` });
  });
}

test("Test model explains KimiSeek charges and points to the channel top-up", async ({ page }) => {
  const { channels, assistants } = await fixture(page, { models: true });
  const model = assistants[0];
  const channel = channels.find((item) => item.id === model.channelId)!;
  Object.assign(channel, { name: "KimiSeek", integration: "kimiseek", baseUrl: "https://api.kimiseek.app/v1" });
  const error = upstreamPaymentError({ APP_URL: origin } as Env, channel.baseUrl, 402)!;
  await page.route("**/api/kimiseek/balance", (route) =>
    route.fulfill({ json: { amount: 0, checkedAt: Date.now() } }),
  );
  await page.route(`**/api/models/${model.id}/test`, (route) =>
    route.fulfill({ status: error.status, json: { error: error.code, message: error.message } }),
  );
  await page.goto(origin + "/en/app/channels");
  const card = page.locator(".channel-card").filter({ has: page.getByRole("heading", { name: "KimiSeek" }) });
  await card.getByRole("button", { name: `Test model ${model.name}`, exact: true }).click();
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText(/KimiSeek balance.*no Wechatai credits were charged.*Top-up/i);
  await expect(card.getByRole("button", { name: "Top-up", exact: true })).toBeEnabled();
  await notice.screenshot({ path: "test-results/en-workspace/test-model-kimiseek.png" });
});

test("a linked KimiSeek channel can retry a failed English top-up", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { channels } = await fixture(page, { models: true });
  Object.assign(channels[0], { name: "KimiSeek", integration: "kimiseek" });
  await page.route("**/api/kimiseek/balance", (route) =>
    route.fulfill({ json: { amount: 0, currency: "CNY", checkedAt: Date.now() } }),
  );
  await page.route("**/api/kimiseek/start", (route) =>
    route.fulfill({ json: { flowId: "top-up", url: "about:blank" } }),
  );
  await page.route("**/api/kimiseek/status/top-up", (route) =>
    route.fulfill({ json: { status: "failed", operation: "recharge", message: "KimiSeek 关联服务暂不可用，请稍后重试" } }),
  );
  await page.goto(origin + "/en/app/channels");
  const topUp = page.getByRole("button", { name: "Top-up", exact: true });
  const start = page.waitForRequest("**/api/kimiseek/start");
  await topUp.click();
  expect.soft((await start).postDataJSON()).toEqual({ operation: "recharge", locale: "en" });
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText("select Top-up to try again");
  await notice.screenshot({ path: "test-results/en-workspace/kimiseek-top-up-failure.png" });
  const retry = page.waitForRequest("**/api/kimiseek/start");
  await topUp.click();
  expect((await retry).postDataJSON()).toEqual({ operation: "recharge", locale: "en" });
});

test("channel model protocol guidance uses English and preserves the model name", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const audio = snapshot.assistants.find((model) => model.model === "gpt-4.1-mini")!;
  // The saved audio model remains on the channel after it switches to Responses.
  Object.assign(audio, { model: "gpt-audio-1.5", name: "我的语音模型" });
  await page.goto(`${origin}/en/app/channels`);
  const row = page.locator(".channel-model-row").filter({ has: page.getByTitle(audio.name, { exact: true }) });
  await expect(row.locator("strong")).toHaveText(audio.name);
  const guidance = row.locator(".form-error");
  await expect(guidance).toContainText(/only supports OpenAI Chat Completions.*Custom endpoint/);
  expect(await guidance.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await expect(row.getByRole("button", { name: /^(Use|Test) model/ })).toHaveCount(0);
  await expect(row.getByRole("button", { name: `Edit model ${audio.name}` })).toBeVisible();
  await row.screenshot({ path: "test-results/en-workspace/channel-protocol-en.png" });
});

test("channel model ID conflict points to the existing model", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const model = snapshot.assistants.find((item) => item.model === "gpt-4.1-mini")!;
  await page.route(`**/api/channels/${model.channelId}/models`, (route) => {
    expect(route.request().postDataJSON().model).toBe(model.model);
    return route.fulfill({
      status: 400,
      json: { error: "model_exists", message: "这个渠道已添加该模型 ID，请直接选择或编辑现有模型" },
    });
  });
  await page.goto(`${origin}/en/app/channels`);
  await page.getByRole("button", { name: "Add a model to OpenAI" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Display name", { exact: true }).fill("My alternate name");
  await dialog.getByLabel("Model ID", { exact: true }).fill(model.model);
  await dialog.getByRole("button", { name: "Save model" }).click();
  await expect(dialog.getByRole("alert")).toContainText(/model ID.*already.*select or edit the existing model/i);
  await dialog.getByRole("alert").screenshot({ path: "test-results/en-workspace/model-exists-en.png" });

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: `Edit model ${model.name}`, exact: true }).click();
  await expect(dialog.getByLabel("Display name", { exact: true })).toHaveValue(model.name);
  await expect(dialog.getByPlaceholder("Enter the model ID supplied by your provider")).toHaveValue(model.model);
});

test("Get QR code creates the first English WeChat link and its name survives refresh", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page);
  await page.route("**/api/wechat/bind", async (route) => {
    const locale = route.request().postDataJSON()?.locale;
    snapshot.connection = { status: "waiting", qrUrl: "https://example.test/qr" };
    snapshot.selectedConnectionId = "default";
    snapshot.connections = [{
      ...snapshot.connection, id: "default", name: locale === "en" ? "My WeChat" : "我的微信",
      createdAt: Date.now(), paused: false, currentSessionId: "",
    }];
    await route.fulfill({ json: snapshot });
  });
  await page.goto(origin + "/en/app/wechat");
  const selected = page.locator("#wechat-link-select option:checked");
  await expect(selected).toHaveText("No connections yet");
  await page.getByRole("button", { name: "Get QR code", exact: true }).click();
  await expect(selected).toHaveText("My WeChat · Awaiting connection");
  await page.route("**/api/wechat/links/default/rebind", (route) => route.fulfill({
    status: 429,
    json: { error: "qr_cooldown", message: "二维码刚刚申请过，请稍等 30 秒再重新获取。" },
  }));
  await page.getByRole("button", { name: "Generate new QR code", exact: true }).click();
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText("Wait 30 seconds after the last QR code request before generating a new one.");
  await notice.screenshot({ path: "test-results/en-workspace/qr-cooldown-en.png" });
  await page.reload();
  await expect(page.locator(".binding-card h2")).toHaveText("My WeChat");
  await expect(selected).toHaveText("My WeChat · Awaiting connection");
  await page.locator(".wechat-link-toolbar").screenshot({ path: "test-results/en-workspace/first-wechat-link-en.png" });
});

test("connection and post-save model import failures use English", async ({ page }) => {
  await fixture(page, { connectionError: true, failure: "models/import" });
  await page.goto(`${origin}/en/app/wechat`);
  await expect(page.locator(".form-error")).toBeVisible();
  await englishUi(page);
  await page.goto(`${origin}/en/app/channels`);
  await page.getByRole("button", { name: "Add channel", exact: true }).first().click();
  await page.locator("#channel-provider").selectOption("openai");
  await page.locator("#channel-api-key").fill("fixture-key");
  await page.getByRole("button", { name: "Save and fetch models", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".channel-card")).toHaveCount(1);
  await englishUi(page);
});

for (const [section, failure] of [
  ["billing", "billing/catalog"],
  ["invite", "referrals"],
  ["tasks", "cloud/tasks"],
  ["sessions", "sessions"],
  ["admin", "admin/overview"],
]) {
  test(`English ${section} load failure stays localized`, async ({ page }) => {
    await fixture(page, { failure, admin: true });
    await page.goto(`${origin}/en/app/${section}`);
    await expect(
      page.getByText("Could not complete the operation. Try again").first(),
    ).toBeVisible();
    await englishUi(page);
  });
}

test("the assistants alias activates the channels navigation item", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/en/app/assistants`);
  const selected = page.locator("aside nav a.active");
  await expect(selected).toHaveAttribute("href", "/en/app/channels");
  await expect(selected).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Channels and models", exact: true }),
  ).toBeVisible();
});

for (const checkout of [
  "success&session_id=fixture",
  "cancelled",
  "cancelled&tag=one&tag=two",
  "portal",
]) {
  test(`billing restores English after ${checkout}`, async ({ page }) => {
    await fixture(page);
    if (checkout.startsWith("success")) {
      await page.route("**/api/billing/checkout-status?*", (route) =>
        route.fulfill({ json: { status: "paid", kind: "plus", credits: 0 } }),
      );
    }
    await page.goto(`${origin}/en/app/billing`);
    await expect(page.locator(".billing-page")).toBeVisible();
    await page.evaluate(() => {
      sessionStorage.setItem(
        "wechatai:billing-return:alex@example.test",
        "/en/app/billing?source=plugin#plans",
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
      `${origin}/en/app/billing?source=plugin${suffix ? `&${suffix.slice(1)}` : ""}#plans`,
    );
    await expect(
      page.getByRole("link", { name: "Continue configuring your plugin" }),
    ).toHaveAttribute(
      "href",
      "/en/app/plugins?plugin=wechatai%2Fopenclaw&action=edit&config=fixture-config",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    if (checkout.startsWith("success") || checkout.includes("tag=")) {
      await page.getByRole("button", { name: "Close payment notice", exact: true }).click();
      const retained = checkout.includes("tag=") ? "&tag=one&tag=two" : "";
      await expect(page).toHaveURL(`${origin}/en/app/billing?source=plugin${retained}#plans`);
    }
  });
}

for (const status of ["paid", "pending"]) {
  test(`ordinary billing navigation clears the ${status} checkout notice`, async ({ page }) => {
    await fixture(page);
    await page.route("**/api/billing/checkout-status?*", (route) =>
      route.fulfill({ json: { status, kind: "plus", credits: 0 } }),
    );
    await page.goto(`${origin}/en/app/billing?checkout=success&session_id=previous`);
    const notice = page.locator(".billing-page [role=status]");
    await expect(notice).toContainText(
      status === "paid" ? "Payment successful" : "Confirming payment",
    );

    await page.locator('aside nav a[href="/en/app/billing"]').click();
    await expect(page).toHaveURL(`${origin}/en/app/billing`);
    await expect(notice).toHaveCount(0);
  });
}

async function enableBillingOffers(page: Page) {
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
}

test("Renew Plus asks the customer to refresh while payment is being confirmed", async ({ page }) => {
  await fixture(page);
  await enableBillingOffers(page);
  await page.route("**/api/billing/checkout", (route) =>
    route.fulfill({
      status: 409,
      json: { error: "payment_processing", message: "支付正在确认，请稍后刷新" },
    }),
  );
  await page.goto(origin + "/en/app/billing");
  await page.getByRole("button", { name: "Renew Plus · Yearly", exact: true }).click();
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText("Your payment is being confirmed. Please refresh in a moment.");
  await notice.screenshot({ path: "test-results/en-workspace/payment-processing-en.png" });
});

for (const flow of ["checkout", "portal", "plugin"]) {
  test(`the ${flow} action preserves return intent before leaving the site`, async ({ page }) => {
    const snapshot = await fixture(page, { models: true });
    if (flow === "plugin") snapshot.plan = "free";
    let checkoutChecks = 0;
    await enableBillingOffers(page);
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
    const entry = flow === "plugin" ? "/en/app/plugins" : "/en/app/billing";
    await page.goto(`${origin}${entry}?source=fixture${previousPayment}#plans`);
    if (flow === "portal")
      await expect(
        page.getByText("Payment successful. Your Plus membership expiry has been updated.", {
          exact: true,
        }),
      ).toBeVisible();
    if (flow === "plugin") {
      await page.getByRole("button", { name: "Configure Xiaowei", exact: true }).click();
      await expect(page.getByRole("article", { name: "Plus Yearly", exact: true })).toBeVisible();
      await expect(page.getByRole("article", { name: "Pro Yearly", exact: true })).toBeVisible();
      await englishUi(page);
      await page.getByRole("button", { name: "Get yearly Plus", exact: true }).click();
    } else {
      await page
        .getByRole("button", {
          name: flow === "portal" ? "Manage subscription" : "Renew Plus · Yearly",
          exact: true,
        })
        .click();
    }
    await expect(page).toHaveURL(paymentUrl);
    expect(payload).toEqual(flow === "portal" ? {} : { offerId: "plus_yearly" });
    const isCheckout = flow !== "portal";
    const checkoutReturn = "checkout=cancelled&offer=plus_yearly";
    await page.goto(`${origin}/app/billing${isCheckout ? `?${checkoutReturn}` : ""}`);
    const returnedPath = `/en/app/billing?source=fixture${isCheckout ? `&${checkoutReturn}` : ""}#plans`;
    await expect(page).toHaveURL(origin + returnedPath);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    if (flow === "portal") {
      await expect(page.locator(".billing-page")).toBeVisible();
      await expect(
        page.getByText("Payment successful. Your Plus membership expiry has been updated.", {
          exact: true,
        }),
      ).toHaveCount(0);
      expect(checkoutChecks).toBe(1);
    }
    if (flow === "plugin") {
      const returnLink = page.getByRole("link", { name: "Return to plugin settings", exact: true });
      await expect(returnLink).toBeVisible();
      await page.getByRole("button", { name: "Close payment notice", exact: true }).click();
      await expect(page).toHaveURL(
        `${origin}/en/app/billing?source=fixture&offer=plus_yearly#plans`,
      );
      await returnLink.click();
      await expect(page).toHaveURL(
        `${origin}/en/app/plugins?plugin=wechatai%2Fcloud-agent&action=create`,
      );
      await expect(page.getByRole("article", { name: "Plus Yearly", exact: true })).toBeVisible();
      expect(
        await page.evaluate(() =>
          sessionStorage.getItem("wechatai:plugin-upgrade:alex@example.test"),
        ),
      ).toBeNull();
    }
  });
}

test("English billing return waits for the account when the session arrives late", async ({
  page,
}) => {
  const options = { sessionDelay: 0 };
  await fixture(page, options);
  await page.goto(`${origin}/en/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.setItem(
      "wechatai:billing-return:alex@example.test",
      "/en/app/billing?source=plugin#plans",
    );
  });
  options.sessionDelay = 1000;
  await page.goto(`${origin}/app/billing?checkout=cancelled`);
  await expect(page).toHaveURL(`${origin}/en/app/billing?source=plugin&checkout=cancelled#plans`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem("wechatai:billing-return:alex@example.test")),
    )
    .toBeNull();
});

for (const width of [1280, 390])
  test(`personal records, editing and deletion use English at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await fixture(page, { models: true, personal: true });
    await page.goto(`${origin}/en/app/plugins`);
    await page
      .locator('.plugin-entry[aria-label="Personal assistant"]')
      .getByRole("button")
      .click();
    await page
      .getByRole("button", { name: "View notes, transactions & reminders", exact: true })
      .click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog.getByRole("heading", { name: "My assistant · My records" })).toBeVisible();
    for (const tab of ["Transactions", "Reminders", "Notes"]) {
      await dialog
        .locator(".personal-tabs")
        .getByRole("button", { name: tab, exact: true })
        .click();
      await expect(dialog.getByRole("button", { name: /^Add / })).toBeVisible();
      await englishUi(page);
    }
    await dialog.getByRole("button", { name: "To-do list", exact: true }).click();
    await expect(dialog.getByRole("checkbox", { name: "Enable", exact: true })).not.toBeChecked();
    await dialog.getByRole("button", { name: "Save settings", exact: true }).click();
    await expect(page.locator("[role=status]")).toContainText("Daily to-do reminder is off");
    await englishUi(page);
    await dialog.getByRole("button", { name: "Regular note", exact: true }).click();
    await dialog.getByRole("button", { name: /^Add / }).click();
    await dialog.getByLabel("Title", { exact: true }).fill("Fixture note");
    await dialog.getByLabel("Note content", { exact: true }).fill("Preserve this content.");
    await englishUi(page, true);
    await dialog.getByRole("button", { name: "Save record", exact: true }).click();
    await expect(dialog.getByText("Fixture note", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Delete Fixture note", exact: true }).click();
    await expect(dialog.locator(".personal-delete")).toContainText("This action cannot be undone.");
    await englishUi(page);
  });

test("rescheduling a daily to-do reminder preserves its custom title after reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true, personal: true });
  const connectionId = snapshot.selectedConnectionId;
  snapshot.connection = { status: "connected", hasReplyContext: true };
  snapshot.connections = [{
    ...snapshot.connection, id: connectionId, name: "My WeChat", createdAt: Date.now(),
    paused: false, currentSessionId: "",
  }];
  const assistant = snapshot.plugins!.find((p) => p.pluginId === "wechatai/personal-assistant")!;
  assistant.reminderConnectionId = connectionId;

  const dialog = page.getByRole("dialog").last();
  const openRecords = async () => {
    await page.locator('.plugin-entry[aria-label="Personal assistant"]').getByRole("button").click();
    await page.getByRole("button", { name: "View notes, transactions & reminders" }).click();
  };
  const tab = (name: string) => dialog.locator(".personal-tabs").getByRole("button", { name, exact: true });
  const todos = dialog.getByRole("button", { name: "To-do list", exact: true });
  const daily = dialog.locator(".personal-daily-reminder");
  const time = daily.locator('input[type="time"]');
  const save = daily.getByRole("button", { name: "Save settings" });

  await page.goto(origin + "/en/app/plugins");
  await openRecords();
  await todos.click();
  await daily.getByRole("checkbox").check();
  await time.fill("09:30");
  await save.click();
  await tab("Reminders").click();
  await dialog.getByRole("button", { name: "Edit Today's to-dos" }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("交接班清单");
  await dialog.getByRole("button", { name: "Save record" }).click();
  await expect(dialog.getByRole("heading", { name: "交接班清单" })).toBeVisible();

  await tab("Notes").click();
  await todos.click();
  await expect(time).toHaveValue("09:30");
  await time.fill("10:30");
  const saved = page.waitForResponse((r) => r.url().endsWith("/records") && r.request().method() === "POST");
  await save.click();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await openRecords();
  await tab("Reminders").click();
  const record = dialog.locator(".personal-record-list article");
  await expect(record.getByRole("heading")).toHaveText("交接班清单");
  await expect(record.locator(".personal-reminder")).toContainText("10:30");
  await record.screenshot({ path: "test-results/en-workspace/daily-reminder-title.png" });
});

test("workspace help links use registered English tutorials", async ({ page }) => {
  await fixture(page);
  for (const [section, href] of [
    ["credits", "/en/docs/credits#metering"],
    ["plugins", "/en/docs/ds-chat"],
    ["tasks", "/en/docs/cloud-agent"],
  ]) {
    await page.goto(`${origin}/en/app/${section}`);
    if (section === "credits") await page.locator(".credit-rules summary").click();
    await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
  }
});

for (const section of ["wechat", "channels"]) {
  test(`English ${section} settings open the English privacy policy`, async ({ page }) => {
    await fixture(page);
    await page.goto(`${origin}/en/app/${section}`);
    if (section === "channels")
      await page.getByRole("button", { name: "Add channel", exact: true }).first().click();
    await page.getByRole("link", { name: "Privacy and deletion scope", exact: true }).click();
    await expect(page).toHaveURL(`${origin}/en/privacy`);
    await expect(page.getByRole("heading", { name: "Privacy Policy", level: 1 })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
}

test("WeChat localizes the built-in remote entry and preserves custom names", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true, remotePlugin: "openclaw" });
  const plugin = snapshot.plugins![0];
  snapshot.currentSession = {
    id: "remote-session",
    title: "新的对话",
    autoTitle: true,
    pluginInstanceId: plugin.id,
    pluginName: plugin.name,
    assistantId: null,
    assistantName: plugin.name,
    channelId: "",
    channelName: "远程 Agent",
    model: "",
  };
  await page.goto(origin + "/en/app/wechat");
  const details = page.locator(".binding-details");
  const entry = details.locator("strong").first();
  await expect(entry).toHaveText("Remote agent");
  await expect(details.locator("strong").nth(1)).toHaveText(plugin.name);
  await details.screenshot({ path: "test-results/en-workspace/wechat-remote-entry-en.png" });

  plugin.name = "已删除插件";
  snapshot.currentSession.assistantName = plugin.name;
  await page.reload();
  await expect(details.locator("strong").nth(1)).toHaveText(plugin.name);
  snapshot.plugins = [];
  await page.reload();
  await expect(details.locator("strong").nth(1)).toHaveText("Deleted plugin");

  const model = snapshot.assistants[0];
  snapshot.currentSession = {
    id: "model-session",
    title: "Chat",
    assistantId: model.id,
    assistantName: model.name,
    channelId: model.channelId,
    channelName: "远程 Agent",
    model: model.model,
  };
  await page.reload();
  await expect(entry).toHaveText("远程 Agent");
});

test("WeChat localizes an unavailable task model and preserves a channel with the same name", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  const model = snapshot.assistants[0];
  snapshot.assistants = [];
  snapshot.defaultModelId = null;
  const plugin: UserPlugin = {
    id: "cloud",
    pluginId: "wechatai/cloud-agent",
    name: "My Xiaowei",
    shortcut: "cloud",
    modelId: "",
    enabled: true,
    hasKey: false,
    waitingMessageEnabled: false,
    waitingMessage: "",
    version: "1.0.0",
    createdAt: Date.now(),
  };
  snapshot.plugins = [plugin];
  snapshot.currentSession = {
    id: "cloud-session",
    title: "My conversation",
    pluginInstanceId: plugin.id,
    pluginName: plugin.name,
    assistantId: null,
    assistantName: plugin.name,
    channelId: "",
    channelName: "执行模型不可用",
    model: "",
  };
  await page.goto(origin + "/en/app/wechat");
  const details = page.locator(".binding-details");
  const entry = details.locator("strong").first();
  await expect(entry).toHaveText("Task model unavailable");
  await details.screenshot({ path: "test-results/en-workspace/wechat-task-model-unavailable.png" });

  model.channelName = "执行模型不可用";
  snapshot.assistants = [model];
  snapshot.defaultModelId = model.id;
  plugin.hasKey = true;
  snapshot.channels.find((channel) => channel.id === model.channelId)!.name = "执行模型不可用";
  Object.assign(snapshot.currentSession, {
    assistantName: model.name,
    channelId: model.channelId,
    channelName: model.channelName,
    model: model.model,
  });
  await page.reload();
  await expect(entry).toHaveText("执行模型不可用");
});

test("connected WeChat opens the English command reference", async ({ page }) => {
  const snapshot = await fixture(page);
  snapshot.connection = { status: "connected", hasReplyContext: true };
  snapshot.connections = [
    {
      ...snapshot.connection,
      id: snapshot.selectedConnectionId,
      name: "My WeChat",
      createdAt: Date.now(),
      paused: false,
      currentSessionId: "session-1",
    },
  ];
  await page.goto(`${origin}/en/app/wechat`);
  await page.getByRole("link", { name: "View WeChat command reference" }).click();
  await expect(page).toHaveURL(`${origin}/en/docs/commands`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

for (const agent of ["OpenClaw", "Hermes", "Muse"]) {
  test(`${agent} configuration opens the English tutorial`, async ({ page }) => {
    await fixture(page, { models: true });
    await page.goto(`${origin}/en/app/plugins`);
    await page.getByRole("button", { name: `Configure ${agent}`, exact: true }).click();
    const [tutorial] = await Promise.all([
      page.waitForEvent("popup"),
      page.getByRole("dialog").getByRole("link", { name: "View tutorial" }).click(),
    ]);
    await expect(tutorial).toHaveURL(`${origin}/en/developers/${agent.toLowerCase()}`);
    await expect(
      tutorial.getByRole("heading", { name: `${agent} connection guide`, exact: true }),
    ).toBeVisible();
    await expect(tutorial.locator("html")).toHaveAttribute("lang", "en");
  });
}

test("transaction validation explains the amount and saves the corrected value", async ({ page }) => {
  await fixture(page, { models: true, personal: true });
  await page.goto(`${origin}/en/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Personal assistant"]').getByRole("button").click();
  await page.getByRole("button", { name: "View notes, transactions & reminders" }).click();
  const dialog = page.getByRole("dialog").last();
  await dialog.locator(".personal-tabs").getByRole("button", { name: "Transactions" }).click();
  await dialog.getByRole("button", { name: /^Add / }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("Bus ticket");
  const amount = dialog.getByLabel("Amount", { exact: true });
  const save = dialog.getByRole("button", { name: "Save record" });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/records"))
      writes.push(request.postDataJSON().record.amount);
  });
  await amount.fill("12.345");
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText(/amount.*two decimal places/i);
  expect(writes).toEqual([]);
  await amount.fill("12.34");
  await save.click();
  await expect(dialog.getByRole("heading", { name: "Bus ticket" })).toBeVisible();
  expect(writes).toEqual(["12.34"]);
});

test("duplicate character shortcut explains the conflict and accepts a new shortcut", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const taken = snapshot.assistants[0].shortcut;
  await page.route("**/api/plugins", (route) => {
    if (route.request().method() === "POST" && route.request().postDataJSON().shortcut === taken)
      return route.fulfill({
        status: 400,
        json: { error: "shortcut_exists", message: "这个快捷名称已被模型或插件使用" },
      });
    return route.fallback();
  });
  await page.goto(`${origin}/en/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Roleplay"]').getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create your own character" }).click();
  await dialog.getByLabel("Character name", { exact: true }).fill("River");
  await dialog.getByRole("textbox", { name: "Character settings", exact: true }).fill("A river guide.");
  const shortcut = dialog.getByLabel(/^WeChat shortcut/);
  const save = dialog.getByRole("button", { name: "Save character" });
  await shortcut.fill(taken);
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText(/shortcut.*already.*choose a different/i);
  await shortcut.fill("river");
  await save.click();
  await expect(save).toHaveCount(0);
});

test("character validation identifies a missing description before saving", async ({ page }) => {
  await fixture(page, { models: true });
  await page.goto(`${origin}/en/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Roleplay"]').getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Create your own character" }).click();
  await dialog.getByLabel("Character name", { exact: true }).fill("River");
  const save = dialog.getByRole("button", { name: "Save character" });
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/plugins")
      writes.push(request.postDataJSON().description);
  });
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText(/description.*required/i);
  expect(writes).toEqual([]);
  await dialog.getByRole("textbox", { name: "Character settings", exact: true }).fill("A river guide.");
  await save.click();
  await expect(save).toHaveCount(0);
  expect(writes).toEqual(["A river guide."]);
});

test("character card import identifies the name limit and accepts a shorter name", async ({ page }) => {
  await fixture(page, { models: true });
  await page.goto(`${origin}/en/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Roleplay"]').getByRole("button").click();
  const dialog = page.getByRole("dialog");
  const importCard = (name: string) =>
    dialog.locator('input[type="file"]').setInputFiles({
      name: "curator.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({
        spec: "chara_card_v2",
        spec_version: "2.0",
        data: { name, description: "A museum curator." },
      })),
    });
  await importCard("Professor Amelia Hartwell, Curator of Lost Maps");
  await expect(dialog.getByRole("alert")).toContainText(/name.*40 characters/i);
  await importCard("Amelia Hartwell");
  await expect(dialog.getByLabel("Character name", { exact: true })).toHaveValue("Amelia Hartwell");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

test("character card version error explains how to import again as V2", async ({ page }) => {
  await fixture(page, { models: true });
  await page.goto(`${origin}/en/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Roleplay"]').getByRole("button").click();
  const dialog = page.getByRole("dialog");
  const file = dialog.locator('input[type="file"]');
  const data = { name: "River", description: "A river guide." };
  const importCard = (spec: string, version: string) =>
    file.setInputFiles({
      name: "river.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ spec, spec_version: version, data })),
    });
  await importCard("chara_card_v3", "3.0");
  await expect(dialog.getByRole("alert")).toContainText(/export.*as V2/i);
  await importCard("chara_card_v2", "2.0");
  await expect(dialog.getByLabel("Character name", { exact: true })).toHaveValue(data.name);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});

for (const format of ["PNG", "JSON"] as const) {
  test(`character card import explains an invalid ${format} file and accepts a replacement`, async ({ page }) => {
    await fixture(page, { models: true });
    await page.goto(`${origin}/en/app/plugins`);
    await page.locator('.plugin-entry[aria-label="Roleplay"]').getByRole("button").click();
    const dialog = page.getByRole("dialog");
    const file = dialog.locator('input[type="file"]');
    if (format === "PNG") {
      await file.setInputFiles({
        name: "avatar.png",
        mimeType: "image/png",
        buffer: await readFile(new URL("images/channels/openai.png", assets)),
      });
      await expect(dialog.getByRole("alert")).toContainText(/PNG with chara metadata or a V2 JSON card/i);
    } else {
      await file.setInputFiles({
        name: "river.json",
        mimeType: "application/json",
        buffer: Buffer.from('{"spec":'),
      });
      await expect(dialog.getByRole("alert")).toContainText(/fix the JSON syntax/i);
    }
    await file.setInputFiles({
      name: "river.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({
        spec: "chara_card_v2",
        spec_version: "2.0",
        data: { name: "River", description: "A river guide." },
      })),
    });
    await expect(dialog.getByLabel("Character name", { exact: true })).toHaveValue("River");
    await expect(dialog.getByRole("alert")).toHaveCount(0);
  });
}

for (const [scenario, specifiedName, expected] of [
  ["uses the English default", undefined, "You"],
  ["preserves an explicit name", "你", "你"],
] as const) {
  test(`character card import ${scenario} in the editor and saved role`, async ({ page }) => {
    await fixture(page, { models: true });
    await page.goto(`${origin}/en/app/plugins`);
    await page.locator('.plugin-entry[aria-label="Roleplay"]').getByRole("button").click();
    const data = {
      name: "River",
      description: "A river guide.",
      first_mes: "Hello, {{user}}!",
      ...(specifiedName && { extensions: { wechatai: { userName: specifiedName } } }),
    };
    await page.locator('input[type="file"]').setInputFiles({
      name: "river.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ spec: "chara_card_v2", spec_version: "2.0", data })),
    });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: "Story & dialogue" }).click();
    await expect(dialog.getByLabel("Your name in the story")).toHaveValue(expected);
    const saved = page.waitForRequest((r) =>
      r.method() === "POST" && new URL(r.url()).pathname === "/api/plugins",
    );
    await dialog.getByRole("button", { name: "Save character" }).click();
    expect((await saved).postDataJSON()).toMatchObject({ userName: expected, firstMessage: data.first_mes });
  });
}
