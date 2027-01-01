import { expect, test, type Page, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";
import type * as LocaleExpectations from "../../scripts/locale-expectations";
import { createFakeApi } from "../support/fake-api";
import type { Snapshot } from "../../src/shared/types";
import { BUILTIN_CHAT_ID, BUILTIN_CHANNEL_ID } from "../../src/shared/credits";
import { languageSwitcher, languageTriggerName, openLanguageMenu, selectLanguage } from "./language-menu";

// Run `pnpm build` first: these regressions depend on real code splitting and prerendering.
const assets = new URL("../../dist/client/", import.meta.url);
const origin = "http://public-pages.test";
const {
  module: { alternateLinks, locale404Probes, localePageGroups, switcherLocales },
} = await runnerImport<typeof LocaleExpectations>(
  fileURLToPath(new URL("../../scripts/locale-expectations.ts", import.meta.url)),
);

const koreanLanguageNames: Partial<Record<string, string>> = {
  "zh-CN": "중국어",
  "ja-JP": "일본어",
};
const portugueseLanguageNames: Record<string, string> = {
  "zh-CN": "Chinês",
  en: "Inglês",
  "ja-JP": "Japonês",
  "ko-KR": "Coreano",
  es: "Espanhol",
};

test.beforeEach(async ({ page }) => {
  const fakeApi = createFakeApi();
  await page.route("**/*", async (route) => {
    const { pathname, search } = new URL(route.request().url());
    if (pathname.startsWith("/api/analytics/")) return route.fulfill({ status: 204 });
    if (pathname === "/api/auth/get-session") return route.fulfill({ json: null });
    if (pathname === "/api/auth/providers") return route.fulfill({ json: { providers: [] } });
    if (pathname === "/api/auth/email-config")
      return route.fulfill({ json: { delivery: "preview" } });
    if (pathname === "/api/referrals/attribution")
      return route.fulfill({ json: { active: false } });
    if (pathname === "/api/admin/access") return route.fulfill({ json: { isAdmin: false } });
    if (pathname === "/api/public/account-counts")
      return route.fulfill({ json: { users: 38, plus: null } });
    if (pathname.startsWith("/api/")) {
      return route.fulfill({ json: await fakeApi(pathname.slice(4) + search) });
    }
    const filename =
      pathname === "/" ? "index.html" : pathname.slice(1) + (extname(pathname) ? "" : ".html");
    try {
      const body = await readFile(new URL(filename, assets));
      const contentType =
        {
          ".html": "text/html",
          ".js": "text/javascript",
          ".css": "text/css",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".webp": "image/webp",
        }[extname(filename)] ?? "application/octet-stream";
      return route.fulfill({ body, contentType });
    } catch {
      try {
        const body = await readFile(new URL("404.html", assets));
        return route.fulfill({ status: 404, body, contentType: "text/html" });
      } catch {
        return route.fulfill({ status: 404, body: "Not found" });
      }
    }
  });
});

/** Resolves once the app has mounted on `url`, which then asks for the session. */
const appMounted = (page: Page, url: string) =>
  page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/api/auth/get-session" && request.frame().url() === url,
  );

const comparisons = [
  { entry: "/", path: "/compare/wechatai-vs-wechat-official-ai", heading: "微伴 vs 微信官方内置 AI" },
  { entry: "/pricing", path: "/compare/wechatai-vs-openclaw", heading: "微伴 vs 自建 OpenClaw" },
  { entry: "/wechat-ai", path: "/compare/wechatai-vs-commercial-wechat-ai", heading: "微伴 vs 商业微信 AI 平台" },
];

for (const article of comparisons) {
  test(`comparison navigation from ${article.entry}`, async ({ page }) => {
    const mounted = appMounted(page, origin + article.entry);
    await page.goto(origin + article.entry);
    await mounted;

    const indexLink = page.locator('a[href="/compare"]').first();
    const title = page.getByRole("heading", { level: 1 });
    await indexLink.click();
    await expect(page).toHaveURL(origin + "/compare");
    await expect(title).toContainText("微信 AI 对比");
    await page.locator(`a[href="${article.path}"]`).click();
    await expect(page).toHaveURL(origin + article.path);
    await expect(title).toContainText(article.heading);

    for (const other of comparisons.filter((item) => item !== article)) {
      await page.locator(`a[href="${other.path}"]`).click();
      await expect(page).toHaveURL(origin + other.path);
      await expect(title).toContainText(other.heading);
      await page.goBack();
      await expect(title).toContainText(article.heading);
    }
    await indexLink.click();
    await expect(page).toHaveURL(origin + "/compare");
    await expect(title).toContainText("微信 AI 对比");
  });
}

for (const [path, section] of [
  ["/wechat-ai", "#options"],
  ["/", ".landing-faq"],
  ["/wechat-ai-ban-risk", ".seopage-related"],
]) {
  test(`opens the WeChat bot guide from ${path} ${section}`, async ({ page }) => {
    const mounted = appMounted(page, `${origin}${path}`);
    await page.goto(`${origin}${path}`);
    await mounted;
    const region = page.locator(section);
    if (path === "/") {
      await region.getByText("微信机器人怎么选接入路线？", { exact: true }).click();
    }
    await region.locator('a[href="/wechat-bot"]').click();
    await expect(page).toHaveURL(`${origin}/wechat-bot`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("微信机器人怎么弄：先选对路线");
  });
}

for (const [path, privacyHeading] of [
  ["/wechat-ai", "数据流向和隐私边界"],
  ["/en/wechat-ai", "Data flow and privacy boundaries"],
]) {
  test(`opens the privacy section from ${path} #options`, async ({ page }) => {
    const url = `${origin}${path}`;
    const mounted = appMounted(page, `${url}#options`);
    await page.goto(`${url}#options`);
    await mounted;

    const link = page.locator("#options").getByRole("link", { name: privacyHeading, exact: true });
    await expect(link).toHaveAttribute("href", "#privacy");
    await link.click();
    await expect(page).toHaveURL(`${url}#privacy`);
    await expect(
      page.locator("#privacy").getByRole("heading", { name: privacyHeading, exact: true }),
    ).toBeInViewport();
  });
}

for (const [locale, compareLabel, compareHeading, imageDescription] of [
  [
    "ja",
    "プラン比較",
    "「WeChat AI」はふつう 3 つの別物を指します",
    "ご自身の画像モデルで画像を生成",
  ],
  [
    "ko",
    "옵션 비교",
    "「위챗 AI」는 보통 세 가지를 뜻합니다",
    "직접 설정한 이미지 모델로 이미지 생성",
  ],
  [
    "es",
    "Comparar opciones",
    "«IA para WeChat» suele significar tres cosas distintas",
    "Genera imágenes con tu propio modelo de imagen",
  ],
  [
    "pt",
    "Comparar opções",
    "“WeChat AI” costuma significar três coisas diferentes",
    "Gera imagens com o seu modelo de imagem",
  ],
]) {
  const home = `${origin}/${locale}`;
  const guide = `${home}/wechat-ai`;

  test(`WeChat AI homepage anchors: comparison in ${locale}`, async ({ page }) => {
    const mounted = appMounted(page, home);
    await page.goto(home);
    await mounted;
    await page.getByRole("contentinfo").getByRole("link", { name: compareLabel, exact: true }).click();
    await expect(page).toHaveURL(`${guide}#what`);
    await expect(
      page.locator("#what").getByRole("heading", { name: compareHeading, exact: true }),
    ).toBeInViewport();
  });

  test(`WeChat AI homepage anchors: image generation in ${locale}`, async ({ page }) => {
    const mounted = appMounted(page, home);
    await page.goto(home);
    await mounted;
    await page.locator("a.use-case-creative").click();
    await expect(page).toHaveURL(`${guide}#what-you-can-do`);
    const section = page.locator("#what-you-can-do");
    await expect(section.getByRole("heading")).toBeInViewport();
    await expect(section.getByRole("cell", { name: imageDescription, exact: true })).toBeVisible();
  });
}

/** Switcher endonyms (中文, 日本語) are page chrome, not page copy. */
function withoutSwitcherLabels(text: string) {
  return text.replaceAll("中文", "").replaceAll("日本語", "");
}

const portugueseTrigger = languageTriggerName("pt-BR", "Português");

/** Chinese source strings that must never reach a Japanese page. */
const CHINESE_RESIDUE =
  /免费开始|价格与方案|常见问题|还有疑问|额度怎么用|会员费|微伴|页面未找到|继续了解|估算我的每日用量/;

for (const group of localePageGroups) {
  // Keep the Chinese homepage/pricing regressions and cover both sides of each registered group.
  if (group.length === 1 && !["/", "/pricing"].includes(group[0].path)) continue;
  const menuLocales = switcherLocales(group);
  const switcherPages = group.filter((page) => menuLocales.includes(page.locale));
  for (const expected of group) {
    const targets = switcherPages.filter((target) => target.path !== expected.path);
    test(`serves ${expected.path} with ${expected.htmlLang} metadata and published alternatives`, async ({
      page,
    }) => {
      const mounted = page.waitForRequest("**/api/auth/get-session");
      const response = await page.goto(`${origin}${expected.path}`);
      expect(response?.status()).toBe(200);
      await mounted;
      await expect(page.locator("html")).toHaveAttribute("lang", expected.htmlLang);
      if (expected.indexable) {
        await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute(
          "content",
          expected.ogLocale,
        );
      } else {
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
          "content",
          "noindex, follow",
        );
        await expect(page.locator('meta[property="og:locale"]')).toHaveCount(0);
      }
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", expected.canonical);
      const alternates = page.locator('link[rel="alternate"][hreflang]');
      const links = alternateLinks(group, expected.path);
      await expect(alternates).toHaveCount(links.length);
      for (const [lang, href] of links) {
        await expect(alternates.and(page.locator(`[hreflang="${lang}"]`))).toHaveAttribute(
          "href",
          href,
        );
      }
      if (switcherPages.length < 2) {
        await expect(page.locator(".site-language")).toHaveCount(0);
        return;
      }

      const menu = await openLanguageMenu(page, expected.htmlLang, expected.label);
      await expect(menu.getByRole("menuitem")).toHaveCount(switcherPages.length);
      const current = menu.locator('[role="menuitem"][aria-current="true"]');
      if (menuLocales.includes(expected.locale)) {
        await expect(current).toHaveCount(1);
        await expect(current).toHaveAttribute("href", expected.path);
      } else {
        await expect(current).toHaveCount(0);
      }

      const korean = expected.htmlLang === "ko-KR";
      for (const { htmlLang, label, path } of targets) {
        let name = label;
        if (korean) name = koreanLanguageNames[htmlLang] ?? label;
        if (expected.htmlLang === "pt-BR") name = portugueseLanguageNames[htmlLang];
        const link = menu.getByRole("menuitem", { name, exact: true });
        await expect(link).toHaveAttribute("href", path);
        await expect(link).toHaveAttribute("hreflang", htmlLang);
        if (korean && htmlLang === "zh-CN") await expect(link).toHaveText("중국어");
      }
      if (korean) {
        await expect(languageSwitcher(page)).not.toContainText(/\p{Script=Han}/u);
        await page.keyboard.press("Escape");
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole("button", { name: "메뉴 열기", exact: true }).click();
        const mobile = page.locator(".site-mobile-menu.is-open:visible");
        const mobileMenu = await openLanguageMenu(mobile, "ko-KR", "한국어");
        const chinese = mobileMenu.getByRole("menuitem", { name: "중국어", exact: true });
        await expect(chinese).toBeVisible();
        await expect(chinese).toHaveAttribute("href", group[0].path);
        await expect(chinese).toHaveAttribute("hreflang", "zh-CN");
        await expect(mobile).not.toContainText(/\p{Script=Han}/u);
      }
      if (expected.htmlLang === "pt-BR") {
        await page.keyboard.press("Escape");
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
        const mobile = page.locator(".site-mobile-menu.is-open:visible");
        const mobileMenu = await openLanguageMenu(mobile, "pt-BR", "Português");
        await expect(mobileMenu.locator('[role="menuitem"][hreflang]')).toHaveCount(
          switcherPages.length,
        );
        for (const { htmlLang, path } of targets) {
          const link = mobileMenu.getByRole("menuitem", {
            name: portugueseLanguageNames[htmlLang],
            exact: true,
          });
          await expect(link).toHaveAttribute("href", path);
          await expect(link).toHaveAttribute("hreflang", htmlLang);
          await expect(link.and(page.locator(":lang(pt-BR)"))).toBeVisible();
        }
      }
    });
  }
}

test("keeps Spanish and Portuguese out of the mobile public language menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/es/wechat-bot`);
  await mounted;
  await page.getByRole("button", { name: "Abrir el menú", exact: true }).click();
  const mobile = page.locator(".site-mobile-menu.is-open:visible");
  const menu = await openLanguageMenu(mobile, "es", "Español");
  await expect(menu.getByRole("menuitem")).toHaveCount(4);
  await expect(menu.getByRole("menuitem", { name: "Español", exact: true })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "Português", exact: true })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "中文", exact: true })).toHaveAttribute(
    "href",
    "/wechat-bot",
  );
  await expect(menu.getByRole("menuitem", { name: "English", exact: true })).toHaveAttribute(
    "href",
    "/en/wechat-bot",
  );
});

for (const [suffix, selector, attribute, value] of [
  ["?interval=year#plan-year", "#plan-year", "aria-current", "true"],
  ["#estimate", ".pricing-estimate", "open", ""],
]) {
  test(`preserves pricing state when switching to Japanese from /pricing${suffix}`, async ({
    page,
  }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/pricing${suffix}`);
    await mounted;

    const target = `/ja/pricing${suffix}`;
    const menu = await openLanguageMenu(page, "zh-CN", "中文");
    const destinationMounted = appMounted(page, origin + target);
    await selectLanguage(menu, { name: "日本語", href: target, hreflang: "ja-JP" });
    await destinationMounted;
    await expect(page).toHaveURL(`${origin}${target}`);
    await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "無料で始めて、必要に応じて Plus または Pro へ",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator(selector)).toHaveAttribute(attribute, value);
  });

  test(`preserves pricing state when leaving a retired Spanish page${suffix}`, async ({
    page,
  }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/es/pricing${suffix}`);
    await mounted;

    const target = `/en/pricing${suffix}`;
    const menu = await openLanguageMenu(page, "es", "Español");
    await expect(menu.getByRole("menuitem", { name: "Español", exact: true })).toHaveCount(0);
    await expect(menu.getByRole("menuitem", { name: "Português", exact: true })).toHaveCount(0);
    const destinationMounted = appMounted(page, origin + target);
    await selectLanguage(menu, { name: "English", href: target, hreflang: "en" });
    await destinationMounted;
    await expect(page).toHaveURL(`${origin}${target}`);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(selector)).toHaveAttribute(attribute, value);
  });
}

for (const { path } of localePageGroups.flat()) {
  if (!path.startsWith("/en/wechat-")) continue;
  test(`uses English desktop and mobile navigation on ${path}`, async ({ page }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}${path}`);
    await mounted;

    const navigation = page.getByRole("navigation", { name: "Main navigation", exact: true });
    await expect(navigation.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
      "href",
      "/en",
    );
    await expect(navigation.getByRole("link", { name: "Pricing", exact: true })).toHaveAttribute(
      "href",
      "/en/pricing",
    );
    await expect(
      page.locator(".landing-footer").getByRole("link", { name: /Wechatai AI IN WECHAT Home/ }),
    ).toHaveAttribute("href", "/en");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    const mobile = page.locator(".site-mobile-menu");
    await expect(mobile.getByRole("link", { name: "Pricing", exact: true })).toHaveAttribute(
      "href",
      "/en/pricing",
    );
    await expect(mobile.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
      "href",
      "/en",
    );
  });
}

const portuguesePages: Record<string, string> = {
  "/pt": "Leve sua IA para o WeChat",
  "/pt/pricing": "Comece grátis e escolha Plus ou Pro",
  "/pt/wechat-ai": "WeChat AI: leve seu próprio modelo para o chat do WeChat",
  "/pt/wechat-bot": "Como criar um bot para WeChat: escolha a rota certa primeiro",
  "/pt/wechat-deepseek": "Quer usar DeepSeek no WeChat? Comece aqui",
};
for (const [path, heading] of Object.entries(portuguesePages)) {
  test(`keeps the Portuguese header usable on a tablet at ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 834, height: 1112 });
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}${path}`);
    await mounted;
    const header = page.getByRole("banner");
    const toggle = header.getByRole("button", { name: "Abrir menu" });
    if (await toggle.isVisible()) await toggle.click();
    for (const [name, href] of [
      ["Entrar", "/login"],
      ["Comece grátis", "/register?returnTo=%2Fpt%2Fapp"],
    ]) {
      const link = header.getByRole("link", { name, exact: true });
      await expect(link).toBeInViewport({ ratio: 1 });
      await expect(link).toHaveAttribute("href", href);
      await link.click({ trial: true });
    }
    const language = header.getByRole("button", { name: portugueseTrigger, exact: true });
    await expect(language).toBeInViewport({ ratio: 1 });
    await language.click();
    // The wrapped header puts the trigger at the left; the menu must not cross that edge.
    await expect(header.getByRole("menu")).toBeInViewport({ ratio: 1 });
    const english = header.getByRole("menuitem", { name: "Inglês", exact: true });
    await expect(english).toBeInViewport({ ratio: 1 });
    await expect(english).toHaveAttribute("href", path.replace("/pt", "/en"));
    await english.click({ trial: true });
    await page.keyboard.press("Escape");
    await expect(english).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(834);
    await header.getByRole("link", { name: "Comece grátis" }).click();
    await expect(page).toHaveURL(`${origin}/register?returnTo=%2Fpt%2Fapp`);
  });

  test(`serves ${path} in Portuguese after application takeover`, async ({ page }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    const response = await page.goto(`${origin}${path}`);
    expect(response?.status()).toBe(200);
    await mounted;
    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");

    const navigation = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(navigation.getByRole("link", { name: "Início", exact: true })).toHaveAttribute(
      "href",
      "/pt",
    );
    await expect(navigation.getByRole("link", { name: "Preços", exact: true })).toHaveAttribute(
      "href",
      "/pt/pricing",
    );
    await expect(
      navigation.getByRole("link", { name: "Documentação", exact: true }),
    ).toHaveAttribute("href", "/en/docs");
    await expect(
      page.locator(".landing-footer").getByRole("link", { name: /Wechatai AI IN WECHAT Início/ }),
    ).toHaveAttribute("href", "/pt");
    await expect(page.getByRole("navigation", { name: "Idioma" })).toHaveCount(1);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
    const mobile = page.locator(".site-mobile-menu");
    await expect(mobile.getByRole("link", { name: "Preços", exact: true })).toHaveAttribute(
      "href",
      "/pt/pricing",
    );
    await expect(mobile.getByRole("link", { name: "Início", exact: true })).toHaveAttribute(
      "href",
      "/pt",
    );
  });
}

test.describe("short touch viewport", () => {
  test.use({ viewport: { width: 360, height: 540 }, isMobile: true, hasTouch: true });

  for (const path of [...Object.keys(portuguesePages), "/en"]) {
    test(`swipes the mobile menu to reach registration at ${path}`, async ({ page }) => {
      const mounted = page.waitForRequest("**/api/auth/get-session");
      await page.goto(`${origin}${path}`);
      await mounted;
      const english = path === "/en";
      await page.getByRole("button", { name: english ? "Open menu" : "Abrir menu" }).tap();
      const register = page.locator(".site-mobile-menu").getByRole("link", {
        name: english ? "Start for free" : "Comece grátis",
        exact: true,
      });

      const touch = await page.context().newCDPSession(page);
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 125, y: 480 }],
      });
      for (let y = 455; y > 100; y -= 25) {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: 125, y }],
        });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await touch.detach();

      // When the drawer content fits, the swipe scrolls the page behind it instead.
      // Either can keep coasting, and Chrome treats a tap during a fling as "stop
      // scrolling" rather than a click. Tap once neither has moved for 10 frames.
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const drawer = document.querySelector(".site-mobile-menu")!;
            let last = "";
            let still = 0;
            const check = () => {
              const position = `${window.scrollY}:${drawer.scrollTop}`;
              still = position === last ? still + 1 : 0;
              last = position;
              if (still >= 10) resolve();
              else requestAnimationFrame(check);
            };
            requestAnimationFrame(check);
          }),
      );
      await expect(register).toBeInViewport({ ratio: 1 });
      // Tap at its current location; locator.tap() could scroll it into view itself.
      const box = (await register.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      const locale = english ? "en" : "pt";
      await expect(page.locator(`.auth-form p[lang="${locale}"]`)).toContainText(
        english ? "Free 500 credits total" : "Uma única vez, 500 credits grátis",
      );
      await expect(page).toHaveURL(`${origin}/register?returnTo=%2F${locale}%2Fapp`);
    });
  }
});

for (const [path, fragment, heading] of [
  ["", "how", "Bring your AI into WeChat"],
  ["/wechat-ai", "models", "WeChat AI: bring your own model into WeChat chat"],
  ["/wechat-bot", "routes", "How to build a WeChat bot: choose the right route first"],
  ["/wechat-deepseek", "config", "Want to use DeepSeek in WeChat? Start here"],
]) {
  test(`keeps #${fragment} when switching ${path || "home"} from Portuguese to English`, async ({
    page,
  }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/pt${path}#${fragment}`);
    await mounted;
    const target = `/en${path}#${fragment}`;
    const menu = await openLanguageMenu(page, "pt-BR", "Português");
    const destinationMounted = appMounted(page, origin + target);
    await selectLanguage(menu, { name: "Inglês", href: target, hreflang: "en" });
    await destinationMounted;
    await expect(page).toHaveURL(`${origin}${target}`);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.locator(`#${fragment}`)).toBeInViewport();
  });
}

const englishPricingHeading = "Start free, upgrade to Plus or Pro";

test("keeps the selected annual plan when switching Portuguese pricing to English", async ({
  page,
}) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  const suffix = "?interval=year#plan-year";
  await page.goto(`${origin}/pt/pricing${suffix}`);
  await mounted;
  await expect(page.locator("#plan-year")).toHaveAttribute("aria-current", "true");

  const target = `/en/pricing${suffix}`;
  const menu = await openLanguageMenu(page, "pt-BR", "Português");
  const destinationMounted = appMounted(page, origin + target);
  await selectLanguage(menu, { name: "Inglês", href: target, hreflang: "en" });
  await destinationMounted;
  await expect(page).toHaveURL(`${origin}${target}`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: englishPricingHeading, exact: true }),
  ).toBeVisible();
  await expect(page.locator("#plan-year")).toHaveAttribute("aria-current", "true");
  await expect(page.locator("#plan-year h3")).toBeInViewport();
});

test("keeps the pricing estimator open when switching Portuguese to English on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 844 });
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/pt/pricing#estimate`);
  await mounted;
  await expect(page.locator("#pricing-estimate")).toHaveAttribute("open", "");

  await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  const mobile = page.locator(".site-mobile-menu.is-open:visible");
  const menu = await openLanguageMenu(mobile, "pt-BR", "Português");
  const target = "/en/pricing#estimate";
  const destinationMounted = appMounted(page, origin + target);
  await selectLanguage(menu, { name: "Inglês", href: target, hreflang: "en" });
  await destinationMounted;
  await expect(page).toHaveURL(`${origin}${target}`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: englishPricingHeading, exact: true }),
  ).toBeVisible();
  await expect(page.locator("#pricing-estimate")).toHaveAttribute("open", "");
  await expect(page.locator("#estimate h2")).toBeInViewport();
});

for (const { format, values, expected } of [
  {
    format: "thousands separators",
    values: ["1000", "500", "1000", "1000", "1000"],
    expected: ["1.000 créditos", "Cerca de ¥1.500"],
  },
  {
    format: "decimal commas",
    values: ["1200", "621", "1", "2", "1"],
    expected: ["1,234 créditos", "Cerca de ¥0,003"],
  },
]) {
  test(`formats Portuguese pricing estimates with ${format}`, async ({ page }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/pt/pricing#estimate`);
    await mounted;

    const inputs = page.locator("#estimate .cost-fields input");
    for (const [index, value] of values.entries()) await inputs.nth(index).fill(value);
    await expect(page.locator("#estimate .cost-results strong")).toHaveText(expected);
  });
}

const pricingUser = {
  id: "pricing-user",
  name: "Ana",
  email: "ana@example.test",
  emailVerified: true,
};
const pricingSession = {
  user: pricingUser,
  session: {
    id: "pricing-session",
    userId: pricingUser.id,
    token: "pricing-token",
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
  },
};

test("keeps the signed-in Portuguese account menu usable on mobile", async ({ page }) => {
  await page.route("**/api/auth/get-session*", (route) => route.fulfill({ json: pricingSession }));
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({ json: { plan: "free", planUntil: 0, wallet: { balance: 1234 } } }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/pt/pricing`);

  const trigger = page.getByRole("button", { name: "Menu do usuário", exact: true });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "Menu da conta", exact: true });
  await expect(menu.getByRole("link", { name: "Abrir o painel" })).toHaveAttribute("href", "/pt/app");
  const balance = menu.getByRole("link", { name: /Saldo de créditos/ });
  await expect(balance).toHaveAttribute("href", "/pt/app/credits");
  await expect(balance).toContainText("1.234");
  await expect(menu.getByText("Conta gratuita", { exact: true })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Fazer upgrade para o Plus" })).toHaveAttribute(
    "href",
    "/pt/app/billing",
  );
  await expect(menu.getByRole("button", { name: "Sair", exact: true })).toBeInViewport();
  await expect(menu).not.toContainText(/\p{Script=Han}/u);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("opens Portuguese FAQ answers and the pricing estimator from a DeepSeek CTA", async ({
  page,
}) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/pt/wechat-deepseek`);
  await mounted;

  const faq = page.locator(".seopage-faq details").first();
  await expect(faq).not.toHaveAttribute("open", "");
  await faq.locator("summary").click();
  await expect(faq).toHaveAttribute("open", "");
  await expect(faq.locator("p")).toContainText("ClawBot");

  await expect(page.locator(".seopage-cta a")).toHaveAttribute("href", "/register?returnTo=%2Fpt%2Fapp");
  await page.locator(".seopage-actions a[href='/pt/pricing#estimate']").click();
  await expect(page).toHaveURL(`${origin}/pt/pricing#estimate`);
  await expect(page.locator("#pricing-estimate")).toHaveAttribute("open", "");
  await expect(page.locator(".cost-estimator h2")).toHaveText("Estime primeiro seu uso de texto");
});

for (const width of [320, 360]) {
  test(`fits the Portuguese DeepSeek tutorial button at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/pt/wechat-deepseek`);
    await mounted;
    const tutorial = page.locator(".seopage-actions").getByRole("link", { name: /tutorial/i });
    await expect(tutorial).toBeInViewport({ ratio: 1 });
    const viewport = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      contentWidth: document.documentElement.scrollWidth,
    }));
    expect(viewport).toEqual({ width, contentWidth: width });
    await tutorial.click();
    await expect(page).toHaveURL(`${origin}/en/docs/deepseek-in-wechat`);
  });
}

// An unregistered prefix must not fall back to the Chinese homepage or pricing page.
for (const path of locale404Probes) {
  test(`shows the built 404 page for the unregistered locale path ${path}`, async ({ page }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    const response = await page.goto(`${origin}${path}`);
    expect(response?.status()).toBe(404);
    await mounted;
    await expect(page.getByRole("heading", { name: "这个页面没有找到。" })).toBeVisible();
    await expect(page.getByText("免费开始，按需升级 Plus")).toHaveCount(0);
    // A closed menu has no links, so assert the trigger itself is absent.
    await expect(languageSwitcher(page)).toHaveCount(0);
    await expect(page.locator(".site-language button")).toHaveCount(0);
    await expect(page.locator(".site-header a[hreflang]")).toHaveCount(0);
  });
}

test("returns a real 404 for an unregistered English document", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  const response = await page.goto(`${origin}/en/docs/not-registered`);
  expect(response?.status()).toBe(404);
  await mounted;
  await expect(page.getByRole("heading", { name: "这个页面没有找到。" })).toBeVisible();
  await expect(languageSwitcher(page)).toHaveCount(0);
  await expect(page.locator(".site-header a[hreflang]")).toHaveCount(0);
  await expect(page.getByText("Put your AI to work in WeChat.")).toHaveCount(0);
});

for (const [prefix, label] of [
  ["", "免费开始"],
  ["/en", "Start for free"],
  ["/ja", "無料で始める"],
  ["/ko", "무료로 시작"],
  ["/es", "Empezar gratis"],
  ["/pt", "Comece grátis"],
]) {
  test(`uses the same free CTA across ${prefix || "/"} marketing pages`, async ({ page }) => {
    for (const [path, selectors] of [
      [
        prefix || "/",
        [
          ".hero-actions .button:first-child",
          ".steps-actions .button:first-child",
          ".plan-free .button",
        ],
      ],
      [`${prefix}/pricing`, [".plan-free .plan-cta"]],
    ] as const) {
      await page.setViewportSize({ width: 1280, height: 844 });
      const url = origin + path;
      const mounted = appMounted(page, url);
      await page.goto(url);
      await mounted;
      await expect(page.locator(".site-header-account .button")).toHaveText(label);
      for (const selector of selectors) await expect(page.locator(selector)).toHaveText(label);

      await page.setViewportSize({ width: 390, height: 844 });
      await page.locator(".site-menu-toggle").click();
      await expect(page.locator(".site-mobile-menu.is-open .site-mobile-cta")).toHaveText(label);
    }
  });
}

for (const width of [390, 1280]) {
  for (const path of ["/", "/#how"]) {
    test(`preserves homepage reading state while the entry script loads: ${path} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      let entry: Route | undefined;
      await page.route("**/assets/index-*.js", (route) => {
        entry = route;
      });
      // The entry module delays DOMContentLoaded, but the static document is already usable.
      await page.goto(`${origin}${path}`, { waitUntil: "commit" });
      await expect.poll(() => Boolean(entry)).toBe(true);
      const questions = page.locator(".landing-faq details");
      for (const question of [questions.nth(0), questions.nth(1)]) {
        await question.locator("summary").click();
      }
      const summary = questions.first().locator("summary");
      await summary.focus();
      const position = await page.evaluate(() => window.scrollY);
      expect(position).toBeGreaterThan(0);

      const mounted = page.waitForRequest("**/api/auth/get-session");
      await entry!.fallback();
      await mounted;
      // Include deferred effects and any delayed native or smooth anchor scrolling.
      await page.waitForTimeout(1000);
      for (const question of [questions.nth(0), questions.nth(1)]) {
        await expect(question).toHaveAttribute("open", "");
      }
      await expect(summary).toBeFocused();
      await expect(summary).toBeInViewport();
      expect(await page.evaluate(() => window.scrollY)).toBe(position);
      await page.keyboard.press("Enter");
      await expect(questions.first()).not.toHaveAttribute("open");
      await expect(questions.nth(1)).toHaveAttribute("open", "");

      // Later lazy navigation must not restore the homepage snapshot again.
      await page.locator('.landing-faq-more a[href="/docs/faq"]').click();
      await expect(page).toHaveURL(`${origin}/docs/faq`);
      await expect(page.locator(".docs-page")).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    });
  }

  test(`preserves homepage scrolling without a focused control at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    let entry: Route | undefined;
    await page.route("**/assets/index-*.js", (route) => {
      entry = route;
    });
    await page.goto(`${origin}/#how`, { waitUntil: "commit" });
    await expect(page.locator(".landing-faq")).toBeAttached();
    await expect.poll(() => Boolean(entry)).toBe(true);
    await page.evaluate(() => window.scrollTo({ top: 1600, behavior: "instant" }));
    await expect(page.locator("body")).toBeFocused();
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await entry!.fallback();
    await mounted;
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => window.scrollY)).toBe(1600);
    await expect(page.locator("body")).toBeFocused();
  });

  test(`resolves the initial homepage anchor at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/#how`);
    await mounted;
    await expect(page.locator("#how")).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test(`preserves homepage reading state when DOMContentLoaded follows React at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const views: unknown[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/analytics/page-view")) views.push(request.postDataJSON());
    });
    let entry: Route | undefined;
    let deferred: Route | undefined;
    await page.route(`${origin}/`, async (route) => {
      const html = await readFile(new URL("index.html", assets), "utf8");
      await route.fulfill({
        contentType: "text/html",
        body: html.replace("</head>", '<script defer src="/deferred.js"></script></head>'),
      });
    });
    await page.route(`${origin}/deferred.js`, (route) => {
      deferred = route;
    });
    await page.route("**/assets/index-*.js", (route) => {
      entry = route;
    });
    await page.goto(`${origin}/#how`, { waitUntil: "commit" });
    await expect.poll(() => Boolean(entry && deferred)).toBe(true);
    const question = page.locator(".landing-faq details").first();
    await question.locator("summary").click();
    const position = await page.evaluate(() => window.scrollY);
    const script = await readFile(
      new URL(new URL(entry!.request().url()).pathname.slice(1), assets),
      "utf8",
    );
    await entry!.fulfill({
      contentType: "text/javascript",
      body: `${script}\ndocument.body.dataset.entryEvaluated = "true";`,
    });
    // Hold DOMContentLoaded past the entry's initial React commit opportunity.
    // The marker is appended to the built entry without changing its application code.
    await expect(page.locator("body")).toHaveAttribute("data-entry-evaluated", "true");
    await expect.poll(() => views.length).toBe(1);
    await page.waitForTimeout(300);
    await deferred!.fulfill({ contentType: "text/javascript", body: "" });
    await page.waitForLoadState("load");
    await page.waitForTimeout(1000);
    await expect(question).toHaveAttribute("open", "");
    await expect(question.locator("summary")).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(position);
    expect(views).toHaveLength(1);
  });
}

test("keeps the prerendered article visible while its chunk loads and React mounts", async ({
  page,
}) => {
  let chunk: Route | undefined;
  await page.route("**/assets/docs-*.js", (route) => {
    chunk = route;
  });
  await page.goto(`${origin}/docs/getting-started#prepare`, { waitUntil: "domcontentloaded" });
  await expect.poll(() => Boolean(chunk)).toBe(true);
  const title = await page.locator("h1").innerText();
  await expect(page.locator(".full-state")).toHaveCount(0);
  // Catch even a brief fallback frame during the handoff to React.
  await page.evaluate(() => {
    document.body.dataset.lostArticle = "false";
    const observer = new MutationObserver(() => {
      if (!document.querySelector("#root h1")) document.body.dataset.lostArticle = "true";
    });
    observer.observe(document.getElementById("root")!, { childList: true, subtree: true });
  });
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await chunk!.fallback();
  await mounted;
  await expect(page.locator("h1")).toHaveText(title);
  await expect(page.locator("body")).toHaveAttribute("data-lost-article", "false");
  await expect(page.locator("#prepare h2")).toBeInViewport();
  // The shared router and a second lazy route must work after initial preload.
  await page.locator('.site-header-nav a[href="/pricing"]').click();
  await expect(page).toHaveURL(`${origin}/pricing`);
  await expect(page.locator(".plans-grid .plan")).toHaveCount(3);
  await expect(page.locator(".plan-plus .plan-price-unit")).toHaveText("/ 年");
  await expect(page.locator(".plan-plus .plan-cta")).toHaveAttribute(
    "href",
    `/register?returnTo=${encodeURIComponent("/pricing?interval=year#plan-year")}`,
  );
});

test("keeps static content and links when the initial chunk fails, and reload recovers", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/assets/docs-*.js", (route) => (fail ? route.abort() : route.fallback()));
  await page.goto(`${origin}/docs/getting-started`);
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("你仍可阅读正文和打开链接");
  await expect(page.locator("h1")).toHaveText("微信 AI 使用指南：配置 AI 渠道并扫码连接");
  await expect(page.locator('.site-header-nav a[href="/pricing"]')).toBeVisible();
  await expect(page.locator(".full-state")).toHaveCount(0);
  fail = false;
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await alert.getByRole("button", { name: "重新加载页面" }).click();
  await mounted;
  await expect(alert).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("微信 AI 使用指南：配置 AI 渠道并扫码连接");
});

for (const { path, asset } of [
  { path: "/docs/getting-started", asset: "docs" },
  { path: "/docs/getting-started#prepare", asset: "docs" },
  { path: "/wechat-clawbot-models#compatibility", asset: "seo-landing" },
]) {
  test(`preserves reading position when a slow article becomes interactive: ${path}`, async ({
    page,
  }) => {
    let chunk: Route | undefined;
    await page.route(`**/assets/${asset}-*.js`, (route) => {
      chunk = route;
    });
    await page.goto(`${origin}${path}`, { waitUntil: "domcontentloaded" });
    await expect.poll(() => Boolean(chunk)).toBe(true);
    await page.evaluate(() => window.scrollTo({ top: 1600, behavior: "instant" }));
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await chunk!.fallback();
    await mounted;
    // Include deferred effects and smooth scrolling, which previously jumped back to the hash.
    await page.waitForTimeout(1000);
    // Layout can round the restored offset by one pixel when React takes over.
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - 1600)).toBeLessThanOrEqual(1);
    // Later navigation must still resolve an anchor after the destination's lazy chunk loads.
    await page.locator('.site-header-nav a[href="/#how"]').click();
    await expect(page.locator("#how")).toBeInViewport();
    await page.goBack();
    await expect(page.locator("h1")).toBeVisible();
    if (path.includes("#"))
      await expect(page.locator(path.slice(path.indexOf("#")))).toBeInViewport();
  });
}

test("preserves expanded native details and keyboard focus when React takes over", async ({
  page,
}) => {
  let chunk: Route | undefined;
  await page.route("**/assets/seo-landing-*.js", (route) => {
    chunk = route;
  });
  await page.goto(`${origin}/wechat-clawbot-models`, { waitUntil: "domcontentloaded" });
  await expect.poll(() => Boolean(chunk)).toBe(true);
  const toc = page.locator(".seopage-toc");
  const advanced = page.locator(".seopage-details");
  const faq = page.locator(".seopage-faq details").first();
  for (const details of [toc, advanced, faq]) await details.locator("summary").click();
  await advanced.locator("summary").focus();
  await advanced.locator("li").last().scrollIntoViewIfNeeded();
  const position = await page.evaluate(() => window.scrollY);
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await chunk!.fallback();
  await mounted;
  for (const details of [toc, advanced, faq]) await expect(details).toHaveAttribute("open", "");
  await expect(advanced.locator("summary")).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(position);
  await page.keyboard.press("Enter");
  await expect(advanced).not.toHaveAttribute("open");
});

test("adopts all typed estimate values, calculates from them and allows further edits", async ({
  page,
}) => {
  let chunk: Route | undefined;
  await page.route("**/assets/seo-landing-*.js", (route) => {
    chunk = route;
  });
  await page.goto(`${origin}/pricing#estimate`, { waitUntil: "domcontentloaded" });
  await expect.poll(() => Boolean(chunk)).toBe(true);
  const inputs = page.locator(".cost-fields input");
  const values = ["8500", "250", "3", "2", "8"];
  for (const [index, value] of values.entries()) await inputs.nth(index).fill(value);
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await chunk!.fallback();
  await mounted;
  for (const [index, value] of values.entries()) await expect(inputs.nth(index)).toHaveValue(value);
  await expect(inputs.last()).toBeFocused();
  await expect(page.locator(".cost-results strong")).toHaveText(["6.3 credits", "约 ¥0.057"]);
  await inputs.nth(1).fill("500");
  await expect(page.locator(".cost-results strong")).toHaveText(["7.5 credits", "约 ¥0.063"]);
  await expect(inputs.first()).toHaveValue("8500");
  // A new mount after navigation must not replay the original handoff values.
  await page.locator('.site-header-nav a[href="/docs"]').click();
  await expect(page).toHaveURL(`${origin}/docs`);
  await expect(page.locator(".docs-page")).toBeVisible();
  await page.locator('.site-header-nav a[href="/pricing"]').click();
  await expect(inputs.first()).toHaveValue("25000");
  await expect(page.locator(".cost-results strong")).toHaveText(["520 credits", "填写单价后显示"]);
});

for (const sample of [
  {
    path: "/pricing",
    short: "还差 20 credits",
    spare: "还剩 10 credits",
    exact: "恰好用完",
    over: "还差 10 credits",
    zero: "还剩 500 credits",
    invalid: "请填写有效的非负数字",
  },
  {
    path: "/en/pricing",
    short: "by 20 credits",
    spare: "10 credits to spare",
    exact: "exactly matches",
    over: "by 10 credits",
    zero: "500 credits to spare",
    invalid: "Enter valid non-negative numbers",
  },
]) {
  test(`compares estimated usage with the one-time Free grant on ${sample.path}`, async ({
    page,
  }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}${sample.path}#estimate`);
    await mounted;
    const result = page.locator("#estimate .cost-results");
    await expect(result.locator("strong").first()).toHaveText("520 credits");
    await expect(result).toContainText(sample.short);
    await page.locator("#estimate-input-tokens").fill("10000");
    const rounds = page.locator("#estimate-rounds");
    for (const [count, expected] of [
      ["49", sample.spare],
      ["50", sample.exact],
      ["51", sample.over],
    ]) {
      await rounds.fill(count);
      await expect(result).toContainText(expected);
    }
    await rounds.fill("0");
    await expect(result.locator("strong").first()).toHaveText("0 credits");
    await expect(result).toContainText(sample.zero);
    for (const invalid of ["", "-1", "0.5"]) {
      await rounds.fill(invalid);
      await expect(result.locator("strong")).toHaveCount(0);
      await expect(result).toContainText(sample.invalid);
    }
  });
}

test("preserves cleared and zero estimate fields instead of substituting defaults", async ({
  page,
}) => {
  let chunk: Route | undefined;
  await page.route("**/assets/seo-landing-*.js", (route) => {
    chunk = route;
  });
  await page.goto(`${origin}/pricing#estimate`, { waitUntil: "domcontentloaded" });
  await expect.poll(() => Boolean(chunk)).toBe(true);
  const inputs = page.locator(".cost-fields input");
  const values = ["", "0", "0", "0", "0"];
  for (const [index, value] of values.entries()) await inputs.nth(index).fill(value);
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await chunk!.fallback();
  await mounted;
  for (const [index, value] of values.entries()) await expect(inputs.nth(index)).toHaveValue(value);
  await expect(page.locator(".cost-results")).toContainText("请填写有效的非负数字");
  await inputs.first().fill("0");
  await expect(page.locator(".cost-results strong")).toHaveText(["0 credits", "约 ¥0"]);
});

test("explains why the Spanish estimate rounds up to 1,801 credits", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/es/pricing#estimate`);
  await mounted;

  const estimate = page.locator("#estimate");
  await estimate.getByLabel("Tokens de entrada por turno (incluido el historial)").fill("1001");
  await estimate.getByLabel("Tokens de salida por turno").fill("1000");
  await estimate.getByLabel("Solicitudes al día").fill("1");
  await expect(estimate.getByText("1,801 créditos", { exact: true })).toBeVisible();
  await expect(estimate.locator(".cost-estimator-note")).toContainText(
    "redondeado hacia arriba al siguiente múltiplo de 0,001 crédito por turno",
  );
});

test("accepts typed decimal commas and points in both Spanish provider prices", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/es/pricing#estimate`);
  await mounted;

  const estimate = page.locator("#estimate");
  await estimate.getByLabel("Tokens de entrada por turno (incluido el historial)").fill("1000000");
  await estimate.getByLabel("Tokens de salida por turno").fill("1000000");
  await estimate.getByLabel("Solicitudes al día").fill("1");
  const inputPrice = estimate.getByLabel("Precio de entrada del proveedor", { exact: false });
  const outputPrice = estimate.getByLabel("Precio de salida del proveedor", { exact: false });

  await outputPrice.pressSequentially("0");
  await inputPrice.pressSequentially("1,5");
  await expect(estimate.getByText("Unos ¥1,5", { exact: true })).toBeVisible();
  await expect(inputPrice).toHaveValue("1,5");

  await outputPrice.clear();
  await outputPrice.pressSequentially("2.25");
  await expect(outputPrice).toHaveValue("2.25");
  await expect(estimate.getByText("Unos ¥3,75", { exact: true })).toBeVisible();

  await inputPrice.clear();
  await inputPrice.pressSequentially("1.5");
  await outputPrice.clear();
  await outputPrice.pressSequentially("2,25");
  await expect(inputPrice).toHaveValue("1.5");
  await expect(outputPrice).toHaveValue("2,25");
  await expect(estimate.getByText("Unos ¥3,75", { exact: true })).toBeVisible();

  await outputPrice.pressSequentially(".4");
  await expect(outputPrice).toHaveValue("2,25.4");
  await expect(estimate.getByText(/Introduce números válidos no negativos/)).toBeVisible();
});

test.describe("English provider prices in Chromium en-US", () => {
  test.use({ locale: "en-US" });

  test("retains native grouping when typing a provider price of 1,000", async ({ page }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/en/pricing#estimate`);
    await mounted;

    const estimate = page.locator("#estimate");
    await estimate.getByLabel("Input tokens per turn (including history)").fill("1000000");
    await estimate.getByLabel("Output tokens per turn").fill("0");
    await estimate.getByLabel("Requests per day").fill("1");
    await estimate.getByLabel("Provider output price (CNY / million tokens)").fill("0");
    await estimate
      .getByLabel("Provider input price (CNY / million tokens)")
      .pressSequentially("1,000");
    await expect(estimate.locator(".cost-results strong").last()).toHaveText("About ¥1,000");
  });
});

for (const width of [390, 1280]) {
  for (const { scenario, query, path, fallback } of [
    {
      scenario: "filtered-out document",
      query: "联网",
      path: "/docs/getting-started",
      fallback: true,
    },
    { scenario: "remaining document", query: "联网", path: "/docs/ds-chat", fallback: false },
    {
      scenario: "empty search",
      query: "不可能匹配的关键词",
      path: "/docs/getting-started",
      fallback: true,
    },
    {
      scenario: "developer link",
      query: "不可能匹配的关键词",
      path: "/developers/plugins",
      fallback: false,
    },
  ]) {
    test(`restores navigation focus after filtering: ${scenario} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      let chunk: Route | undefined;
      await page.route("**/assets/docs-*.js", (route) => {
        chunk = route;
      });
      await page.goto(`${origin}/docs/getting-started`, { waitUntil: "domcontentloaded" });
      await expect.poll(() => Boolean(chunk)).toBe(true);
      const navigation = page.locator(width === 390 ? ".docs-mobile-navigation" : ".docs-sidebar");
      if (width === 390) await navigation.locator("summary").click();
      const input = navigation.getByRole("searchbox");
      await input.fill(query);
      const link = navigation.locator(`a[href="${path}"]`);
      if (fallback) {
        // The static search has not filtered yet: Tab still reaches the first document.
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
      } else {
        await link.focus();
      }
      await expect(link).toBeFocused();
      const mounted = page.waitForRequest("**/api/auth/get-session");
      await chunk!.fallback();
      await mounted;
      await expect(input).toHaveValue(query);
      if (fallback) {
        await expect(link).toHaveCount(0);
        await expect(input).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(`${origin}/docs/getting-started`);
        // The same keyboard flow can now select a visible, intentional result.
        await input.fill("联网");
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        await expect(navigation.locator('a[href="/docs/ds-chat"]')).toBeFocused();
      } else {
        // Surviving links retain their identity even when preceding groups disappear.
        await expect(link).toBeFocused();
      }
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(`${origin}${fallback ? "/docs/ds-chat" : path}`);
    });
  }

  test(`restores document search, filtering and caret at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    let chunk: Route | undefined;
    await page.route("**/assets/docs-*.js", (route) => {
      chunk = route;
    });
    await page.goto(`${origin}/docs/getting-started`, { waitUntil: "domcontentloaded" });
    await expect.poll(() => Boolean(chunk)).toBe(true);
    const navigation = page.locator(width === 390 ? ".docs-mobile-navigation" : ".docs-sidebar");
    if (width === 390) await navigation.locator("summary").click();
    const input = navigation.getByRole("searchbox");
    await input.fill("插件");
    await input.evaluate((element: HTMLInputElement) =>
      element.setSelectionRange(0, 1, "backward"),
    );
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await chunk!.fallback();
    await mounted;
    await expect(input).toHaveValue("插件");
    await expect(input).toBeFocused();
    expect(
      await input.evaluate((element: HTMLInputElement) => [
        element.selectionStart,
        element.selectionEnd,
        element.selectionDirection,
      ]),
    ).toEqual([0, 1, "backward"]);
    // A copied DOM value alone would leave these navigation results unfiltered.
    await expect(
      navigation.locator('.docs-nav-group a[href="/docs/wechat-connection"]'),
    ).toHaveCount(0);
    await expect(navigation.locator('.docs-nav-group a[href="/docs/ds-chat"]')).toBeVisible();
    await input.fill("不可能匹配的关键词");
    await expect(navigation.getByRole("status")).toContainText("没有匹配");
    await input.fill("");
    await expect(
      navigation.locator('.docs-nav-group a[href="/docs/wechat-connection"]'),
    ).toBeVisible();
    // The hidden desktop/mobile copy retains its independent initial state.
    const other = page.locator(width === 390 ? "#docs-search-desktop" : "#docs-search-mobile");
    await expect(other).toHaveValue("");
  });

  test(`finds the Muse guide using document search at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/docs`);
    await mounted;
    const navigation = page.locator(width === 390 ? ".docs-mobile-navigation" : ".docs-sidebar");
    if (width === 390) await navigation.locator("summary").click();
    const input = navigation.getByRole("searchbox");
    const museGuide = navigation.getByRole("link", { name: "Muse 接入指南" });

    await input.fill("Muse");
    await expect(navigation.getByRole("status")).toHaveCount(0);
    await expect(museGuide).toBeVisible();
    await input.fill("不可能匹配的关键词");
    await expect(navigation.getByRole("status")).toContainText("没有匹配");
    await expect(museGuide).toHaveCount(0);
    await input.fill("Muse");
    await museGuide.click();
    await expect(page).toHaveURL(`${origin}/developers/muse`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Muse 接入指南");
  });
}

test("preserves a scrolled sidebar and its visible keyboard target during handoff", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  let chunk: Route | undefined;
  await page.route("**/assets/docs-*.js", (route) => {
    chunk = route;
  });
  await page.goto(`${origin}/docs/getting-started`, { waitUntil: "domcontentloaded" });
  await expect.poll(() => Boolean(chunk)).toBe(true);
  const sidebar = page.locator(".docs-sidebar");
  const link = sidebar.locator('a[href="/docs/hermes-in-wechat"]');
  await sidebar.getByRole("searchbox").focus();
  for (let step = 0; step < 30; step++) {
    if (await link.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport({ ratio: 1 });
  const scroll = await sidebar.evaluate((element) => element.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  const position = await page.evaluate(() => window.scrollY);
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await chunk!.fallback();
  await mounted;
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport({ ratio: 1 });
  expect(await sidebar.evaluate((element) => element.scrollTop)).toBe(scroll);
  expect(await page.evaluate(() => window.scrollY)).toBe(position);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${origin}/docs/hermes-in-wechat`);
});

for (const { name, width, path, selector, axis } of [
  {
    name: "sidebar",
    width: 1280,
    path: "/docs/getting-started",
    selector: ".docs-sidebar",
    axis: "scrollTop",
  },
  {
    name: "wide table",
    width: 390,
    path: "/docs/commands",
    selector: ".docs-table-scroll",
    axis: "scrollLeft",
  },
] as const) {
  test(`preserves a scrolled ${name} without moving focus`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    let chunk: Route | undefined;
    await page.route("**/assets/docs-*.js", (route) => {
      chunk = route;
    });
    await page.goto(`${origin}${path}`, { waitUntil: "domcontentloaded" });
    await expect.poll(() => Boolean(chunk)).toBe(true);
    const container = page.locator(selector).first();
    await container.scrollIntoViewIfNeeded();
    await container.evaluate((element, property) => {
      element[property] = 80;
    }, axis);
    const scroll = await container.evaluate((element, property) => element[property], axis);
    expect(scroll).toBeGreaterThan(0);
    const position = await page.evaluate(() => window.scrollY);
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await chunk!.fallback();
    await mounted;
    expect(await container.evaluate((element, property) => element[property], axis)).toBe(scroll);
    expect(await page.evaluate(() => window.scrollY)).toBe(position);
    await expect(page.locator("body")).toBeFocused();
  });
}

for (const { scenario, path, query, keepReading } of [
  {
    scenario: "filtered-out target",
    path: "/docs/hermes-in-wechat",
    query: "联网",
    keepReading: false,
  },
  {
    scenario: "reordered target",
    path: "/docs/deepseek-in-wechat",
    query: "DeepSeek",
    keepReading: false,
  },
  {
    scenario: "offscreen target while reading",
    path: "/docs/hermes-in-wechat",
    query: "联网",
    keepReading: true,
  },
]) {
  test(`handles scrolled mobile navigation during handoff: ${scenario}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let chunk: Route | undefined;
    await page.route("**/assets/docs-*.js", (route) => {
      chunk = route;
    });
    await page.goto(`${origin}/docs/getting-started`, { waitUntil: "domcontentloaded" });
    await expect.poll(() => Boolean(chunk)).toBe(true);
    const navigation = page.locator(".docs-mobile-navigation");
    await navigation.locator("summary").click();
    const input = navigation.getByRole("searchbox");
    await input.fill(query);
    const link = navigation.locator(`a[href="${path}"]`);
    for (let step = 0; step < 30; step++) {
      if (await link.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    if (keepReading) {
      await page.evaluate(() => window.scrollTo({ top: 1600, behavior: "instant" }));
      await expect(link).not.toBeInViewport();
    }
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await chunk!.fallback();
    await mounted;
    const target = path === "/docs/hermes-in-wechat" ? input : link;
    await expect(target).toBeFocused();
    if (keepReading) {
      expect(await page.evaluate(() => window.scrollY)).toBe(1600);
    } else {
      await expect(target).toBeInViewport({ ratio: 1 });
      // Intersection alone cannot detect an element hidden behind the sticky header.
      expect(
        await target.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return element.contains(
            document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2),
          );
        }),
      ).toBe(true);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(
        `${origin}${path === "/docs/hermes-in-wechat" ? "/docs/getting-started" : path}`,
      );
    }
  });
}

test("records the original campaign and landing page before early registration navigation", async ({
  page,
}) => {
  const views: Array<{ pathname: string; utmSource: string; sessionId: string }> = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/analytics/page-view")) views.push(request.postDataJSON());
  });
  let chunk: Route | undefined;
  await page.route("**/assets/docs-*.js", (route) => {
    chunk = route;
  });
  await page.goto(`${origin}/docs/getting-started?utm_source=newsletter`, {
    waitUntil: "domcontentloaded",
  });
  await expect.poll(() => Boolean(chunk)).toBe(true);
  await expect.poll(() => views.length).toBe(1);
  await page.locator('.site-header-account a[href="/register"]').click();
  await expect(page.locator("form")).toBeVisible();
  await expect.poll(() => views.length).toBe(2);
  expect(views.map(({ pathname, utmSource }) => ({ pathname, utmSource }))).toEqual([
    { pathname: "/docs/getting-started", utmSource: "newsletter" },
    { pathname: "/register", utmSource: "newsletter" },
  ]);
  expect(views[1]!.sessionId).toBe(views[0]!.sessionId);
});

for (const privacy of ["none", "dnt", "gpc", "hidden"] as const) {
  test(`dedupes the static page handoff and respects privacy/visibility (${privacy})`, async ({
    page,
  }) => {
    await page.addInitScript((setting) => {
      if (setting === "dnt") Object.defineProperty(navigator, "doNotTrack", { value: "1" });
      if (setting === "gpc")
        Object.defineProperty(navigator, "globalPrivacyControl", { value: true });
      if (setting === "hidden")
        Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    }, privacy);
    const views: unknown[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/analytics/page-view")) views.push(request.postDataJSON());
    });
    let chunk: Route | undefined;
    await page.route("**/assets/docs-*.js", (route) => {
      chunk = route;
    });
    await page.goto(`${origin}/docs/getting-started?utm_source=newsletter`, {
      waitUntil: "domcontentloaded",
    });
    await expect.poll(() => Boolean(chunk)).toBe(true);
    if (privacy === "none") await expect.poll(() => views.length).toBe(1);
    else {
      expect(views).toHaveLength(0);
      expect(await page.evaluate(() => sessionStorage.getItem("wechatai:attribution"))).toBeNull();
    }
    if (privacy === "hidden") {
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", {
          value: "visible",
          configurable: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await expect.poll(() => views.length).toBe(1);
    }
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await chunk!.fallback();
    await mounted;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.waitForTimeout(200);
    expect(views).toHaveLength(privacy === "dnt" || privacy === "gpc" ? 0 : 1);
  });
}

test("describes the maximum KimiSeek discount in English docs", async ({ page }) => {
  await page.goto(`${origin}/en/docs/model-providers`);
  const card = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "KimiSeek", exact: true }),
  });
  await expect(card).toContainText("up to 50% off");
});

test("documents both KimiSeek email recovery paths in English", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/en/docs/model-providers#kimiseek`);
  await mounted;
  const section = page.locator("#kimiseek");
  const verification = section.locator("p").filter({ hasText: "Email not verified?" });
  await expect(verification.getByRole("link", { name: "verify your Wechatai email" })).toHaveAttribute(
    "href",
    "/verify-email?returnTo=%2Fapp%2Fchannels%3Fnew%3D1",
  );
  await expect(verification).toContainText(/return to .*channels page.*click .*one-click import/i);

  await expect(section.getByText("Email not supported?", { exact: true })).toBeVisible();
  await expect(section).toContainText("keep your current Wechatai account");
  const steps = section.getByRole("listitem");
  await expect(steps).toHaveCount(3);
  const [register, configure, save] = await steps.all();
  await expect(register.getByRole("link", { name: "register for KimiSeek" })).toHaveAttribute(
    "href",
    "https://kimiseek.app/zh-CN/register",
  );
  await expect(register).toContainText(/QQ, 163\/126, Gmail or Outlook.*create an API key/);
  await expect(configure.getByRole("link", { name: "Add channel", exact: true })).toHaveAttribute(
    "href",
    "/app/channels?new=1",
  );
  await expect(configure).toContainText("OpenAI Chat Completions");
  await expect(configure.locator("code")).toHaveText("https://api.kimiseek.app/v1");
  await expect(save).toContainText(/Save channel.*Fetch available models/);
  await expect(save).toContainText(/API key and top-ups .* KimiSeek console/);
  await expect(save).toContainText(/Wechatai does not show .* balance or top-up entry/);
});

test("English docs keep navigation, search, table of contents and pagination in English", async ({
  page,
}) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/en/docs`);
  await mounted;
  await expect(page.locator("h1")).toHaveText("Put your AI to work in WeChat.");
  await expect(
    page.locator('.docs-tutorial-list a[href="/en/docs/wechat-ai-assistant"]'),
  ).toBeVisible();
  await page.locator('.docs-sidebar a[href="/en/docs/getting-started"]').click();
  await expect(page).toHaveURL(`${origin}/en/docs/getting-started`);
  await expect(page.locator("h1")).toHaveText(
    "WeChat AI guide: configure a model and connect by QR code",
  );
  await expect(page.locator(".docs-sidebar a[href='/en/docs/roleplay']")).toBeVisible();
  await expect(page.locator('.docs-sidebar a[href="/docs/getting-started"]')).toHaveCount(0);

  const toc = page.locator("#docs-toc-desktop");
  await toc.locator('a[href="#prepare"]').click();
  await expect(page.locator("#prepare")).toBeFocused();

  const search = page.locator("#docs-search-desktop");
  await search.fill("roleplay");
  await expect(
    page.locator('.docs-sidebar .docs-nav-group a[href="/en/docs/roleplay"]'),
  ).toBeVisible();
  await expect(
    page.locator('.docs-sidebar .docs-nav-group a[href="/en/docs/channels-models"]'),
  ).toHaveCount(0);
  await search.fill("zzzz");
  await expect(page.locator(".docs-search-empty")).toHaveText(
    "No documents match “zzzz”. Try “channel” or “plugin” instead.",
  );

  const next = page.locator(".docs-pagination a").last();
  await expect(next).toHaveAttribute("href", "/en/docs/channels-models");
  await expect(next).toContainText("Next");
  // 文档页只有 zh/en 两个语种组，切换器不做 query/fragment 保留（与 main 一致）；
  // es/pt 组内的 hash 保留由 “preserves pricing state when switching to Spanish” 覆盖。
  const languageMenu = await openLanguageMenu(page, "en", "English");
  const target = "/docs/getting-started";
  const destinationMounted = appMounted(page, origin + target);
  await selectLanguage(languageMenu, {
    name: "中文",
    href: target,
    hreflang: "zh-CN",
  });
  await destinationMounted;
  await expect(page).toHaveURL(origin + target);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "微信 AI 使用指南：配置 AI 渠道并扫码连接",
      exact: true,
    }),
  ).toBeVisible();
});

for (const item of [
  {
    path: "/wechat-clawbot",
    h1: "微信 ClawBot 找不到入口或扫码失败怎么排查",
    overview: "/wechat-ai",
    faq: "/docs/faq#no-reply",
  },
  {
    path: "/en/wechat-clawbot",
    h1: "WeChat ClawBot entry missing or QR scan failing: how to troubleshoot",
    overview: "/en/wechat-ai",
    faq: "/en/docs/faq#no-reply",
  },
]) {
  test(`renders ClawBot troubleshooting page after client mount: ${item.path}`, async ({
    page,
  }) => {
    const mounted = appMounted(page, origin + item.path);
    await page.goto(origin + item.path);
    await mounted;
    await expect(
      page.getByRole("heading", { level: 1, name: item.h1, exact: true }),
    ).toBeVisible();
    for (const id of ["entry", "missing", "scan", "scan-fail", "no-reply"]) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    await expect(page.locator(`.seopage-related a[href="${item.overview}"]`)).toBeVisible();
    await expect(page.locator(`#no-reply a[href="${item.faq}"]`)).toBeVisible();
    await expect(page.locator("#faq details").first().locator("summary")).toBeVisible();
  });
}

for (const item of [
  {
    guide: "/docs/getting-started",
    clawbot: "/wechat-clawbot#no-reply",
    faq: "/docs/faq#no-reply",
    deepseek: "/docs/deepseek-in-wechat",
    banRisk: "/wechat-ai-ban-risk",
  },
  {
    guide: "/en/docs/getting-started",
    clawbot: "/en/wechat-clawbot#no-reply",
    faq: "/en/docs/faq#no-reply",
    deepseek: "/en/docs/deepseek-in-wechat",
    banRisk: "/en/wechat-ai-ban-risk",
  },
] as const) {
  test(`getting-started guide reaches step tutorials in the same language: ${item.guide}`, async ({
    page,
  }) => {
    const openGuide = async () => {
      const mounted = appMounted(page, origin + item.guide);
      await page.goto(origin + item.guide);
      await mounted;
    };

    await openGuide();
    await page.locator(`#start a[href="${item.clawbot}"]`).click();
    await expect(page).toHaveURL(origin + item.clawbot);
    await expect(page.locator("#no-reply")).toBeVisible();
    await expect(page.locator(`#no-reply a[href="${item.faq}"]`)).toBeVisible();

    await openGuide();
    await page.locator(`#next a[href="${item.deepseek}"]`).click();
    await expect(page).toHaveURL(origin + item.deepseek);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("DeepSeek");

    await openGuide();
    await page.locator(`#next a[href="${item.banRisk}"]`).click();
    await expect(page).toHaveURL(origin + item.banRisk);
    await expect(page.locator("#self-check")).toBeVisible();
  });
}

test("keeps the original Xiaowei prompt in the English tutorial", async ({ page }) => {
  await page.goto(`${origin}/docs/wechat-ai-assistant`);
  const example = page.locator("#first-task pre code");
  const original = await example.textContent();
  expect(original).toContain("Markdown 转成 Word");
  await page.goto(`${origin}/en/docs/wechat-ai-assistant`);
  expect(await example.textContent()).toBe(original);
});

for (const slug of ["cloud-agent", "wechat-ai-assistant"]) {
  test(`shows the working Xiaowei shortcut and command on ${slug}`, async ({ page }) => {
    await page.goto(`${origin}/en/docs/${slug}`);
    const figure = page.getByRole("figure", { name: "Xiaowei configuration and usage example" });
    await expect(figure.locator(".docs-plugin-heading")).toHaveText("Xiaowei");
    await expect(figure.locator('dt:text-is("WeChat shortcut") + dd')).toHaveText("小薇");
    await expect(figure.getByText("/use 小薇", { exact: true })).toBeVisible();
  });
}

test("renders both notification diagrams under the correct English headings", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/en/docs/notifications`);
  await mounted;
  await expect.soft(
    page.locator("#setup").getByRole("figure", {
      name: "Notifications configuration and usage example",
    }),
  ).toBeVisible();
  await expect.soft(
    page.locator("#receipt").getByRole("figure", {
      name: "Notification flow from submission to confirmed delivery",
    }),
  ).toBeVisible();
});

test("keeps the original notification receipt in the English guide", async ({ page }) => {
  await page.goto(`${origin}/docs/notifications`);
  const example = page.locator("#receipt pre code");
  const original = await example.textContent();
  expect(JSON.parse(original!)).toMatchObject({ id: "消息 ID" });
  await page.goto(`${origin}/en/docs/notifications`);
  expect(await example.textContent()).toBe(original);
});

test("positions article anchors after navigating between lazy routes", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/wechat-clawbot-models`);
  await mounted;
  let chunk: Route | undefined;
  await page.route("**/assets/docs-*.js", (route) => {
    chunk = route;
  });
  await page.locator('a[href="/docs/getting-started"]').first().click();
  await expect.poll(() => Boolean(chunk)).toBe(true);
  await chunk!.fallback();
  await expect(page.locator("h1")).toHaveText("微信 AI 使用指南：配置 AI 渠道并扫码连接");
  await page.locator('a[href="/docs/wechat-connection#connect"]').first().click();
  await expect(page.locator("#connect h2")).toBeInViewport();
});

for (const width of [320, 390, 1280]) {
  test(`keeps article sections reachable while reading at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/docs/getting-started`);
    await mounted;
    const mobile = width < 761;
    const toc = page.locator(`#docs-toc-${mobile ? "mobile" : "desktop"}`);
    const target = page.locator(".docs-prose > section").last();
    const targetId = await target.getAttribute("id");
    await target.scrollIntoViewIfNeeded();
    await expect(toc.locator("summary")).toBeInViewport();
    if (mobile) await toc.locator("summary").click();
    await toc.locator(`a[href="#${targetId}"]`).click();
    await expect(target).toBeFocused();
    await expect.poll(async () => (await target.boundingBox())!.y).toBeGreaterThan(60);
    await expect(target.locator("h2")).toBeInViewport();
    if (mobile) {
      await expect(toc).not.toHaveAttribute("open");
      await toc.locator("summary").click();
      await toc.locator("a").first().focus();
      await page.keyboard.press("Escape");
      await expect(toc).not.toHaveAttribute("open");
      await expect(toc.locator("summary")).toBeFocused();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test("preserves the mobile article menu through the static-to-React handoff", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let chunk: Route | undefined;
  await page.route("**/assets/docs-*.js", (route) => {
    chunk = route;
  });
  await page.goto(`${origin}/docs/getting-started`, { waitUntil: "domcontentloaded" });
  await expect.poll(() => Boolean(chunk)).toBe(true);
  const toc = page.locator("#docs-toc-mobile");
  await toc.locator("summary").click();
  await toc.locator("a").last().focus();
  const position = await page.evaluate(() => scrollY);
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await chunk!.fallback();
  await mounted;
  await expect(toc).toHaveAttribute("open", "");
  await expect(toc.locator("a").last()).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(position);
  await page.keyboard.press("Enter");
  await expect(toc).not.toHaveAttribute("open");
  await expect(page.locator(".docs-prose > section").last().locator("h2")).toBeInViewport();
});

test("preserves an expanded mobile footer and focus when React takes over", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let entry: Route | undefined;
  await page.route("**/assets/index-*.js", (route) => {
    entry = route;
  });
  await page.goto(`${origin}/`, { waitUntil: "commit" });
  await expect.poll(() => Boolean(entry)).toBe(true);
  const group = page.locator("#footer-group-0");
  await group.locator("summary").click();
  await group.locator("a").last().focus();
  const position = await page.evaluate(() => scrollY);
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await entry!.fallback();
  await mounted;
  await expect(group).toHaveAttribute("open", "");
  await expect(group.locator("a").last()).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(position);
  await group.locator("summary").click();
  await expect(group.locator("a").first()).toBeHidden();
  await page.locator('.landing-footer-quick a[href="/pricing"]').click();
  await expect(page).toHaveURL(`${origin}/pricing`);
});

test.describe("static public pages", () => {
  test.use({ javaScriptEnabled: false });

  test("links the Xiaowei landing page and cloud agent guide directly", async ({ page }) => {
    await page.goto(`${origin}/xiaowei`);
    await page.getByRole("link", { name: "查看小薇教程", exact: true }).click();
    await expect(page).toHaveURL(`${origin}/docs/cloud-agent`);

    const backlink = page.locator(".docs-prose").getByRole("link", {
      name: "小薇落地页",
      exact: true,
    });
    await expect(backlink).toHaveAttribute("href", "/xiaowei");
    await backlink.click();
    await expect(page).toHaveURL(`${origin}/xiaowei`);

    await page.goto(`${origin}/en/docs/cloud-agent`);
    await expect(page.locator('.docs-prose a[href="/xiaowei"]')).toHaveCount(0);
  });

  test("fits English credit allowances in the mobile pricing cards", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${origin}/en/pricing`);
    const highlights = page.locator(".plan-highlights > div:first-child");
    await expect(highlights.locator("dt")).toHaveText(["Total credits", "Daily credits", "Monthly credits"]);
    await expect(highlights.locator("dd")).toHaveText(["500", "1,000", "50,000"]);
    for (const cell of await highlights.all()) {
      await expect(cell).toBeVisible();
      expect(await cell.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
  });

  for (const width of [390, 1280]) {
    test(`includes guide and pricing styles without JavaScript at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const kind of ["openclaw", "hermes"]) {
        await page.goto(`${origin}/developers/${kind}`);
        const article = await page.locator(".guide-article").boundingBox();
        expect(article!.x).toBeGreaterThan(0);
        expect(article!.width).toBeLessThanOrEqual(780);
        await expect(page.locator(".guide-article h2").first()).toHaveCSS("margin-top", "40px");
      }
      await page.goto(`${origin}/pricing`);
      const columns = await page
        .locator(".plans-grid")
        .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
      expect(columns).toBe(width === 390 ? 1 : 3);
      if (width === 390) {
        await expect(page.locator(".plan-highlights").first()).toBeVisible();
        await expect(page.locator(".plan-features").first()).toBeHidden();
        await expect(page.locator(".plans-comparison")).toBeVisible();
        await expect(page.locator(".landing-footer-desktop")).toBeHidden();
        const group = page.locator("#footer-group-0");
        await expect(group.locator("a").first()).toBeHidden();
        await group.locator("summary").click();
        await expect(group.locator("a").first()).toBeVisible();
      } else {
        await expect(page.locator(".plan-features").first()).toBeVisible();
        await expect(page.locator(".plans-comparison")).toBeHidden();
        await expect(page.locator(".landing-footer-mobile")).toBeHidden();
        await expect(page.locator(".landing-footer-desktop a").first()).toBeVisible();
      }
    });
  }
  test("keeps advanced troubleshooting collapsed and usable without JavaScript", async ({
    page,
  }) => {
    await page.goto(`${origin}/wechat-clawbot-models#compatibility`);
    const details = page.locator(".seopage-details");
    await expect(details.locator("ul")).not.toBeVisible();
    await details.locator("summary").click();
    await expect(details.locator("ul")).toBeVisible();
  });
});

for (const width of [390, 1280]) {
  test(`links the model tutorial to Muse hosted setup at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(origin);
    const how = page.getByRole("link", { name: "看看怎么连接", exact: true });
    await expect(how).toHaveCSS("border-top-style", "solid");
    await expect(how).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await how.click();
    await expect(page).toHaveURL(`${origin}/#how`);
    await page.locator('#how a[href="/wechat-agent"]').click();
    await expect(page).toHaveURL(`${origin}/wechat-agent`);
    await page.locator('.seopage-related a[href="/developers/muse"]').click();
    await expect(page).toHaveURL(`${origin}/developers/muse`);
    await expect(page.locator("h1")).toHaveText("Muse 接入指南");
  });
}

for (const authenticated of [true, false]) {
  test(`preserves the setup destination while session is pending (${authenticated})`, async ({
    page,
  }) => {
    let sessionRequest: Route | undefined;
    await page.route("**/api/auth/get-session", (route) => {
      sessionRequest = route;
    });
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    await expect.poll(() => Boolean(sessionRequest)).toBe(true);
    await page.locator(".hero-actions a").first().click();
    await expect(page).toHaveURL(`${origin}/register?returnTo=%2Fapp`);
    const user = {
      id: "public-test",
      name: "Test user",
      email: "test@example.test",
      emailVerified: true,
    };
    await sessionRequest!.fulfill({
      json: authenticated
        ? {
            user,
            session: {
              id: "public-session",
              token: "test-token",
              userId: user.id,
              expiresAt: new Date(Date.now() + 86400000).toISOString(),
            },
          }
        : null,
    });
    if (authenticated) {
      await expect(page).toHaveURL(`${origin}/app`);
      await expect(page.locator("h1")).toContainText("你好");
    } else {
      await expect(page.locator("form")).toBeVisible();
      await expect(page.getByRole("link", { name: "去登录" })).toHaveAttribute("href", "/login");
    }
  });
}

for (const width of [390, 1280]) {
  test(`switches both paid tiers together on the ${width}px homepage`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`${origin}/`);
    const plans = page.locator(".landing-pricing");
    await expect(plans.locator(".plan:visible h3")).toHaveText(["免费版", "Plus", "Pro"]);
    const plus = plans.locator(".plan-plus");
    const pro = plans.locator(".plan-pro");
    const toggle = plans.locator(".billing-interval");
    await expect(toggle).toHaveCount(1);
    await expect(plus.locator(".plan-price")).toHaveText("¥88/ 年");
    await expect(pro.locator(".plan-price")).toHaveText("¥888/ 年");
    await expect(pro.locator(".plan-cta")).toHaveAttribute(
      "href",
      "/pricing?offer=pro_yearly#plan-pro",
    );
    if (width === 390) {
      await pro.evaluate((card) => card.scrollIntoView({ block: "start", behavior: "instant" }));
      await expect(toggle).toBeInViewport();
      const comparison = plans.locator(".plans-comparison");
      expect(await comparison.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    const monthly = toggle.getByRole("button", { name: "月付" });
    await monthly.focus();
    await page.keyboard.press("Enter");
    await expect(monthly).toHaveAttribute("aria-pressed", "true");
    await expect(plus.locator(".plan-price")).toHaveText("¥9.9/ 月");
    await expect(pro.locator(".plan-price")).toHaveText("¥99/ 月");
    await expect(plus.locator(".plan-cta")).toHaveAttribute(
      "href",
      "/pricing?interval=month#plan-month",
    );
    await expect(pro.locator(".plan-cta")).toHaveAttribute(
      "href",
      "/pricing?offer=pro_monthly#plan-pro",
    );
    await toggle.getByRole("button", { name: "年付" }).click();
    await plus.locator(".plan-cta").click();
    await expect(page.locator("#plan-year h3")).toBeInViewport();
    await expect(page.locator("#plan-year .plan-cta")).toBeInViewport();
    await expect(page.locator(".plan-plus .plan-cta")).toHaveAttribute(
      "href",
      `/register?returnTo=${encodeURIComponent("/pricing?interval=year#plan-year")}`,
    );
  });
}

for (const [path, interval, target = "plus"] of [
  ["/pricing", "month", "pro"],
  ["/pricing", "month"],
  ["/pricing", "year"],
  ["/en/pricing", "month"],
  ["/en/pricing", "year"],
  ["/ja/pricing", "year"],
  ["/ko/pricing", "month"],
  ["/ko/pricing", "year"],
  ["/es/pricing", "month"],
  ["/es/pricing", "year"],
  ["/pt/pricing", "month"],
  ["/pt/pricing", "year"],
]) {
  test(`returns mobile buyers on ${path} to the ${target} ${interval} card after signing in`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const destination =
      target === "pro"
        ? `${path}?offer=pro_monthly#plan-pro`
        : `${path}?interval=${interval}#plan-${interval}`;
    let signedIn = false;
    const user = {
      id: "pricing-buyer",
      name: "Buyer",
      email: "buyer@example.test",
      emailVerified: true,
    };
    const session = {
      id: "pricing-session",
      token: "pricing-token",
      userId: user.id,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    };
    await page.route("**/api/auth/get-session*", (route) =>
      route.fulfill({ json: signedIn ? { user, session } : null }),
    );
    await page.route("**/api/auth/sign-in/email", (route) => {
      signedIn = true;
      return route.fulfill({ json: { redirect: false, token: session.token, user } });
    });
    await page.goto(`${origin}${destination}`);
    const card = page.locator(`.plan-${target}`);
    await expect(card.locator("h3")).toBeInViewport();
    await expect(card.locator(".plan-cta")).toBeInViewport();
    await card.locator(".plan-cta").click();
    await expect(page).toHaveURL(`${origin}/register?returnTo=${encodeURIComponent(destination)}`);
    const login = page.getByRole("link", { name: "去登录" });
    await expect(login).toHaveAttribute(
      "href",
      `/login?returnTo=${encodeURIComponent(destination)}`,
    );
    await login.click();
    await expect(page).toHaveURL(`${origin}/login?returnTo=${encodeURIComponent(destination)}`);
    const submit = page.getByRole("button", { name: "登录工作台", exact: true });
    await expect(submit).toBeVisible();
    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('input[type="password"]').fill("test-password");
    await submit.click();
    await expect(page).toHaveURL(`${origin}${destination}`);
    await expect(card).toHaveAttribute("aria-current", "true");
    await expect(card.locator("h3")).toBeInViewport();
    await expect(card.locator("button.plan-cta")).toBeInViewport();
    await expect(card.locator("button.plan-cta")).toBeEnabled();
    await expect(
      page.locator(".billing-interval button").nth(interval === "month" ? 0 : 1),
    ).toHaveAttribute("aria-pressed", "true");
  });
}

test("sends a same-origin Portuguese plan callback when starting social login", async ({ page }) => {
  const destination = "/pt/pricing?interval=year#plan-year";
  await page.route("**/api/auth/providers", (route) =>
    route.fulfill({ json: { providers: ["github"] } }),
  );
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({ json: { redirect: false, url: "https://github.test/authorize" } }),
  );
  await page.goto(`${origin}/login?returnTo=${encodeURIComponent(destination)}`);
  const request = page.waitForRequest("**/api/auth/sign-in/social");
  await page.getByRole("button", { name: "使用 GitHub 继续", exact: true }).click();
  expect((await request).postDataJSON()).toMatchObject({
    callbackURL: `${origin}${destination}`,
    newUserCallbackURL: `${origin}${destination}`,
  });
});

const englishBuyer = {
  user: { id: "english-buyer", name: "Buyer", email: "buyer@example.test", emailVerified: true },
  session: {
    id: "english-session",
    token: "old-token",
    userId: "english-buyer",
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
  },
};

for (const [path, purchaseLabel, expiredMessage, loginLabel] of [
  [
    "/en/pricing",
    /Get Plus Yearly/,
    "Your session has expired. Log in again to continue.",
    "Log in again",
  ],
  [
    "/ja/pricing",
    /Plus 年間プランを購入/,
    "セッションの有効期限が切れました。再度ログインしてください。",
    "もう一度ログイン",
  ],
] as const) {
  test(`returns expired checkout buyers on ${path} to their selected plan after login`, async ({
    page,
  }) => {
    const destination = `${path}?interval=year#plan-year`;
    const oldSession = englishBuyer.session;
    const newSession = { ...oldSession, id: "new-session", token: "new-token" };
    let signedInAgain = false;
    await page.route("**/api/billing/checkout", (route) =>
      route.fulfill({ status: 401, json: { error: "unauthorized", message: "请先登录" } }),
    );
    await page.route("**/api/auth/get-session*", (route) =>
      route.fulfill({
        // Keep returning the stale session until the buyer actually signs in again.
        json: { ...englishBuyer, session: signedInAgain ? newSession : oldSession },
      }),
    );
    await page.route("**/api/auth/sign-in/email", (route) => {
      signedInAgain = true;
      return route.fulfill({
        json: { redirect: false, token: newSession.token, user: englishBuyer.user },
      });
    });

    await page.goto(`${origin}${destination}`);
    const card = page.locator("#plan-year");
    const purchase = card.getByRole("button", { name: purchaseLabel });
    const alert = card.getByRole("alert");
    await purchase.click();
    await expect(alert).toHaveText(expiredMessage);
    await expect(page.locator("#plan-month").getByRole("alert")).toHaveCount(0);
    const login = card.getByRole("link", { name: loginLabel });
    await expect(login).toHaveAttribute("href", `/login?returnTo=${encodeURIComponent(destination)}`);
    await login.click();
    await expect(page.getByRole("button", { name: "登录工作台", exact: true })).toBeVisible();
    await page.locator('input[type="email"]').fill(englishBuyer.user.email);
    await page.locator('input[type="password"]').fill("test-password");
    await page.getByRole("button", { name: "登录工作台", exact: true }).click();
    await expect(page).toHaveURL(`${origin}${destination}`);
    await expect(purchase).toBeEnabled();
    await expect(alert).toHaveCount(0);
  });
}

test("shows an English checkout failure without asking the buyer to log in again", async ({ page }) => {
  await page.route("**/api/auth/get-session*", (route) => route.fulfill({ json: englishBuyer }));
  await page.route("**/api/billing/checkout", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "billing_unavailable", message: "该方案尚未开放购买" },
    }),
  );
  await page.goto(`${origin}/en/pricing?interval=month#plan-month`);
  const card = page.locator("#plan-month");
  const purchase = card.getByRole("button", { name: /Get Plus Monthly/ });
  await purchase.click();
  await expect(card.getByRole("alert")).toHaveText(
    "This plan is not available for purchase right now. Try again later.",
  );
  await expect(card.getByRole("link", { name: "Log in again" })).toHaveCount(0);
  await expect(purchase).toBeEnabled();
});

for (const width of [320, 390]) {
  test(`keeps the Muse setup reachable, collapsible and copyable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as { __copiedText?: string }).__copiedText = text;
          },
        },
      });
    });
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/wechat-muse`);
    await mounted;

    const wechat = page.locator('.seopage-actions a[href="/app/wechat"]');
    const plugins = page.locator('.seopage-actions a[href="/app/plugins"]');
    await expect(wechat).toBeVisible();
    await expect(plugins).toBeVisible();
    await expect(plugins).toBeInViewport();

    const details = page.locator("details.seopage-steps-details");
    await expect(details).toHaveAttribute("open", "");
    await details.locator("summary").click();
    await expect(details).not.toHaveAttribute("open");
    await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "");

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    const copy = page.getByRole("button", { name: "复制命令 /use muse" });
    await copy.scrollIntoViewIfNeeded();
    await copy.click();
    await expect(copy).toContainText("已复制");
    expect(await page.evaluate(() => (window as { __copiedText?: string }).__copiedText)).toBe(
      "/use muse",
    );

    const connect = page.locator("#connect");
    await expect(
      connect.getByRole("heading", { name: "完整接入步骤：从扫码绑定到第一条任务" }),
    ).toBeVisible();
    const steps = await connect.locator("ol > li").all();
    expect(steps).toHaveLength(6);
    for (const step of steps) await expect(step).toBeHidden();
    const fullSteps = connect.getByText("六步接入说明", { exact: true });
    await fullSteps.click();
    for (const step of steps) await expect(step).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await fullSteps.click();
    for (const step of steps) await expect(step).toBeHidden();
  });
}

for (const width of [390, 1280]) {
  test(`shows Xiaowei value, requirements and CTA before scrolling at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}/xiaowei`);
    await mounted;

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveText("小薇：在微信交代任务，不用安装或部署");
    await expect(heading).toBeInViewport();
    const lede = page.locator(".seopage-lede");
    await expect(lede).toContainText("运营方开放后可用，以插件页状态为准");

    const primary = page.locator('.seopage-actions a[href="/app/plugins"]');
    await expect(primary).toContainText("配置小薇 / 查看开放状态");
    await expect(primary).toBeInViewport();
    await expect(page.locator('.seopage-actions a[href="/docs/cloud-agent"]')).toBeVisible();

    const highlights = page.locator(".seopage-highlights li");
    await expect(highlights).toHaveCount(3);
    for (const item of await highlights.all()) {
      await expect(item).toBeVisible();
      await expect(item).toBeInViewport();
    }

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    const image = page.locator('.seopage-prose img[src="/images/plugins/xiaowei.webp"]');
    await image.scrollIntoViewIfNeeded();
    await expect(image).toBeVisible();
    const [headingBox, imageBox] = await Promise.all([heading.boundingBox(), image.boundingBox()]);
    expect(imageBox!.y).toBeGreaterThan(headingBox!.y + headingBox!.height);
  });
}

test("points Xiaowei marketing entries at the landing page", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/`);
  await mounted;
  const planLinks = page.locator('.landing-pricing .plan-features a[href="/xiaowei"]');
  expect(await planLinks.count()).toBeGreaterThan(0);
  await expect(planLinks.first()).toBeVisible();
  await expect(page.locator('.landing-faq a[href="/xiaowei"]')).toHaveCount(1);

  const pricingMounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/pricing`);
  await pricingMounted;
  await expect(page.locator('.pricing-faq-guide[href="/xiaowei"]')).toHaveCount(1);

  const englishMounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/en`);
  await englishMounted;
  await expect(
    page.locator('.landing-pricing .plan-features a[href="/en/docs/cloud-agent"]').first(),
  ).toBeVisible();
});

test("keeps signed-in account controls English on both marketing pages", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.route("**/api/auth/get-session*", (route) => route.fulfill({ json: englishBuyer }));
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({ json: { plan: "free", planUntil: 0, wallet: { balance: 100 } } }),
  );
  for (const [path, freeCard] of [
    ["/en", ".landing-pricing .plan-free"],
    ["/en/pricing", ".plan-free"],
  ]) {
    await page.goto(`${origin}${path}`);
    await expect(page.locator(freeCard).getByRole("link", { name: "Open workspace" }))
      .toHaveAttribute("href", "/en/app");
    await expect(page.getByRole("navigation", { name: "Language", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "User menu", exact: true }).click();
    const menu = page.getByRole("dialog", { name: "Account menu", exact: true });
    await expect(menu.getByRole("link", { name: "Open workspace" })).toHaveAttribute("href", "/en/app");
    await expect(menu.getByRole("link", { name: "Upgrade membership" }))
      .toHaveAttribute("href", "/app/billing");
    await expect(menu.getByRole("button", { name: "Log out" })).toBeVisible();
    await expect(menu).not.toContainText(/\p{Script=Han}/u);
  }
});

async function proBuyerWithoutChannels(page: Page) {
  const snapshot = await createFakeApi()<Snapshot>("/dashboard");
  snapshot.plan = "pro";
  snapshot.channels = [];
  snapshot.assistants = [
    {
      ...snapshot.assistants[0],
      id: BUILTIN_CHAT_ID,
      channelId: BUILTIN_CHANNEL_ID,
      name: "DeepSeek Flash",
      channelName: "微伴内置",
      model: "deepseek-flash",
    },
  ];
  snapshot.defaultModelId = BUILTIN_CHAT_ID;
  snapshot.imageShortcut = "画图";
  snapshot.currentSession = null;
  snapshot.connections = [];
  snapshot.plugins = [];
  snapshot.connection = { status: "disconnected" };
  Object.assign(snapshot.wallet, {
    subscription: 50000,
    balance: 50500,
    freeRemaining: 500,
    daily: 0,
    dailyGrant: 0,
  });
  await page.route("**/api/auth/get-session*", (route) => route.fulfill({ json: englishBuyer }));
  await page.route("**/api/dashboard", (route) => route.fulfill({ json: snapshot }));
  return snapshot;
}

for (const [prefix, optional] of [
  ["", "添加自备渠道（可选）"],
  ["/en", "Add your own provider (optional)"],
  ["/es", "Añadir proveedor propio (opcional)"],
  ["/pt", "Adicionar provedor próprio (opcional)"],
  ["/ko", "내 제공업체 추가(선택 사항)"],
] as const) {
  test(`Pro works without provider setup across ${prefix || "zh"}/app on mobile`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const snapshot = await proBuyerWithoutChannels(page);
    // The WeChat alias is an actual command, even on a non-Chinese page.
    snapshot.imageShortcut = "微伴画图";
    const app = `${origin}${prefix}/app`;
    const checkCopy = async (selector: string) => {
      const text = await page.locator(selector).allInnerTexts();
      expect(text.length).toBeGreaterThan(0);
      if (prefix) expect(text.join(" ").replaceAll("@微伴画图", "")).not.toMatch(/\p{Script=Han}/u);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    };
    await page.goto(app);
    await expect(page.locator(".welcome-banner")).toContainText("@微伴画图");
    await expect(page.locator('.dashboard a[href*="channels?new"]')).toHaveCount(0);
    await checkCopy(".dashboard-actions, .welcome-banner, .compact-assistant.builtin");
    await page.locator(".compact-assistant.builtin").click();
    await expect(page).toHaveURL(app + "/channels");
    const card = page.locator(".builtin-channel");
    await expect(card).toContainText("DeepSeek Flash");
    await expect(card).toContainText("@微伴画图");
    await expect(page.locator(".page-head .button, .empty")).toHaveCount(0);
    await expect(page.getByRole("button", { name: optional })).toBeVisible();
    await checkCopy(".builtin-channel, .page-head");
    await page.screenshot({ path: testInfo.outputPath("channels.png"), fullPage: true, animations: "disabled" });
    await card.getByRole("link").click();
    await expect(page).toHaveURL(app + "/wechat");
    await expect(page.locator(".wechat-link-limit-note").first()).toContainText("@微伴画图");
    await checkCopy(".wechat-link-limit-note, .guide-step, .binding-details");
    await page.goto(app + "/plugins");
    const image = page.locator(".plugin-entry").filter({ hasText: "@微伴画图" });
    await expect(image.locator(".plugin-status.configured")).toBeVisible();
    await expect(image.locator(".plugin-entry-tags")).toContainText("200");
    await expect(image.getByRole("link")).toHaveAttribute("href", prefix + "/app/wechat");
    await checkCopy(".plugin-entry:has-text('@微伴画图')");
  });
}

test("upgrading preserves an existing chat until the owner switches the selected link", async ({ page }) => {
  const snapshot = await proBuyerWithoutChannels(page);
  const own = await createFakeApi()<Snapshot>("/dashboard");
  snapshot.channels = own.channels;
  snapshot.assistants.push(...own.assistants);
  snapshot.currentSession = own.currentSession;
  snapshot.defaultModelId = own.currentSession!.assistantId;
  snapshot.connections = own.connections;
  snapshot.connection = { status: "connected" };
  const switches: string[] = [];
  await page.route(`**/api/models/${BUILTIN_CHAT_ID}/activate`, (route) => {
    switches.push(route.request().postDataJSON().connectionId);
    snapshot.defaultModelId = BUILTIN_CHAT_ID;
    snapshot.currentSession = {
      ...snapshot.currentSession!,
      channelId: BUILTIN_CHANNEL_ID,
      channelName: "微伴内置",
      assistantId: BUILTIN_CHAT_ID,
      assistantName: "DeepSeek Flash",
    };
    return route.fulfill({ json: {} });
  });
  await page.goto(`${origin}/en/app/channels`);
  const card = page.locator(".builtin-channel");
  await expect(card).toContainText("/wx channels");
  expect(switches).toEqual([]);
  await card.getByRole("button", { name: "Switch to built-in chat" }).click();
  await expect(card).toContainText("Active model");
  expect(switches).toEqual([snapshot.selectedConnectionId]);
  await card.getByRole("link").click();
  await expect(page.locator(".binding-details")).toContainText("Wechatai built-in");
  await expect(page.locator(".wechat-link-limit-note").first()).toContainText("Open WeChat");
});

test("takes a paid Pro buyer with no channels from checkout to the WeChat QR code", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = await proBuyerWithoutChannels(page);
  await page.route("**/api/billing/checkout-status?*", (route) =>
    route.fulfill({ json: { status: "paid", kind: "pro", credits: 0 } }),
  );
  await page.route("**/api/wechat/bind", (route) => {
    snapshot.connection = { status: "waiting", qrUrl: "https://wechat.example.test/qr" };
    return route.fulfill({ json: snapshot });
  });
  await page.goto(`${origin}/app/billing?checkout=success&offer=pro_monthly&session_id=cs_pro`);
  const notice = page.locator(".billing-notice.success");
  await expect(notice).toContainText("Pro 已生效");
  await notice.getByRole("link").click();
  await expect(page).toHaveURL(`${origin}/app/wechat`);
  await expect(page.getByText("普通模型聊天尚未就绪")).toHaveCount(0);
  await expect(page.locator(".wechat-link-limit-note").first()).toContainText("无需配置 AI 渠道");
  await page.getByRole("button", { name: "获取二维码", exact: true }).click();
  await expect(page.getByText("使用微信 ClawBot 的「扫一扫」", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("shows the Pro setup benefit and annual savings on the pricing page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/pricing`);
  await expect(page.locator(".pricing-intro")).toHaveText(
    "开通 Pro，用微信扫码就能聊天、生图。无需 API Key，用量自动换算成 credits。",
  );
  await expect(page.locator(".pricing-intro-points li")).toHaveCount(4);
  await expect(page.locator(".plan-plus .plan-note")).toContainText("省 ¥30.8");
  await expect(page.locator(".plan-pro .plan-description strong")).toHaveText("无需配置 AI 渠道，即开即用");
  await expect(page.locator(".plan-pro .plan-badge")).toContainText("免 API Key");
  const plans = await page.locator(".plans").boundingBox();
  const faq = await page.locator(".pricing-faq").boundingBox();
  expect(plans && faq).toBeTruthy();
  expect(Math.abs(plans!.x - faq!.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(plans!.width - faq!.width)).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator(".pricing-intro-points li")).toHaveCount(4);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
});

test("opens registration in English from the desktop pricing header", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/en/pricing`);
  await mounted;
  await page.locator(".site-header-account").getByRole("link", { name: "Start for free" }).click();
  await expect(page.locator('.auth-form p[lang="en"]')).toContainText("Free 500 credits total");
  await expect(page).toHaveURL(`${origin}/register?returnTo=%2Fen%2Fapp`);
});

test("serves the English homepage and pricing page without Chinese page copy", async ({
  page,
}) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/en`);
  await mounted;

  await expect(page.locator("h1")).toContainText("Bring your AI");
  await expect(page.locator("h1")).toContainText("into WeChat");
  await expect(page.locator('.site-header-nav a[href="/en/pricing"]')).toHaveText("Pricing");
  await expect(page.locator('.site-header-nav a[href="/en/docs"]')).toHaveText("Docs");
  await expect(
    page
      .locator('.landing-pricing .plan-plus a[href="/en/pricing?interval=year#plan-year"]')
      .first(),
  ).toBeVisible();
  const faq = page.locator(".landing-faq details").first();
  await faq.locator("summary").click();
  await expect(faq).toHaveAttribute("open", "");
  await expect(faq).toContainText("Do I need my own API key?");
  expect(withoutSwitcherLabels(await page.locator("body").innerText())).not.toMatch(
    /\p{Script=Han}/u,
  );

  await page.goto(`${origin}/en/pricing`);
  await expect(page.locator("h1")).toHaveText(englishPricingHeading);
  await expect(page.locator(".plan h3")).toHaveText(["Free", "Plus", "Pro"]);
  await expect(page.locator(".plan-plus .plan-price-unit")).toHaveText("/ year");
  await expect(page.locator('.seopage-related a[href="/en/wechat-muse"]')).toContainText(
    "Muse managed assistant for WeChat",
  );
  const estimate = page.locator(".pricing-estimate");
  await estimate.locator("summary").click();
  await expect(estimate).toHaveAttribute("open", "");
  await expect(estimate.locator(".cost-results")).toContainText("credits");
  expect(withoutSwitcherLabels(await page.locator("body").innerText())).not.toMatch(
    /\p{Script=Han}/u,
  );
  const readableAttributes = await page.evaluate(() =>
    [...document.querySelectorAll("[alt], [aria-label], [title], [placeholder]")]
      .flatMap((element) =>
        ["alt", "aria-label", "title", "placeholder"].map(
          (name) => element.getAttribute(name) ?? "",
        ),
      )
      .join(" "),
  );
  expect(readableAttributes).not.toMatch(/\p{Script=Han}/u);
});

for (const [path, card, note, register] of [
  ["/ja", ".plan-free", ".plan-note", "/register?returnTo=%2Fja%2Fapp"],
  ["/ja/pricing", ".plan-free", ".plan-note", "/register?returnTo=%2Fja%2Fapp"],
]) {
  test(`describes the free plan without promising no registration on ${path}`, async ({ page }) => {
    await page.goto(`${origin}${path}`);
    const free = page.locator(card);
    await expect(free.locator(note)).toHaveText("有料プランへの加入は不要です");
    await expect(free.getByRole("link", { name: "無料で始める" })).toHaveAttribute("href", register);
  });
}

test("serves the Japanese homepage and pricing page without Chinese page copy", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/ja`);
  await mounted;

  await expect(page.locator("h1")).toHaveText("あなたの AI を、WeChat へ");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
  await expect(page.locator('.site-header-nav a[href="/ja/pricing"]')).toHaveText("料金");
  await expect(page.locator('.site-header-nav a[href="/en/docs"]')).toHaveText("ドキュメント");
  await expect(page.locator('.landing-footer a[href="/ja/pricing"]').first()).toHaveText(
    "料金と無料クレジット",
  );
  await expect(page.locator(".landing-pricing .plan-pro .plan-price-unit").first()).toHaveText(
    "/ 年（人民元）",
  );
  await expect(
    page
      .locator('.landing-pricing .plan-plus a[href="/ja/pricing?interval=year#plan-year"]')
      .first(),
  ).toBeVisible();
  await expect(page.locator(".hero-connections img")).toHaveAttribute(
    "src",
    "/images/landing/ai-wechat-connections-en.webp",
  );
  const faq = page.locator(".landing-faq details").first();
  await faq.locator("summary").click();
  await expect(faq).toHaveAttribute("open", "");
  await expect(faq).toContainText("自分で API キーを用意する必要がありますか？");
  expect(withoutSwitcherLabels(await page.locator("body").innerText())).not.toMatch(
    CHINESE_RESIDUE,
  );

  const languageMenu = await openLanguageMenu(page, "ja-JP", "日本語");
  await expect(
    languageMenu.getByRole("menuitem", { name: "English", exact: true }),
  ).toHaveAttribute("href", "/en");
  await expect(
    languageMenu.getByRole("menuitem", { name: "中文", exact: true }),
  ).toHaveAttribute("href", "/");

  await page.goto(`${origin}/ja/pricing`);
  await expect(page.locator("h1")).toHaveText("無料で始めて、必要に応じて Plus または Pro へ");
  await expect(page.locator(".plan h3")).toHaveText(["無料プラン", "Plus", "Pro"]);
  await page.locator(".billing-interval").getByRole("button", { name: "月払い" }).click();
  await expect(page.locator(".plan-plus .plan-price-unit")).toHaveText("/ 月（人民元）");
  await expect(page.locator(".plan-plus .plan-note")).toHaveText(
    "1 か月分を 1 回払いで購入。必要なときに更新できます。",
  );
  const estimate = page.locator(".pricing-estimate");
  await estimate.locator("summary").click();
  await expect(estimate).toHaveAttribute("open", "");
  await expect(estimate.locator(".cost-results")).toContainText("クレジット");
  await expect(page.locator('.pricing-breadcrumb a[href="/ja"]')).toHaveText("ホーム");
  await expect(page.locator('.seopage-related a[href="/en/wechat-muse"]')).toContainText(
    "Muse マネージドアシスタント",
  );
  expect(withoutSwitcherLabels(await page.locator("body").innerText())).not.toMatch(
    CHINESE_RESIDUE,
  );
});

test("shows each Japanese homepage plan allowance once on desktop and mobile", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/ja`);
  await mounted;

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const selector = width === 390 ? ".plan-highlights > div" : ".plan-features li";
    const allowances = page.locator(`.landing-pricing .plan ${selector}:visible`).filter({hasText:/WeChat 接続|プラグイン設定/});
    await expect(allowances).toHaveText([/WeChat 接続\s*1$/, /プラグイン設定\s*1$/, /WeChat 接続\s*10$/, /プラグイン設定\s*無制限/, /WeChat 接続\s*10$/, /プラグイン設定\s*無制限/]);
  }
});

test("opens a Japanese account menu for signed-in pricing visitors", async ({ page }) => {
  await page.route("**/api/auth/get-session*", (route) => route.fulfill({ json: englishBuyer }));
  await page.route("**/api/admin/access", (route) => route.fulfill({ json: { isAdmin: true } }));
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({
      json: { plan: "plus", planUntil: Date.UTC(2026, 11, 1), wallet: { balance: 100 } },
    }),
  );
  await page.goto(`${origin}/ja/pricing`);
  const trigger = page.getByRole("button", { name: "ユーザーメニュー", exact: true });
  await expect(trigger).toBeVisible();
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "アカウントメニュー", exact: true });
  await expect(menu.getByRole("link", { name: "ワークスペースを開く" })).toHaveAttribute(
    "href",
    "/ja/app",
  );
  await expect(menu.getByRole("link", { name: "クレジット残高" })).toHaveAttribute(
    "href",
    "/ja/app/credits",
  );
  await expect(menu).toContainText("Plus 会員");
  await expect(menu).toContainText("有効期限： 2026/12/01 08:00（北京時間）");
  await expect(menu.getByRole("link", { name: "会員期間を更新" })).toHaveAttribute(
    "href",
    "/ja/app/billing",
  );
  await expect(menu.getByRole("link", { name: "管理コンソール" })).toHaveAttribute(
    "href",
    "/ja/app/admin",
  );
  await expect(menu.getByRole("button", { name: "ログアウト" })).toBeVisible();
});

test("formats the Spanish account balance with the page language and existing precision", async ({
  page,
}) => {
  await page.route("**/api/auth/get-session*", (route) => route.fulfill({ json: englishBuyer }));
  let balance = 12.345;
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({ json: { plan: "free", planUntil: 0, wallet: { balance } } }),
  );
  await page.goto(`${origin}/es/pricing#estimate`);
  const trigger = page.getByRole("button", { name: "Menú de usuario", exact: true });
  await trigger.click();
  const balanceLink = page
    .getByRole("dialog", { name: "Menú de la cuenta", exact: true })
    .getByRole("link", { name: /Saldo de créditos/ });
  await expect(balanceLink.getByText("12,345", { exact: true })).toBeVisible();

  await trigger.press("Escape");
  balance = 12345.678;
  await trigger.click();
  await expect(balanceLink.getByText("12.346", { exact: true })).toBeVisible();
});

test("serves the Japanese landing pages with localized chrome and English guide fallbacks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto(`${origin}/ja/wechat-deepseek`);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja-JP");
  await expect(page.locator("h1")).toHaveText("WeChat で DeepSeek を使いたい方は、ここから");
  await expect(page.locator(".seopage-skip")).toHaveText("本文へスキップ");
  await expect(page.locator('.seopage-breadcrumb a[href="/ja"]')).toHaveText("ホーム");
  await expect(page.locator(".seopage-faq h2")).toHaveText("よくある質問");
  await expect(page.locator(".seopage-related a[href='/ja/wechat-claude']")).toContainText(
    "WeChat で Claude を使う",
  );
  expect(withoutSwitcherLabels(await page.locator("body").innerText())).not.toMatch(
    CHINESE_RESIDUE,
  );

  // The unpublished Japanese tutorial falls back to the English page, never Chinese.
  await page.locator('.seopage-hero a[href="/en/docs/deepseek-in-wechat"]').first().click();
  await expect(page).toHaveURL(`${origin}/en/docs/deepseek-in-wechat`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  // The prerendered trigger does nothing until the app mounts; wait for that
  // before opening the menu, here and after the full reload to English.
  const japaneseMounted = appMounted(page, `${origin}/ja/wechat-bot`);
  await page.goto(`${origin}/ja/wechat-bot`);
  await japaneseMounted;
  await expect(page.locator("h1")).toHaveText("WeChat ボットの作り方：まず経路を選ぶ");
  const jaMenu = await openLanguageMenu(page, "ja-JP", "日本語");
  await expect(jaMenu.getByRole("menuitem", { name: "Español", exact: true })).toHaveCount(0);
  await expect(jaMenu.getByRole("menuitem", { name: "Português", exact: true })).toHaveCount(0);
  await expect(jaMenu.getByRole("menuitem", { name: "한국어", exact: true })).toHaveAttribute(
    "href",
    "/ko/wechat-bot",
  );
  await expect(jaMenu.getByRole("menuitem", { name: "中文", exact: true })).toHaveAttribute(
    "href",
    "/wechat-bot",
  );
  const englishPath = "/en/wechat-bot";
  const destination = page.waitForResponse(`${origin}${englishPath}`);
  const englishMounted = appMounted(page, `${origin}${englishPath}`);
  await selectLanguage(jaMenu, { name: "English", href: englishPath, hreflang: "en" });
  expect((await destination).status()).toBe(200);
  await englishMounted;
  await expect(page).toHaveURL(`${origin}${englishPath}`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "How to build a WeChat bot: choose the right route first",
      exact: true,
    }),
  ).toBeVisible();
  const enMenu = await openLanguageMenu(page, "en", "English");
  await expect(enMenu.getByRole("menuitem", { name: "日本語", exact: true })).toHaveAttribute(
    "href",
    "/ja/wechat-bot",
  );
});

test("keeps the pricing query and fragment when the Japanese homepage links to a plan", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto(`${origin}/ja`);
  await page
    .locator('.landing-pricing .plan-plus a[href="/ja/pricing?interval=year#plan-year"]')
    .first()
    .click();
  await expect(page).toHaveURL(`${origin}/ja/pricing?interval=year#plan-year`);
  await expect(page.locator("#plan-year")).toHaveAttribute("aria-current", "true");
  await expect(page.locator("#plan-year h3")).toBeInViewport();
  await expect(page.locator("#plan-year .plan-price-unit")).toHaveText("/ 年（人民元）");
  await expect(page.locator("#plan-year .plan-cta")).toHaveAttribute(
    "href",
    `/register?returnTo=${encodeURIComponent("/ja/pricing?interval=year#plan-year")}`,
  );

  await page.goto(`${origin}/ja/pricing?interval=month#plan-month`);
  await expect(page.locator("#plan-month h3")).toBeInViewport();
  await expect(page.locator("#plan-month .plan-price-unit")).toHaveText("/ 月（人民元）");
});

test("uses the English guide fallback from the Japanese homepage", async ({ page }) => {
  await page.goto(`${origin}/ja`);
  await page.locator(".steps-heading").getByRole("link", { name: "はじめかたガイドを読む" }).click();
  await expect(page).toHaveURL(`${origin}/en/docs/getting-started`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("keeps the signed-in Korean pricing account menu in Korean", async ({ page }) => {
  await page.route("**/api/auth/get-session*", (route) => route.fulfill({ json: englishBuyer }));
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({ json: { plan: "plus", planUntil: Date.UTC(2030, 0, 1), wallet: { balance: 100 } } }),
  );
  await page.goto(`${origin}/ko/pricing`);
  await page.getByRole("button", { name: "사용자 메뉴", exact: true }).click();
  const menu = page.getByRole("dialog", { name: "계정 메뉴", exact: true });
  await expect(menu.getByRole("link", { name: "워크스페이스 열기" }))
    .toHaveAttribute("href", "/ko/app");
  await expect(menu.getByRole("link", { name: "멤버십 갱신" }))
    .toHaveAttribute("href", "/ko/app/billing");
  await expect(menu.getByRole("button", { name: "로그아웃" })).toBeVisible();
  await expect(menu).not.toContainText(/\p{Script=Han}/u);
});

test("serves the Korean homepage and pricing page without Chinese page copy", async ({ page }) => {
  const mounted = page.waitForRequest("**/api/auth/get-session");
  await page.goto(`${origin}/ko`);
  await mounted;

  await expect(page.locator("h1")).toContainText("당신의 AI를");
  await expect(page.locator("h1")).toContainText("위챗으로");
  await expect(page.locator('.site-header-nav a[href="/ko/pricing"]')).toHaveText("가격");
  await expect(page.locator('.site-header-nav a[href="/en/docs"]')).toHaveText("문서");
  await expect(
    page.locator('.landing-pricing .plan-plus a[href="/ko/pricing?interval=year#plan-year"]').first(),
  ).toBeVisible();
  const faq = page.locator(".landing-faq details").first();
  await faq.locator("summary").click();
  await expect(faq).toHaveAttribute("open", "");
  await expect(faq).toContainText("모델 API 키를 직접 준비해야 하나요?");
  expect(await page.locator("body").innerText()).not.toMatch(/\p{Script=Han}/u);

  const pricingUrl = `${origin}/pricing`;
  const pricingMounted = appMounted(page, pricingUrl);
  await page.goto(pricingUrl);
  await pricingMounted;
  const zhMenu = await openLanguageMenu(page, "zh-CN", "中文");
  const target = "/ko/pricing";
  const destinationMounted = appMounted(page, origin + target);
  await selectLanguage(zhMenu, { name: "한국어", href: target, hreflang: "ko-KR" });
  await destinationMounted;
  await expect(page).toHaveURL(origin + target);
  await expect(page.locator("html")).toHaveAttribute("lang", "ko-KR");
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "ko_KR");
  await expect(page.locator("h1")).toHaveText(
    "무료로 시작하고 Plus 또는 Pro로 업그레이드하세요",
  );
  await expect(page.locator(".plan h3")).toHaveText(["무료", "Plus", "Pro"]);
  await expect(page.locator(".plan-plus .plan-price-unit")).toHaveText("/ 년");
  const estimate = page.locator(".pricing-estimate");
  await estimate.locator("summary").click();
  await expect(estimate).toHaveAttribute("open", "");
  await expect(estimate.locator(".cost-results")).toContainText("크레딧");
  expect(await page.locator("body").innerText()).not.toMatch(/\p{Script=Han}/u);
  const readableAttributes = await page.evaluate(() =>
    [...document.querySelectorAll("[alt], [aria-label], [title], [placeholder]")]
      .flatMap((element) =>
        ["alt", "aria-label", "title", "placeholder"].map(
          (name) => element.getAttribute(name) ?? "",
        ),
      )
      .join(" "),
  );
  expect(readableAttributes).not.toMatch(/\p{Script=Han}/u);

  await page.goto(`${origin}/ko/wechat-ai`);
  await expect(page.locator("h1")).toHaveText("위챗 AI: 내 대형 모델을 위챗 대화에 연결");
  await expect(page.locator(".seopage-related a").first()).toHaveAttribute(
    "href",
    "/ko/wechat-deepseek",
  );
  const landingFaq = page.locator("#faq details").first();
  await landingFaq.locator("summary").click();
  await expect(landingFaq).toHaveAttribute("open", "");
  await expect(landingFaq).toContainText("위챗 AI는 위챗 공식 기능인가요?");
  expect(await page.locator("body").innerText()).not.toMatch(/\p{Script=Han}/u);
});

test("opens the registered English getting-started guide from the homepage", async ({ page }) => {
  await page.goto(`${origin}/en`);
  await page.getByRole("link", { name: "Read the getting-started guide", exact: true }).click();
  await expect(page).toHaveURL(`${origin}/en/docs/getting-started`);
  await expect(page.locator("h1")).toHaveText(
    "WeChat AI guide: configure a model and connect by QR code",
  );
});

test("preserves the getting-started section when opening the English guide", async ({ page }) => {
  await page.goto(`${origin}/en`);
  await page.getByRole("link", { name: "ClawBot entry", exact: true }).click();
  await expect(page).toHaveURL(`${origin}/en/docs/getting-started#clawbot-entry`);
  await expect(page.locator("#clawbot-entry")).toBeVisible();
});

for (const [surface, toggle] of [
  ["FAQ", "How do credits work? Do daily credits roll over?"],
  ["estimator", "Estimate my daily usage"],
]) {
  test(`opens the registered English billing guide from the pricing ${surface}`, async ({ page }) => {
    await page.goto(`${origin}/en/pricing`);
    await page.getByText(toggle, { exact: true }).click();
    await page.getByRole("link", { name: "See full billing rules", exact: true }).click();
    await expect(page).toHaveURL(`${origin}/en/docs/credits`);
    await expect(page.locator("h1")).toHaveText(
      "Wechatai membership and credits: allowance, billing and referral rewards",
    );
  });
}

test("labels the Xiaowei mention with the configured shortcut placeholder", async ({ page }) => {
  await page.goto(`${origin}/en`);
  const example = page.locator(".use-case-cloud .scene-task-prompt");
  await expect(example).toBeVisible();
  await expect(example).toContainText("@<shortcut> convert this Markdown to Word");
  await expect(page.locator(".use-case-cloud .use-case-copy")).toContainText(
    "replace <shortcut> with your configured WeChat shortcut.",
  );
  await expect(page.locator(".scene-task-examples")).toContainText(
    "Meeting notes to conclusions and action items",
  );
});

test("keeps the enlarged homepage scenes and privacy icons readable without overflow", async ({
  page,
}) => {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const mounted = appMounted(page, `${origin}/`);
    await page.goto(`${origin}/`);
    await mounted;

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      `homepage overflows horizontally at ${width}px`,
    ).toBe(true);

    const scene = page.locator(".use-case-scene").first();
    const bodyFontSize = await page.evaluate(() => getComputedStyle(document.body).fontSize);
    await expect(scene, `scene text uses the base size at ${width}px`).toHaveCSS(
      "font-size",
      bodyFontSize,
    );

    const agentNames = page.locator(".scene-agent-names");
    expect(
      await agentNames.evaluate(
        (element) => getComputedStyle(element).gridTemplateColumns.split(" ").length,
      ),
      `agent names keep three columns at ${width}px`,
    ).toBe(3);
    for (const link of await agentNames.locator("a").all()) {
      await expect(link).toHaveCSS("text-align", "center");
      expect(
        await link.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
        `an agent name is wider than its cell at ${width}px`,
      ).toBe(true);
    }

    const privacyIcons = page.locator(
      ".landing-privacy-item > svg, .landing-open-source-copy > svg",
    );
    await expect(privacyIcons).toHaveCount(4);
    for (const icon of await privacyIcons.all()) {
      await expect(icon).toHaveCSS("width", "44px");
      await expect(icon).toHaveCSS("height", "44px");
      await expect(icon).toHaveCSS("border-radius", "12px");
    }

    const [copyBox, repositoryBox] = await Promise.all(
      [".landing-open-source-copy", ".landing-repository"].map((selector) =>
        page.locator(selector).boundingBox(),
      ),
    );
    expect(
      copyBox!.x < repositoryBox!.x + repositoryBox!.width &&
        repositoryBox!.x < copyBox!.x + copyBox!.width &&
        copyBox!.y < repositoryBox!.y + repositoryBox!.height &&
        repositoryBox!.y < copyBox!.y + copyBox!.height,
      `open-source copy overlaps the repository button at ${width}px`,
    ).toBe(false);
  }
});

test("keeps the English homepage within a 390px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const mounted = appMounted(page, `${origin}/en`);
  await page.goto(`${origin}/en`);
  await mounted;

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await expect(page.locator(".landing-privacy")).toBeVisible();
  for (const item of await page.locator(".landing-privacy-item").all()) {
    expect(await item.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
      true,
    );
  }
  await expect(page.locator(".use-case-scene").first()).toBeVisible();
});

for (const { locale, path, label, plusLabel } of [
  { locale: "zh-CN", path: origin, label: "注册用户", plusLabel: "Plus 在会人数" },
  { locale: "en", path: `${origin}/en`, label: "Registered users", plusLabel: "Active Plus members" },
]) {
  test(`shows the anonymous account counts inside the homepage first screen (${locale})`, async ({
    page,
  }) => {
    const requests: { authorization?: string; cookie?: string; pathname: string }[] = [];
    let overviewRequested = false;
    await page.route("**/api/public/account-counts", async (route) => {
      const request = route.request();
      const headers = request.headers();
      requests.push({
        authorization: headers.authorization,
        cookie: headers.cookie,
        pathname: new URL(request.url()).pathname,
      });
      await route.fulfill({ json: { users: 1_234, plus: null } });
    });
    await page.route("**/api/metrics/overview", async (route) => {
      overviewRequested = true;
      await route.fulfill({ status: 401, json: { error: "unauthorized" } });
    });

    const number = new Intl.NumberFormat(locale === "en" ? "en-US" : "zh-CN");
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
    ]) {
      await test.step(`${viewport.width}x${viewport.height}`, async () => {
        const seen = requests.length;
        await page.setViewportSize(viewport);
        await page.goto(path);

        const counts = page.locator(".landing-hero .landing-copy .public-account-counts");
        await expect(counts).toBeVisible();
        await expect(counts).toContainText(label);
        await expect(counts).not.toContainText(plusLabel);
        await expect(counts.locator("dd")).toHaveText([number.format(1_234)]);

        const box = await counts.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);

        expect(requests).toHaveLength(seen + 1);
        expect(requests[seen]).toEqual({
          pathname: "/api/public/account-counts",
          authorization: undefined,
          cookie: undefined,
        });
        await expect(page.locator(".landing .public-account-counts")).toHaveCount(1);
      });
    }
    expect(overviewRequested).toBe(false);
  });
}

for (const { locale, path, aiPath, aiLabel, grokPath, grokLabel } of [
  {
    locale: "zh-CN",
    path: "/",
    aiPath: "/wechat-ai",
    aiLabel: "微信 AI 接入指南",
    grokPath: "/wechat-grok-bot",
    grokLabel: "接入自己的 Grok Bot",
  },
  {
    locale: "en",
    path: "/en",
    aiPath: "/en/wechat-ai",
    aiLabel: "WeChat AI setup guide",
    grokPath: "/en/wechat-grok-bot",
    grokLabel: "Connect your own Grok Bot",
  },
]) {
  test(`keeps the use-case heading in the desktop first screen (${locale})`, async ({ page }) => {
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 1440, height: 900 },
    ]) {
      await test.step(`${viewport.width}x${viewport.height}`, async () => {
        await page.setViewportSize(viewport);
        // React replaces the prerendered heading on the first animation frame.
        // Measure the mounted node so it cannot detach between visibility and layout checks.
        const mounted = appMounted(page, origin + path);
        await page.goto(origin + path);
        await mounted;

        const title = page.locator("#use-cases-title");
        await expect(title).toBeVisible();
        const box = await title.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);

        const body = page.locator(".landing-copy > p.hero-body");
        await expect(body).not.toContainText("DeepSeek");
        expect(await body.textContent()).not.toContain("Grok Bot");
        const links = page.locator(".landing-copy > p.hero-link a");
        await expect(links).toHaveCount(2);
        await expect(links.nth(0)).toHaveAttribute("href", aiPath);
        await expect(links.nth(0)).toHaveText(aiLabel);
        await expect(links.nth(1)).toHaveAttribute("href", grokPath);
        await expect(links.nth(1)).toHaveText(grokLabel);
      });
    }
  });
}

for (const { locale, path, aiPath, aiLabel, aiHeading, grokPath, grokLabel, grokHeading } of [
  {
    locale: "zh-CN",
    path: "/",
    aiPath: "/wechat-ai",
    aiLabel: "微信 AI 接入指南",
    aiHeading: "微信 AI：把你的大模型接进微信聊天",
    grokPath: "/wechat-grok-bot",
    grokLabel: "接入自己的 Grok Bot",
    grokHeading: "把自己的 Grok Bot 接入微信",
  },
  {
    locale: "en",
    path: "/en",
    aiPath: "/en/wechat-ai",
    aiLabel: "WeChat AI setup guide",
    aiHeading: "WeChat AI: bring your own model into WeChat chat",
    grokPath: "/en/wechat-grok-bot",
    grokLabel: "Connect your own Grok Bot",
    grokHeading: "Connect your own Grok Bot to WeChat",
  },
]) {
  test(`clicks the first-screen WeChat AI and Grok Bot entries on desktop and mobile (${locale})`, async ({
    page,
  }) => {
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
    ]) {
      await test.step(`${viewport.width}x${viewport.height}`, async () => {
        await page.setViewportSize(viewport);
        const mounted = appMounted(page, origin + path);
        await page.goto(origin + path);
        await mounted;

        const aiLink = page.locator(`.landing-copy > p.hero-link a[href="${aiPath}"]`);
        const grokLink = page.locator(`.landing-copy > p.hero-link a[href="${grokPath}"]`);
        await expect(aiLink).toBeVisible();
        await expect(aiLink).toHaveText(aiLabel);
        await expect(grokLink).toBeVisible();
        await expect(grokLink).toHaveText(grokLabel);
        await expect(page.locator(".landing-hero .hero-actions .button").first()).toBeVisible();
        await expect(page.locator(`.landing-footer a[href="${aiPath}"]`).first()).toBeAttached();

        const aiBox = await aiLink.boundingBox();
        const grokBox = await grokLink.boundingBox();
        expect(aiBox).not.toBeNull();
        expect(grokBox).not.toBeNull();
        for (const box of [aiBox!, grokBox!]) {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        }
        const overlapX =
          Math.min(aiBox!.x + aiBox!.width, grokBox!.x + grokBox!.width) -
          Math.max(aiBox!.x, grokBox!.x);
        const overlapY =
          Math.min(aiBox!.y + aiBox!.height, grokBox!.y + grokBox!.height) -
          Math.max(aiBox!.y, grokBox!.y);
        expect(overlapX > 0 && overlapY > 0).toBe(false);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);

        await aiLink.click();
        await expect(page).toHaveURL(origin + aiPath);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(aiHeading);

        const grokMounted = appMounted(page, origin + path);
        await page.goto(origin + path);
        await grokMounted;
        await page.locator(`.landing-copy > p.hero-link a[href="${grokPath}"]`).click();
        await expect(page).toHaveURL(origin + grokPath);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(grokHeading);
      });
    }
  });
}

for (const item of [
  {
    source: "/wechat-deepseek",
    href: "/wechat-ai",
    label: "微信 AI 接入指南",
    heading: "微信 AI：把你的大模型接进微信聊天",
    lang: "zh-CN",
  },
  {
    source: "/en/wechat-deepseek",
    href: "/en/wechat-ai",
    label: "WeChat AI setup guide",
    heading: "WeChat AI: bring your own model into WeChat chat",
    lang: "en",
  },
  {
    source: "/docs/getting-started",
    href: "/wechat-ai",
    label: "微信 AI 接入指南",
    heading: "微信 AI：把你的大模型接进微信聊天",
    lang: "zh-CN",
  },
  {
    source: "/en/docs/getting-started",
    href: "/en/wechat-ai",
    label: "WeChat AI setup guide",
    heading: "WeChat AI: bring your own model into WeChat chat",
    lang: "en",
  },
] as const) {
  test(`clicks the WeChat AI overview link from ${item.source}`, async ({ page }) => {
    const mounted = appMounted(page, origin + item.source);
    await page.goto(origin + item.source);
    await mounted;

    const link = page.locator(`main a[href="${item.href}"]`, { hasText: item.label });
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(origin + item.href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.heading);

    const response = await page.goto(origin + item.href);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", item.lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.heading);
  });
}

for (const item of [
  {
    source: "/wechat-gpt",
    href: "/wechat-ai#options",
    label: "微信 AI 的几种接入方案",
    hash: "options",
    heading: "四种接入方式与选择依据",
    lang: "zh-CN",
  },
  {
    source: "/en/wechat-gpt",
    href: "/en/wechat-ai#options",
    label: "WeChat AI connection options",
    hash: "options",
    heading: "Four access approaches and how to choose",
    lang: "en",
  },
  {
    source: "/wechat-ai-ban-risk",
    href: "/wechat-ai#options",
    label: "微信 AI 的几种接入方案对比",
    hash: "options",
    heading: "四种接入方式与选择依据",
    lang: "zh-CN",
  },
  {
    source: "/en/wechat-ai-ban-risk",
    href: "/en/wechat-ai#options",
    label: "WeChat AI options compared",
    hash: "options",
    heading: "Four access approaches and how to choose",
    lang: "en",
  },
  {
    source: "/wechat-ai-ban-risk",
    href: "/wechat-ai#privacy",
    label: "隐私说明",
    hash: "privacy",
    heading: "数据流向和隐私边界",
    lang: "zh-CN",
  },
  {
    source: "/en/wechat-ai-ban-risk",
    href: "/en/wechat-ai#privacy",
    label: "privacy note",
    hash: "privacy",
    heading: "Data flow and privacy boundaries",
    lang: "en",
  },
  {
    source: "/compare/wechatai-vs-wechat-official-ai",
    href: "/wechat-ai#options",
    label: "微信 AI 的几种接入方案",
    hash: "options",
    heading: "四种接入方式与选择依据",
    lang: "zh-CN",
  },
  {
    source: "/en/compare/wechatai-vs-wechat-official-ai",
    href: "/en/wechat-ai#options",
    label: "WeChat AI options compared",
    hash: "options",
    heading: "Four access approaches and how to choose",
    lang: "en",
  },
] as const) {
  test(`follows the existing WeChat AI body link ${item.href} from ${item.source}`, async ({
    page,
  }) => {
    const mounted = appMounted(page, origin + item.source);
    await page.goto(origin + item.source);
    await mounted;

    const link = page.locator(
      `.seopage-prose > section[id]:not(#faq) a[href="${item.href}"]`,
      { hasText: item.label },
    );
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(origin + item.href);
    await expect(page.locator(`#${item.hash} h2`)).toHaveText(item.heading);

    const response = await page.reload();
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", item.lang);
    await expect(page.locator(`#${item.hash} h2`)).toHaveText(item.heading);
  });
}

test("keeps footer and related WeChat AI entries separately clickable", async ({ page }) => {
  const mounted = appMounted(page, origin + "/");
  await page.goto(origin + "/");
  await mounted;
  await page.locator('.landing-footer a[href="/wechat-ai"]').first().click();
  await expect(page).toHaveURL(origin + "/wechat-ai");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "微信 AI：把你的大模型接进微信聊天",
  );

  const compareMounted = appMounted(page, origin + "/compare/wechatai-vs-wechat-official-ai");
  await page.goto(origin + "/compare/wechatai-vs-wechat-official-ai");
  await compareMounted;
  await page.locator('.seopage-related a[href="/wechat-ai"]').click();
  await expect(page).toHaveURL(origin + "/wechat-ai");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "微信 AI：把你的大模型接进微信聊天",
  );
});

test("keeps the mobile homepage CTA and counts in the first screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const mounted = appMounted(page, origin + "/");
  await page.goto(origin);
  await mounted;

  const cta = page.locator(".landing-hero .hero-actions .button").first();
  await expect(cta).toBeVisible();
  const ctaBox = await cta.boundingBox();
  expect(ctaBox).not.toBeNull();
  expect(ctaBox!.y).toBeGreaterThanOrEqual(0);
  expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(844);

  const counts = page.locator(".landing-hero .landing-copy .public-account-counts");
  await expect(counts).toBeVisible();
  const countsBox = await counts.boundingBox();
  expect(countsBox).not.toBeNull();
  expect(countsBox!.y + countsBox!.height).toBeLessThanOrEqual(844);
});

test("shows the Active Plus count when the public API returns one", async ({ page }) => {
  await page.route("**/api/public/account-counts", (route) =>
    route.fulfill({ json: { users: 1_234, plus: 7 } }),
  );

  await page.goto(origin);
  const counts = page.locator(".landing-hero .landing-copy .public-account-counts");
  await expect(counts.locator("dd")).toHaveText(["1,234", "7"]);
  await expect(counts).toContainText("Plus 在会人数");
});

test("keeps the pricing page account counts unchanged", async ({ page }) => {
  await page.route("**/api/public/account-counts", (route) =>
    route.fulfill({ json: { users: 1_234, plus: 7 } }),
  );

  await page.goto(`${origin}/pricing`);
  const pricingCounts = page.locator(".pricing-page .public-account-counts");
  await expect(pricingCounts).toBeVisible();
  await expect(pricingCounts.locator("dd")).toHaveText(["1,234", "7"]);
});

test("hides the homepage counts without moving the layout when the public API fails", async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));
  let release = () => {};
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const failed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/public/account-counts" &&
      response.status() === 503,
  );
  await page.route("**/api/public/account-counts", async (route) => {
    await blocked;
    await route.fulfill({ status: 503, json: { error: "unavailable" } });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  const mounted = appMounted(page, `${origin}/en`);
  await page.goto(`${origin}/en`);
  await mounted;

  const counts = page.locator(".landing-hero .landing-copy .public-account-counts");
  await expect(counts).toHaveCount(1);
  await expect(counts).toHaveAttribute("aria-hidden", "true");
  await expect(counts.locator("dd")).toHaveCount(0);
  const useCasesBefore = await page.locator(".landing-use-cases").boundingBox();

  release();
  await failed;
  expect(await counts.textContent()).toBe("");
  const useCasesAfter = await page.locator(".landing-use-cases").boundingBox();
  expect(useCasesAfter?.y).toBe(useCasesBefore?.y);
  expect(pageErrors).toEqual([]);
});

test("does not put account numbers in the prerendered homepage", async () => {
  for (const file of ["index.html", "en.html"]) {
    const html = await readFile(new URL(file, assets), "utf8");
    expect(html).not.toContain("注册用户");
    expect(html).not.toContain("Registered users");
  }
});

for (const item of [
  {
    htmlLang: "zh-CN",
    qwen: "/wechat-qwen",
    kimi: "/wechat-kimi",
    h1: "微信接入 Kimi：从 KimiSeek 一键导入开始",
    models: "/wechat-clawbot-models",
  },
  {
    htmlLang: "en",
    qwen: "/en/wechat-qwen",
    kimi: "/en/wechat-kimi",
    h1: "Connect Kimi to WeChat: start with KimiSeek one-click import",
    models: "/en/wechat-clawbot-models",
  },
  {
    htmlLang: "ja-JP",
    qwen: "/ja/wechat-qwen",
    kimi: "/ja/wechat-kimi",
    h1: "KimiSeek で Kimi を WeChat に接続する方法",
    models: "/en/wechat-clawbot-models",
  },
  {
    htmlLang: "ko-KR",
    qwen: "/ko/wechat-qwen",
    kimi: "/ko/wechat-kimi",
    h1: "KimiSeek로 Kimi를 WeChat에 연결하는 방법",
    models: "/en/wechat-clawbot-models",
  },
  {
    htmlLang: "es",
    qwen: "/es/wechat-qwen",
    kimi: "/es/wechat-kimi",
    h1: "Conectar Kimi a WeChat mediante KimiSeek",
    models: "/en/wechat-clawbot-models",
  },
  {
    htmlLang: "pt-BR",
    qwen: "/pt/wechat-qwen",
    kimi: "/pt/wechat-kimi",
    h1: "Como conectar o Kimi ao WeChat pelo KimiSeek",
    models: "/en/wechat-clawbot-models",
  },
]) {
  test(`follows the Qwen Kimi link, updates robots and restores them on ${item.qwen}`, async ({
    page,
  }) => {
    const mounted = page.waitForRequest("**/api/auth/get-session");
    await page.goto(`${origin}${item.qwen}`);
    await mounted;

    await page.locator(`.seopage-related a[href="${item.kimi}"]`).click();
    await expect(page).toHaveURL(`${origin}${item.kimi}`);
    await expect(page.locator("h1")).toHaveText(item.h1);
    await expect(page.locator("html")).toHaveAttribute("lang", item.htmlLang);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://wechatai.app${item.kimi}`,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, follow",
    );

    await page.locator(`.seopage-related a[href="${item.models}"]`).click();
    await expect(page).toHaveURL(`${origin}${item.models}`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://wechatai.app${item.models}`,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "index, follow, max-image-preview:large",
    );
  });
}
