import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { LanguageSwitcher } from "../src/client/language-switcher";
import { LocaleProvider } from "../src/client/locale";
import { renderPublicPage } from "../src/client/prerender";
import {
  getPageSeo,
  publishedLocalizedPaths,
  renderSeoHead,
  renderSitemap,
  SITE_URL,
} from "../src/shared/seo";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function parse(path: string) {
  const seo = getPageSeo(path);
  return new DOMParser().parseFromString(
    `<html lang="${seo.htmlLang ?? "zh-CN"}"><head>${renderSeoHead(seo)}</head><body>${renderPublicPage(path)}</body></html>`,
    "text/html",
  );
}

function graphOf(path: string) {
  const json = parse(path).querySelector('script[type="application/ld+json"]')!.textContent!;
  return JSON.parse(json)["@graph"] as Array<Record<string, unknown>>;
}

async function mountSwitcher(path: string) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <LocaleProvider>
          <LanguageSwitcher />
        </LocaleProvider>
      </MemoryRouter>,
    ),
  );
  return {
    host,
    trigger: host.querySelector<HTMLButtonElement>(".site-language-trigger")!,
    async open() {
      await act(async () =>
        host.querySelector<HTMLButtonElement>(".site-language-trigger")!.click(),
      );
    },
    async close() {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}

/** Chinese source strings that must never reach a Japanese page. */
const CHINESE_RESIDUE =
  /免费开始|价格与方案|常见问题|还有疑问|额度怎么用|会员费|微伴|页面未找到|继续了解|估算我的每日用量/;

describe("published Japanese pages", () => {
  it("renders the Japanese homepage with self-referencing metadata and the full language group", () => {
    const document = parse("/ja");
    expect(document.querySelector("h1")?.textContent).toBe("あなたの AI を、WeChat へ");
    expect(document.title).toBe("WeChat AI：DeepSeek・Claude・GPT とエージェント接続 | Wechatai");
    expect(document.documentElement.lang).toBe("ja-JP");
    expect(document.querySelector('meta[property="og:locale"]')?.getAttribute("content")).toBe(
      "ja_JP",
    );
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      `${SITE_URL}/ja`,
    );
    expect(
      [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [
        link.getAttribute("hreflang"),
        link.getAttribute("href"),
      ]),
    ).toEqual([
      ["zh-CN", `${SITE_URL}/`],
      ["en", `${SITE_URL}/en`],
      ["ja-JP", `${SITE_URL}/ja`],
      ["ko-KR", `${SITE_URL}/ko`],
      ["x-default", `${SITE_URL}/`],
    ]);
    expect(document.body.textContent).not.toMatch(CHINESE_RESIDUE);
  });

  it.each(["/ja", "/ja/pricing", "/ja/wechat-ai", "/ja/wechat-bot", "/ja/wechat-deepseek"])(
    "uses Japanese alternative text for both social image tags on %s",
    (path) => {
      const document = parse(path);
      for (const selector of ['meta[property="og:image:alt"]', 'meta[name="twitter:image:alt"]']) {
        expect(document.querySelector(selector)?.getAttribute("content")).toBe(
          "Wechatai：選んだモデルと WeChat でチャットできます。",
        );
      }
    },
  );

  it("localizes the homepage shell and falls back to English for unpublished targets", () => {
    const document = parse("/ja");
    const header = document.querySelector(".site-header-nav");
    expect(header?.querySelector('a[href="/ja"]')?.textContent).toBe("ホーム");
    expect(header?.querySelector('a[href="/ja/pricing"]')?.textContent).toBe("料金");
    expect(header?.querySelector('a[href="/en/docs"]')?.textContent).toBe("ドキュメント");
    expect(header?.querySelector('a[href="/ja#how"]')).not.toBeNull();

    const switcher = document.querySelector(".site-language");
    expect(switcher?.getAttribute("aria-label")).toBe("言語");
    const trigger = switcher?.querySelector(".site-language-trigger");
    expect(trigger?.textContent).toContain("日本語");
    expect(trigger?.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger?.getAttribute("aria-expanded")).toBe("false");
    expect(switcher?.querySelector('[role="menu"]')).toBeNull();

    const footer = document.querySelector(".landing-footer");
    expect(footer?.querySelector('a[href="/ja/pricing"]')?.textContent).toBe(
      "料金と無料クレジット",
    );
    expect(footer?.querySelector('a[href="/en/docs"]')?.textContent).toBe(
      "ドキュメントとチュートリアル",
    );
    expect(footer?.querySelector('a[href="/en/terms"]')).not.toBeNull();
    expect(footer?.querySelector('a[href="/en/privacy"]')).not.toBeNull();
  });

  it("keeps prices in CNY and links the registered pricing routes with query and fragment", () => {
    const document = parse("/ja");
    expect(document.querySelectorAll(".landing-pricing .plan")).toHaveLength(3);
    expect(document.querySelector(".landing-pricing .plan-pro .plan-price-unit")?.textContent).toBe(
      "/ 年（人民元）",
    );
    expect(
      document.querySelector(".landing-pricing .plan-plus .plan-price strong")?.textContent,
    ).toBe("¥88");
    expect(
      document.querySelector(
        '.landing-pricing .plan-plus a[href="/ja/pricing?interval=year#plan-year"]',
      ),
    ).not.toBeNull();
    expect(document.querySelector('a[href="/ja/pricing#estimate"]')).not.toBeNull();
    expect(document.querySelector(".hero-connections img")?.getAttribute("alt")).toContain(
      "WeChat へ集まっている図",
    );
    expect(document.querySelector(".hero-connections img")?.getAttribute("src")).toBe(
      "/images/landing/ai-wechat-connections-en.webp",
    );
  });

  it("renders the Japanese FAQ from the same source as the FAQPage JSON-LD", () => {
    const document = parse("/ja");
    const list = [...document.querySelectorAll(".landing-faq details")];
    expect(list).toHaveLength(7);
    expect(list[0].querySelector("summary")?.textContent).toContain(
      "自分で API キーを用意する必要がありますか？",
    );
    const faq = graphOf("/ja").find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    expect(faq.mainEntity.map((item) => item.name)).toEqual(
      list.map((item) => item.querySelector("summary > span")?.textContent),
    );
    expect(faq.mainEntity[0].acceptedAnswer.text).toContain("モデル API キー");
  });

  it("renders Japanese pricing copy, plans, estimator and related links", () => {
    const document = parse("/ja/pricing");
    expect(document.querySelector("h1")?.textContent).toBe(
      "無料で始めて、必要に応じて Plus または Pro へ",
    );
    expect(document.title).toContain("無料プラン、Plus、Pro の料金比較");
    expect(document.documentElement.lang).toBe("ja-JP");
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      `${SITE_URL}/ja/pricing`,
    );

    expect([...document.querySelectorAll(".plan h3")].map((node) => node.textContent)).toEqual([
      "無料プラン",
      "Plus",
      "Pro",
    ]);
    expect(document.querySelector(".plan-pro .plan-price-unit")?.textContent).toBe(
      "/ 年（人民元）",
    );
    expect(document.querySelector(".plan-plus .plan-price-unit")?.textContent).toBe(
      "/ 年（人民元）",
    );
    expect(document.querySelectorAll(".pricing-faq details")).toHaveLength(8);
    expect(document.querySelector(".pricing-estimate summary")?.textContent).toContain(
      "1 日の利用量を試算する",
    );
    expect(document.querySelector(".cost-estimator h2")?.textContent).toBe(
      "まずはテキストの利用量を試算",
    );
    expect(document.querySelector(".seopage-related h2")?.textContent).toBe("さらに知る");
    expect(document.querySelector(".pricing-breadcrumb a[href]")?.textContent).toBe("ホーム");
    expect(document.querySelector(".pricing-breadcrumb a[href]")?.getAttribute("href")).toBe("/ja");
    expect(document.body.textContent).not.toMatch(CHINESE_RESIDUE);
  });

  it("keeps page-owned JSON-LD copy aligned with the visible Japanese content", () => {
    const seo = getPageSeo("/ja/pricing");
    const graph = seo.structuredData?.["@graph"] as Array<Record<string, unknown>>;
    const service = graph.find((node) => node["@type"] === "Service")!;
    expect(service.name).toBe("Wechatai 無料プラン、Plus と Pro");
    expect(service.serviceType).toBe("WeChat AI 連携サービス");
    expect(
      (service.offers as Array<Record<string, unknown>>).map((offer) => [offer.name, offer.price]),
    ).toEqual([
      ["無料プラン", 0],
      ["Plus 月額プラン", 9.9],
      ["Plus 年間プラン", 88],
      ["Pro 月額プラン", 99],
      ["Pro 年間プラン", 888],
    ]);
    const breadcrumb = graph.find((node) => node["@type"] === "BreadcrumbList") as {
      itemListElement: Array<{ name: string; item: string }>;
    };
    expect(breadcrumb.itemListElement[0]).toMatchObject({
      name: "ホーム",
      item: `${SITE_URL}/ja`,
    });
    const faq = graph.find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string }>;
    };
    expect(faq.mainEntity).toHaveLength(7);
    expect(faq.mainEntity[0].name).toBe("会員プランにモデル利用料は含まれますか？");
    expect(JSON.stringify(graph)).not.toMatch(/页面未找到|价格与方案/);

    const home = getPageSeo("/ja");
    const homeGraph = home.structuredData?.["@graph"] as Array<Record<string, unknown>>;
    expect(homeGraph).toContainEqual(
      expect.objectContaining({
        "@type": "WebPage",
        "@id": `${SITE_URL}/ja#webpage`,
        inLanguage: "ja-JP",
      }),
    );
  });

  it("publishes the Japanese Organization description in the homepage JSON-LD", () => {
    const organization = graphOf("/ja").find((node) => node["@type"] === "Organization");
    expect(organization).toMatchObject({
      "@id": `${SITE_URL}/#organization`,
      description: expect.stringContaining("WeChat ClawBot の 1 対 1 チャットにつなぐ"),
    });
  });

  it.each([
    ["/ja/wechat-ai", "WeChat AI：自分の大規模モデルを WeChat の会話へ"],
    ["/ja/wechat-bot", "WeChat ボットの作り方：まず経路を選ぶ"],
    ["/ja/wechat-deepseek", "WeChat で DeepSeek を使いたい方は、ここから"],
  ])("renders the Japanese landing page %s from the registered content", (path, h1) => {
    const document = parse(path);
    const seo = getPageSeo(path);
    expect(seo.indexable).toBe(true);
    expect(seo.canonical).toBe(`${SITE_URL}${path}`);
    expect(seo.htmlLang).toBe("ja-JP");
    expect(document.querySelector("h1")?.textContent).toBe(h1);
    expect(document.querySelector(".seopage-skip")?.textContent).toBe("本文へスキップ");
    expect(document.querySelector(".seopage-breadcrumb a[href]")?.textContent).toBe("ホーム");
    expect(document.querySelector(".seopage-breadcrumb a[href]")?.getAttribute("href")).toBe("/ja");
    expect(document.querySelector(".seopage-faq h2")?.textContent).toBe("よくある質問");
    expect(document.querySelector(".seopage-cta-title, #seopage-cta-title")?.textContent).toBe(
      "接続条件を確認して、WeChat AI の設定を始める",
    );
    expect(document.body.textContent).not.toMatch(CHINESE_RESIDUE);

    // Japanese guides fall back to the same English page, never to Chinese.
    const guide = document.querySelector('.seopage-prose a[href="/en/docs/deepseek-in-wechat"]');
    if (path === "/ja/wechat-deepseek") expect(guide).not.toBeNull();
    expect(document.querySelector('[href="/ja/docs"]')).toBeNull();

    const alternates = seo.alternates ?? [];
    expect(alternates.at(-1)).toEqual({
      hreflang: "x-default",
      href: `${SITE_URL}${path.replace("/ja", "")}`,
    });
    expect(alternates).toContainEqual({ hreflang: "ja-JP", href: `${SITE_URL}${path}` });
    const published = new Set(publishedLocalizedPaths());
    for (const alternate of alternates.slice(0, -1)) {
      const alternatePath = alternate.href.slice(SITE_URL.length) || "/";
      const localePath = alternatePath.split("/")[1];
      if (localePath === "en" || localePath === "ja") {
        expect(published.has(alternatePath), alternatePath).toBe(true);
      }
    }
  });

  it("distinguishes model numbers from provider numbers in the Japanese DeepSeek guide", () => {
    const usage = parse("/ja/wechat-deepseek").querySelector("#usage")?.textContent;
    expect(usage).toContain("/wx models で現在のプロバイダーで利用できるモデルの番号を確認");
  });

  it("limits the landing-page switcher to published languages", async () => {
    const home = await mountSwitcher("/ja");
    await home.open();
    const homeItems = [...home.host.querySelectorAll('[role="menuitem"]')];
    expect(homeItems.map((item) => item.textContent)).toEqual([
      "中文",
      "English",
      "日本語",
      "한국어",
    ]);
    expect(home.host.querySelector('a[href="/en"]')?.textContent).toBe("English");
    expect(home.host.querySelector('a[href="/en"]')?.getAttribute("hreflang")).toBe("en");
    expect(home.host.querySelector('a[href="/"]')?.textContent).toBe("中文");
    expect(home.host.querySelector('a[href="/"]')?.getAttribute("hreflang")).toBe("zh-CN");
    expect(home.host.querySelector('a[href="/ja"]')?.getAttribute("aria-current")).toBe("true");
    await home.close();

    const ai = await mountSwitcher("/ja/wechat-ai");
    await ai.open();
    expect(ai.host.querySelectorAll('[role="menuitem"]')).toHaveLength(4);
    expect(ai.host.querySelector('a[hreflang="en"]')?.textContent).toBe("English");
    expect(ai.host.querySelector('a[hreflang="en"]')?.getAttribute("href")).toBe("/en/wechat-ai");
    expect(ai.host.querySelector('a[hreflang="zh-CN"]')?.getAttribute("href")).toBe("/wechat-ai");
    expect(ai.host.querySelector('a[hreflang="ko-KR"]')?.getAttribute("href")).toBe(
      "/ko/wechat-ai",
    );
    expect(ai.host.querySelector('a[href="/ja/wechat-ai"]')?.getAttribute("aria-current")).toBe(
      "true",
    );
    await ai.close();

    const bot = await mountSwitcher("/ja/wechat-bot");
    await bot.open();
    expect(bot.host.querySelector('a[hreflang="en"]')?.getAttribute("href")).toBe("/en/wechat-bot");
    expect(bot.host.querySelector('a[hreflang="es"]')).toBeNull();
    expect(bot.host.querySelector('a[hreflang="pt-BR"]')).toBeNull();
    expect(bot.host.querySelector('a[hreflang="zh-CN"]')?.getAttribute("href")).toBe("/wechat-bot");
    await bot.close();
  });

  it.each(["/ja/wechat-bot", "/ja/wechat-deepseek"])(
    "describes one-to-one chats in Japanese on %s, including the FAQ",
    (path) => {
      const document = parse(path);
      expect(document.querySelector("table")?.textContent).toContain("1 対 1 のチャット");
      expect(document.querySelector("#faq")?.textContent).toContain("1 対 1 のチャット");
      expect(document.body.textContent).not.toContain("単聊");
    },
  );

  it("uses the Japanese WeChat settings menu in the ClawBot setup steps", () => {
    const setup = parse("/ja/wechat-bot").querySelector("#clawbot")?.textContent;
    expect(setup).toContain("自分 → 設定");
  });

  it("uses Japanese WeCom terminology in the bot page, search description and FAQ data", () => {
    const path = "/ja/wechat-bot";
    const document = parse(path);
    const term = "企業内カスタムアプリ";
    for (const selector of ["#routes table", "#wecom h2", "#wecom strong"]) {
      expect(document.querySelector(selector)?.textContent, selector).toContain(term);
    }
    const description = document.querySelector('meta[name="description"]')?.getAttribute("content");
    expect(description).toContain(term);
    expect(description).not.toContain("自建アプリ");

    const faq = Array.from(document.querySelectorAll("#faq details")).find((item) =>
      item.querySelector("summary")?.textContent?.includes("WeCom"),
    );
    const name = faq?.querySelector("summary")?.textContent;
    const text = faq?.querySelector("p")?.textContent;
    expect(name).toContain(term);
    expect(text).toContain(term);
    expect(graphOf(path).find((node) => node["@type"] === "FAQPage")?.mainEntity).toContainEqual(
      expect.objectContaining({ name, acceptedAnswer: { "@type": "Answer", text } }),
    );
    expect(document.body.textContent).not.toContain("自建アプリ");
  });

  it("keeps the Chinese content and publishes only the registered Japanese URLs", () => {
    const chineseHome = parse("/");
    expect(chineseHome.querySelector("h1")?.textContent).toContain("把你的 AI");
    expect(chineseHome.querySelector('a[href="/pricing"]')?.textContent).toBe("价格");
    const chineseAlternates = [...chineseHome.querySelectorAll('link[rel="alternate"][hreflang]')].map(
      (link) => link.getAttribute("hreflang"),
    );
    expect(chineseAlternates).toEqual(["zh-CN", "en", "ja-JP", "ko-KR", "x-default"]);

    const pricing = parse("/pricing");
    expect(pricing.querySelector("h1")?.textContent).toBe("免费开始，按需升级 Plus 或 Pro");

    const japanese = publishedLocalizedPaths().filter((path) => path.startsWith("/ja"));
    expect(japanese.sort()).toEqual([
      "/ja",
      "/ja/pricing",
      "/ja/wechat-ai",
      "/ja/wechat-bot",
      "/ja/wechat-claude",
      "/ja/wechat-deepseek",
      "/ja/wechat-glm",
      "/ja/wechat-kimi",
      "/ja/wechat-qwen",
    ]);
    const sitemap = renderSitemap();
    for (const path of japanese) {
      if (path === "/ja/wechat-kimi") {
        expect(sitemap, path).not.toContain(`<loc>${SITE_URL}${path}</loc>`);
      } else {
        expect(sitemap, path).toContain(`<loc>${SITE_URL}${path}</loc>`);
      }
    }
    expect(sitemap).not.toContain(`<loc>${SITE_URL}/wechat-kimi</loc>`);
  });

  it("publishes no other Japanese path", () => {
    for (const path of ["/ja/docs", "/ja/wechat-gpt", "/ja/terms"]) {
      expect(getPageSeo(path).indexable).toBe(false);
      expect(getPageSeo(path).canonical).toBeUndefined();
    }
    expect(renderPublicPage("/ja/docs")).toContain("这个页面没有找到。");
  });
});
