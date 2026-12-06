import { expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";
import { GROK_SETUP_MINUTES, GROK_WAITING_MESSAGE } from "../src/shared/grok-bot";

function page(path: string) {
  return new DOMParser().parseFromString(renderPublicPage(path), "text/html");
}

it.each(["", "/en"])("connects the %s discovery pages to the Grok Bot instructions", (prefix) => {
  const path = prefix + "/wechat-grok-bot";
  const landing = page(path);
  expect(landing.querySelector("h1")?.textContent).toContain("Grok Bot");
  expect(landing.querySelector(".seopage-answer")?.textContent).toMatch(/API key/i);
  const setup = landing.querySelector("#connect")!;
  expect(setup.querySelectorAll("ol > li")).toHaveLength(4);
  expect(setup.textContent).toContain(String(GROK_SETUP_MINUTES));
  expect(landing.querySelector("#use")?.textContent).toContain(GROK_WAITING_MESSAGE);
  expect(landing.querySelectorAll("#no-reply tbody tr")).toHaveLength(6);
  expect(landing.querySelectorAll("#faq details")).toHaveLength(5);

  for (const source of ["/wechat-agent", "/wechat-ai-options", "/wechat-muse"]) {
    const related = prefix + source;
    expect(page(related).querySelector(`.seopage-related a[href="${path}"]`), related).toBeTruthy();
    expect(landing.querySelector(`.seopage-related a[href="${related}"]`), related).toBeTruthy();
  }
  expect(page(prefix + "/wechat-agent").querySelector(`#paths a[href="${path}"]`)).toBeTruthy();
  expect(page(prefix || "/").querySelector(`.landing-hero a[href="${path}"]`)).toBeTruthy();
});
