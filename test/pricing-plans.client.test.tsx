import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getPageSeo } from "../src/shared/seo";
import { PLAN_CREDIT_DEFAULTS } from "../src/shared/credits";
import { BILLING_PRICE_CHECKED_AT } from "../src/shared/billing-offers";
import { PLUGIN_LIMITS } from "../src/shared/plugin-access";
import { WECHAT_LINK_LIMITS } from "../src/shared/wechat-links";
import { PricingPlans } from "../src/client/pages/pricing-plans";

const mocks = vi.hoisted(() => ({ api: vi.fn(), signedIn: true }));
// A nonzero test value exposes any public consumer still hard-coding zero.
vi.mock(import("../src/shared/billing-offers"), async (importOriginal) => ({
  ...(await importOriginal()),
  FREE_PLAN_AMOUNT_CENTS: 123,
}));
vi.mock("../src/client/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/client/api")>()),
  api: mocks.api,
}));
vi.mock("../src/client/auth", () => ({
  useAuth: () => ({
    data: mocks.signedIn ? { user: { id: "pricing-user" } } : null,
    isPending: false,
  }),
}));
vi.mock("../src/client/analytics-client", () => ({ trackFunnel: vi.fn() }));

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.api.mockReset().mockResolvedValue({ url: "https://checkout.stripe.com/test" });
  mocks.signedIn = true;
  vi.spyOn(window.location, "assign").mockImplementation(() => {});
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
async function mount(path: string) {
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <PricingPlans />
      </MemoryRouter>,
    ),
  );
}
async function checkout(interval: "month" | "year", offerId: string, price: string) {
  const card = container.querySelector(`.plan-${interval}`)!;
  expect(card.querySelector(".plan-price strong")?.textContent).toBe(price);
  await act(async () => card.querySelector<HTMLButtonElement>("button.plan-cta")!.click());
  expect(mocks.api).toHaveBeenCalledWith("/billing/checkout", {
    method: "POST",
    body: JSON.stringify({ offerId }),
  });
  expect(window.location.assign).toHaveBeenCalledWith("https://checkout.stripe.com/test");
}

it("uses the shared Free plan amount in the card and both pricing schema fields", async () => {
  await mount("/pricing");
  const graph = getPageSeo("/pricing").structuredData?.["@graph"] as Record<string, unknown>[];
  const service = graph.find((node) => node["@type"] === "Service");
  expect({
    cardPrice: container.querySelector(".plan-free .plan-price strong")?.textContent,
    offers: service?.offers,
  }).toMatchObject({
    cardPrice: "¥1.23",
    offers: expect.arrayContaining([
      expect.objectContaining({
        name: "免费版",
        price: 1.23,
        priceSpecification: expect.objectContaining({ price: 1.23 }),
      }),
    ]),
  });
});

it.each([
  ["/pricing", "month", "plus_monthly", "¥9.9"],
  ["/pricing", "year", "plus_yearly", "¥88"],
  ["/pricing?interval=year#plans-title", "month", "plus_monthly", "¥9.9"],
  ["/pricing?interval=month#plans-title", "year", "plus_yearly", "¥88"],
] as const)(
  "charges the clicked %s %s card's displayed offer",
  async (path, interval, offerId, price) => {
    await mount(path);
    await checkout(interval, offerId, price);
  },
);

it("disables both purchase buttons while checkout is being created", async () => {
  let finish!: (result: { url: string }) => void;
  mocks.api.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await mount("/pricing");
  await act(async () =>
    container.querySelector<HTMLButtonElement>(".plan-year button.plan-cta")!.click(),
  );
  for (const button of container.querySelectorAll<HTMLButtonElement>("button.plan-cta"))
    expect(button.disabled).toBe(true);
  expect(container.querySelector(".plan-year .plan-cta")?.textContent).toContain("正在跳转支付");
  await act(async () => finish({ url: "https://checkout.stripe.com/test" }));
  expect(mocks.api).toHaveBeenCalledTimes(1);
});

it("shows checkout failures on the card that was purchased", async () => {
  mocks.api.mockRejectedValueOnce(new Error("支付服务暂不可用"));
  await mount("/pricing");
  await act(async () =>
    container.querySelector<HTMLButtonElement>(".plan-year button.plan-cta")!.click(),
  );
  expect(container.querySelector(".plan-year [role=alert]")?.textContent).toBe("支付服务暂不可用");
  expect(container.querySelector(".plan-month [role=alert]")).toBeNull();
  expect(window.location.assign).not.toHaveBeenCalled();
});

it.each(["month", "year"])(
  "preserves the %s offer through the registration link",
  async (interval) => {
    mocks.signedIn = false;
    await mount(`/pricing?interval=${interval}#plans-title`);
    const registration = new URL(
      container.querySelector<HTMLAnchorElement>(`.plan-${interval} a.plan-cta`)!.href,
      "https://wechatai.app",
    );
    expect(registration.pathname).toBe("/register");
    const returnTo = new URL(registration.searchParams.get("returnTo")!, "https://wechatai.app");
    expect(returnTo.pathname + returnTo.search).toBe(`/pricing?interval=${interval}`);
    expect(container.querySelector(`${returnTo.hash} .plan-price`)).not.toBeNull();
    expect(mocks.api).not.toHaveBeenCalled();
  },
);

it("sells the annual plan with a saving description and recommended badge", async () => {
  await mount("/pricing");
  const monthly = container.querySelector(".plan-month .plan-description")?.textContent;
  const annual = container.querySelector(".plan-year .plan-description")?.textContent;
  expect(monthly).toBeTruthy();
  expect(annual).toBeTruthy();
  expect(annual).not.toBe(monthly);
  expect(annual).toContain("省 ¥30.8");
  expect(container.querySelector(".plan-year .plan-badge")?.textContent).toContain("推荐");
  expect(container.querySelector(".plan-month .plan-badge")?.textContent).not.toContain("推荐");
});

it("compares the enforced plan limits and Plus access in matching rows", async () => {
  await mount("/pricing");
  const checked = container.querySelector(".plans-checked");
  expect(checked?.textContent).toBe(`价格核查于 ${BILLING_PRICE_CHECKED_AT}`);
  expect(checked?.querySelector("time")?.dateTime).toBe(BILLING_PRICE_CHECKED_AT);
  const values = (plan: string) =>
    [...container.querySelectorAll(`.plan-${plan} .plan-features strong`)].map(
      (e) => e.textContent,
    );
  expect(values("free")).toEqual([
    "不支持",
    `${WECHAT_LINK_LIMITS.free} 个`,
    `${PLUGIN_LIMITS.free} 个`,
    "不支持",
    "不支持",
    `一次共 ${PLAN_CREDIT_DEFAULTS.free}`,
  ]);
  const plusValues = [
    "支持",
    `${WECHAT_LINK_LIMITS.plus} 个`,
    "不限",
    "支持",
    "支持",
    `每天 ${PLAN_CREDIT_DEFAULTS.plus}`,
  ];
  expect(values("month")).toEqual(plusValues);
  expect(values("year")).toEqual(plusValues);
  const rows = [...container.querySelectorAll(".plans-comparison tbody tr")];
  expect(rows.map((row) => row.querySelector("th")?.textContent)).toEqual([
    "小薇 AI 云端助手",
    "微信连接",
    "插件配置",
    "图片与文件输入",
    "网页查看聊天记录",
    "赠送 credits",
  ]);
  expect(rows.map((row) => row.querySelector("td:last-child")?.textContent)).toEqual(plusValues);
  expect(rows.map((row) => row.querySelector("td")?.textContent)).toEqual(values("free"));
  for (const plan of ["free", "month", "year"]) {
    const highlights = [...container.querySelectorAll(`.plan-${plan} .plan-highlights dd`)];
    expect(highlights.map((item) => item.textContent)).toEqual(values(plan).slice(0, 3));
  }
});
