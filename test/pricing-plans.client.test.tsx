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
async function switchInterval(value: "month" | "year") {
  const buttons = container.querySelectorAll<HTMLButtonElement>(".billing-interval button");
  expect(buttons).toHaveLength(2);
  const button = buttons[value === "month" ? 0 : 1];
  await act(async () => button.click());
  expect(button.getAttribute("aria-pressed")).toBe("true");
}
async function checkout(interval: "month" | "year", offerId: string, price: string) {
  await switchInterval(interval);
  const card = container.querySelector(".plan-plus")!;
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
    container.querySelector<HTMLButtonElement>(".plan-plus button.plan-cta")!.click(),
  );
  for (const button of container.querySelectorAll<HTMLButtonElement>(
    "button.plan-cta, .billing-interval button",
  ))
    expect(button.disabled).toBe(true);
  expect(container.querySelector(".plan-plus .plan-cta")?.textContent).toContain("正在跳转支付");
  await act(async () => finish({ url: "https://checkout.stripe.com/test" }));
  expect(mocks.api).toHaveBeenCalledTimes(1);
});

it("shows checkout failures on the card that was purchased", async () => {
  mocks.api.mockRejectedValueOnce(new Error("支付服务暂不可用"));
  await mount("/pricing");
  await act(async () =>
    container.querySelector<HTMLButtonElement>(".plan-plus button.plan-cta")!.click(),
  );
  expect(container.querySelector(".plan-plus [role=alert]")?.textContent).toBe("支付服务暂不可用");
  expect(container.querySelector(".plan-pro [role=alert]")).toBeNull();
  expect(window.location.assign).not.toHaveBeenCalled();
});

it.each(["month", "year"])(
  "preserves the %s offer through the registration link",
  async (interval) => {
    mocks.signedIn = false;
    await mount(`/pricing?interval=${interval}#plans-title`);
    const registration = new URL(
      container.querySelector<HTMLAnchorElement>(`.plan-plus a.plan-cta`)!.href,
      "https://wechatai.app",
    );
    expect(registration.pathname).toBe("/register");
    const returnTo = new URL(registration.searchParams.get("returnTo")!, "https://wechatai.app");
    expect(returnTo.pathname + returnTo.search).toBe(`/pricing?interval=${interval}`);
    expect(container.querySelector(`${returnTo.hash} .plan-price`)).not.toBeNull();
    const proLink = new URL(
      container.querySelector<HTMLAnchorElement>(".plan-pro a.plan-cta")!.href,
      "https://wechatai.app",
    );
    expect(proLink.searchParams.get("returnTo")).toBe(`/pricing?offer=pro_${interval}ly#plan-pro`);
    expect(mocks.api).not.toHaveBeenCalled();
  },
);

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
    String(PLAN_CREDIT_DEFAULTS.free),
    `${WECHAT_LINK_LIMITS.free} 个`,
    `${PLUGIN_LIMITS.free} 个`,
    "不支持",
    "不支持",
    "不支持",
    "不支持",
  ]);
  const plusValues = [
    PLAN_CREDIT_DEFAULTS.plus.toLocaleString("en-US"),
    `${WECHAT_LINK_LIMITS.plus} 个`,
    "不限",
    "支持",
    "支持",
    "支持",
  ];
  expect(values("plus")).toEqual([...plusValues, "不支持"]);
  expect(values("pro")).toEqual(["50,000", ...plusValues.slice(1), "支持"]);
  const rows = [...container.querySelectorAll(".plans-comparison tbody tr")];
  const column = (index: number) =>
    rows.map((row) => row.querySelectorAll("td")[index].textContent);
  expect(column(0)).toEqual([values("free")[0] + "/一次", ...values("free").slice(1)]);
  expect(column(1)).toEqual([plusValues[0] + "/天", ...plusValues.slice(1), "不支持"]);
  expect(column(2)).toEqual(["50,000/月", ...plusValues.slice(1), "支持"]);
  for (const plan of ["free", "plus", "pro"]) {
    const highlights = [...container.querySelectorAll(`.plan-${plan} .plan-highlights dd`)];
    expect(highlights.map((item) => item.textContent)).toEqual(values(plan).slice(0, 3));
  }
});

it.each([
  ["pro_monthly", "¥99"],
  ["pro_yearly", "¥888"],
])("checks out the displayed Pro offer %s", async (offerId, price) => {
  await mount(`/pricing?offer=${offerId}#plan-pro`);
  const card = container.querySelector("#plan-pro")!;
  expect(card.querySelector(".plan-badge")?.textContent).toBe("免 API Key");
  expect(card.querySelector(".plan-description strong")?.textContent).toBe(
    "无需配置 AI 渠道，即开即用",
  );
  expect(card.textContent).toContain("前沿顶级生图模型");
  expect(card.querySelector(".plan-credit-value")?.textContent).toContain("每月赠送 credits50,000");
  expect(card.textContent).toContain("200 credits");
  const button = Array.from(card.querySelectorAll("button")).find((el) =>
    el.textContent?.includes(price),
  )!;
  await act(async () => button.click());
  expect(mocks.api).toHaveBeenCalledWith("/billing/checkout", {
    method: "POST",
    body: JSON.stringify({ offerId }),
  });
});

it("uses one interval selector for both memberships with accurate totals, savings and a fixed monthly grant", async () => {
  await mount("/pricing");
  const prices = () =>
    [...container.querySelectorAll(".plans-grid .plan .plan-price strong")].map(
      (el) => el.textContent,
    );
  expect([...container.querySelectorAll(".plan h3")].map((el) => el.textContent)).toEqual([
    "免费版",
    "Plus",
    "Pro",
  ]);
  expect(prices()).toEqual(["¥1.23", "¥88", "¥888"]);
  expect(container.querySelector(".plan-pro .plan-note")?.textContent).toContain("¥74");
  expect(container.querySelector(".plan-pro .plan-note")?.textContent).toContain("¥300");
  expect(container.querySelector(".plan-plus .plan-note")?.textContent).toContain("¥30.8");
  await switchInterval("month");
  expect(prices()).toEqual(["¥1.23", "¥9.9", "¥99"]);
  expect(container.querySelector(".plan-pro .plan-note")?.textContent).not.toContain("¥300");
  expect(container.querySelector(".plan-pro .plan-credit-value strong")?.textContent).toBe(
    "50,000",
  );
  expect(mocks.api).not.toHaveBeenCalled();
  await switchInterval("year");
  expect(prices()).toEqual(["¥1.23", "¥88", "¥888"]);
});
