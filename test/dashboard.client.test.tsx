import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Dashboard } from "../src/client/pages/dashboard";
import { lowDailyAllowance, TOPUP_PATH } from "../src/shared/credits";
import { authReturnPath } from "../src/shared/auth";
import { pricingPageFor } from "../src/shared/seo-content/pricing";
import { createFakeApi } from "./support/fake-api";
import type { ChatSession, Snapshot } from "../src/shared/types";

const state = vi.hoisted(() => ({
  data: null as Snapshot | null,
  user: { name: "Tester", email: "test@example.test" },
  base: "/app",
  request: vi.fn(),
  refresh: vi.fn(),
  notify: vi.fn(),
}));
vi.mock("../src/client/context", () => ({ useApp: () => state }));
let root: Root;
let container: HTMLDivElement;
let sessions: ChatSession[];
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 204 })),
  );
  const fakeApi = createFakeApi();
  state.data = await fakeApi<Snapshot>("/dashboard");
  sessions = await fakeApi<ChatSession[]>("/sessions");
  state.data.plan = "plus";
  state.data.planUntil = Date.now() + 86400_000;
  state.data.onboardingDismissedAt = 1;
  state.data.stats.sessions = 1;
  state.data.wallet.freeRemaining = state.data.wallet.freeTotal;
  state.request.mockReset();
  state.notify.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function render() {
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    ),
  );
}
const panel = () => container.querySelector(".recent-panel")!;

it("keeps the public pack destination through login and skips zero daily grants", () => {
  expect(lowDailyAllowance(0, 0)).toBe(false);
  expect(lowDailyAllowance(100_001, 500_000)).toBe(false);
  expect(lowDailyAllowance(100_000, 500_000)).toBe(true);
  for (const locale of ["zh-CN", "en", "ja", "ko", "pt", "es"] as const) {
    const link = pricingPageFor(locale).faq.find((item) => item.guide?.href === "/app" + TOPUP_PATH);
    expect(link?.guide?.label).toBeTruthy();
    expect(authReturnPath(link!.guide!.href)).toBe("/app/billing?offer=credits_5000");
  }
});

it("shows the pack link only after the account grants this visit the reminder", async () => {
  state.data!.plan = "free";
  state.data!.wallet.daily = 0;
  state.data!.wallet.freeRemaining = 100;
  state.request.mockResolvedValue({ show: true });
  await render();
  await render();
  expect(state.request).toHaveBeenCalledExactlyOnceWith("/dashboard/topup-reminder", { method: "POST" });
  expect(container.querySelector(".usage-panel a")?.getAttribute("href")).toBe("/app/billing?offer=credits_5000");
});

it("claims the Free reminder again after Beijing midnight without remounting", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-09T15:59:30.000Z"));
  state.data!.plan = "free";
  state.data!.wallet.daily = 0;
  state.data!.wallet.freeRemaining = 100;
  state.request.mockResolvedValue({ show: true });
  await render();
  expect(state.request).toHaveBeenCalledExactlyOnceWith("/dashboard/topup-reminder", { method: "POST" });

  vi.setSystemTime(new Date("2026-12-09T16:00:30.000Z"));
  await render();
  expect(state.request).toHaveBeenCalledTimes(2);
  expect(state.request).toHaveBeenLastCalledWith("/dashboard/topup-reminder", { method: "POST" });
});

it("points an expired built-in session at the channel picker without switching it", async () => {
  state.data!.currentSession!.assistantId = "builtin-flash";
  state.request.mockResolvedValue(sessions);
  await render();
  const banner = container.querySelector(".welcome-banner")!;
  expect(banner.textContent).toContain("Pro 已到期");
  expect(banner.querySelector("a")?.getAttribute("href")).toBe("/app/channels");
  expect(state.data!.currentSession!.assistantId).toBe("builtin-flash");
});

it("takes new Pro users directly to WeChat without asking for an AI provider", async () => {
  const data = state.data!;
  data.plan = "pro";
  data.defaultModelId = "builtin-flash";
  data.currentSession = null;
  data.imageShortcut = "微伴画图";
  data.onboardingDismissedAt = 0;
  data.channels = [];
  data.connections = [];
  data.connection.status = "disconnected";
  data.stats.messages = 0;
  state.request.mockResolvedValue([]);
  await render();
  expect(container.querySelector("dialog")).toBeNull();
  const primary = container.querySelector(".dashboard-actions a")!;
  expect(primary.textContent).toContain("扫码连接微信");
  expect(primary.getAttribute("href")).toBe("/app/wechat");
  const banner = container.querySelector(".welcome-banner")!;
  expect(banner.textContent).toContain("无需配置 AI 渠道，不用算 Token，只看 credits 余额");
  expect(banner.textContent).toContain("@微伴画图");
  data.defaultModelId = "custom";
  await render();
  expect(banner.textContent).toContain("已有会话保留原配置");
  expect(banner.textContent).not.toContain("只看 credits 余额");
});

it("shows each recorded milestone independently and keeps completed steps available", async () => {
  const data = state.data!;
  const progress = data.activation!;
  data.channels = [];
  data.stats.messages = 5;
  data.connections[0] = { ...data.connections[0], status: "connected", hasReplyContext: true };
  state.request.mockResolvedValue([]);
  await render();
  const links = Array.from(container.querySelectorAll<HTMLAnchorElement>(".onboarding-strip a"));
  const states = () => links.map((link) => link.querySelector("small")?.textContent);
  expect(links[2].textContent).toContain("在微信提问并收到首个 AI 回答");
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/app/channels?new=1",
    "/app/wechat",
    "/app/wechat",
  ]);
  expect(states()).toEqual(["待完成", "待完成", "待完成"]);
  progress.firstWechatConnectedAt = 1;
  progress.firstWechatReplyAt = 2;
  data.connections[0].status = "disconnected";
  await render();
  expect(states()).toEqual(["待完成", "已完成", "已完成"]);
  progress.firstModelTestAt = 3;
  await render();
  expect(states()).toEqual(["已完成", "已完成", "已完成"]);
});

it("shows the first-reply notice only on the winning visit, even if polling finishes first", async () => {
  const data = state.data!;
  data.plan = "free";
  data.activation!.firstWechatReplyAt = 1;
  data.firstReplyNoticePending = true;
  let finish!: (result: { show: boolean }) => void;
  state.request.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const open = () => act(async () => root.render(
    <StrictMode>
      <MemoryRouter><Dashboard /></MemoryRouter>
    </StrictMode>,
  ));
  await open();
  expect(state.request).toHaveBeenCalledExactlyOnceWith("/dashboard/first-reply-notice", { method: "POST" });
  state.data = { ...data, firstReplyNoticePending: false };
  await open();
  await act(async () => finish({ show: true }));
  expect(state.notify).toHaveBeenCalledExactlyOnceWith("你已在微信收到首个 AI 回答。");
  // Revisit with an earlier snapshot, as another tab could do.
  await act(async () => root.render(null));
  state.data = { ...data, firstReplyNoticePending: true };
  state.request.mockResolvedValue({ show: false });
  await open();
  expect(state.notify).toHaveBeenCalledTimes(1);
});

it("waits for the tab to become visible and retries a failed claim on the next snapshot", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  state.data = { ...state.data!, plan: "free", firstReplyNoticePending: true };
  state.request.mockRejectedValueOnce(new Error("temporarily unavailable"));
  try {
    await render();
    expect(state.request).not.toHaveBeenCalled();
    hidden.mockReturnValue(false);
    await act(async () => document.dispatchEvent(new Event("visibilitychange")));
    expect(state.request).toHaveBeenCalledTimes(1);
    expect(state.notify).not.toHaveBeenCalled();

    state.data = { ...state.data! };
    state.request.mockResolvedValueOnce({ show: true });
    await render();
    expect(state.request).toHaveBeenCalledTimes(2);
    expect(state.notify).toHaveBeenCalledExactlyOnceWith("你已在微信收到首个 AI 回答。");
  } finally {
    hidden.mockRestore();
  }
});

it("shows loading, distinguishes failure, and retries successfully", async () => {
  let fail!: (error: Error) => void;
  state.request.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        fail = reject;
      }),
  );
  await render();
  expect(panel().textContent).toContain("正在加载对话记录");
  await act(async () => fail(new Error("Network unavailable")));
  expect(panel().querySelector('[role="alert"]')?.textContent).toContain("暂时读不到对话记录");
  state.request.mockResolvedValueOnce(sessions);
  await act(async () => panel().querySelector<HTMLButtonElement>("button")!.click());
  expect(state.request).toHaveBeenCalledTimes(2);
  expect(panel().querySelector('[role="alert"]')).toBeNull();
  expect(panel().querySelectorAll(".recent-row").length).toBeGreaterThan(0);
  expect(panel().textContent).toContain(sessions[0].title);
});

it("renders a successful empty response as empty rather than a read error", async () => {
  state.request.mockResolvedValue([]);
  await render();
  expect(panel().textContent).toContain("还没有可回看的对话");
  expect(panel().querySelector('[role="alert"]')).toBeNull();
});

it("reloads when the session count changes and ignores a stale response", async () => {
  let finish!: (value: ChatSession[]) => void;
  state.request.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await render();
  const oldSignal = state.request.mock.calls[0][1].signal as AbortSignal;
  state.data = { ...state.data!, stats: { ...state.data!.stats, sessions: 2 } };
  state.request.mockResolvedValueOnce(sessions);
  await render();
  expect(oldSignal.aborted).toBe(true);
  await act(async () => finish([]));
  expect(panel().textContent).toContain(sessions[0].title);
});

it("clears pending reads when membership is downgraded and does not fetch Free history", async () => {
  let fail!: (error: Error) => void;
  state.request.mockImplementationOnce(
    () =>
      new Promise((_, reject) => {
        fail = reject;
      }),
  );
  await render();
  const signal = state.request.mock.calls[0][1].signal as AbortSignal;
  state.data = { ...state.data!, plan: "free" };
  await render();
  await act(async () => fail(new Error("late failure")));
  expect(signal.aborted).toBe(true);
  expect(state.request).toHaveBeenCalledTimes(1);
  expect(panel().textContent).toContain("升级 Plus");
  expect(panel().querySelector('[role="alert"]')).toBeNull();
});
