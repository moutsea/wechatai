import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { LocaleProvider } from "../src/client/locale";
import { Credits } from "../src/client/pages/credits";
import { Billing } from "../src/client/pages/billing";
import { MembershipNotice } from "../src/client/membership-notice";
import { workspaceError } from "../src/client/workspace-copy";
import { proCopy } from "../src/shared/i18n/pro";
import { pricingPageFor } from "../src/shared/seo-content/pricing";
import type { Snapshot } from "../src/shared/types";
import { createFakeApi } from "./support/fake-api";

const state = vi.hoisted(() => ({
  base: "/app",
  user: { email: "credits@example.test" },
  data: null as Snapshot | null,
}));
vi.mock("../src/client/context", () => ({ useApp: () => state }));

it.each(["zh-CN", "en", "es", "pt", "ja", "ko"] as const)(
  "separates Pro and personal pricing in %s, including ledger and renewal guidance",
  async (locale) => {
    const data = await createFakeApi()<Snapshot>("/dashboard");
    state.data = data;
    data.plan = "pro";
    data.planUntil = Date.now() + 86400000 * 3;
    data.accessUntil = data.planUntil + 86400000 * 30;
    data.wallet.resetsAt = data.planUntil;
    data.ledger = [
      {
        id: "chat",
        kind: "usage",
        amount: -24,
        note: "内置服务消耗 24.000 credits",
        createdAt: Date.now(),
        meter: {
          policyVersion: "builtin-flash-v1",
          tokenizerVersion: "deepseek-usage",
          inputTokens: 4000,
          cachedTokens: 0,
          outputTokens: 500,
          outputImages: 0,
          units: 24000,
        },
      },
    ];
    const root = document.createElement("div");
    const render = () => {
      root.innerHTML = renderToStaticMarkup(
        <MemoryRouter initialEntries={["/app/billing"]}>
          <LocaleProvider locale={locale}>
            <MembershipNotice />
            <Billing />
            <Credits />
          </LocaleProvider>
        </MemoryRouter>,
      );
    };
    render();
    const copy = proCopy[locale];
    const pricing = pricingPageFor(locale).faq.map((entry) => entry.answer);
    expect(
      pricing.some(
        (text) =>
          text.includes("Pro") &&
          text.includes("200") &&
          text.includes("24") &&
          /1[.,]6/.test(text),
      ),
    ).toBe(true);
    const builtin = root.querySelector(".builtin-credit-rules")!;
    expect(builtin.textContent).toContain("200");
    expect(builtin.textContent).toContain("÷ 250");
    expect(builtin.textContent).toContain(copy.cached);
    expect(builtin.querySelector("strong")!.textContent).toContain("24");
    expect(builtin.textContent).not.toMatch(/1[.,]6 |5[., ]000/);
    expect(builtin.nextElementSibling?.textContent).toBe(copy.own);
    expect(root.querySelector(".credit-rules")?.textContent).toMatch(/1[.,]6 credits/);
    expect(root.querySelector(".ledger-row")?.textContent).toContain(copy.cached);
    expect(root.querySelector(".balance-breakdown")?.textContent).toContain(copy.lastGrant);
    expect(root.querySelector(".membership-notice")?.textContent).toContain(copy.queued);
    expect(root.querySelector("#credit-packs")?.textContent).toContain(copy.topup);
    expect(workspaceError({ code: "insufficient_credits" }, locale)).not.toContain("Plus");
    data.planUntil += 86400000 * 31;
    render();
    expect(root.querySelector(".balance-breakdown")?.textContent).toContain(copy.nextGrant);
  },
);
