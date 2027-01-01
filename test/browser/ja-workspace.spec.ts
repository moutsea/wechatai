import { cloudAgentFailureMessage, cloudAgentRetryMessage } from "../../src/server/cloud-agent-failure";
import { upstreamPaymentError } from "../../src/server/upstream-error";
import { BILLING_OFFERS } from "../../src/shared/billing-offers";
import { BUILTIN_CHAT_ID, BUILTIN_IMAGE_NAME } from "../../src/shared/credits";
import { beijingDate } from "../../src/shared/personal-assistant";
import { expect, test, type Page } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";
import type { ChatSession, Snapshot } from "../../src/shared/types";
import type { CloudAgentTask } from "../../src/shared/cloud-agent";
import type { AdminAnalytics } from "../../src/shared/analytics";
import { roleVariables, type RoleplayPlugin } from "../../src/shared/roleplay";
import type { RemoteAgentKind } from "../../src/shared/remote-agent";
import { createFakeApi } from "../support/fake-api";
import { imageLimitDetails } from "../helpers/cloud-image-limit-details";
import { pixelPng } from "../helpers/generated-png";
import dsChatPreviews from "../helpers/ds-chat-previews.json" with { type: "json" };
import oneOffPluginHistory from "../helpers/one-off-plugin-history.json" with { type: "json" };
import japaneseImageModel from "../helpers/kimiseek-ja-image-model.json" with { type: "json" };
import { fileTransferDetails } from "../helpers/cloud-file-transfer-details";
import { emptyFunnelSummary } from "../../src/shared/funnel-report";

const origin = "https://ja-workspace.test";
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
    sessionHistory?: boolean;
    authenticated?: boolean;
    userContent?: boolean;
    failure?: string;
    models?: boolean;
    ledger?: boolean;
    task?: Partial<CloudAgentTask>;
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
    if (path === "/api/sessions" && !options.sessionHistory) return route.fulfill({ json: [] });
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
          ...options.task,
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
    const shellPath = path.startsWith("/ja/app/tasks/")
      ? "/ja/app/tasks"
      : path === "/ja/app/missing"
        ? "/ja/app"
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

async function japaneseUi(page: Page, formValues = false) {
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
  for (const phrase of [
    "重新加载",
    "暂时没有通知",
    "添加渠道",
    "渠道与模型",
    "服务器失败",
    "会员与 credits",
    "邀请得 credits",
    "加载失败",
    "正在加载",
    "尚未连接微信",
    "保存并获取模型",
    "原创角色模板",
    "使用这个角色",
    "自己创建角色",
    "故事与对话",
    "当前账号没有管理权限",
    "管理通知",
    "填写服务地址",
    "配置名称",
    "操作未完成，请重试",
    "已复制",
    "正在保存",
    "暂无会话",
    "任务详情",
    "返回任务列表",
    "确认删除",
  ])
    expect(text, phrase).not.toContain(phrase);
}

for (const width of [1280, 390]) {
  test(`Japanese private pages load and refresh at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await fixture(page);
    for (const section of sections) {
      const url = `${origin}/ja/app${section ? `/${section}` : ""}`;
      expect((await page.goto(url))?.status(), section).toBe(200);
      await expect(page.locator(".workspace")).toBeVisible();
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex, follow",
      );
      await japaneseUi(page);
      expect((await page.reload())?.status()).toBe(200);
      await expect(page.locator(".workspace")).toBeVisible();
      await expect(page.locator("main h1, main h2").first()).toBeVisible();
    }
    await page.goto(`${origin}/ja/app/billing`);
    await expect(
      page.getByRole("heading", { name: "メンバーシップとクレジット", exact: true }),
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
    await mkdir("internal-docs/ja-workspace-evidence", { recursive: true });
    await page.screenshot({
      path: `internal-docs/ja-workspace-evidence/billing-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  });
}

for (const width of [1280, 390])
  test(`sidebar links preserve Japanese at ${width}px`, async ({ page }) => {
    await fixture(page, { admin: true });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/ja/app`);
    await expect(page.locator("aside nav")).toBeAttached();
    const hrefs = await page
      .locator("aside nav a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(8);
    for (const href of hrefs) {
      expect(href).toMatch(/^\/ja\/app(?:\/|$)/);
      if (width === 390)
        await page.getByRole("button", { name: "ナビゲーションを開く", exact: true }).click();
      await page.locator(`aside nav a[href="${href}"]`).click();
      await expect(page).toHaveURL(origin + href);
      await expect(page.locator("aside nav a.active")).toHaveAttribute("href", href!);
      const label = await page.locator("aside nav a.active > span").first().innerText();
      await expect(page.locator(".breadcrumb strong")).toHaveText(label);
    }
  });

test("task detail keeps its address and original user content", async ({ page }) => {
  await fixture(page);
  const url = `${origin}/ja/app/tasks/task-1?source=history#result`;
  expect((await page.goto(url))?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "タスクの詳細" })).toBeVisible();
  await expect(page.getByText("用户原始中文任务", { exact: true })).toBeVisible();
  expect((await page.reload())?.status()).toBe(200);
  await expect(page).toHaveURL(url);
  await expect(page.getByRole("link", { name: "タスク一覧に戻る" })).toHaveAttribute(
    "href",
    "/ja/app/tasks",
  );
});

test("completed Japanese task explains the charge for truncated output", async ({ page }) => {
  await fixture(page, {
    task: {
      result: "Partial result.",
      error: "结果超过本次输出或 credits 上限，已截取；按本次输入和截取后结果计费。",
      credits: 0.005,
    },
  });
  await page.goto(origin + "/ja/app/tasks/task-1");
  await expect(page.locator(".cloud-task-status")).toHaveText("完了");
  await expect(page.locator(".cloud-task-result")).toContainText("Partial result.");
  await expect(page.locator(".cloud-task-meta")).toContainText("精算済み · 0.005クレジット");
  const notice = page.locator(".cloud-task-error");
  await expect(notice).toContainText("出力またはクレジットの上限を超えたため、結果を途中で切り詰めました");
  await expect(notice).toContainText("今回の入力と切り詰め後の出力に基づいて、クレジットを精算しました");
  await expect(notice).not.toContainText("再試行");
  await page.screenshot({ path: "internal-docs/ja-workspace-evidence/task-truncated.png" });
});

test("failed Japanese task retains the model payment remedy and fee notice", async ({ page }) => {
  await fixture(page);
  const error = cloudAgentRetryMessage(cloudAgentFailureMessage("model_payment"), {
    hasAttachments: true,
  });
  await page.route("**/api/cloud/tasks/task-1", (route) =>
    route.fulfill({
      json: {
        id: "task-1",
        status: "failed",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        prompt: "用户原始中文任务",
        pluginInstanceId: "fixture-plugin",
        pluginName: "Xiaowei",
        sessionId: "session-1",
        sessionTitle: "Test",
        delivery: "sent",
        error,
      },
    }),
  );
  await page.goto(origin + "/ja/app/tasks/task-1");
  const guidance = page.locator(".cloud-task-error");
  await expect(guidance).toContainText("残高、プラン、利用可能な枠");
  await expect(guidance).toContainText("クレジットは消費されていません");
  await expect(guidance).toContainText("プロバイダーの請求");
  await expect(guidance).toContainText("添付ファイルを再送");
  await expect(page.getByText("用户原始中文任务", { exact: true })).toBeVisible();
  await page.screenshot({ path: "internal-docs/ja-workspace-evidence/task-payment-failure.png" });
});

test("Japanese task detail asks the user to wait when the submission response is unconfirmed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, {
    task: {
      status: "submitting",
      unconfirmed: true,
      delivery: "pending",
      credits: undefined,
      result: "",
      error: "提交结果尚未确认，正在恢复原任务。",
    },
  });
  const url = origin + "/ja/app/tasks/task-1?source=history#result";
  await page.goto(url);
  for (const action of ["direct", "refresh"]) {
    if (action === "refresh") await page.reload();
    await expect(page).toHaveURL(url);
    await expect(page.locator(".cloud-task-status")).toHaveText("送信中");
    await expect.soft(page.locator(".cloud-task-error"), action).toHaveText(
      "送信結果はまだ確認できていません。元のタスクを復旧しています。再送せずにお待ちください。",
    );
  }
  await page.locator(".cloud-task").screenshot({
    path: "internal-docs/ja-workspace-evidence/task-submission-recovery.png",
  });
});

for (const receipt of [
  {
    name: "submission conflict",
    task: {
      status: "submitting", stopping: true, unconfirmed: true,
      error: "云端请求冲突，正在核对原任务；不会重新提交。",
    },
    status: "送信中 · 停止を確認中",
    notice: "クラウドへの送信リクエストが競合しました。元のタスクを確認しています。再送せずにお待ちください。",
  },
  {
    name: "submission conflict during reconciliation",
    task: {
      status: "submitting", stopping: true, unconfirmed: true,
      error: "云端请求发生冲突。",
    },
    status: "送信中 · 停止を確認中",
    notice: "クラウドへの送信リクエストが競合しました。同じタスクを再送しないでください。",
  },
  {
    name: "HTTP 400 during reconciliation",
    task: {
      status: "submitting", stopping: true, unconfirmed: true,
      error: "云端提交响应异常。",
    },
    status: "送信中 · 停止を確認中",
    notice: "クラウドへの送信時に正常な応答を受信できませんでした。元のタスクの状態が確定するまでは、再送せずにお待ちください。",
  },
  {
    name: "first-time cloud account provisioning refusal",
    task: {
      status: "failed",
      error: "云端账号暂时无法开通，任务未提交，未扣 credits。请稍后重试；若持续失败，请联系运营方。",
    },
    status: "失敗",
    notice: "現在クラウドアカウントを作成できないため、タスクは送信されず、クレジットは消費されていません。しばらくしてから再試行してください。失敗が続く場合は運営者に連絡してください。",
  },
  {
    name: "a model channel registration refusal",
    task: {
      status: "failed",
      error: "所选模型暂时无法接入云端，任务未提交，未扣 credits。请检查模型渠道配置；若持续失败，请联系运营方检查模型渠道权限与容量。",
    },
    status: "失敗",
    notice: "選択したモデルをクラウドに接続できなかったため、タスクは送信されず、クレジットは消費されていません。モデルのチャンネル設定を確認してください。失敗が続く場合は、チャンネルの権限と容量を確認するよう運営者に依頼してください。",
  },
  {
    name: "an incomplete result after content filtering",
    task: {
      status: "failed",
      error: "云端未返回完整结果，本次未扣 credits。可缩小任务范围或调整请求后重试。",
    },
    status: "失敗",
    notice: "クラウドから完全な結果が返らなかったため、今回のタスクでクレジットは消費されていません。タスクの範囲を絞るか、依頼内容を調整してから再試行してください。",
  },
  {
    name: "an empty model result",
    task: { status: "failed", error: "云端任务没有返回可用结果，本次未扣 credits。" },
    status: "失敗",
    notice: "クラウドタスクから利用可能な結果が返らなかったため、今回のタスクでクレジットは消費されていません。",
  },
  {
    name: "a stop before submission",
    task: { status: "cancelled", error: "用户请求停止云端任务。\n\n任务未提交，未扣 credits。" },
    status: "停止済み",
    notice: "ユーザーが停止を要求しました。 タスクは送信されず、クレジットは消費されていません。",
  },
  {
    name: "an automatic stop after the execution deadline",
    task: { status: "running", stopping: true, error: "任务已超时。" },
    status: "実行中 · 停止を確認中",
    notice: "実行がタイムアウトしたため、タスクの停止を要求しました。このタスクの状態が確定するまで、再送せずにお待ちください。",
  },
  {
    name: "an automatic stop when polling crosses the deadline",
    task: { status: "running", stopping: true, error: "任务已超时，正在请求停止。" },
    status: "実行中 · 停止を確認中",
    notice: "実行がタイムアウトしたため、タスクの停止を要求しました。このタスクの状態が確定するまで、再送せずにお待ちください。",
  },
  {
    name: "a confirmed automatic stop after timeout",
    task: { status: "cancelled", error: "任务已超时。\n\n云端任务已停止，本次未扣 credits。" },
    status: "停止済み",
    notice: "タスクの実行がタイムアウトしました。 クラウドタスクは停止しました。今回のタスクでクレジットは消費されていません。",
  },
  {
    name: "an automatic stop for unsupported tool approval",
    task: { status: "awaiting_approval", stopping: true, error: "小薇暂不支持工具审批，正在请求停止。" },
    status: "承認待ち · 停止を確認中",
    notice: "Xiaoweiはツールの承認に対応していないため、タスクの停止を要求しました。このタスクの状態が確定するまで、再送せずにお待ちください。",
  },
  {
    name: "a confirmed automatic stop after a tool approval request",
    task: { status: "cancelled", error: "小薇暂不支持工具审批。\n\n云端任务已停止，本次未扣 credits。" },
    status: "停止済み",
    notice: "Xiaoweiはツールの承認に対応していません。 クラウドタスクは停止しました。今回のタスクでクレジットは消費されていません。",
  },
] as const) {
  test(`Japanese task receipt for ${receipt.name} on direct access and refresh`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await fixture(page, { task: { ...receipt.task, delivery: "pending", result: "", credits: undefined } });
    await page.goto(origin + "/ja/app/tasks/task-1");
    for (const action of ["direct", "refresh"]) {
      if (action === "refresh") await page.reload();
      await expect(page.locator(".cloud-task-status")).toHaveText(receipt.status);
      await expect.soft(page.locator(".cloud-task-error"), action).toHaveText(receipt.notice);
    }
  });
}

test("Japanese file transfer in progress explains automatic retry and cancellation after refresh", async ({ page }) => {
  await fixture(page, { task: { ...fileTransferDetails.retrying, credits: undefined, result: "" } });
  await page.goto(origin + "/ja/app/tasks/task-1");
  await page.reload();
  await expect(page.locator(".cloud-task-status")).toHaveText("結果を処理中");
  const notice = page.locator(".cloud-task-error");
  await expect(notice).toContainText("最大10分間、自動で再試行");
  await expect(notice).toContainText("/wx stop");
  await expect(notice).toContainText("キャンセルした場合、クレジットは消費されません");
  await expect(page.getByRole("button", { name: "ファイル受信をキャンセル" })).toBeVisible();
  await page.screenshot({ path: "internal-docs/ja-workspace-evidence/task-file-retrying.png" });
});

// Saved Worker outcomes are also the API contract for task history after a reload.
const clarificationQuestion = "请提供需要汇总的日期范围。";
for (const outcome of [
  {
    name: "busy submission",
    status: "failed",
    error: "云端服务繁忙，任务未接收，未扣 credits，请稍后重试。",
    guidance: ["混み合っているため、タスクは受け付けられませんでした", "しばらくしてから再試行"],
  },
  {
    name: "refused submission",
    status: "failed",
    error: "云端服务拒绝了任务，未扣 credits。请稍后重试；若持续失败，请联系运营方。",
    guidance: ["タスクの受け付けを拒否", "しばらくしてから再試行", "失敗が続く場合は運営者に連絡"],
  },
  {
    name: "user stop",
    status: "cancelled",
    error: "用户请求停止云端任务。\n\n云端任务已停止，本次未扣 credits。",
    guidance: ["ユーザーが停止を要求しました", "クラウドタスクは停止しました"],
  },
  {
    name: "file cancellation",
    status: "cancelled",
    error: "已取消生成文件的接收，本次未扣 credits；已发生的模型 API 费用以服务商账单为准。",
    guidance: ["生成ファイルの受信をキャンセルしました", "プロバイダーの請求"],
  },
  {
    name: "invalid generated files",
    status: "failed",
    error: "云端返回的文件信息无效或超过限制，本次未扣 credits。请减少文件数量或调整要求后重试；已发生的模型 API 费用以服务商账单为准。",
    guidance: ["ファイル情報が無効か、上限を超えています", "ファイル数を減らすか、依頼内容を変更", "プロバイダーの請求"],
  },
  {
    name: "missing generated file",
    ...fileTransferDetails.missing,
    guidance: ["生成ファイルが見つかりません", "ファイル処理タスクを再送", "プロバイダーの請求"],
  },
  {
    name: "expired file transfer",
    ...fileTransferDetails.expired,
    guidance: ["10分間", "受信を終了", "ファイル処理タスクを再送", "プロバイダーの請求"],
  },
  {
    name: "model refusal",
    status: "failed",
    result: "I cannot complete this request.",
    error: "小薇未能完成本次请求，本次未扣 credits。请调整请求后重试。",
    guidance: ["モデルが回答を拒否", "依頼内容を変更して再試行"],
  },
  {
    name: "partial work",
    status: "failed",
    result: "First part of the result.",
    error: "任务只完成了部分工作，本次未扣 credits。",
    guidance: ["タスクの一部のみ完了しました"],
  },
  {
    name: "result image credit limit",
    ...imageLimitDetails.credits,
    guidance: ["1回あたりのクレジット上限", "入力を短くするか", "画像を減らすか", "上限を引き上げて再送"],
  },
  {
    name: "result image count limit",
    ...imageLimitDetails.images,
    guidance: ["画像の枚数が今回の上限を超えました", "画像を減らして再送"],
  },
  {
    name: "platform input limit",
    status: "failed",
    error: "输入超过本次平台上限，本次未扣 credits。请缩短内容后重新发送。",
    guidance: ["入力がプラットフォームの上限を超えました", "内容を短くして再送"],
  },
  {
    name: "platform input limit before submission",
    status: "failed",
    error: "任务未提交。\n\n输入超过本次平台上限，本次未扣 credits。请缩短内容后重新发送。",
    guidance: ["タスクは送信されませんでした", "入力がプラットフォームの上限を超えました", "内容を短くして再送"],
  },
  {
    name: "clarification",
    status: "failed",
    result: clarificationQuestion,
    error: "任务需要补充信息，本次未扣 credits。请补充后重新发送。",
    guidance: ["追加情報が必要です", "情報を補って再送してください"],
  },
  {
    name: "output limit",
    status: "failed",
    error: "模型单次输出达到长度上限，任务未完成，本次未扣 credits。可在「渠道与模型」中适当提高该模型的「输出 Token 上限」，或减少单次输出、分批处理后重试。已发生的模型 API 费用以服务商账单为准。",
    guidance: ["出力が1回あたりの上限に達した", "「出力トークンの上限」", "分割", "プロバイダーの請求"],
  },
  {
    name: "maximum output limit",
    status: "failed",
    error: "模型单次输出达到长度上限，任务未完成，本次未扣 credits。请减少单次输出，或将任务拆分为多次处理后重试。已发生的模型 API 费用以服务商账单为准。",
    guidance: ["出力が1回あたりの上限に達した", "分割", "プロバイダーの請求"],
  },
] as const) {
  test(`Japanese task history preserves ${outcome.name} guidance`, async ({ page }) => {
    const result = "result" in outcome ? outcome.result : "";
    await fixture(page, {
      task: { status: outcome.status, error: outcome.error, result, credits: undefined },
    });
    await page.goto(origin + "/ja/app/tasks/task-1");
    await page.reload();
    await expect(page.locator(".cloud-task-status")).toHaveText(
      outcome.status === "cancelled" ? "停止済み" : "失敗",
    );
    const notice = page.locator(".cloud-task-error");
    for (const text of outcome.guidance) await expect(notice).toContainText(text);
    await expect(notice).toContainText("クレジットは消費されていません");
    await expect(notice).not.toContainText("操作を完了できませんでした");
    await expect(page.locator(".cloud-task-meta")).toContainText("課金履歴なし");
    if (result) await expect(page.locator(".cloud-task-result")).toHaveText(result);
    if (outcome.name === "refused submission")
      await notice.screenshot({ path: "internal-docs/ja-workspace-evidence/task-submit-refused.png" });
    if (outcome.name === "invalid generated files")
      await notice.screenshot({ path: "internal-docs/ja-workspace-evidence/task-file-limit.png" });
    if (outcome.name === "platform input limit")
      await page.screenshot({ path: "internal-docs/ja-workspace-evidence/task-input-limit.png" });
    if (outcome.name === "result image credit limit")
      await page.screenshot({ path: "internal-docs/ja-workspace-evidence/task-image-credit-limit.png" });
    if (outcome.name === "user stop")
      await page.screenshot({ path: "internal-docs/ja-workspace-evidence/task-stopped.png" });
  });
}

test("administrator notices preserve the original title and body", async ({ page }) => {
  await fixture(page, { userContent: true });
  await page.goto(`${origin}/ja/app/notices`);
  await page.getByText("管理员中文公告", { exact: true }).click();
  await expect(
    page.getByRole("dialog").getByText("保留这段中文正文。", { exact: true }),
  ).toBeVisible();
});

test("anonymous return paths retain the Japanese child, query and fragment", async ({ page }) => {
  await fixture(page, { authenticated: false });
  await page.goto(`${origin}/ja/app/billing?checkout=cancelled#plans`);
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
    "/ja/app/billing?checkout=cancelled#plans",
  );
});

test("non-admin users get a Japanese denial with a localized return", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/ja/app/admin`);
  await expect(page.getByText("このアカウントには管理権限がありません。")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "ワークスペースに戻る", exact: true }),
  ).toHaveAttribute("href", "/ja/app");
});

for (const tab of ["notices", "server", "analytics"]) {
  test(`forbidden Japanese admin tab ${tab} returns to the workspace`, async ({ page }) => {
    await fixture(page);
    await page.goto(origin + "/ja/app/admin?tab=" + tab);
    const back = page.getByRole("link", { name: "ワークスペースに戻る", exact: true });
    await expect(back).toHaveAttribute("href", "/ja/app");
    await expect(page.getByText("このアカウントには管理権限がありません。")).toBeVisible();
    await expect(page.locator(".admin-heading")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "お知らせを作成" })).toHaveCount(0);
    if (tab === "notices")
      await page.screenshot({ path: "internal-docs/ja-workspace-evidence/admin-denied.png" });
    await back.click();
    await expect(page).toHaveURL(origin + "/ja/app");
  });
}

test("notice failures are localized and can be retried", async ({ page }) => {
  await fixture(page, { failure: "notices" });
  await page.goto(`${origin}/ja/app/notices`);
  await expect(page.locator(".notices-page [role=alert]")).toBeVisible();
  await japaneseUi(page);
  await page.locator(".notices-page").getByRole("button", { name: "再読み込み" }).click();
  await expect(page.locator(".notices-page [role=alert]")).toBeVisible();
});

test("Japanese channel shows how to fix a model protocol mismatch", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const model = snapshot.assistants[0];
  const channel = snapshot.channels.find((item) => item.id === model.channelId)!;
  channel.protocol = "chat-completions";
  model.protocol = channel.protocol;
  model.model = "o3-pro";
  await page.goto(`${origin}/ja/app/channels`);
  const warning = page
    .locator(".channel-model-row")
    .filter({ hasText: "o3-pro" })
    .locator(".form-error");
  await expect(warning).toHaveText(
    "このOpenAIモデルはResponsesだけに対応しています。チャンネルの「カスタムAPI」でプロトコルを変更するか、対応するチャンネルを作成してモデルを追加してください。",
  );
});

test("channel configuration and built-in provider labels use Japanese", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/ja/app/channels`);
  await page.getByRole("button", { name: "チャンネルを追加", exact: true }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await japaneseUi(page);
  await page.locator("#channel-provider").selectOption("custom");
  await japaneseUi(page);
});

test("Japanese KimiSeek import explains the channel limit and recovery", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  snapshot.plan = "free";
  snapshot.limits.channels = 3;
  expect(snapshot.channels).toHaveLength(3);
  await page.route("**/api/kimiseek/start", (route) => {
    expect(route.request().postDataJSON()).toEqual({ operation: "connect", locale: "ja" });
    return route.fulfill({
      status: 403,
      json: { error: "channel_limit", message: "已达到当前会员的渠道数量上限" },
    });
  });
  await page.goto(origin + "/ja/app/channels?new=1");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "KimiSeekから簡単インポート" }).click();
  const guidance = "チャンネル数がプランの上限に達しました。使っていないチャンネルを削除するか、プランを見直してください。";
  await expect(dialog.getByRole("alert")).toHaveText(guidance);
  await expect(page.locator(".toast.error")).toContainText(guidance);
  await dialog.screenshot({ path: "internal-docs/ja-workspace-evidence/import-channel-limit.png" });
});

test("Japanese KimiSeek email verification returns to the Japanese channel editor", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/kimiseek/start", (route) =>
    route.fulfill({ json: { flowId: "verify-email", url: "about:blank" } }),
  );
  await page.route("**/api/kimiseek/status/verify-email", (route) =>
    route.fulfill({ json: { status: "failed", errorCode: "EMAIL_VERIFICATION_REQUIRED" } }),
  );
  await page.route("**/api/auth/send-verification-email", (route) =>
    route.fulfill({ json: { status: true } }),
  );
  await page.goto(origin + "/ja/app/channels?new=1");
  const start = page.waitForRequest("**/api/kimiseek/start");
  await page.getByRole("button", { name: "KimiSeekから簡単インポート" }).click();
  const verify = page.getByRole("link", { name: "メールアドレスを確認" });
  await expect(verify).toBeVisible();
  await page.goto(new URL((await verify.getAttribute("href"))!, origin).href);
  await page.getByLabel("邮箱地址").fill("alex@example.test");
  const email = page.waitForRequest("**/api/auth/send-verification-email");
  await page.getByRole("button", { name: "发送验证邮件", exact: true }).click();
  const callback = new URL((await email).postDataJSON().callbackURL, origin);
  await page.goto(callback.href);
  const enter = page.getByRole("link", { name: "进入工作台" });
  await expect(enter).toHaveAttribute("href", "/ja/app/channels?new=1");
  await enter.click();
  await expect(page).toHaveURL(origin + "/ja/app/channels");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
  await expect(page.getByRole("dialog", { name: "チャンネルを追加" })).toBeVisible();
  expect((await start).postDataJSON()).toMatchObject({ operation: "connect", locale: "ja" });
  await page.screenshot({
    path: "internal-docs/ja-workspace-evidence/kimiseek-verified-return.png",
    animations: "disabled",
  });
});

for (const reply of [
  { text: "接続に成功しました", cost: 0.014 },
  { text: "森の分かれ道で\n\n出力またはクレジットの上限に達したため、結果の一部を省略しました。", cost: 0.113 },
]) {
  test(`Japanese model connection button preserves the receipt for ${reply.cost} credits`, async ({ page }) => {
    const snapshot = await fixture(page, { models: true });
    const model = snapshot.assistants[0];
    let payload: unknown;
    await page.route(`**/api/models/${model.id}/test`, (route) => {
      payload = route.request().postDataJSON();
      return route.fulfill({ json: reply });
    });
    await page.goto(origin + "/ja/app/channels");
    await page.getByRole("button", { name: `モデル「${model.name}」をテスト` }).click();
    await expect(page.locator(".toast")).toContainText(reply.text);
    await expect(page.locator(".toast")).toContainText(`${reply.cost}クレジット使用`);
    expect(payload).toEqual({ locale: "ja" });
  });
}

test("Japanese model test explains billing for an ordinary provider 402", async ({ page }) => {
  const { assistants } = await fixture(page, { models: true });
  const model = assistants[0];
  const error = upstreamPaymentError({ APP_URL: origin } as Env, model.baseUrl, 402)!;
  expect(error.code).toBe("upstream_payment_required");
  await page.route(`**/api/models/${model.id}/test`, (route) =>
    route.fulfill({ status: error.status, json: { error: error.code, message: error.message } }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/ja/app/channels");
  await page.getByRole("button", { name: `モデル「${model.name}」をテスト` }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("プロバイダー側で残高と請求状況を確認してください");
  await expect(alert).toContainText("モデルの利用料はWechataiのクレジットとは別に請求されます");
  await expect(alert).toContainText("今回のリクエストでWechataiのクレジットは消費されていません");
  await alert.screenshot({ path: "internal-docs/ja-workspace-evidence/model-test-provider-402.png" });
});

test("Japanese model test explains a provider 401 and the cooldown on retry", async ({ page }) => {
  const { assistants } = await fixture(page, { models: true });
  const model = assistants[0];
  const endpoint = `**/api/models/${model.id}/test`;
  const testModel = page.getByRole("button", { name: `モデル「${model.name}」をテスト` });
  const notice = page.locator(".toast.error");
  await page.goto(origin + "/ja/app/channels");

  for (const [status, error, message, guidance, screenshot] of [
    [502, "model_http_error", "模型服务返回 401，请检查 Key、模型名称和余额",
      "モデルサービスがHTTP 401を返しました。チャンネルのAPIキー、モデル名、プロバイダーの残高を確認してください。", "model-test-401"],
    [429, "model_test_cooldown", "该渠道刚刚测试失败，请稍后再试。",
      "このチャンネルのモデルテストが失敗しました。しばらく待ってから再度テストしてください。", "model-test-cooldown"],
  ] as const) {
    await page.route(endpoint, (route) => route.fulfill({ status, json: { error, message } }), { times: 1 });
    await testModel.click();
    await expect(notice).toBeVisible();
    expect.soft(await notice.innerText()).toContain(guidance);
    await notice.screenshot({ path: `internal-docs/ja-workspace-evidence/${screenshot}.png` });
    await notice.getByRole("button").click();
  }
});

test("Japanese model test explains how to correct an upstream 404", async ({ page }) => {
  const { assistants } = await fixture(page, { models: true });
  const model = assistants[0];
  await page.route(`**/api/models/${model.id}/test`, (route) =>
    route.fulfill({
      status: 502,
      json: {
        error: "model_http_error",
        message: "模型服务返回 404，请检查渠道 Base URL、接口协议和模型 ID 是否匹配服务商文档",
      },
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/ja/app/channels");
  await page.getByRole("button", { name: `モデル「${model.name}」をテスト` }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText(/HTTP 404.*Base URL.*APIプロトコル.*モデルID.*プロバイダーのドキュメント/);
  await alert.screenshot({ path: "internal-docs/ja-workspace-evidence/model-test-404.png" });
});

for (const kind of ["model", "channel"] as const) {
  test(`Japanese deletion warning preserves personal assistant settings and records for ${kind}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const snapshot = await fixture(page, { models: true });
    const model = snapshot.assistants[0];
    const channel = snapshot.channels.find((item) => item.id === model.channelId)!;
    const fake = createFakeApi();
    snapshot.plugins = [await fake<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
      method: "POST",
      body: JSON.stringify({ pluginId: "wechatai/personal-assistant", modelId: model.id }),
    })];
    await page.goto(origin + "/ja/app/channels");
    const name = kind === "model" ? `モデル「${model.name}」を削除` : `チャンネル「${channel.name}」を削除`;
    await page.getByRole("button", { name, exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("個人アシスタントの設定と記録は残ります");
    await expect(dialog).toContainText("新しい回答モデルを選んでください");
    await expect(dialog).toContainText("その他のプラグイン設定は完全に削除");
    await expect(dialog).toContainText("関連する会話メッセージを完全に削除");
    await expect(dialog).toContainText(kind === "model" ? "チャンネルと他のモデルは残ります" : "所属モデル");
    await dialog.screenshot({ path: `internal-docs/ja-workspace-evidence/delete-${kind}.png` });
  });
}

test("Japanese KimiSeek payment error identifies the uncharged balance and recharge action", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const channel = snapshot.channels[0];
  channel.name = "KimiSeek";
  channel.integration = "kimiseek";
  channel.baseUrl = "https://api.kimiseek.app/v1";
  const error = upstreamPaymentError({ APP_URL: origin } as Env, channel.baseUrl, 402)!;
  await page.route("**/api/kimiseek/balance", (route) =>
    route.fulfill({ json: { amount: 0, currency: "CNY", checkedAt: Date.now() } }),
  );
  await page.route("**/api/models/*/test", (route) =>
    route.fulfill({ status: error.status, json: { error: error.code, message: error.message } }),
  );
  await page.goto(origin + "/ja/app/channels");
  const card = page.locator(".channel-card").filter({ hasText: "KimiSeek" });
  await card.getByTitle("接続をテストします。少量のクレジットを消費します").first().click();
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText("KimiSeekのモデル残高が不足");
  await expect(notice).toContainText("クレジットは消費されていません");
  await expect(notice).toContainText("別々に管理");
  await expect(notice).toContainText("付与されたクレジットはモデル料金に充当できません");
  await expect(notice).toContainText("KimiSeekの「チャージ」");
  await expect(card.getByRole("button", { name: "チャージ", exact: true })).toBeVisible();
  await page.screenshot({
    path: "internal-docs/ja-workspace-evidence/kimiseek-payment.png",
    animations: "disabled",
  });
});

for (const [reason, message] of [
  ["unavailable", "KimiSeek 关联服务暂不可用，请稍后重试"],
  ["expired", "关联已超时，请重新点击导入"],
]) {
  test(`Japanese KimiSeek top-up can be retried after the flow is ${reason}`, async ({ page }) => {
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
      route.fulfill({ json: { status: "failed", operation: "recharge", message } }),
    );
    await page.goto(origin + "/ja/app/channels");
    const topUp = page.getByRole("button", { name: "チャージ", exact: true });
    const start = page.waitForRequest("**/api/kimiseek/start");
    await topUp.click();
    expect((await start).postDataJSON()).toEqual({ operation: "recharge", locale: "ja" });
    const notice = page.locator(".toast.error");
    await expect(notice).toContainText("KimiSeekのチャージ手続きが完了しませんでした。「チャンネルとモデル」の「チャージ」からもう一度お試しください。");
    if (reason === "expired")
      await notice.screenshot({ path: "internal-docs/ja-workspace-evidence/recharge-retry.png" });
    const retry = page.waitForRequest("**/api/kimiseek/start");
    await topUp.click();
    expect((await retry).postDataJSON()).toEqual({ operation: "recharge", locale: "ja" });
  });
}

test("Japanese linked KimiSeek balance identifies CNY on the channel card", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  snapshot.channels[0].integration = "kimiseek";
  snapshot.channels[0].name = "KimiSeek";
  const balance = { amount: 9.9, currency: "CNY", checkedAt: Date.now() };
  await page.route("**/api/kimiseek/balance", (route) => route.fulfill({ json: balance }));
  await page.goto(origin + "/ja/app/channels");
  const cny = new Intl.NumberFormat("ja-JP", { style: "currency", currency: balance.currency });
  await expect(page.locator(".kimiseek-balance strong")).toHaveText(cny.format(balance.amount));
  await page.screenshot({ path: "internal-docs/ja-workspace-evidence/kimiseek-balance.png" });
});

test("admin user payment totals identify CNY in Japanese", async ({ page }) => {
  await fixture(page, { admin: true });
  await page.route("**/api/admin/users?*", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: "buyer",
            name: "Buyer",
            email: "buyer@example.test",
            createdAt: Date.now(),
            isAdmin: 0,
            syncedAt: null,
            planUntil: null,
            links: null,
            connected: null,
            requests: null,
            failedRequests: null,
            lastFailureAt: null,
            lastFailureCode: null,
            lastFailureStatus: null,
            credits: null,
            lastActiveAt: null,
            paidAmount: 9.9,
          },
        ],
        page: 1,
        total: 1,
        totalPages: 1,
      },
    }),
  );
  await page.goto(origin + "/ja/app/admin?tab=users");
  const row = page.getByRole("row").filter({ hasText: "buyer@example.test" });
  const cny = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "CNY" });
  await expect(row.getByRole("cell", { name: cny.format(9.9), exact: true })).toBeVisible();
  await page.screenshot({ path: "internal-docs/ja-workspace-evidence/admin-payment.png" });
});

for (const width of [390, 1280]) {
  test(`Japanese Pro gift dialog shows the membership expiry at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.setFixedTime(new Date("2026-12-31T00:00:00Z"));
    await fixture(page, { admin: true });
    const planUntil = Date.parse("2027-03-31T04:00:00Z");
    await page.route("**/api/admin/users?*", (route) =>
      route.fulfill({
        json: {
          items: [{
            id: "buyer",
            name: "Buyer",
            email: "buyer@example.test",
            createdAt: Date.now(),
            isAdmin: 0,
            syncedAt: Date.now(),
            planUntil,
            proUntil: planUntil,
            links: 0,
            connected: 0,
            requests: 0,
            failedRequests: 0,
            lastFailureAt: null,
            lastFailureCode: null,
            lastFailureStatus: null,
            credits: 200,
            lastActiveAt: null,
            paidAmount: 99,
          }],
          page: 1,
          total: 1,
          totalPages: 1,
        },
      }),
    );
    await page.route("**/api/admin/users/buyer/membership", (route) =>
      route.fulfill({ json: { planUntil, gifts: [] } }),
    );

    await page.goto(origin + "/ja/app/admin?tab=users");
    const row = page.getByRole("row").filter({ hasText: "buyer@example.test" });
    await expect(row.locator(".admin-plan")).toHaveText("Pro");
    await row.getByRole("button", { name: "メンバーシップを付与" }).click();

    const dialog = page.getByRole("dialog", { name: "Plusを1か月プレゼント" });
    const facts = dialog.locator(".admin-facts");
    await expect(facts.locator("dt").first()).toHaveText("現在の有効期限");
    await expect(facts.locator("dd").first()).toHaveText("2027/03/31 12:00");
    await expect(facts.locator("dd").nth(1)).toHaveText("2027/04/30 12:00");
    await dialog.screenshot({ path: testInfo.outputPath("ja-pro-gift.png") });
  });
}

test("admin overview, tabs and notice editor use Japanese", async ({ page }) => {
  await fixture(page, { admin: true });
  await page.goto(`${origin}/ja/app/admin`);
  await expect(page.locator(".admin-kpis")).toBeVisible();
  await japaneseUi(page);
  for (const tab of ["アクセス解析", "ユーザー一覧", "お知らせの管理", "サーバー"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await japaneseUi(page);
  }
  await page.getByRole("button", { name: "お知らせの管理", exact: true }).click();
  await page.getByRole("button", { name: "お知らせを作成", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await japaneseUi(page);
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
    await page.goto(`${origin}/ja/app/admin`);
    await page.getByRole("button", { name: "アクセス解析", exact: true }).click();
    const sources = page.getByRole("table", { name: "流入元", exact: true });
    await expect(sources.locator("tbody tr")).toHaveText([
      "UTM · 通知2112",
      "google.com1111",
      "（直接アクセス）1111",
    ]);
    await mkdir("internal-docs/ja-workspace-evidence", { recursive: true });
    await page.screenshot({
      path: `internal-docs/ja-workspace-evidence/admin-traffic-${width}.png`,
      fullPage: true,
      animations: "disabled",
    });
    await page.goto(`${origin}/app/admin?tab=analytics`);
    await expect(
      page.getByRole("table", { name: "访问来源", exact: true }).locator("tbody tr"),
    ).toHaveText(["UTM · 通知2112", "google.com1111", "（直接访问）1111"]);
  });

for (const width of [390, 1280]) {
  test(`Japanese Pro plugin billing distinguishes image services at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page);
    snapshot.plan = "pro";
    snapshot.imageShortcut = "画図";
    await page.goto(origin + "/ja/app/plugins");

    const imageCard = page.locator(".plugin-entry").filter({ hasText: "@画図" });
    await expect(imageCard).toContainText("プロンプト込みで 1 枚 200 クレジット");
    const billing = page.locator(".research-billing");
    await expect(billing).toContainText("Proの内蔵画像生成はプロンプト込みで1枚200クレジット");
    await expect(billing).toContainText("持ち込み画像APIによる生成は1枚5クレジットで、プロンプトは別途");
    await expect(billing).toContainText("返信に含まれる画像は1枚につき5クレジット");
    await page.screenshot({ path: testInfo.outputPath("ja-pro-image-prices.png"), fullPage: true });
  });
}

test("all plugin configuration dialogs and character settings use Japanese", async ({ page }) => {
  await fixture(page, { models: true });
  await page.goto(`${origin}/ja/app/plugins`);
  const configure = page.locator('.plugin-entry button[aria-label$="を設定"]');
  await expect(configure.first()).toBeVisible();
  const count = await configure.count();
  expect(count).toBe(10);
  for (let index = 0; index < count; index++) {
    await configure.nth(index).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await japaneseUi(page, true);
    const choose = page.getByRole("button", { name: "このキャラクターを使用", exact: true });
    if (await choose.count()) {
      await page.getByRole("button", { name: "自分でキャラクターを作成", exact: true }).click();
      await page.getByRole("tab", { name: "物語と会話", exact: true }).click();
      await japaneseUi(page, true);
      await dialog.getByRole("button", { name: "閉じる", exact: true }).click();
      await configure.nth(index).click();
      await choose.click();
      await japaneseUi(page, true);
      for (const tab of ["物語と会話", "世界設定集 · 1"]) {
        await page.getByRole("tab", { name: tab, exact: true }).click();
        await japaneseUi(page, true);
      }
    }
    await dialog.getByRole("button", { name: "閉じる", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
});

for (const [kind, title, status] of [
  ["openclaw", "OpenClaw", "接続済み"],
  ["hermes", "Hermes", "接続済み"],
  ["muse", "Muse", "接続済み"],
  ["grok", "Grok Bot", "設定済み"],
] as const)
  test(`saved ${kind} configuration uses Japanese connection status`, async ({ page }) => {
    await fixture(page, { remotePlugin: kind });
    await page.goto(`${origin}/ja/app/plugins`);
    await page.locator(`.plugin-entry[aria-label="${title}"]`).getByRole("button").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".plugin-config-selector .plugin-status")).toHaveText(status);
    await expect(
      dialog.getByRole("heading", { name: "用户自定义配置", exact: true }),
    ).toBeVisible();
    if (kind === "openclaw") {
      await mkdir("internal-docs/ja-workspace-evidence", { recursive: true });
      await page.screenshot({
        path: "internal-docs/ja-workspace-evidence/remote-status-desktop.png",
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

test("Japanese Xiaowei service check reports current usage from the server", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  snapshot.plugins = [
    {
      id: "cloud",
      pluginId: "wechatai/cloud-agent",
      version: "1.0.0",
      name: "Xiaowei",
      shortcut: "cloud",
      modelId: snapshot.assistants[0].id,
      enabled: true,
      hasKey: true,
      waitingMessageEnabled: false,
      waitingMessage: "",
      createdAt: 1,
    },
  ];
  await page.route("**/api/plugins/cloud/test", (route) =>
    route.fulfill({
      json: {
        text: "云端服务已配置，首次提交时会自动开通。今日已用 7 / 30 次，执行中 1 / 2 个。请在微信发送任务验证实际运行。",
        usage: { usedToday: 7, dailyLimit: 30, active: 1, maxActive: 2 },
        cost: 0,
      },
    }),
  );
  await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fcloud-agent&config=cloud`);
  await page.getByRole("button", { name: "サービス状態を確認", exact: true }).click();
  const result = page.getByRole("dialog").getByRole("status").filter({ hasText: "本日の利用回数" });
  await expect(result).toHaveText("クラウドサービスは設定済みです。初回のタスク送信時に自動で有効になります。本日の利用回数は7 / 30回、実行中のタスクは1 / 2件です。WeChatからタスクを送信して動作を確認してください。");
  await result.click({ trial: true });
  await page.screenshot({ path: "internal-docs/ja-workspace-evidence/cloud-service-status-390.png" });
});

test("saved Grok editor uses Japanese connection status on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await fixture(page, { remotePlugin: "grok" });
  await page.goto(`${origin}/ja/app/plugins`);
  await page.locator('.plugin-entry[aria-label="Grok Bot"]').getByRole("button").click();
  await page.getByRole("button", { name: "設定を変更", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Grok Botを接続", exact: true });
  await expect(dialog.locator(".claw-connection strong")).toHaveText("Grok Bot 設定済み");
  await expect(dialog.getByLabel("設定名", { exact: true })).toHaveValue("用户自定义配置");
  await mkdir("internal-docs/ja-workspace-evidence", { recursive: true });
  await page.screenshot({
    path: "internal-docs/ja-workspace-evidence/grok-status-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("Japanese Plus upgrade and annual savings identify CNY", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  snapshot.plan = "free";
  const offer = (id: string) => BILLING_OFFERS.find((item) => item.id === id)!;
  const yuan = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "CNY" });
  await page.goto(`${origin}/ja/pricing`);
  await expect(page.locator(".plan-plus .plan-price strong")).toHaveText(
    `¥${offer("plus_yearly").amount / 100}`,
  );
  await expect(page.locator(".plan-pro .plan-price strong")).toHaveText(
    `¥${offer("pro_yearly").amount / 100}`,
  );
  await expect(page.locator(".plan-plus .plan-price-unit")).toContainText("人民元");
  await page.getByRole("button", { name: "月払い", exact: true }).click();
  await expect(page.locator(".plan-plus .plan-price strong")).toHaveText(
    `¥${offer("plus_monthly").amount / 100}`,
  );
  await expect(page.locator(".plan-pro .plan-price strong")).toHaveText(
    `¥${offer("pro_monthly").amount / 100}`,
  );

  await page.goto(`${origin}/ja/app/plugins`);
  await page.getByRole("button", { name: "Xiaoweiを設定", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Plus", exact: true })).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Pro · API キー不要", exact: true }),
  ).toBeVisible();
  const prices = dialog.locator(".plugin-upgrade-price strong");
  const line = (id: string) => yuan.format(offer(id).amount / 100);
  await expect(prices).toHaveText([line("plus_yearly"), line("pro_yearly")]);
  await dialog.getByRole("button", { name: "月払い", exact: true }).click();
  await expect(prices).toHaveText([line("plus_monthly"), line("pro_monthly")]);

  await page.goto(`${origin}/ja/app/billing`);
  await expect(page.locator(".billing-interval button")).toHaveText(["月払い", "年払い"]);
  const plusNote = page.locator(".plan-plus .plan-note");
  await expect(plusNote).toContainText(/月あたり約 ¥7\.3/);
  await expect(plusNote).toContainText(/月払いより 元\s*30\.80 おトク/);
});

test("Japanese image billing rules distinguish result images from uploads and previews", async ({ page }) => {
  await fixture(page);
  await page.goto(origin + "/ja/app/credits");
  await page.getByText("クレジットの計算方法", { exact: true }).click();
  const rule = page.locator(".credit-rules p").filter({
    has: page.getByRole("link", { name: "料金ガイドを見る" }),
  });
  await expect(rule).toContainText("AI 生成画像と Xiaowei が返す画像は 1 枚につき 5 クレジット");
  await expect(rule).toContainText("プロンプトとテキスト回答は別途計算");
  await expect(rule).toContainText("アップロード、プレビュー、再送では返却画像の料金は発生しません");
  await expect(rule).toContainText("モデル API 料金はプロバイダーに別途お支払いください");
  await expect(page.locator(".credit-rules small")).toContainText(
    "返却画像 1 枚につき 5 クレジットを消費します",
  );
  await page.locator(".credit-rules").screenshot({
    path: "internal-docs/ja-workspace-evidence/image-billing-rules.png",
    animations: "disabled",
  });
});

test("ledger and billing localize the same quantities and currency", async ({ page }) => {
  await fixture(page, { ledger: true });
  await page.goto(`${origin}/ja/app/credits`);
  await expect(page.locator(".ledger-row")).toHaveCount(2);
  await japaneseUi(page);
  const localized = await page.locator(".ledger-row").evaluateAll((rows) =>
    rows.map((row) => ({
      amount: row.querySelector("b")?.textContent,
      time: row.querySelector("time")?.getAttribute("datetime"),
    })),
  );
  await expect(page.getByText("実際の使用量 0.548 クレジット", { exact: true })).toBeVisible();
  expect(localized.map((row) => row.amount)).toEqual(["-0.548", "+1,000"]);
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
  const priceOffers = ["plus_yearly", "pro_yearly"].map((id) =>
    BILLING_OFFERS.find((offer) => offer.id === id)!,
  );
  const creditOffers = BILLING_OFFERS.filter((offer) => offer.kind === "credits");
  const format = (locale: string, offer: (typeof BILLING_OFFERS)[number]) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "cny" }).format(
      offer.amount / 100,
    );
  await page.goto(`${origin}/ja/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await expect(page.locator(".plan-plus .plan-price strong")).toHaveText(
    format("ja-JP", priceOffers[0]),
  );
  await expect(page.locator(".plan-pro .plan-price strong")).toHaveText(
    format("ja-JP", priceOffers[1]),
  );
  await expect(page.locator(".credit-pack-options strong")).toHaveText(
    creditOffers.map((offer) => format("ja-JP", offer)),
  );
  await expect(page.locator(".credit-pack-options")).toContainText("5,000");
  await page.goto(`${origin}/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await expect(page.locator(".plan-plus .plan-price strong")).toHaveText(
    format("zh-CN", priceOffers[0]),
  );
  await expect(page.locator(".plan-pro .plan-price strong")).toHaveText(
    format("zh-CN", priceOffers[1]),
  );
  await expect(page.locator(".credit-pack-options strong")).toHaveText(
    creditOffers.map((offer) => format("zh-CN", offer)),
  );
});

test("unknown workspace paths fall back to the Japanese dashboard", async ({ page }) => {
  await fixture(page);
  expect((await page.goto(`${origin}/ja/app/missing`))?.status()).toBe(200);
  await expect(page).toHaveURL(`${origin}/ja/app`);
  await japaneseUi(page);
});

test("Japanese character creation identifies the first missing required field", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, { models: true });
  const creates: unknown[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/plugins" && request.method() === "POST")
      creates.push(request.postDataJSON());
  });
  await page.goto(origin + "/ja/app/plugins");
  await page.locator('.plugin-entry[aria-label="ロールプレイ"]').getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "自分でキャラクターを作成" }).click();
  const save = dialog.getByRole("button", { name: "キャラクターを保存" });
  const alert = dialog.getByRole("alert");
  await save.click();
  await expect.soft(alert).toHaveText("キャラクター名は必須項目です。");
  await dialog.getByLabel("キャラクター名", { exact: true }).fill("星");
  await save.click();
  await expect(alert).toHaveText("キャラクター設定は必須項目です。");
  expect(creates).toHaveLength(0);
  await alert.screenshot({ path: "internal-docs/ja-workspace-evidence/role-required-field.png" });
  await dialog.getByLabel("キャラクター設定", { exact: true }).fill("日本語で話す案内人です。");
  await save.click();
  await expect(save).toHaveCount(0);
  expect(creates).toEqual([
    expect.objectContaining({ name: "星", description: "日本語で話す案内人です。" }),
  ]);
});

for (const userName of [undefined, "你"]) {
  test(`Japanese V2 import saves the ${userName ? "explicit" : "default"} user name in greetings`, async ({ page }) => {
    await fixture(page, { models: true });
    await page.goto(origin + "/ja/app/plugins");
    await page.locator('.plugin-entry[aria-label="ロールプレイ"]').getByRole("button").click();
    const dialog = page.getByRole("dialog");
    const card = {
      spec: "chara_card_v2",
      spec_version: "2.0",
      data: {
        name: "星",
        description: "日本語で話す案内人",
        first_mes: "こんにちは、{{user}}さん。",
        ...(userName && { extensions: { wechatai: { userName } } }),
      },
    };
    const chooser = page.waitForEvent("filechooser");
    await dialog.getByRole("button", { name: /インポート/ }).click();
    await (await chooser).setFiles({
      name: "guide.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(card)),
    });
    await dialog.getByRole("tab", { name: "物語と会話", exact: true }).click();
    const expected = userName ?? "あなた";
    await expect.soft(dialog.getByLabel("物語の中でのあなたの名前")).toHaveValue(expected);
    if (!userName)
      await page.screenshot({ path: "internal-docs/ja-workspace-evidence/role-import.png" });
    const save = page.waitForRequest(
      (req) => new URL(req.url()).pathname === "/api/plugins" && req.method() === "POST",
    );
    await dialog.getByRole("button", { name: "キャラクターを保存", exact: true }).click();
    const role = (await save).postDataJSON();
    expect.soft(role.userName).toBe(expected);
    expect(roleVariables(role.firstMessage, role)).toBe(`こんにちは、${expected}さん。`);
  });
}

test("model names that match product labels retain their original text", async ({ page }) => {
  await fixture(page, { models: true, userContent: true });
  await page.goto(`${origin}/ja/app/channels`);
  await expect(page.locator('.channel-model-name strong[title="通知"]')).toHaveText("通知");
  await page.goto(`${origin}/ja/app/plugins`);
  await page.locator('.plugin-entry[aria-label="ロールプレイ"]').getByRole("button").click();
  await page.getByRole("button", { name: "このキャラクターを使用", exact: true }).click();
  await expect(
    page.getByRole("dialog").locator("option").filter({ hasText: "OpenAI / 通知" }),
  ).toHaveCount(1);
});

test("Japanese channel save uses the displayed provider name when the optional name is empty", async ({ page }) => {
  await fixture(page);
  await page.goto(origin + "/ja/app/channels?new=1");
  await page.locator("#channel-provider").selectOption("siliconflow");
  await page.locator(".provider-advanced summary").click();
  const name = page.getByLabel("チャンネル名", { exact: true });
  await expect(name).toHaveValue("SiliconFlow");
  await name.fill("");
  await expect(name).toHaveAttribute("placeholder", "SiliconFlow");
  await page.locator("#channel-api-key").fill("fixture-only");
  const [saved] = await Promise.all([
    page.waitForRequest((r) => r.method() === "POST" && new URL(r.url()).pathname === "/api/channels"),
    page.getByRole("button", { name: "保存してモデルを取得", exact: true }).click(),
  ]);
  expect(saved.postDataJSON().name).toBe("SiliconFlow");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  const card = page.locator(".channel-card").first();
  await expect(card.getByRole("heading")).toHaveText("SiliconFlow");
  await card.screenshot({ path: "internal-docs/ja-workspace-evidence/provider-default-name.png" });
});

test("new channel setup and later catalog refresh both request Japanese model defaults", async ({ page }) => {
  await fixture(page);
  await page.goto(origin + "/ja/app/channels?new=1");
  await page.locator("#channel-provider").selectOption("openai");
  await page.locator("#channel-api-key").fill("fixture-key");
  const nextImport = () => page.waitForRequest((r) => r.url().endsWith("/models/import"));
  const [initial] = await Promise.all([
    nextImport(),
    page.getByRole("button", { name: "保存してモデルを取得", exact: true }).click(),
  ]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const [refresh] = await Promise.all([
    nextImport(),
    page.getByRole("button", { name: /の利用可能なモデルを取得$/ }).click(),
  ]);
  for (const request of [initial, refresh]) expect(request.postDataJSON()).toEqual({ locale: "ja" });
});

test("reopening an imported Japanese image model shows the manual editor's default prompt", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const image = snapshot.assistants[0];
  // These public model fields are also asserted on the KimiSeek Worker's saved snapshot.
  Object.assign(image, japaneseImageModel, { name: japaneseImageModel.model });
  const channel = snapshot.channels.find((item) => item.id === image.channelId)!;
  await page.goto(`${origin}/ja/app/channels`);
  await page.reload();
  await page.getByRole("button", { name: `${channel.name}にモデルを追加`, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const prompt = dialog.getByLabel("システムプロンプト（任意）");
  const manualPrompt = await prompt.inputValue();
  expect(manualPrompt).toContain("日本語で回答");
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await page.locator(".channel-model-row").filter({ hasText: image.model }).getByTitle("モデルを編集").click();
  await expect(prompt).toHaveValue(manualPrompt);
});

test("Japanese channel import explains an invalid API key after saving and on retry", async ({ page }) => {
  await fixture(page);
  await page.route("**/api/channels/*/models/import", (route) =>
    route.fulfill({
      status: 502,
      json: {
        error: "models_unauthorized",
        message: "获取模型失败，请检查渠道 API Key 是否有效及是否有查看模型的权限",
      },
    }),
  );
  await page.goto(origin + "/ja/app/channels?new=1");
  await page.locator("#channel-provider").selectOption("openai");
  await page.locator("#channel-api-key").fill("fixture-invalid-key");
  await page.getByRole("button", { name: "保存してモデルを取得", exact: true }).click();
  const card = page.locator(".channel-card");
  const guidance = "このチャンネルのAPIキーが有効で、モデル一覧の読み取り権限があることを確認してください。";
  await expect(card).toContainText(guidance);
  await card.getByRole("button", { name: /利用可能なモデルを取得/ }).click();
  const result = card.getByText(guidance, { exact: true });
  await expect(result).toBeVisible();
  await result.screenshot({ path: "internal-docs/ja-workspace-evidence/catalog-key.png" });
});

test("Japanese catalog import points to manual entry when the provider has no model list", async ({ page }) => {
  const { channels } = await fixture(page, { models: true });
  const channel = channels[0];
  await page.route(`**/api/channels/${channel.id}/models/import`, (route) =>
    route.fulfill({
      status: 502,
      json: { error: "models_unsupported", message: "上游未提供模型列表接口，请手动添加模型" },
    }),
  );
  await page.goto(origin + "/ja/app/channels");
  const card = page.getByRole("article", { name: channel.name + "チャンネル", exact: true });
  await card.getByRole("button", { name: `${channel.name}の利用可能なモデルを取得` }).click();
  const result = card.locator(".channel-import-result.is-error");
  await expect(result).toHaveText("このプロバイダーはモデル一覧を提供していません。「モデルを追加」からモデルIDを手動で入力してください。");
  await result.screenshot({ path: "internal-docs/ja-workspace-evidence/catalog-manual-entry.png" });
  await card.getByRole("button", { name: `${channel.name}にモデルを追加` }).click();
  await expect(page.getByRole("dialog").getByLabel("モデルID", { exact: true })).toBeVisible();
});

test("Japanese duplicate model ID points to the existing model", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const model = snapshot.assistants[0];
  await page.route(`**/api/channels/${model.channelId}/models`, (route) => {
    expect(route.request().postDataJSON().model).toBe(model.model);
    return route.fulfill({
      status: 400,
      json: { error: "model_exists", message: "这个渠道已添加该模型 ID，请直接选择或编辑现有模型" },
    });
  });
  await page.goto(origin + "/ja/app/channels");
  await page.getByRole("button", { name: `${model.channelName}にモデルを追加`, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("表示名", { exact: true }).fill("別の表示名");
  await dialog.getByLabel("モデルID", { exact: true }).fill(model.model);
  await dialog.getByRole("button", { name: "モデルを保存" }).click();
  const alert = dialog.getByRole("alert");
  await expect(alert).toHaveText("このモデルIDはこのチャンネルに登録済みです。既存のモデルを選択するか編集してください。");
  await alert.screenshot({ path: "internal-docs/ja-workspace-evidence/duplicate-model.png" });
  await dialog.getByRole("button", { name: "キャンセル", exact: true }).click();
  await page.getByRole("button", { name: `モデル「${model.name}」を編集`, exact: true }).click();
  await expect(dialog.getByPlaceholder("プロバイダーが指定するモデルIDを入力")).toHaveValue(model.model);
});

test("Japanese manual model creation explains the per-channel model limit", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const channel = snapshot.channels[0];
  const template = snapshot.assistants[0];
  snapshot.assistants = Array.from({ length: snapshot.limits.modelsPerChannel }, (_, i) => ({
    ...template, channelId: channel.id, channelName: channel.name,
    id: "model-" + i, name: "Model " + i, model: "model-" + i,
  }));
  await page.route(`**/api/channels/${channel.id}/models`, (route) =>
    route.fulfill({
      status: 403,
      json: { error: "model_limit", message: "已达到该渠道的模型数量上限" },
    }),
  );
  await page.goto(origin + "/ja/app/channels");
  await page.getByRole("button", { name: `${channel.name}にモデルを追加`, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("表示名", { exact: true }).fill("My model");
  await dialog.getByLabel("モデルID", { exact: true }).fill("manual-text");
  await dialog.getByRole("button", { name: "モデルを保存", exact: true }).click();
  const alert = dialog.getByRole("alert");
  await expect(alert).toHaveText("このチャンネルに登録できるモデル数の上限に達しました。登録済みのモデルを確認するか、別のチャンネルにモデルを追加してください。");
  await alert.screenshot({ path: "internal-docs/ja-workspace-evidence/model-limit.png" });
});

test("connection and post-save model import failures use Japanese", async ({ page }) => {
  await fixture(page, { connectionError: true, failure: "models/import" });
  await page.goto(`${origin}/ja/app/wechat`);
  await expect(page.locator(".form-error")).toBeVisible();
  await japaneseUi(page);
  await page.goto(`${origin}/ja/app/channels`);
  await page.getByRole("button", { name: "チャンネルを追加", exact: true }).first().click();
  await page.locator("#channel-provider").selectOption("openai");
  await page.locator("#channel-api-key").fill("fixture-key");
  await page.getByRole("button", { name: "保存してモデルを取得", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".channel-card")).toHaveCount(1);
  await japaneseUi(page);
});

for (const [section, failure] of [
  ["billing", "billing/catalog"],
  ["invite", "referrals"],
  ["tasks", "cloud/tasks"],
  ["sessions", "sessions"],
  ["admin", "admin/overview"],
]) {
  test(`Japanese ${section} load failure stays localized`, async ({ page }) => {
    await fixture(page, { failure, admin: true });
    await page.goto(`${origin}/ja/app/${section}`);
    await expect(
      page.getByText("操作を完了できませんでした。再試行してください").first(),
    ).toBeVisible();
    await japaneseUi(page);
  });
}

test("the assistants alias activates the channels navigation item", async ({ page }) => {
  await fixture(page);
  await page.goto(`${origin}/ja/app/assistants`);
  const selected = page.locator("aside nav a.active");
  await expect(selected).toHaveAttribute("href", "/ja/app/channels");
  await expect(selected).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "チャンネルとモデル", exact: true }),
  ).toBeVisible();
});

for (const checkout of [
  "success&session_id=fixture",
  "cancelled",
  "cancelled&tag=one&tag=two",
  "portal",
]) {
  test(`billing restores Japanese after ${checkout}`, async ({ page }) => {
    await fixture(page);
    if (checkout.startsWith("success")) {
      await page.route("**/api/billing/checkout-status?*", (route) =>
        route.fulfill({ json: { status: "paid", kind: "plus", credits: 0 } }),
      );
    }
    await page.goto(`${origin}/ja/app/billing`);
    await expect(page.locator(".billing-page")).toBeVisible();
    await page.evaluate(() => {
      sessionStorage.setItem(
        "wechatai:billing-return:alex@example.test",
        "/ja/app/billing?source=plugin#plans",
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
      `${origin}/ja/app/billing?source=plugin${suffix ? `&${suffix.slice(1)}` : ""}#plans`,
    );
    await expect(
      page.getByRole("link", { name: "先ほどのプラグイン設定を続ける" }),
    ).toHaveAttribute(
      "href",
      "/ja/app/plugins?plugin=wechatai%2Fopenclaw&action=edit&config=fixture-config",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
    if (checkout.startsWith("success") || checkout.includes("tag=")) {
      await page.getByRole("button", { name: "支払い通知を閉じる", exact: true }).click();
      const retained = checkout.includes("tag=") ? "&tag=one&tag=two" : "";
      await expect(page).toHaveURL(`${origin}/ja/app/billing?source=plugin${retained}#plans`);
    }
  });
}

for (const status of ["paid", "pending"]) {
  test(`ordinary billing navigation clears the ${status} checkout notice`, async ({ page }) => {
    await fixture(page);
    await page.route("**/api/billing/checkout-status?*", (route) =>
      route.fulfill({ json: { status, kind: "plus", credits: 0 } }),
    );
    await page.goto(`${origin}/ja/app/billing?checkout=success&session_id=previous`);
    const notice = page.locator(".billing-page [role=status]");
    await expect(notice).toContainText(status === "paid" ? "支払いが完了" : "支払い結果を確認");

    await page.locator('aside nav a[href="/ja/app/billing"]').click();
    await expect(page).toHaveURL(`${origin}/ja/app/billing`);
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

test("Japanese Plus renewal asks the customer to refresh while payment is being confirmed", async ({ page }) => {
  await fixture(page);
  await enableBillingOffers(page);
  await page.route("**/api/billing/checkout", (route) =>
    route.fulfill({
      status: 409,
      json: { error: "payment_processing", message: "支付正在确认，请稍后刷新" },
    }),
  );
  await page.goto(origin + "/ja/app/billing");
  await page.getByRole("button", { name: "Plus を更新 · 年払い", exact: true }).click();
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText("お支払いを確認しています。しばらくしてから再読み込みしてください。");
  await notice.screenshot({ path: "internal-docs/ja-workspace-evidence/payment-processing.png" });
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
    const entry = flow === "plugin" ? "/ja/app/plugins" : "/ja/app/billing";
    await page.goto(`${origin}${entry}?source=fixture${previousPayment}#plans`);
    if (flow === "portal")
      await expect(
        page.getByText("支払いが完了し、Plus の有効期間が更新されました。", { exact: true }),
      ).toBeVisible();
    if (flow === "plugin") {
      await page.getByRole("button", { name: "Xiaoweiを設定", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("heading", { name: "Plus", exact: true })).toBeVisible();
      await expect(
        dialog.getByRole("heading", { name: "Pro · API キー不要", exact: true }),
      ).toBeVisible();
      await japaneseUi(page);
      await page.getByRole("button", { name: "年払いPlusに加入", exact: true }).click();
    } else {
      await page
        .locator(".plan-plus")
        .getByRole("button", {
          name:
            flow === "portal"
              ? "自動更新サブスクリプションを管理"
              : "Plus を更新 · 年払い",
          exact: true,
        })
        .click();
    }
    await expect(page).toHaveURL(paymentUrl);
    expect(payload).toEqual(flow === "portal" ? {} : { offerId: "plus_yearly" });
    const isCheckout = flow !== "portal";
    const checkoutReturn = "checkout=cancelled&offer=plus_yearly";
    await page.goto(`${origin}/app/billing${isCheckout ? `?${checkoutReturn}` : ""}`);
    const returnedPath = `/ja/app/billing?source=fixture${isCheckout ? `&${checkoutReturn}` : ""}#plans`;
    await expect(page).toHaveURL(origin + returnedPath);
    await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
    if (flow === "portal") {
      await expect(page.locator(".billing-page")).toBeVisible();
      await expect(
        page.getByText("支払いが完了し、Plus の有効期間が更新されました。", { exact: true }),
      ).toHaveCount(0);
      expect(checkoutChecks).toBe(1);
    }
    if (flow === "plugin") {
      const returnLink = page.getByRole("link", { name: "プラグイン設定に戻る", exact: true });
      await expect(returnLink).toBeVisible();
      await page.getByRole("button", { name: "支払い通知を閉じる", exact: true }).click();
      await expect(page).toHaveURL(
        `${origin}/ja/app/billing?source=fixture&offer=plus_yearly#plans`,
      );
      await returnLink.click();
      await expect(page).toHaveURL(
        `${origin}/ja/app/plugins?plugin=wechatai%2Fcloud-agent&action=create`,
      );
      await expect(
        page.locator(".plugin-upgrade-plans").getByRole("heading", { name: "Plus", exact: true }),
      ).toBeVisible();
      expect(
        await page.evaluate(() =>
          sessionStorage.getItem("wechatai:plugin-upgrade:alex@example.test"),
        ),
      ).toBeNull();
    }
  });
}

test("Japanese billing return waits for the account when the session arrives late", async ({
  page,
}) => {
  const options = { sessionDelay: 0 };
  await fixture(page, options);
  await page.goto(`${origin}/ja/app/billing`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.setItem(
      "wechatai:billing-return:alex@example.test",
      "/ja/app/billing?source=plugin#plans",
    );
  });
  options.sessionDelay = 1000;
  await page.goto(`${origin}/app/billing?checkout=cancelled`);
  await expect(page).toHaveURL(`${origin}/ja/app/billing?source=plugin&checkout=cancelled#plans`);
  await expect(page.locator(".billing-page")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem("wechatai:billing-return:alex@example.test")),
    )
    .toBeNull();
});

test("Japanese dashboard and WeChat preserve configured names and identify a deleted plugin", async ({ page }) => {
  const snapshot = await fixture(page, { models: true, remotePlugin: "openclaw" });
  const model = snapshot.assistants[0];
  model.name = "小薇";
  snapshot.currentSession = {
    id: "model-session", title: "仕事", assistantId: model.id, assistantName: model.name,
    channelId: model.channelId, channelName: model.channelName, model: model.model,
  };
  await page.goto(origin + "/ja/app/wechat");
  await expect(page.locator(".binding-details strong").nth(1)).toHaveText(model.name);
  await page.goto(origin + "/ja/app");
  const currentModel = page.locator(".connection-detail strong").nth(1);
  await expect(currentModel).toHaveText(model.name);
  await page.reload();
  await expect(currentModel).toHaveText(model.name);
  await page.locator(".connection-summary").screenshot({
    path: "internal-docs/ja-workspace-evidence/current-model-name.png",
  });

  const plugin = snapshot.plugins![0];
  plugin.name = "已删除插件";
  snapshot.currentSession = {
    id: "plugin-session", title: "仕事", pluginInstanceId: plugin.id, pluginName: plugin.name,
    assistantId: null, assistantName: plugin.name, channelId: "", channelName: "远程 Agent", model: "",
  };
  await page.reload();
  await expect(currentModel).toHaveText(plugin.name);
  await page.goto(origin + "/ja/app/wechat");
  const currentService = page.locator(".binding-details strong").nth(1);
  await expect(currentService).toHaveText(plugin.name);

  snapshot.plugins = [];
  await page.reload();
  await expect(currentService).toHaveText("削除済みのプラグイン");
  await page.locator(".binding-details").screenshot({
    path: "internal-docs/ja-workspace-evidence/wechat-deleted-plugin.png",
  });
  await page.goto(origin + "/ja/app");
  await expect(currentModel).toHaveText("削除済みのプラグイン");
});

test("Japanese WeChat distinguishes the remote entry label from a channel's own name", async ({ page }) => {
  const snapshot = await fixture(page, { remotePlugin: "openclaw", models: true });
  const plugin = snapshot.plugins![0];
  snapshot.currentSession = {
    id: "current", title: "仕事", pluginInstanceId: plugin.id, pluginName: plugin.name,
    assistantId: null, assistantName: plugin.name, channelId: "", channelName: "远程 Agent", model: "",
  };
  await page.goto(origin + "/ja/app/wechat");
  const entry = page.locator(".binding-details > div").first().locator("strong");
  await expect(entry).toHaveText("リモートエージェント");
  await page.reload();
  await expect(entry).toHaveText("リモートエージェント");
  await page.locator(".binding-details").screenshot({
    path: "internal-docs/ja-workspace-evidence/wechat-remote-entry.png",
  });

  const model = snapshot.assistants[0];
  snapshot.currentSession = {
    id: "model-session", title: "仕事", assistantId: model.id, assistantName: model.name,
    channelId: model.channelId, channelName: "远程 Agent", model: model.model,
  };
  await page.reload();
  await expect(entry).toHaveText("远程 Agent");
  await page.goto(origin + "/ja/app");
  await expect(page.locator(".connection-detail strong").first()).toHaveText("远程 Agent");
});

test("first Japanese QR request keeps its localized link after refresh and explains the regeneration cooldown", async ({ page }) => {
  const snapshot = await fixture(page);
  await page.route("**/api/wechat/bind", (route) => {
    const id = snapshot.selectedConnectionId;
    snapshot.connection = { status: "waiting", qrUrl: "https://example.test/qr" };
    snapshot.connections = [{
      ...snapshot.connection,
      id,
      name: "マイWeChat",
      paused: false,
      createdAt: Date.now(),
      currentSessionId: "",
    }];
    return route.fulfill({ json: snapshot });
  });
  await page.goto(origin + "/ja/app/wechat");
  const request = page.waitForRequest((r) => r.url().endsWith("/api/wechat/bind") && r.method() === "POST");
  await page.getByRole("button", { name: "QRコードを取得" }).click();
  expect((await request).postDataJSON()).toEqual({ locale: "ja" });
  const heading = page.getByRole("heading", { name: "マイWeChat", exact: true });
  await expect(heading).toBeVisible();
  await page.reload();
  await expect(heading).toBeVisible();
  await expect(page.locator("#wechat-link-select option:checked")).toContainText("マイWeChat");
  await page.locator(".wechat-link-toolbar").screenshot({
    path: "internal-docs/ja-workspace-evidence/first-wechat-qr.png", animations: "disabled",
  });
  await page.route(`**/api/wechat/links/${snapshot.selectedConnectionId}/rebind`, (route) =>
    route.fulfill({
      status: 429,
      json: { error: "qr_cooldown", message: "二维码刚刚申请过，请稍等 30 秒再重新获取。" },
    }),
  );
  await page.getByRole("button", { name: "QRコードを再生成", exact: true }).click();
  const notice = page.locator(".toast.error");
  await expect(notice).toContainText("QRコードを再生成するには、前回の取得から30秒待ってください。");
  await notice.screenshot({ path: "internal-docs/ja-workspace-evidence/qr-cooldown.png" });
});

test("Japanese loading and history confirmation use existing workspace actions", async ({
  page,
}) => {
  await fixture(page, { sessionDelay: 800 });
  await page.goto(`${origin}/ja/app/sessions`);
  await expect(page.getByText("ワークスペースを準備中…", { exact: true })).toBeVisible();
  await expect(page.locator(".workspace")).toBeVisible();
  await page.locator(".sidebar .user-row").click();
  await page.getByRole("button", { name: "すべての会話履歴を削除", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "すべての会話履歴を削除しますか？",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "完全に削除", exact: true })).toBeVisible();
  await japaneseUi(page);
  await dialog.getByRole("button", { name: "履歴を残す", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`${origin}/ja/app/sessions`);
});

test("Japanese first model session shows its WeChat connection status in the list and after refresh", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await fixture(page, { models: true });
  const now = Date.now();
  const session = {
    id: "first-session", connectionId: "default", assistantId: snapshot.assistants[0].id,
    title: "新的对话", autoTitle: true, archived: false, messageCount: 0,
    createdAt: now, updatedAt: now, resetAt: 0,
  };
  const model = snapshot.assistants[0];
  const currentSession = {
    ...session, assistantName: model.name, channelId: model.channelId,
    channelName: model.channelName, model: model.model,
  };
  snapshot.currentSession = currentSession;
  await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
  await page.route("**/api/sessions/first-session/messages", (route) => route.fulfill({ json: [] }));
  await page.goto(origin + "/ja/app/sessions");
  const row = page.locator(".session-item");
  const status = "未連携（WeChat）";
  await expect(row).toContainText(status);
  await row.click();
  const heading = page.locator(".session-heading");
  await expect(heading).toContainText(status);
  await page.reload();
  await expect(heading).toContainText(status);
  const switchButton = page.getByRole("button", { name: "WeChatでこの会話に切り替え", exact: true });
  await expect(switchButton).toHaveCount(0);
  await page.locator(".session-detail-head").screenshot({ path: "internal-docs/ja-workspace-evidence/first-session-connection.png" });

  snapshot.connections = [{
    id: session.connectionId, name: "仕事用WeChat", status: "connected",
    createdAt: now, paused: false, currentSessionId: session.id,
  }];
  await page.reload();
  await expect(heading).toContainText("仕事用WeChat");
  await expect(row).toContainText("仕事用WeChat");
  await expect(page.locator(".session-head-actions")).toContainText("WeChatの現在の会話");
  await expect(switchButton).toHaveCount(0);

  snapshot.connections[0].currentSessionId = "";
  snapshot.currentSession = null;
  await page.route("**/api/sessions/first-session", (route) => {
    expect(route.request().postDataJSON().action).toBe("switch");
    snapshot.connections[0].currentSessionId = session.id;
    snapshot.currentSession = currentSession;
    return route.fulfill({ json: session });
  });
  await page.reload();
  await switchButton.click();
  await expect(page.locator(".session-head-actions")).toContainText("WeChatの現在の会話");
  await expect(switchButton).toHaveCount(0);
});

test("new unnamed Japanese conversations localize only the automatic title after refresh", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const assistantId = snapshot.assistants[0].id;
  const saved = {
    id: "named", title: "新的对话", autoTitle: false, assistantId, archived: false,
    connectionId: snapshot.selectedConnectionId, messageCount: 0, resetAt: 0,
    createdAt: Date.now(), updatedAt: Date.now(),
  };
  const rows = [saved];
  await page.route("**/api/sessions", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: rows });
    const { title } = route.request().postDataJSON();
    expect(title).toBe("");
    const created = { ...saved, id: "unnamed", autoTitle: true };
    rows.unshift(created);
    return route.fulfill({ json: created });
  });
  await page.route("**/api/sessions/*/messages", (route) => route.fulfill({ json: [] }));
  await page.goto(origin + "/ja/app/sessions");
  await page.getByRole("button", { name: "会話を作成", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "確認", exact: true }).click();
  const heading = page.locator(".session-heading h2");
  await expect(heading).toHaveText("新しい会話");
  await page.reload();
  await expect(heading).toHaveText("新しい会話");
  const titles = page.locator(".session-item-title strong");
  await expect(titles).toHaveText(["新しい会話", "新的对话"]);
  await page.locator(".session-heading").screenshot({
    path: "internal-docs/ja-workspace-evidence/default-session-title.png", animations: "disabled",
  });
  await page.getByRole("button", { name: "会話の操作" }).click();
  await page.getByRole("button", { name: "名前を変更" }).click();
  await expect(page.getByRole("dialog").getByRole("textbox")).toHaveValue("新しい会話");
  await page.getByRole("dialog").getByRole("button", { name: "キャンセル" }).click();
  await page.getByRole("textbox", { name: "会話名を検索" }).fill("新しい会話");
  await expect(titles).toHaveText(["新しい会話"]);
});

for (const width of [390, 1280]) {
  test(`Japanese session history attributes a one-turn model switch at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true, sessionHistory: true });
    snapshot.plan = "plus";
    const chatModel = { ...snapshot.assistants[0], name: "回答模型", model: "chat-model" };
    const alternate = {
      ...chatModel, id: "alternate", name: "別のモデル", model: "alternate-model", shortcut: "alt",
    };
    snapshot.assistants = [chatModel, alternate];
    const session = {
      id: "one-turn-model-history", title: "最初の質問", autoTitle: false,
      assistantId: chatModel.id, connectionId: snapshot.selectedConnectionId,
      messageCount: 6, archived: false, resetAt: 0, createdAt: Date.now(), updatedAt: Date.now(),
    };
    const turns = [
      { prompt: session.title, reply: "応答 1", model: chatModel.model, inputTokens: 35, cost: 0.017 },
      { prompt: "次の質問", reply: "応答 2", model: alternate.model, inputTokens: 46, cost: 0.019 },
      { prompt: "最後の質問", reply: "応答 3", model: chatModel.model, inputTokens: 58, cost: 0.022 },
    ];
    const messages = turns.flatMap(({ prompt, reply, model, inputTokens, cost }, index) => {
      const base = { model, sessionId: session.id, createdAt: session.createdAt + index, estimated: false };
      return [
        { ...base, role: "user", id: 2 * index + 1, content: prompt, inputTokens: 0, outputTokens: 0, cost: 0 },
        { ...base, role: "assistant", id: 2 * index + 2, content: reply, inputTokens, outputTokens: 6, cost },
      ];
    });
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
    await page.route(`**/api/sessions/${session.id}/messages`, (route) => route.fulfill({ json: messages }));
    await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(page.locator(".session-heading h2")).toHaveText(session.title);
      const replies = page.locator("article.chat-message.assistant");
      const labels = replies.locator(".message-label span");
      await expect(replies.locator(".message-content")).toHaveText(turns.map(({ reply }) => reply));
      await expect(page.locator("article.chat-message.user .message-content")).toHaveText(turns.map(({ prompt }) => prompt));
      await expect(replies.locator(".message-usage summary")).toHaveText(turns.map(({ cost }) => `${cost} credits`));
      for (const [index, { model }] of turns.entries())
        await expect(labels.nth(index)).toHaveAttribute("title", model);
      await expect.soft(labels).toHaveText([chatModel.name, alternate.model, chatModel.name], { timeout: 1000 });
      if (reload) await page.locator(".session-messages").screenshot({ path: testInfo.outputPath(`session-model-switch-${width}.png`) });
    }
  });
}

for (const [width, change] of [
  [390, null], [1280, null], [390, "rebind"], [1280, "rebind"], [390, "delete"], [1280, "delete"],
] as const) {
  const title = change === "delete" ? "keeps reply attribution after role deletion"
    : change === "rebind" ? "keeps reply attribution after rebinding" : "attributes a one-turn model switch";
  test(`Japanese role history ${title} at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true, sessionHistory: true });
    snapshot.plan = "plus";
    const chatModel = { ...snapshot.assistants[0], name: "回答模型", model: "chat-model" };
    const alternate = {
      ...chatModel, id: "alternate", name: "別のモデル", model: "alternate-model", shortcut: "alt",
    };
    snapshot.assistants = [chatModel, alternate];
    const role = await createFakeApi()<RoleplayPlugin>("/plugins", {
      method: "POST",
      body: JSON.stringify({
        pluginId: "wechatai/roleplay", name: "旅人", shortcut: "tabi",
        description: "旅をする人です。", modelId: chatModel.id, avatar: "xingye", firstMessage: "旅の始まりです。",
      }),
    });
    snapshot.plugins = [role];
    const now = Date.now();
    const session: ChatSession = {
      id: "role-one-turn-model-history", title: "最初の質問", autoTitle: false,
      assistantId: chatModel.id, pluginInstanceId: role.id, pluginName: role.name,
      connectionId: snapshot.selectedConnectionId, messageCount: 7, archived: false,
      resetAt: 0, createdAt: now, updatedAt: now,
    };
    const turns = [
      { prompt: session.title, reply: "応答 1", model: chatModel.model, inputTokens: 145, cost: 0.039 },
      { prompt: "次の質問", reply: "応答 2", model: alternate.model, inputTokens: 46, cost: 0.019 },
      { prompt: "最後の質問", reply: "応答 3", model: chatModel.model, inputTokens: 168, cost: 0.044 },
    ];
    const greeting = {
      id: 1, sessionId: session.id, role: "assistant", content: "旅の始まりです。",
      model: "角色开场白", createdAt: now, inputTokens: 0, outputTokens: 0, cost: 0, estimated: false,
    };
    const messages = [greeting, ...turns.flatMap(({ prompt, reply, model, inputTokens, cost }, index) => {
      const base = { model, sessionId: session.id, createdAt: now + index, estimated: false };
      return [
        { ...base, role: "user", id: 2 * index + 2, content: prompt, inputTokens: 0, outputTokens: 0, cost: 0 },
        { ...base, role: "assistant", id: 2 * index + 3, content: reply, inputTokens, outputTokens: 6, cost,
          ...(change ? { pluginReply: index !== 1 } : {}) },
      ];
    })];
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
    await page.route(`**/api/sessions/${session.id}/messages`, (route) => route.fulfill({ json: messages }));
    for (const binding of change ? ["before", "after"] : ["before"]) {
      const deleted = binding === "after" && change === "delete";
      if (deleted) snapshot.plugins = [];
      else if (binding === "after") {
        session.assistantId = alternate.id;
        snapshot.plugins = [{ ...role, modelId: alternate.id }];
      }
      await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
      for (const reload of [false, true]) {
        if (reload) await page.reload();
        await expect(page.locator(".session-heading h2")).toHaveText(session.title);
        const replies = page.locator("article.chat-message.assistant");
        const labels = replies.locator(".message-label span");
        await expect(replies.locator(".message-content")).toHaveText([greeting.content, ...turns.map(({ reply }) => reply)]);
        await expect(page.locator("article.chat-message.user .message-content")).toHaveText(turns.map(({ prompt }) => prompt));
        await expect(replies.locator(".message-usage summary")).toHaveText(["0 credits", ...turns.map(({ cost }) => `${cost} credits`)]);
        for (const [index, { model }] of [greeting, ...turns].entries())
          await expect(labels.nth(index)).toHaveAttribute("title", model);
        for (const index of [0, 1, 3]) {
          const avatar = replies.nth(index).locator(".message-avatar img");
          if (deleted) await expect(avatar).toHaveCount(0);
          else await expect(avatar).toHaveAttribute("src", "/images/roles/xingye.webp", { timeout: 1500 });
        }
        await expect.soft(labels).toHaveText([role.name, role.name, alternate.model, role.name], { timeout: 1500 });
        await expect.soft(replies.nth(2).locator(".message-avatar img")).toHaveCount(0, { timeout: 1500 });
        if (reload) await page.locator(".session-messages").screenshot({ path: testInfo.outputPath(`role-model-${change ? binding : "switch"}-${width}.png`) });
      }
    }
  });
}

for (const width of [390, 1280]) {
  test(`Japanese DS Chat history attributes a one-off ordinary reply at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true, sessionHistory: true });
    snapshot.plan = "plus";
    const model = { ...snapshot.assistants[0], model: "chat-model", name: "回答模型" };
    snapshot.assistants = [model];
    const plugin = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
      method: "POST",
      body: JSON.stringify({
        pluginId: "wechatai/web-research", name: "DS Chat", shortcut: "search",
        modelId: model.id, searchProvider: "tavily", searchEndpoint: "https://search.example.com/search",
      }),
    });
    snapshot.plugins = [plugin];
    const now = Date.now();
    const session: ChatSession = {
      id: "ds-chat-one-turn-model-history", title: "天気を調べて", autoTitle: false,
      assistantId: model.id, pluginInstanceId: plugin.id, pluginName: plugin.name,
      connectionId: snapshot.selectedConnectionId, messageCount: 4, archived: false,
      resetAt: 0, createdAt: now, updatedAt: now,
    };
    const messages = [
      { role: "user", content: session.title, model: model.model, cost: 0 },
      { role: "assistant", content: "検索結果です。", model: model.model, cost: 0.069 },
      { role: "user", content: "こんにちは", model: "alternate-model", cost: 0 },
      { role: "assistant", content: "普通回答", model: "alternate-model", cost: 0.024, pluginReply: false },
    ].map((message, index) => ({
      ...message, id: index + 1, sessionId: session.id, createdAt: now + index,
      estimated: false, inputTokens: 20, outputTokens: 5,
    }));
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
    await page.route(`**/api/sessions/${session.id}/messages`, (route) => route.fulfill({ json: messages }));
    await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(page.locator(".session-heading h2")).toHaveText(session.title);
      const replies = page.locator("article.chat-message.assistant");
      const labels = replies.locator(".message-label span");
      await expect(replies.locator(".message-content")).toHaveText(["検索結果です。", "普通回答"]);
      await expect(replies.locator(".message-usage summary")).toHaveText(["0.069 credits", "0.024 credits"]);
      await expect(labels.last()).toHaveAttribute("title", "alternate-model");
      await expect(replies.first().locator(".message-avatar img")).toHaveCount(1);
      await expect.soft(labels).toHaveText(["DS Chat", "alternate-model"], { timeout: 1500 });
      await expect.soft(replies.last().locator(".message-avatar img")).toHaveCount(0, { timeout: 1500 });
      if (reload) await page.locator(".session-messages").screenshot({ path: testInfo.outputPath(`ds-chat-one-off-${width}.png`) });
    }
  });
}

for (const replay of oneOffPluginHistory) {
  for (const width of [390, 1280]) {
    test(`Japanese history attributes a one-off invocation in ${replay.session.id} at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 });
      const snapshot = await fixture(page, { models: true, sessionHistory: true });
      snapshot.plan = "plus";
      snapshot.assistants = [{ ...snapshot.assistants[0], ...replay.model }];
      const now = Date.UTC(2027, 0, 1);
      const session = { ...replay.session, createdAt: now, updatedAt: now };
      for (const plugin of replay.plugins) {
        const saved = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
          method: "POST",
          body: JSON.stringify(plugin),
        });
        (snapshot.plugins ??= []).push({ ...saved, id: plugin.id });
      }
      const messages = replay.messages.map((message) => ({ ...message, createdAt: now }));
      const [prompt, reply] = messages;
      await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
      await page.route(`**/api/sessions/${session.id}/messages`, (route) => route.fulfill({ json: messages }));
      await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
      for (const reload of [false, true]) {
        if (reload) await page.reload();
        await expect(page.locator(".session-heading h2")).toHaveText(session.title);
        const bubble = page.locator("article.chat-message.assistant");
        const label = bubble.locator(".message-label span");
        await expect(page.locator("article.chat-message.user .message-content")).toHaveText(prompt.content);
        await expect(bubble.locator(".message-content")).toContainText(reply.content.split(" [1]")[0]);
        await expect(bubble.locator(".message-usage summary")).toHaveText(`${reply.cost} credits`);
        await expect(label).toHaveAttribute("title", reply.model);
        if (session.id === "web-research")
          await expect(bubble.locator(".message-content a").last()).toHaveAttribute("href", "https://docs.example.com/article");
        await expect.soft(label).toHaveText(reply.model, { timeout: 1500 });
        await expect.soft(bubble.locator(".message-avatar img")).toHaveCount(0, { timeout: 1500 });
        if (reload) await page.locator(".session-messages").screenshot({ path: testInfo.outputPath(`one-off-${session.id}-${width}.png`) });
      }
    });
  }
}

for (const width of [390, 1280]) {
  test(`Japanese session history identifies the built-in image reply at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true, sessionHistory: true });
    snapshot.plan = "pro";
    const chatModel = {
      ...snapshot.assistants[0], id: BUILTIN_CHAT_ID, name: "DeepSeek Flash", model: "deepseek-v4.1-flash-1214",
    };
    snapshot.assistants = [chatModel];
    const session = {
      id: "image-history", title: "仕事の会話", autoTitle: false, assistantId: chatModel.id,
      connectionId: snapshot.selectedConnectionId, messageCount: 6, archived: false,
      resetAt: 0, createdAt: Date.now(), updatedAt: Date.now(),
    };
    const path = "/api/assets/f102518b-367c-4460-99e9-ea45df8154ae";
    const imageReply = `![AI 生成图片](${path})`;
    const messages = [
      { role: "user", content: "こんにちは", model: chatModel.model, cost: 0 },
      { role: "assistant", content: "测试回复", model: chatModel.model, cost: 20 },
      { role: "user", content: "水彩画", model: BUILTIN_IMAGE_NAME, cost: 0 },
      { role: "assistant", content: imageReply, model: BUILTIN_IMAGE_NAME, cost: 200 },
      { role: "user", content: "この画像を見てください", model: chatModel.model, cost: 0 },
      { role: "assistant", content: imageReply, model: chatModel.model, cost: 1 },
    ].map((message, index) => ({
      ...message, id: index + 1, sessionId: session.id, createdAt: session.createdAt + index,
      inputTokens: 4, outputTokens: 0, estimated: false,
    }));
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
    await page.route(`**/api/sessions/${session.id}/messages`, (route) => route.fulfill({ json: messages }));
    await page.route(`**${path}`, (route) => route.fulfill({ body: pixelPng(), contentType: "image/png" }));
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(page.locator(".session-heading h2")).toHaveText(session.title);
      const replies = page.locator("article.chat-message.assistant");
      const image = replies.nth(1);
      await expect(replies.first().locator(".message-label span")).toHaveText(chatModel.name);
      await expect(replies.first().locator(".message-content")).toHaveText("测试回复");
      await expect(page.locator("article.chat-message.user").nth(1).locator(".message-content")).toHaveText("水彩画");
      const label = image.locator(".message-label span");
      await expect.soft(label).toHaveText("内蔵画像生成", { timeout: 1000 });
      await expect.soft(label).toHaveAttribute("title", "内蔵画像生成", { timeout: 1000 });
      await expect.soft(image.locator(".chat-image img")).toHaveAttribute("alt", "AIが生成した画像", { timeout: 1000 });
      await expect(image.getByRole("link", { name: "元の画像を開く ↗" })).toHaveAttribute("href", path);
      await expect(image.locator(".message-usage summary")).toHaveText("200 credits");
      await expect(replies.last().getByRole("img", { name: "AI 生成图片", exact: true })).toBeVisible();
      await image.getByRole("button", { name: "回答をコピー" }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(imageReply);
      if (reload) await image.screenshot({ path: testInfo.outputPath("session-built-in-image.png") });
    }
  });
}

for (const width of [390, 1280]) {
  test(`Japanese session history identifies a self-supplied image reply at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true, sessionHistory: true });
    snapshot.plan = "plus";
    const chatModel = { ...snapshot.assistants[0], name: "回答模型", model: "chat-model" };
    snapshot.assistants = [chatModel];
    const session = {
      id: "self-supplied-image-history", title: "猫を描いて", autoTitle: false,
      assistantId: chatModel.id, connectionId: snapshot.selectedConnectionId,
      messageCount: 4, archived: false, resetAt: 0, createdAt: Date.now(), updatedAt: Date.now(),
    };
    const path = "/api/assets/28f39688-f9f0-4eda-82be-5727a7b47c7a";
    const content = `![AI 生成图片](${path})`;
    const imageModel = "qwen-image-3.0";
    const messages = [
      { role: "user", content: session.title, model: imageModel, cost: 0 },
      { role: "assistant", content, model: imageModel, cost: 5.002, generatedImage: true },
      { role: "user", content: "同じ画像を表示して", model: chatModel.model, cost: 0 },
      { role: "assistant", content, model: chatModel.model, cost: 1 },
    ].map((message, index) => ({
      ...message, id: index + 1, sessionId: session.id, createdAt: session.createdAt + index,
      inputTokens: 8, outputTokens: 0, estimated: false,
    }));
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
    await page.route(`**/api/sessions/${session.id}/messages`, (route) => route.fulfill({ json: messages }));
    await page.route(`**${path}`, (route) => route.fulfill({ body: pixelPng(), contentType: "image/png" }));
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(page.locator(".session-heading h2")).toHaveText(session.title);
      const replies = page.locator("article.chat-message.assistant");
      const image = replies.first();
      await expect.soft(image.locator(".message-label span")).toHaveText(imageModel, { timeout: 1000 });
      await expect(image.locator(".message-label span")).toHaveAttribute("title", imageModel);
      await expect.soft(image.locator(".chat-image img")).toHaveAttribute("alt", "AIが生成した画像", { timeout: 1000 });
      await expect(image.getByRole("link", { name: "元の画像を開く ↗" })).toHaveAttribute("href", path);
      await expect(image.locator(".message-usage summary")).toHaveText("5.002 credits");
      await expect(replies.last().locator(".message-label span")).toHaveText(chatModel.name);
      await expect(replies.last().getByRole("img", { name: "AI 生成图片", exact: true })).toBeVisible();
      await image.getByRole("button", { name: "回答をコピー" }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(content);
      if (reload) await image.screenshot({ path: testInfo.outputPath("session-self-supplied-image.png") });
    }
  });
}

test("Japanese native command history localizes system rows and preserves message bodies", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(page, { models: true, sessionHistory: true });
  const original = "OpenClaw 原生命令 /new 已返回；微伴历史记录保留。";
  const messages = [
    { role: "user", content: original },
    { role: "assistant", content: original },
    { role: "system", content: original },
    { role: "system", content: "OpenClaw 原生命令 /reset 已返回；微伴历史记录保留。" },
  ].map((message, index) => ({
    ...message, id: index + 1, sessionId: "s1", createdAt: Date.now() + index,
    inputTokens: 0, outputTokens: 0, cost: 0, model: "", estimated: false,
  }));
  await page.route("**/api/sessions/s1/messages", (route) => route.fulfill({ json: messages }));
  await page.goto(origin + "/ja/app/sessions?id=s1");
  const dividers = page.locator(".context-divider");
  const expected = ["new", "reset"].map(
    (command) => `OpenClaw が /${command} に応答しました。Wechataiの会話履歴は保持されています。`,
  );
  await expect(dividers).toHaveText(expected);
  await page.reload();
  await expect(dividers).toHaveText(expected);
  await expect(page.locator(".chat-message .message-content")).toHaveText([original, original]);
  await page.locator(".session-messages").screenshot({
    path: "internal-docs/ja-workspace-evidence/native-command-history.png",
  });
});

test("Japanese session history keeps the reset divider localized after refresh", async ({ page }) => {
  await fixture(page, { models: true, sessionHistory: true });
  await page.goto(origin + "/ja/app/sessions?id=s1");
  const userMessage = page.locator(".chat-message.user .message-content").first();
  await expect(userMessage).toHaveText("这周有点累，周末想慢下来，但又不想两天什么都没做。");
  await page.getByRole("button", { name: "会話の操作" }).click();
  await page.getByRole("button", { name: "コンテキストをリセット", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "確認", exact: true }).click();
  const divider = page.locator(".context-divider");
  const resetNotice = "コンテキストをリセットしました。これ以前のメッセージはモデルに送信されません。";
  await expect(divider).toHaveText(resetNotice);
  await page.reload();
  await expect(divider).toHaveText(resetNotice);
  await expect(userMessage).toHaveText("这周有点累，周末想慢下来，但又不想两天什么都没做。");
  await divider.screenshot({ path: "internal-docs/ja-workspace-evidence/session-reset-divider.png" });
});

test("Japanese reminder save returns to the saved record when schedule sync is pending", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const records = createFakeApi();
  const plugin = await records<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
    method: "POST",
    body: JSON.stringify({ pluginId: "wechatai/personal-assistant", modelId: snapshot.assistants[0].id }),
  });
  snapshot.plugins = [plugin];
  const path = `/plugins/${plugin.id}/records`;
  let saves = 0;
  await page.route(`**/api${path}**`, async (route) => {
    const req = route.request();
    const apiPath = new URL(req.url()).pathname.slice(4);
    const result = await records(apiPath, { method: req.method(), body: req.postData() });
    if (apiPath !== path) return route.fulfill({ json: result });
    saves++;
    return route.fulfill({
      status: 503,
      json: { error: "reminder_sync_pending", message: "记录已保存，提醒调度正在重试同步，请勿重复创建；可稍后在个人助理中查询状态" },
    });
  });
  await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fpersonal-assistant&config=${plugin.id}`);
  await page.getByRole("button", { name: /メモ、収支、リマインダーを見る/ }).click();
  const dialog = page.getByRole("dialog").last();
  await dialog.getByRole("button", { name: "リマインダー", exact: true }).click();
  await dialog.getByRole("button", { name: "追加リマインダー" }).click();
  await dialog.getByPlaceholder("水を飲む、など").fill("水を飲む");
  const day = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  await dialog.locator('input[type="datetime-local"]').fill(day + "T13:00");
  await dialog.getByRole("button", { name: "記録を保存" }).click();
  await expect(dialog.getByRole("status")).toContainText("変更を保存しました。リマインダーの配信予定を再同期しています。");
  await expect(dialog.getByRole("button", { name: "記録を保存" })).toHaveCount(0);
  await expect(dialog.locator(".personal-record-list article")).toHaveText(/水を飲む/);
  expect(saves).toBe(1);
  await dialog.screenshot({ path: "internal-docs/ja-workspace-evidence/reminder-saved-pending.png" });
});

for (const action of ["delete", "complete"] as const) {
  test(`Japanese records refresh after a committed ${action} awaits schedule sync`, async ({ page }) => {
    const snapshot = await fixture(page, { models: true });
    const records = createFakeApi();
    const plugin = await records<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
      method: "POST",
      body: JSON.stringify({ pluginId: "wechatai/personal-assistant", modelId: snapshot.assistants[0].id }),
    });
    snapshot.plugins = [plugin];
    const path = `/plugins/${plugin.id}/records`;
    const title = "受け取り";
    const record = { title, date: beijingDate(), kind: action === "delete" ? "note" : "task" };
    const saved = await records<{ id: string }>(path, {
      method: "POST",
      body: JSON.stringify({ connectionId: "", record }),
    });
    const revisions: number[] = [];
    await page.route(`**/api${path}**`, async (route) => {
      const req = route.request();
      const apiPath = new URL(req.url()).pathname.slice(4);
      const write = apiPath === path || apiPath === `${path}/${saved.id}`;
      if (write) {
        revisions.push(req.postDataJSON().revision);
        if (revisions.length === 1)
          return route.fulfill({ status: 503, json: { error: "unavailable", message: "暂时不可用" } });
      }
      const result = await records(apiPath, { method: req.method(), body: req.postData() });
      if (write && revisions.length === 2)
        return route.fulfill({
          status: 503,
          json: {
            error: "reminder_sync_pending",
            message: "记录已保存，提醒调度正在重试同步，请勿重复创建；可稍后在个人助理中查询状态",
          },
        });
      return route.fulfill({ json: result });
    });
    await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fpersonal-assistant&config=${plugin.id}`);
    await page.getByRole("button", { name: /メモ、収支、リマインダーを見る/ }).click();
    const dialog = page.getByRole("dialog").last();
    if (action === "complete")
      await dialog.getByRole("button", { name: "やることリスト", exact: true }).click();
    const row = dialog.getByRole("article").filter({ hasText: title });
    if (action === "delete") await row.getByRole("button", { name: `${title}を削除` }).click();
    const button = dialog.getByRole("button", {
      name: action === "delete" ? "削除を確認" : "完了にする",
      exact: true,
    });
    await button.click();
    await expect(dialog.getByRole("alert")).toHaveText("操作を完了できませんでした。再試行してください");
    await expect(row).toBeVisible();
    await button.click();
    if (action === "delete") {
      await expect(button).toHaveCount(0);
      await expect(dialog.getByRole("heading", { name: /まだありません/ })).toBeVisible();
      await expect(row).toHaveCount(0);
    } else {
      await expect(row.getByText("完了", { exact: true })).toBeVisible();
    }
    await expect(dialog.getByRole("status")).toContainText("リマインダーの配信予定を再同期しています");
    expect(revisions).toEqual([1, 1]);
    await dialog.screenshot({ path: `internal-docs/ja-workspace-evidence/record-${action}-pending.png` });
    if (action === "complete") {
      await row.getByRole("button", { name: "未完了に戻す" }).click();
      await expect(row.getByText("未完了", { exact: true })).toBeVisible();
      expect(revisions).toEqual([1, 1, 2]);
    }
  });
}

test("Japanese daily reminder can be disabled after its first save awaits schedule sync", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const records = createFakeApi();
  const plugin = await records<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
    method: "POST",
    body: JSON.stringify({ pluginId: "wechatai/personal-assistant", modelId: snapshot.assistants[0].id, reminderConnectionId: "default" }),
  });
  snapshot.plugins = [plugin];
  const path = `/plugins/${plugin.id}/records`;
  const writes: { recordId?: string; revision?: number; record: { reminderEnabled: boolean } }[] = [];
  let saved: { id: string; revision: number };
  await page.route(`**/api${path}**`, async (route) => {
    const req = route.request();
    const apiPath = new URL(req.url()).pathname.slice(4);
    const result = await records<{ id: string; revision: number }>(apiPath, { method: req.method(), body: req.postData() });
    if (apiPath === path) {
      writes.push(req.postDataJSON());
      if (writes.length === 1) {
        saved = result;
        return route.fulfill({ status: 503, json: { error: "reminder_sync_pending", message: "记录已保存，提醒调度正在重试同步，请勿重复创建；可稍后在个人助理中查询状态" } });
      }
    }
    return route.fulfill({ json: result });
  });
  const openSettings = async () => {
    await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fpersonal-assistant&config=${plugin.id}`);
    await page.getByRole("button", { name: /メモ、収支、リマインダーを見る/ }).click();
    await page.getByRole("button", { name: "やることリスト", exact: true }).click();
  };
  await openSettings();
  const form = page.locator(".personal-daily-reminder");
  const checkbox = form.getByRole("checkbox");
  await checkbox.check();
  await form.getByRole("button").click();
  await expect(page.getByText(/変更を保存しました。リマインダーの配信予定を再同期しています/)).toBeVisible();
  await checkbox.uncheck();
  await form.getByRole("button").click();
  await expect.poll(() => writes.length).toBe(2);
  expect(writes[1]).toMatchObject({ recordId: saved!.id, revision: saved!.revision, record: { reminderEnabled: false } });
  await openSettings();
  await expect(checkbox).toBeEnabled();
  await expect(checkbox).not.toBeChecked();
  await form.screenshot({ path: "internal-docs/ja-workspace-evidence/daily-reminder-disabled.png" });
});

test("Japanese personal assistant sends the preview language and displays the test receipt", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const plugin = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
    method: "POST",
    body: JSON.stringify({ pluginId: "wechatai/personal-assistant", modelId: snapshot.assistants[0].id }),
  });
  snapshot.plugins = [plugin];
  let body: unknown;
  const dialog = page.getByRole("dialog").last();
  let busyLabel = "";
  await page.route(`**/api/plugins/${plugin.id}/test`, async (route) => {
    busyLabel = await dialog.locator("form .modal-actions button:disabled").innerText();
    body = route.request().postDataJSON();
    return route.fulfill({ json: { text: "メモの追加：摄影展\n\nプレビュー：記録は保存されず、リマインダーも送信されません。", cost: 0.25 } });
  });
  await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fpersonal-assistant&config=${plugin.id}`);
  await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
  await dialog.locator("textarea").fill("メモを作って");
  await dialog.locator('form .modal-actions .button').click();
  await expect(dialog.locator(".research-test-result")).toContainText("プレビュー：記録は保存されず");
  await expect.soft(dialog.locator("textarea")).toHaveAttribute("placeholder", "メモして、来週新しい本を読みたい");
  expect(busyLabel).toBe("処理中…");
  expect(body).toEqual({ query: "メモを作って", locale: "ja" });
  await dialog.screenshot({ path: "internal-docs/ja-workspace-evidence/personal-test-preview.png" });
});

test("Japanese roleplay sends the preview language and displays the truncation notice", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  const plugin = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
    method: "POST",
    body: JSON.stringify({ pluginId: "wechatai/roleplay", name: "旅人", shortcut: "tabi", description: "あなたは旅人です。", modelId: snapshot.assistants[0].id }),
  });
  snapshot.plugins = [plugin];
  const query = "森を案内して";
  const notice = "出力またはクレジットの上限に達したため、結果の一部を省略しました。";
  let payload: unknown;
  const dialog = page.getByRole("dialog").last();
  let busyLabel = "";
  await page.route(`**/api/plugins/${plugin.id}/test`, async (route) => {
    busyLabel = await dialog.locator("form .modal-actions button:disabled").innerText();
    payload = route.request().postDataJSON();
    return route.fulfill({ json: { text: "森の分かれ道で\n\n" + notice, cost: 0.132 } });
  });
  await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Froleplay&config=${plugin.id}`);
  await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
  await dialog.locator("textarea").fill(query);
  await dialog.getByRole("button", { name: "テストを開始" }).click();
  await expect(dialog.locator(".research-test-result")).toContainText(notice);
  expect(busyLabel).toBe("処理中…");
  expect(payload).toEqual({ query, locale: "ja" });
});

test("Japanese image preview exposes the generated asset by its Japanese name", async ({ page }) => {
  const snapshot = await fixture(page, { models: true });
  snapshot.assistants[0].model = "qwen-image-3.0";
  const plugin = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
    method: "POST",
    body: JSON.stringify({ pluginId: "wechatai/image-generation", name: "画像", shortcut: "illust", modelId: snapshot.assistants[0].id }),
  });
  snapshot.plugins = [plugin];
  const assetId = "6e2df179-8383-40ee-9403-5b51ccdd96fd";
  const path = `/api/assets/${assetId}`;
  let payload: unknown;
  await page.route(`**${path}`, (route) => route.fulfill({ body: pixelPng(), contentType: "image/png" }));
  await page.route(`**/api/plugins/${plugin.id}/test`, (route) => {
    payload = route.request().postDataJSON();
    return route.fulfill({ json: { text: `![AIが生成した画像](${path})`, images: [assetId], cost: 5.002 } });
  });
  await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fimage-generation&config=${plugin.id}`);
  await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
  const dialog = page.getByRole("dialog").last();
  await dialog.locator("textarea").fill("猫を描いて");
  await dialog.getByRole("button", { name: "テストを開始" }).click();
  const image = dialog.getByRole("img", { name: "AIが生成した画像", exact: true });
  await expect(image).toHaveAttribute("src", path);
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1);
  expect(payload).toEqual({ query: "猫を描いて", locale: "ja" });
});

for (const width of [390, 1280]) {
  test(`Japanese Pro DS Chat explains built-in billing at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true });
    snapshot.plan = "pro";
    snapshot.assistants[0] = { ...snapshot.assistants[0], id: BUILTIN_CHAT_ID, name: "DeepSeek Flash" };
    const plugin = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
      method: "POST",
      body: JSON.stringify({
        pluginId: "wechatai/web-research", name: "DS Chat", shortcut: "research",
        modelId: BUILTIN_CHAT_ID, searchProvider: "tavily",
        searchEndpoint: "https://search.example.com/search",
      }),
    });
    snapshot.plugins = [plugin];
    await page.goto(`${origin}/ja/app/plugins`);
    const billing = page.locator(".research-billing");
    await expect.soft(billing).toContainText("要約とツール呼び出しを含む提供元の使用量");
    await expect.soft(billing).toContainText("持ち込みモデルは入力と最終返信");
    await billing.screenshot({ path: testInfo.outputPath("ja-pro-ds-chat-billing.png") });
    await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fweb-research&config=${plugin.id}`);
    await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
    const dialog = page.getByRole("dialog").last();
    await expect.soft(dialog).toContainText("要約とツール呼び出しを含む提供元の使用量");
    await expect(dialog).not.toContainText("入力と最終返信");
    await dialog.screenshot({ path: testInfo.outputPath("ja-pro-ds-chat-test-billing.png") });

    let payload: unknown;
    await page.route(`**/api/plugins/${plugin.id}/test`, (route) => {
      payload = route.request().postDataJSON();
      return route.fulfill({ json: dsChatPreviews.proLowBalance });
    });
    await dialog.locator("textarea").fill("最新情報を調べて");
    await dialog.getByRole("button", { name: "テストを開始" }).click();
    const result = dialog.locator(".research-test-result");
    await expect(result).toContainText("調査結果です [1]。");
    await expect(result.getByRole("link", { name: "1. 公式資料" })).toHaveAttribute(
      "href", "https://docs.example.com/article",
    );
    await expect(result).toContainText("残高は 9,995.08 クレジットです。/wx balance");
    await expect(result).toContainText("会員ページでクレジットを補充できます。");
    await expect(result).toContainText("今回の使用量 9.92 credits");
    expect(payload).toEqual({ query: "最新情報を調べて", locale: "ja" });
    await dialog.screenshot({ path: testInfo.outputPath("ja-pro-ds-chat-low-balance.png") });
  });
}

for (const scenario of ["success", "partial", "limit"] as const) {
  test(`Japanese DS Chat displays the Worker preview for ${scenario}`, async ({ page }) => {
    const snapshot = await fixture(page, { models: true });
    const plugin = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
      method: "POST",
      body: JSON.stringify({
        pluginId: "wechatai/web-research", name: "DS Chat", shortcut: "research",
        modelId: snapshot.assistants[0].id, searchProvider: "tavily",
        searchEndpoint: "https://search.example.com/search",
      }),
    });
    snapshot.plugins = [plugin];
    const reply = dsChatPreviews[scenario];
    let payload: unknown;
    await page.route(`**/api/plugins/${plugin.id}/test`, (route) => {
      payload = route.request().postDataJSON();
      return route.fulfill({ json: reply });
    });
    await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Fweb-research&config=${plugin.id}`);
    await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog).toContainText("入力と最終返信に応じてクレジットを消費します");
    await dialog.locator("textarea").fill("最新情報を調べて");
    await dialog.getByRole("button", { name: "テストを開始" }).click();
    const result = dialog.locator(".research-test-result");
    await expect(result).toContainText("調査結果です [1]。");
    expect(payload).toEqual({ query: "最新情報を調べて", locale: "ja" });
    await expect(result).toContainText(`今回の使用量 ${reply.cost} credits`);
    if (scenario === "limit") {
      await expect(result).toContainText("出力またはクレジットの上限に達したため");
    } else {
      await expect(result).toContainText("出典：");
      await expect(result.getByRole("link", { name: "1. 公式資料" })).toHaveAttribute("href", "https://docs.example.com/article");
    }
    if (scenario === "partial") {
      await expect(result).toContainText("回答は取得できた資料に基づいています。");
      await dialog.screenshot({ path: "internal-docs/ja-workspace-evidence/ds-chat-preview.png" });
    }
  });
}

for (const width of [390, 1280]) {
  test(`Japanese Free session gate names Plus and Pro at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page);
    snapshot.plan = "free";
    await page.goto(`${origin}/ja/app/sessions`);
    const gate = page.locator(".premium-gate");
    await expect.soft(gate.locator(".tag")).toHaveText("Plus・Pro限定");
    await expect.soft(gate.locator("p")).toContainText("PlusまたはProに加入すると");
    const billing = gate.getByRole("link");
    await expect.soft(billing).toHaveText("PlusとProを見る");
    await expect(billing).toHaveAttribute("href", "/ja/app/billing");
    await expect(gate.getByText(/FreeでもWeChatで \/new/)).toBeVisible();
    await gate.screenshot({ path: testInfo.outputPath("session-free-gate.png") });
    await billing.click();
    await expect(page).toHaveURL(`${origin}/ja/app/billing`);
  });
}

async function cloudSessionFixture(page: Page) {
  const snapshot = await fixture(page, { models: true, sessionHistory: true });
  const model = { ...snapshot.assistants[0], name: "ユーザーのモデル", model: "user-model" };
  const plugin = {
    id: "cloud-default", pluginId: "wechatai/cloud-agent", version: "1.0.0", name: "Xiaowei",
    shortcut: "xiaowei", modelId: "", enabled: true, hasKey: true, createdAt: Date.now(),
    waitingMessageEnabled: false, waitingMessage: "",
  } as const;
  snapshot.assistants = [model];
  snapshot.defaultModelId = model.id;
  snapshot.plugins = [plugin];
  snapshot.connections = [{
    id: snapshot.selectedConnectionId, name: "仕事用WeChat", currentSessionId: "original",
    status: "connected", createdAt: Date.now(), paused: false,
  }];
  const original = {
    id: "original", assistantId: model.id, title: "原会話", connectionId: snapshot.selectedConnectionId,
    archived: false, createdAt: Date.now(), updatedAt: Date.now(), resetAt: 0, messageCount: 0,
  };
  const created = {
    ...original, id: "new-cloud", assistantId: null, title: "新規クラウド",
    pluginInstanceId: plugin.id, pluginName: plugin.name,
  };
  await page.route("**/api/sessions/*/messages", (route) => route.fulfill({ json: [] }));
  return { snapshot, model, plugin, original, created };
}

for (const width of [390, 1280]) {
  test(`Japanese session creation keeps the new address at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const { snapshot, plugin, original, created } = await cloudSessionFixture(page);
    let saved = false;
    await page.route("**/api/sessions", (route) => {
      if (route.request().method() === "GET")
        return route.fulfill({ json: saved ? [created, original] : [original] });
      expect(route.request().postDataJSON()).toEqual({
        title: created.title, pluginInstanceId: plugin.id, connectionId: snapshot.selectedConnectionId,
      });
      saved = true;
      return route.fulfill({ json: created });
    });
    const suffix = "source=history&tag=work&tag=personal#conversation";
    const path = `${origin}/ja/app/sessions?`;
    await page.goto(`${path}${width === 1280 ? "id=original&" : ""}${suffix}`);
    await expect(page.locator(".session-item")).toHaveCount(1);
    await page.getByRole("button", { name: "会話を作成", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("select").selectOption(`plugin:${plugin.id}`);
    await dialog.locator("input").fill(created.title);
    await dialog.getByRole("button", { name: "確認", exact: true }).click();
    const heading = page.locator(".session-heading h2");
    await expect(heading).toHaveText(created.title);
    await expect.soft(page).toHaveURL(url =>
      url.searchParams.get("id") === created.id &&
      url.searchParams.get("source") === "history" &&
      url.searchParams.getAll("tag").join(",") === "work,personal" &&
      url.hash === "#conversation",
    );
    await page.reload();
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText(created.title);
    await heading.screenshot({ path: testInfo.outputPath("session-created.png") });
  });

  test(`Japanese cloud session shows its default model at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const { snapshot, model, created } = await cloudSessionFixture(page);
    snapshot.connections[0].currentSessionId = created.id;
    snapshot.currentSession = {
      ...created, assistantName: model.name, channelId: model.channelId,
      channelName: model.channelName, model: model.model,
    };
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [created] }));
    await page.goto(`${origin}/ja/app/sessions?id=${created.id}`);
    const heading = page.locator(".session-heading");
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(heading.locator("h2")).toHaveText(created.title);
      await expect.soft(heading).toContainText(model.name, { timeout: 1000 });
      await expect.soft(heading).toContainText(model.model, { timeout: 1000 });
      await expect.soft(heading).not.toContainText("リモートエージェントの会話", { timeout: 1000 });
    }
    await heading.screenshot({ path: testInfo.outputPath("session-cloud-model.png") });
  });

  test(`Japanese expired Pro identifies the saved built-in model at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { sessionHistory: true });
    snapshot.plan = "plus";
    snapshot.defaultModelId = null;
    const saved = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
      method: "POST",
      body: JSON.stringify({
        pluginId: "wechatai/web-research", name: "DS Chat", shortcut: "search",
        modelId: BUILTIN_CHAT_ID, searchProvider: "tavily",
        searchEndpoint: "https://search.example.com/search",
      }),
    });
    const deleted = { ...saved, id: "deleted-model-config", name: "別の検索", modelId: "deleted" };
    snapshot.plugins = [saved, deleted];
    const session = {
      id: "old-pro", title: "以前の会話", assistantId: BUILTIN_CHAT_ID,
      archived: false, createdAt: Date.now(), updatedAt: Date.now(), resetAt: 0, messageCount: 0,
    };
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
    await page.route("**/api/sessions/*/messages", (route) => route.fulfill({ json: [] }));
    await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
    const heading = page.locator(".session-heading");
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(heading.locator("h2")).toHaveText(session.title);
      await expect.soft(heading).toContainText("Pro の期限切れ", { timeout: 1000 });
      const description = heading.locator("p");
      await expect.soft(description).toContainText("ご自身のモデルに切り替えて", { timeout: 1000 });
      await expect.soft.poll(() => description.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
      await expect.soft(heading).not.toContainText("リモートエージェントの会話", { timeout: 1000 });
    }
    await heading.screenshot({ path: testInfo.outputPath("session-expired-pro.png") });

    const url = `${origin}/ja/app/plugins?plugin=wechatai%2Fweb-research&config=`;
    await page.goto(url + deleted.id);
    const details = page.locator(".plugin-config-details");
    await expect(details).toContainText("モデル削除済み");
    await page.goto(url + saved.id);
    await expect(details).toBeVisible();
    await expect.soft(details).toContainText("Pro の期限切れ", { timeout: 1000 });
    await expect.soft(details).not.toContainText("モデル削除済み", { timeout: 1000 });
    await page.route(`**/api/plugins/${saved.id}/test`, (route) => route.fulfill({
      status: 403,
      json: { error: "pro_required", message: "Pro 已到期，请续费或通过 /wx channels 切换到自备模型。" },
    }));
    await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
    const dialog = page.getByRole("dialog").last();
    await dialog.locator("textarea").fill("テスト");
    await dialog.getByRole("button", { name: "テストを開始" }).click();
    const failure = dialog.locator(".form-error");
    await expect(failure).toBeVisible();
    await expect.soft(failure).toContainText("Pro を更新", { timeout: 1000 });
    await expect.soft(failure).toContainText("ご自身のモデルに切り替えて", { timeout: 1000 });
    await dialog.screenshot({ path: testInfo.outputPath("plugin-expired-pro.png") });
  });
}

for (const width of [390, 1280]) {
  test(`Japanese session deletion updates the address at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const { snapshot, plugin, original, created } = await cloudSessionFixture(page);
    let rows: ChatSession[] = [original];
    const deletedIds: string[] = [];
    await page.route("**/api/sessions", (route) => {
      if (route.request().method() === "GET") return route.fulfill({ json: rows });
      expect(route.request().postDataJSON().pluginInstanceId).toBe(plugin.id);
      rows = [created, original];
      return route.fulfill({ json: created });
    });
    await page.route("**/api/sessions/*/messages", (route) => {
      const id = new URL(route.request().url()).pathname.split("/").at(-2) ?? "";
      return deletedIds.includes(id)
        ? route.fulfill({ status: 404, json: { error: "session_missing", message: "找不到这个会话" } })
        : route.fulfill({ json: [] });
    });
    for (const session of [created, original]) {
      await page.route(`**/api/sessions/${session.id}`, (route) => {
        expect(route.request().postDataJSON().action).toBe("delete");
        deletedIds.push(session.id);
        rows = rows.filter((row) => row.id !== session.id);
        return route.fulfill({ json: snapshot });
      });
    }
    const url = `${origin}/ja/app/sessions?source=history&tag=work&tag=personal`;
    await page.goto(`${url}#conversation`);
    await expect(page.locator(".session-item")).toHaveCount(1);
    await page.getByRole("button", { name: "会話を作成", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("select").selectOption(`plugin:${plugin.id}`);
    await dialog.locator("input").fill(created.title);
    await dialog.getByRole("button", { name: "確認", exact: true }).click();
    const heading = page.locator(".session-heading h2");
    await expect(dialog).toHaveCount(0);
    await expect(heading).toHaveText(created.title);
    await expect(page).toHaveURL(`${url}&id=${created.id}#conversation`);

    for (const next of [original, undefined]) {
      await page.getByRole("button", { name: "会話の操作", exact: true }).click();
      await page.locator(".dropdown-menu").getByRole("button", { name: "会話を削除", exact: true }).click();
      await dialog.locator("button.danger").click();
      await expect(dialog).toHaveCount(0);
      const expected = `${url}${next ? `&id=${next.id}` : ""}#conversation`;
      await expect.soft(page).toHaveURL(expected, { timeout: 1000 });
      await page.reload();
      await expect.soft(page).toHaveURL(expected, { timeout: 1000 });
      if (next) {
        await expect(heading).toBeVisible();
        await expect(heading).toHaveText(next.title);
        await heading.screenshot({ path: testInfo.outputPath("session-after-delete.png") });
        if (width === 390) {
          await page.getByRole("button", { name: "会話一覧に戻る" }).click();
          await expect.soft(page).toHaveURL(`${url}#conversation`, { timeout: 1000 });
          await expect(page.locator(".session-item")).toBeVisible();
          await page.locator(".session-item").click();
        }
      } else {
        await expect(page.locator(".session-item")).toHaveCount(0);
        await expect(page.locator(".session-sidebar")).toBeVisible();
      }
    }
    expect(deletedIds).toEqual([created.id, original.id]);
  });
}

for (const width of [390, 1280]) {
  test(`Japanese cloud history identifies the other WeChat link's default model at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const { snapshot, model, created } = await cloudSessionFixture(page);
    const first = { ...snapshot.connections[0], name: "WeChat A", currentSessionId: created.id };
    const second = { ...first, id: "other-link", name: "WeChat B", currentSessionId: "" };
    const otherModel = { ...model, id: "other-model", name: "別のモデル", model: "other-model" };
    snapshot.connections = [first, second];
    snapshot.assistants = [model, otherModel];
    snapshot.selectedConnectionId = second.id;
    snapshot.defaultModelId = otherModel.id;
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [created] }));
    await page.goto(`${origin}/ja/app/sessions?id=${created.id}`);
    const heading = page.locator(".session-heading");
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(heading.locator("h2")).toHaveText(created.title);
      await expect.soft(heading).toContainText("このWeChatリンクの標準モデルを使用", { timeout: 1000 });
      await expect.soft(heading).not.toContainText("タスク実行モデルを利用できません", { timeout: 1000 });
      await expect(heading).not.toContainText(otherModel.name);
      await expect(heading).not.toContainText(otherModel.model);
    }
    await heading.screenshot({ path: testInfo.outputPath("session-other-link-default.png") });
    snapshot.selectedConnectionId = first.id;
    snapshot.defaultModelId = model.id;
    await page.reload();
    await expect(heading).toContainText(model.model);
  });
}

for (const width of [390, 1280]) {
  test(`Japanese Pro receipts keep fractional credits at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true, sessionHistory: true });
    snapshot.plan = "pro";
    const model = {
      ...snapshot.assistants[0], id: BUILTIN_CHAT_ID, name: "DeepSeek Flash", model: "deepseek-v4.1-flash-1214",
    };
    snapshot.assistants = [model];
    const plugin = await createFakeApi()<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
      method: "POST",
      body: JSON.stringify({
        pluginId: "wechatai/roleplay", name: "旅人", shortcut: "tabi", description: "旅をする人です。", modelId: model.id,
      }),
    });
    snapshot.plugins = [plugin];
    const cost = 100.74;
    const now = Date.now();
    const session: ChatSession = {
      id: "pro-receipt", title: "長い資料をまとめて", autoTitle: false, assistantId: model.id,
      connectionId: snapshot.selectedConnectionId, archived: false, messageCount: 2,
      resetAt: 0, createdAt: now, updatedAt: now,
    };
    const reply = { text: "資料をまとめました。", cost };
    const meter = {
      policyVersion: "builtin-flash-v1", tokenizerVersion: "deepseek-usage",
      inputTokens: 23765, cachedTokens: 0, outputTokens: 355, outputImages: 0, units: 100740,
    } as const;
    snapshot.ledger = [
      { id: "usage", kind: "usage", amount: -cost, note: "内置服务消耗 100.740 credits", createdAt: now, meter },
      { id: "summary", kind: "context_summary", amount: -100.741, note: "上下文整理 100.741 credits", createdAt: now },
      { id: "grant", kind: "daily", amount: 1000, note: "每日赠送", createdAt: now },
    ];
    snapshot.wallet.spentToday = cost;
    await page.route("**/api/sessions", (route) => route.fulfill({ json: [session] }));
    await page.route(`**/api/sessions/${session.id}/messages`, (route) => route.fulfill({ json: [
      { id: 1, role: "user", content: session.title, inputTokens: 0, outputTokens: 0, cost: 0 },
      { id: 2, role: "assistant", content: reply.text, inputTokens: meter.inputTokens, outputTokens: meter.outputTokens, cost },
    ].map((message) => ({
      ...message, sessionId: session.id, createdAt: now, estimated: false, model: model.model,
    })) }));
    await page.route(`**/api/plugins/${plugin.id}/test`, (route) => route.fulfill({ json: reply }));

    await page.goto(`${origin}/ja/app/sessions?id=${session.id}`);
    const message = page.locator("article.chat-message.assistant");
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(message.locator(".message-content")).toHaveText(reply.text);
      await expect.soft(message.locator(".message-usage summary")).toHaveText("100.74 credits", { timeout: 1000 });
    }
    await message.screenshot({ path: testInfo.outputPath("session.png") });

    await page.goto(`${origin}/ja/app/credits`);
    const ledger = page.locator(".ledger-table");
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await expect(ledger.locator(".ledger-row")).toHaveCount(3);
      await expect.soft(ledger.locator(".ledger-row b")).toHaveText(["-100.74", "-100.741", "+1,000"], { timeout: 1000 });
      await expect.soft(ledger.locator(".ledger-row strong").first()).toHaveText("内蔵サービスの利用 · 100.74 クレジット", { timeout: 1000 });
      await expect.soft(ledger.locator(".ledger-row strong").nth(1)).toHaveText("コンテキストの整理 100.741 クレジット", { timeout: 1000 });
    }
    await ledger.screenshot({ path: testInfo.outputPath("ledger.png") });

    await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Froleplay&config=${plugin.id}`);
    const dialog = page.getByRole("dialog").last();
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
      await dialog.locator("textarea").fill("こんにちは");
      await dialog.getByRole("button", { name: "テストを開始" }).click();
      await expect(dialog.locator(".research-test-result")).toContainText(reply.text);
      await expect.soft(dialog.locator(".research-test-result small")).toHaveText("今回の使用量 100.74 credits", { timeout: 1000 });
    }
    await dialog.screenshot({ path: testInfo.outputPath("roleplay.png") });

    await page.goto(`${origin}/ja/app/billing`);
    await expect(page.locator(".wallet-hero div b")).toHaveText("101");
  });
}

for (const width of [390, 1280]) {
  test(`Japanese built-in roleplay failure explains retry and no charge at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const snapshot = await fixture(page, { models: true });
    snapshot.plan = "pro";
    const ownModel = snapshot.assistants[0];
    snapshot.assistants.push({ ...ownModel, id: BUILTIN_CHAT_ID, name: "DeepSeek Flash" });
    const fake = createFakeApi();
    const saveRole = (name: string, shortcut: string, modelId: string) =>
      fake<NonNullable<Snapshot["plugins"]>[number]>("/plugins", {
        method: "POST",
        body: JSON.stringify({ pluginId: "wechatai/roleplay", name, shortcut, description: "旅をする人です。", modelId }),
      });
    const builtin = await saveRole("旅人", "tabi", BUILTIN_CHAT_ID);
    const own = await saveRole("案内人", "guide", ownModel.id);
    snapshot.plugins = [builtin, own];
    const cases = [
      {
        plugin: builtin,
        message: "内置聊天暂不可用，请稍后重试。本次未扣 credits。",
        expected: "内蔵チャットは現在利用できません。しばらくしてから再試行してください。今回のクレジットは消費されていません。",
      },
      {
        plugin: own,
        message: "模型服务返回 500，请检查 Key、模型名称和余额",
        expected: "モデルサービスへのリクエストに失敗しました。",
      },
    ];
    for (const { plugin, message, expected } of cases) {
      await page.route(`**/api/plugins/${plugin.id}/test`, (route) => route.fulfill({
        status: 502, json: { error: "model_http_error", message },
      }));
      await page.goto(`${origin}/ja/app/plugins?plugin=wechatai%2Froleplay&config=${plugin.id}`);
      const dialog = page.getByRole("dialog").last();
      for (const reload of plugin === builtin ? [false, true] : [false]) {
        if (reload) await page.reload();
        await page.getByRole("button", { name: "設定をテスト", exact: true }).click();
        await dialog.locator("textarea").fill("こんにちは");
        await dialog.getByRole("button", { name: "テストを開始" }).click();
        await expect.soft(dialog.getByRole("alert")).toHaveText(expected, { timeout: 1000 });
        await expect(dialog.locator(".research-test-result")).toHaveCount(0);
      }
      if (plugin === builtin) await dialog.screenshot({ path: testInfo.outputPath("failure.png") });
    }
  });
}
