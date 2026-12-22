import { afterEach, describe, expect, it } from "vitest";
import {
  clearRegisteredTranslations,
  registerTranslations,
  type TranslationPage,
} from "../src/shared/i18n";
import {
  getPageSeo,
  pageLastModified,
  publishedLocalizedPaths,
  renderSeoHead,
  renderSitemap,
} from "../src/shared/seo";
import { SEO_PAGES } from "../src/shared/seo-pages";
import esPages from "../src/shared/i18n/es/pages";
import esWechatAi from "../src/shared/i18n/es/wechat-ai";
import esWechatBot from "../src/shared/i18n/es/wechat-bot";
import esWechatDeepseek from "../src/shared/i18n/es/wechat-deepseek";
import enPages from "../src/shared/i18n/en/pages";
import enWechatAi from "../src/shared/i18n/en/wechat-ai";
import enWechatDeepseek from "../src/shared/i18n/en/wechat-deepseek";

const esTranslations: readonly TranslationPage[] = [
  ...esPages,
  ...esWechatAi,
  ...esWechatBot,
  ...esWechatDeepseek,
];
const enTranslations: readonly TranslationPage[] = [...enPages, ...enWechatAi, ...enWechatDeepseek];

afterEach(() => clearRegisteredTranslations());

describe("Spanish translations", () => {
  it("registers exactly the five marketing pages", () => {
    expect(esTranslations.map((page) => page.path).sort()).toEqual([
      "/",
      "/pricing",
      "/wechat-ai",
      "/wechat-bot",
      "/wechat-deepseek",
    ]);
    for (const translation of esTranslations) {
      expect(translation.title, translation.path).toMatch(/\| Wechatai$/);
      expect(translation.updatedAt, translation.path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(JSON.stringify(translation), translation.path).not.toMatch(/\p{Script=Han}/u);
    }
    for (const translation of esWechatAi.concat(esWechatBot, esWechatDeepseek)) {
      expect(translation.content, translation.path).toBeDefined();
      expect(translation.content?.path, translation.path).toBe(translation.path);
    }
  });

  it("serves retired Spanish pages with a self canonical and noindex", () => {
    registerTranslations("en", enTranslations, "T9 fixture");
    registerTranslations("es", esTranslations, "T9 fixture");
    for (const path of ["/", "/pricing", "/wechat-ai", "/wechat-deepseek"]) {
      const esPath = path === "/" ? "/es" : `/es${path}`;
      const seo = getPageSeo(esPath);
      expect(seo.indexable, esPath).toBe(false);
      expect(seo.canonical, esPath).toBe(`https://wechatai.app${esPath}`);
      expect(seo.htmlLang, esPath).toBe("es");
      expect(seo.ogLocale, esPath).toBe("es_ES");
      expect(seo.alternates, esPath).toBeUndefined();
      const head = renderSeoHead(seo);
      expect(head, esPath).toContain('content="noindex, follow"');
      expect(head, esPath).toContain(`rel="canonical" href="https://wechatai.app${esPath}"`);
      expect(head, esPath).not.toContain("hreflang");
      expect(head, esPath).not.toContain('property="og:locale"');
      expect(head, esPath).not.toContain('property="og:url"');
    }
    // Retained pages keep their own group but never advertise the retired one.
    for (const path of ["/wechat-ai", "/en/wechat-ai"]) {
      const alternates = getPageSeo(path).alternates;
      expect(alternates, path).not.toContainEqual({
        hreflang: "es",
        href: "https://wechatai.app/es/wechat-ai",
      });
      expect(alternates, path).toEqual([
        { hreflang: "zh-CN", href: "https://wechatai.app/wechat-ai" },
        { hreflang: "en", href: "https://wechatai.app/en/wechat-ai" },
        { hreflang: "x-default", href: "https://wechatai.app/wechat-ai" },
      ]);
    }
  });

  it("keeps reciprocal Chinese, English, Japanese and Korean bot pages while retiring Spanish", async () => {
    // Load production discovery only here; the other cases own their registry fixtures.
    await import("../src/shared/i18n/load");
    const pages = [
      { hreflang: "zh-CN", href: "https://wechatai.app/wechat-bot" },
      { hreflang: "en", href: "https://wechatai.app/en/wechat-bot" },
      { hreflang: "ja-JP", href: "https://wechatai.app/ja/wechat-bot" },
      { hreflang: "ko-KR", href: "https://wechatai.app/ko/wechat-bot" },
    ];
    for (const { href } of pages) {
      const seo = getPageSeo(new URL(href).pathname);
      expect(seo.indexable, href).toBe(true);
      expect(seo.canonical, href).toBe(href);
      expect(seo.alternates, href).toEqual([
        ...pages,
        { hreflang: "x-default", href: pages[0].href },
      ]);
    }
    for (const href of [
      "https://wechatai.app/es/wechat-bot",
      "https://wechatai.app/pt/wechat-bot",
    ]) {
      const seo = getPageSeo(new URL(href).pathname);
      expect(seo.indexable, href).toBe(false);
      expect(seo.canonical, href).toBe(href);
      expect(seo.alternates, href).toBeUndefined();
      expect(renderSeoHead(seo), href).toContain('content="noindex, follow"');
    }
  });

  it("keeps page-owned JSON-LD and prices aligned with the Spanish page", () => {
    registerTranslations("es", esTranslations, "T9 fixture");
    const page = esWechatAi[0]!;
    const graph = (getPageSeo("/es/wechat-ai").structuredData?.["@graph"] ?? []) as Array<
      Record<string, unknown>
    >;
    expect(graph.find((node) => node["@type"] === "WebPage")).toMatchObject({
      name: page.content?.h1,
      description: page.description,
      inLanguage: "es",
      url: "https://wechatai.app/es/wechat-ai",
    });
    expect(graph).toContainEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: "https://wechatai.app/es" },
        {
          "@type": "ListItem",
          position: 2,
          name: page.content?.title,
          item: "https://wechatai.app/es/wechat-ai",
        },
      ],
    });
    const faq = graph.find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string }>;
    };
    expect(faq.mainEntity.map((item) => item.name)).toEqual(
      page.content?.faq.map((item) => item.question),
    );

    const pricing = getPageSeo("/es/pricing").structuredData?.["@graph"] as Array<
      Record<string, unknown>
    >;
    const service = pricing.find((node) => node["@type"] === "Service") as {
      name: string;
      offers: Array<{ name: string; price: number; priceCurrency: string }>;
    };
    expect(service.name).toBe("Wechatai Gratis, Plus y Pro");
    expect(service.offers.map((offer) => offer.name)).toEqual([
      "Gratis",
      "Plus mensual",
      "Plus anual",
      "Pro mensual",
      "Pro anual",
    ]);
    for (const offer of service.offers) {
      expect(offer.priceCurrency).toBe("CNY");
    }
    expect(service.offers.map((offer) => offer.price)).toEqual([0, 9.9, 88, 99, 888]);
  });

  it("keeps retired Spanish URLs prerendered but out of the sitemap", () => {
    const before = renderSitemap();
    registerTranslations("es", esTranslations, "T9 fixture");
    const after = renderSitemap();
    expect(after).toBe(before);
    expect(publishedLocalizedPaths().sort()).toEqual([
      "/es",
      "/es/pricing",
      "/es/wechat-ai",
      "/es/wechat-bot",
      "/es/wechat-deepseek",
    ]);
    for (const path of [
      "/es",
      "/es/pricing",
      "/es/wechat-ai",
      "/es/wechat-bot",
      "/es/wechat-deepseek",
    ]) {
      expect(after, path).not.toContain(`<loc>https://wechatai.app${path}</loc>`);
      expect(pageLastModified(path), path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("does not publish unregistered Spanish docs or landing pages", () => {
    registerTranslations("es", esTranslations, "T9 fixture");
    for (const path of ["/es/docs", "/es/docs/getting-started", "/es/wechat-muse", "/es/compare"]) {
      const seo = getPageSeo(path);
      expect(seo.indexable, path).toBe(false);
      expect(seo.canonical, path).toBeUndefined();
      expect(renderSeoHead(seo), path).not.toContain("hreflang");
      expect(renderSeoHead(seo), path).toContain("noindex");
    }
    expect(renderSitemap()).not.toContain("/es/docs");
  });

  it("keeps the Spanish landing pages within the public SEO paths", () => {
    for (const translation of esTranslations) {
      expect(
        SEO_PAGES.some((page) => page.path === translation.path) ||
          translation.path === "/" ||
          translation.path === "/pricing",
        translation.path,
      ).toBe(true);
    }
  });
});
