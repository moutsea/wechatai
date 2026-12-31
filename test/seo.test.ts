import { describe, expect, it } from "vitest";
import {
  DOC_ARTICLES,
  docPath,
  legacyGuideDestination,
  guideSectionRedirect,
} from "../src/shared/docs";
import {
  getPageSeo,
  PRIVATE_PATHS,
  PUBLIC_PATHS,
  renderSeoHead,
  renderSitemap,
  pageLastModified,
  replaceSeoHead,
} from "../src/shared/seo";
import { PLUS_MONTHLY_YUAN, PLUS_YEARLY_YUAN } from "../src/shared/pricing-copy";
import { SEO_PAGES } from "../src/shared/seo-pages";
import { FAQ_DOC_SECTIONS, faqAnswerText } from "../src/shared/faq-doc";
import { BILLING_OFFERS, BILLING_PRICE_CHECKED_AT } from "../src/shared/billing";
import { FREE_PLAN_AMOUNT_CENTS } from "../src/shared/billing-offers";
import {
  PLAN_CREDIT_DEFAULTS,
  IMAGE_CREDITS,
  OUTPUT_TOKEN_WEIGHT,
  TOKENS_PER_CREDIT,
} from "../src/shared/credits";
import { PLUGIN_LIMITS } from "../src/shared/plugin-access";
import { WECHAT_LINK_LIMITS } from "../src/shared/wechat-links";
import { llmsFullText, llmsText } from "../src/shared/llms-docs";
import { MUSE_FAQ } from "../src/shared/muse-faq";
import { museGuide } from "../src/shared/muse-docs";

describe("search indexing boundaries", () => {
  it("includes notification routes in the deployable private pages", () => {
    for (const path of ["/app/notices"]) {
      expect(PRIVATE_PATHS).toContain(path);
      expect(getPageSeo(path).indexable).toBe(false);
      expect(renderSitemap()).not.toContain(`https://wechatai.app${path}`);
    }
  });

  it("uses distinct public titles and stable production canonicals", () => {
    expect(getPageSeo("/").title).toContain("微信 AI 接入");
    expect(getPageSeo("/guide").title).not.toBe(getPageSeo("/").title);
    expect(getPageSeo("/?utm_source=wechat").canonical).toBe("https://wechatai.app/");
    expect(getPageSeo("/guide/?utm_source=wechat#commands").canonical).toBe(
      "https://wechatai.app/docs/getting-started",
    );
    for (const path of PUBLIC_PATHS) expect(getPageSeo(path).indexable, path).toBe(path !== "/wechat-kimi");
    const kimi = getPageSeo("/wechat-kimi");
    expect(kimi.indexable).toBe(false);
    expect(kimi.canonical).toBe("https://wechatai.app/wechat-kimi");
    const kimiHead = renderSeoHead(kimi);
    expect(kimiHead).toContain('content="noindex, follow"');
    expect(kimiHead).not.toContain('property="og:locale"');
  });

  it("preserves old guide sections while removing the duplicate page from search", () => {
    expect(getPageSeo("/guide").canonical).toBe("https://wechatai.app/docs/getting-started");
    expect(getPageSeo("/guide").indexable).toBe(true);
    expect(renderSitemap()).not.toContain("https://wechatai.app/guide");
    for (const [hash, path] of [
      ["", "getting-started"],
      ["#start", "getting-started"],
      ["#models", "channels-models"],
      ["#plugins", "ds-chat"],
      ["#roleplay", "roleplay"],
      ["#personal", "personal-assistant"],
      ["#commands", "commands"],
      ["#sessions", "sessions"],
      ["#credits", "credits"],
      ["#faq", "faq"],
      ["#unknown", "getting-started"],
      ["#toString", "getting-started"],
    ])
      expect(legacyGuideDestination(hash)).toBe(`/docs/${path}`);
  });

  it("resolves fragments preserved by the guide 301 without hijacking new anchors", () => {
    expect(guideSectionRedirect("/docs/getting-started", "#commands")).toBe("/docs/commands");
    expect(guideSectionRedirect("/docs/getting-started/", "#models")).toBe("/docs/channels-models");
    for (const hash of ["", "#start", "#prepare", "#next", "#unknown", "#toString"]) {
      expect(guideSectionRedirect("/docs/getting-started", hash)).toBeNull();
    }
    expect(guideSectionRedirect("/docs/roleplay", "#credits")).toBeNull();
    expect(guideSectionRedirect("/docs/deepseek-in-wechat", "#sessions")).toBeNull();
  });

  it("uses documented content dates and omits unknown dates", () => {
    const sitemap = renderSitemap();
    expect(sitemap).toContain(
      `<loc>https://wechatai.app/docs</loc><lastmod>${pageLastModified("/docs")}</lastmod>`,
    );
    expect(sitemap).toContain(
      `<loc>https://wechatai.app/privacy</loc><lastmod>${pageLastModified("/privacy")}</lastmod>`,
    );
    expect(pageLastModified("/not-a-page")).toBeUndefined();
    // 开发者页按各自正文维护日期；不与文档索引或其他文章的修改日联动。
    for (const path of ["/developers/plugins", "/developers/openclaw", "/developers/hermes"]) {
      const modified = pageLastModified(path);
      expect(modified, path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sitemap).toContain(
        `<loc>https://wechatai.app${path}</loc><lastmod>${modified}</lastmod>`,
      );
    }
    expect(sitemap).not.toContain("<priority>");
    expect(sitemap).not.toContain("<changefreq>");
  });

  it("never indexes account, auth callback or unknown pages", () => {
    for (const path of [
      ...PRIVATE_PATHS,
      "/app/sessions/private-id",
      "/api/auth/callback/google",
      "/not-a-page",
      "/docs/not-a-real-article",
      "/docs/deepseek-in-wechat/extra",
    ]) {
      const page = getPageSeo(path);
      expect(page.indexable).toBe(false);
      expect(page.canonical).toBeUndefined();
      expect(page.structuredData).toBeUndefined();
      const head = renderSeoHead(page);
      expect(head).toContain('content="noindex, follow"');
      expect(head).not.toContain('property="og:url"');
    }
  });

  it("keeps auth return URLs out of metadata", () => {
    const head = renderSeoHead(getPageSeo("/login?token=private-token&returnTo=/app"));
    expect(head).not.toContain("private-token");
    expect(head).not.toContain("returnTo");
  });

  it("only lists canonical public URLs in the sitemap", () => {
    const sitemap = renderSitemap();
    expect([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])).toEqual([
      "https://wechatai.app/",
      "https://wechatai.app/docs",
      ...DOC_ARTICLES.map((article) => `https://wechatai.app${docPath(article.slug)}`),
      "https://wechatai.app/wechat-ai",
      "https://wechatai.app/wechat-clawbot",
      "https://wechatai.app/wechat-muse",
      "https://wechatai.app/xiaowei",
      "https://wechatai.app/wechat-grok-bot",
      "https://wechatai.app/wechat-ai-ban-risk",
      "https://wechatai.app/wechat-clawbot-models",
      "https://wechatai.app/bring-your-own-api-key",
      "https://wechatai.app/wechat-deepseek",
      "https://wechatai.app/wechat-claude",
      "https://wechatai.app/wechat-gpt",
      "https://wechatai.app/wechat-grok",
      "https://wechatai.app/wechat-qwen",
      "https://wechatai.app/wechat-glm",
      "https://wechatai.app/wechat-agent",
      "https://wechatai.app/compare",
      "https://wechatai.app/compare/wechatai-vs-wechat-official-ai",
      "https://wechatai.app/compare/wechatai-vs-openclaw",
      "https://wechatai.app/compare/wechatai-vs-commercial-wechat-ai",
      "https://wechatai.app/wechat-character-card",
      "https://wechatai.app/wechat-bot",
      "https://wechatai.app/pricing",
      "https://wechatai.app/developers/plugins",
      "https://wechatai.app/developers/openclaw",
      "https://wechatai.app/developers/hermes",
      "https://wechatai.app/developers/muse",
      "https://wechatai.app/developers/grok",
      "https://wechatai.app/terms",
      "https://wechatai.app/privacy",
      "https://wechatai.app/contact",
      "https://wechatai.app/agents.md",
      "https://wechatai.app/SKILL.md",
    ]);
  });

  it("provides article metadata and breadcrumbs for each tutorial, without query parameters", () => {
    for (const article of DOC_ARTICLES) {
      const canonical = `https://wechatai.app${docPath(article.slug)}`;
      const seo = getPageSeo(`${docPath(article.slug)}/?utm_source=wechat#faq`);
      expect(seo.canonical).toBe(canonical);
      expect(seo.title).toContain("seoTitle" in article ? article.seoTitle : article.title);
      expect(renderSeoHead(seo)).toContain('property="og:type" content="article"');
      const graph = seo.structuredData?.["@graph"] as Array<Record<string, unknown>>;
      expect(graph.find((item) => item["@type"] === "Article")).toMatchObject({
        headline: "seoTitle" in article ? article.seoTitle : article.title,
        mainEntityOfPage: canonical,
        description: article.description,
      });
      expect(graph.find((item) => item["@type"] === "BreadcrumbList")?.itemListElement).toEqual([
        { "@type": "ListItem", position: 1, name: "首页", item: "https://wechatai.app/" },
        { "@type": "ListItem", position: 2, name: "文档", item: "https://wechatai.app/docs" },
        { "@type": "ListItem", position: 3, name: article.title, item: canonical },
      ]);
    }
    const index = getPageSeo("/docs");
    expect(index.ogType).toBe("website");
    expect(index.structuredData?.["@graph"]).toEqual(
      expect.arrayContaining([expect.objectContaining({ "@type": "CollectionPage" })]),
    );
  });

  it("replaces head metadata without changing scripts or body", () => {
    const template =
      '<head><!-- SEO:START -->old<!-- SEO:END --><script src="/app.js"></script></head><body>content</body>';
    const html = replaceSeoHead(template, getPageSeo("/guide"));
    expect(html).not.toContain("old");
    expect(html).toContain('<script src="/app.js"></script>');
    expect(html).toContain("<body>content</body>");
    expect((html.match(/<title\b/g) || []).length).toBe(1);
    expect(() => replaceSeoHead("missing template markers", getPageSeo("/"))).toThrow();
  });

  it("escapes metadata and prevents JSON-LD from closing its script element", () => {
    const head = renderSeoHead({
      title: '<img src=x onerror="alert(1)">',
      description: '"/><script>alert(1)</script>',
      indexable: true,
      canonical: "https://wechatai.app/",
      structuredData: { name: "</script><script>alert(1)</script>" },
    });
    expect(head).not.toContain("<img");
    expect(head).not.toContain("<script>alert");
    expect(head).toContain("&lt;img");
    const json = head.match(/<script type="application\/ld\+json" data-seo>(.*?)<\/script>/)?.[1];
    expect(JSON.parse(json!).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("query landing pages", () => {
  it("gives every public page a unique title and description", () => {
    const titles = PUBLIC_PATHS.map((path) => getPageSeo(path).title);
    const descriptions = PUBLIC_PATHS.map((path) => getPageSeo(path).description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it("publishes canonical, breadcrumb and FAQ structured data per page", () => {
    for (const page of SEO_PAGES) {
      const seo = getPageSeo(`${page.path}/?utm_source=wechat`);
      const canonical = `https://wechatai.app${page.path}`;
      const head = renderSeoHead(seo);
      expect(seo.canonical).toBe(canonical);
      expect(seo.indexable, page.path).toBe(page.path !== "/wechat-kimi");
      expect(seo.title).toContain(page.title);
      if (page.path === "/wechat-kimi") {
        expect(head).toContain('content="noindex, follow"');
        expect(head).not.toContain('content="index, follow');
      } else {
        expect(head).toContain('content="index, follow, max-image-preview:large"');
      }
      const graph = seo.structuredData?.["@graph"] as Array<Record<string, unknown>>;
      const breadcrumb = graph.find((item) => item["@type"] === "BreadcrumbList");
      expect(breadcrumb?.itemListElement).toEqual([
        { "@type": "ListItem", position: 1, name: "首页", item: "https://wechatai.app/" },
        { "@type": "ListItem", position: 2, name: page.title, item: canonical },
      ]);
      const faq = graph.find((item) => item["@type"] === "FAQPage") as
        | { "@id": string; mainEntity: unknown[] }
        | undefined;
      expect(faq?.["@id"]).toBe(`${canonical}#faq`);
      expect(faq?.mainEntity).toHaveLength(page.faq.length);
      expect(pageLastModified(page.path)).toBe(page.updatedAt);
    }
  });

  it("only links to pages that exist", () => {
    // Setup tutorials link to the existing authenticated setup routes, which are all
    // declared in PRIVATE_PATHS rather than repeated per page.
    const known = new Set<string>([...PUBLIC_PATHS, ...PRIVATE_PATHS, "/docs"]);
    for (const page of SEO_PAGES) {
      for (const link of page.related) {
        const [path] = link.href.split("#");
        expect(known.has(path), `${page.path} → ${link.href}`).toBe(true);
      }
      for (const section of page.sections) {
        for (const match of section.body.matchAll(/(?<!!)\[[^\]]*\]\((\/[^)#\s]*)/g)) {
          const target = match[1].replace(/\/$/, "") || "/";
          expect(known.has(target), `${page.path} → ${match[1]}`).toBe(true);
        }
      }
    }
  });
});

describe("comparison landing pages", () => {
  const pages = SEO_PAGES.filter((page) => page.path.startsWith("/compare/"));

  it("ships the three independent pairs", () => {
    expect(pages.map((page) => page.path)).toEqual([
      "/compare/wechatai-vs-wechat-official-ai",
      "/compare/wechatai-vs-openclaw",
      "/compare/wechatai-vs-commercial-wechat-ai",
    ]);
  });

  it("keeps every row aligned with the declared columns", () => {
    for (const page of pages) {
      expect(page.comparison, page.path).toBeDefined();
      const { columns, rows, note } = page.comparison!;
      expect(columns[0]).toBe("维度");
      expect(columns.length).toBeGreaterThan(2);
      expect(note).toContain("不代表对方不支持");
      for (const row of rows) {
        expect(row.values, `${page.path}: ${row.label}`).toHaveLength(columns.length - 1);
      }
    }
  });

  it("links the comparison index from the merged main page options section", () => {
    const main = SEO_PAGES.find((page) => page.path === "/wechat-ai");
    const options = main?.sections.find((section) => section.id === "options");
    expect(options?.body).toContain("](/compare)");
  });

  it("collects every pair on the index and links each pair back", () => {
    const index = SEO_PAGES.find((page) => page.path === "/compare");
    expect(index?.kind, "/compare").toBe("comparison");
    expect(index?.related.map((link) => link.href)).toContain("/wechat-ai#options");
    const sectionHrefs = index?.sections.flatMap((section) =>
      [...section.body.matchAll(/\]\((\/compare\/[^)#\s]+)\)/g)].map((match) => match[1]),
    );
    expect(sectionHrefs).toEqual(pages.map((page) => page.path));
    for (const page of pages) {
      expect(
        page.related.map((link) => link.href),
        page.path,
      ).toContain("/compare");
    }
  });
});

describe("developer guide pages", () => {
  const paths = ["/developers/plugins", "/developers/openclaw", "/developers/hermes"];
  const graphOf = (path: string) =>
    (getPageSeo(path).structuredData?.["@graph"] ?? []) as Array<Record<string, unknown>>;
  const nodeOf = (path: string, type: string) =>
    graphOf(path).find((node) => node["@type"] === type) as Record<string, unknown> | undefined;

  it("uses the same title suffix as the rest of the site", () => {
    for (const path of paths) expect(getPageSeo(path).title).toContain(" | 微伴 Wechatai");
  });

  it("publishes a two-level breadcrumb because there is no /developers index page", () => {
    for (const path of paths) {
      expect(nodeOf(path, "BreadcrumbList")?.itemListElement).toEqual([
        { "@type": "ListItem", position: 1, name: "首页", item: "https://wechatai.app/" },
        {
          "@type": "ListItem",
          position: 2,
          name: expect.any(String),
          item: `https://wechatai.app${path}`,
        },
      ]);
    }
  });

  it("dates the WebPage and reuses the shared Organization node", () => {
    for (const path of paths) {
      const page = nodeOf(path, "WebPage");
      expect(page?.dateModified).toBe(pageLastModified(path));
      const publisher = (page?.publisher ?? {}) as Record<string, unknown>;
      expect(publisher["@id"]).toBe("https://wechatai.app/#organization");
      expect(publisher.logo).toBeTruthy();
    }
  });
});

describe("organization and application structured data", () => {
  const graphOf = (path: string) =>
    (getPageSeo(path).structuredData?.["@graph"] ?? []) as Array<Record<string, unknown>>;
  const nodeOf = (path: string, type: string) =>
    graphOf(path).find((node) => node["@type"] === type) as Record<string, unknown> | undefined;
  const freePrice = FREE_PLAN_AMOUNT_CENTS / 100;

  it("keeps a square logo and only verifiable profiles", () => {
    const organization = nodeOf("/", "Organization")!;
    expect(organization.url).toBe("https://wechatai.app/");
    // og-image.png is a 1200×630 banner, so the logo has to be the square vector favicon.
    expect(organization.logo).toMatchObject({
      "@type": "ImageObject",
      url: "https://wechatai.app/favicon.svg",
    });
    expect(organization.sameAs).toEqual(["https://github.com/moutsea/wechatai"]);
  });

  it("derives homepage offer prices from the shared billing amounts", () => {
    const offers = nodeOf("/", "SoftwareApplication")?.offers as Array<Record<string, unknown>>;
    expect(offers[0]).toMatchObject({ name: "免费版", price: freePrice, priceCurrency: "CNY" });
    expect(offers[0].priceSpecification).toMatchObject({
      "@type": "UnitPriceSpecification",
      price: freePrice,
      priceCurrency: "CNY",
    });
    expect(String(offers[0].description)).toContain(`${WECHAT_LINK_LIMITS.free} 个微信链接`);
    expect(String(offers[0].description)).toContain(`${PLUGIN_LIMITS.free} 个插件`);
    const plans = BILLING_OFFERS.filter((offer) => offer.kind !== "credits");
    const paid = offers.slice(1);
    expect(paid).toHaveLength(plans.length);
    plans.forEach((plan, index) => {
      expect(paid[index]).toMatchObject({
        name: plan.name,
        price: plan.amount / 100,
        priceCurrency: "CNY",
      });
    });
  });

  it("publishes free, Plus and Pro offers with unit price specifications on /pricing", () => {
    const service = nodeOf("/pricing", "Service")!;
    expect(service.provider).toEqual({ "@id": "https://wechatai.app/#organization" });
    const offers = service.offers as Array<Record<string, unknown>>;
    const plans = BILLING_OFFERS.filter((offer) => offer.kind !== "credits");
    expect(offers).toHaveLength(plans.length + 1);
    expect(offers[0]).toMatchObject({
      name: "免费版",
      price: freePrice,
      priceCurrency: "CNY",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: freePrice,
        priceCurrency: "CNY",
      },
    });
    plans.forEach((plan, index) => {
      expect(offers[index + 1]).toMatchObject({
        name: plan.name,
        price: plan.amount / 100,
        priceCurrency: "CNY",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: plan.amount / 100,
          priceCurrency: "CNY",
          billingDuration: plan.interval === "month" ? "P1M" : "P1Y",
          billingIncrement: 1,
        },
      });
    });
  });
});

describe("published prices stay in sync with billing", () => {
  // A price change in BILLING_OFFERS must not leave public copy quoting the old number.
  const yuan = (cents: number) => {
    const value = cents / 100;
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
  };
  const offers = BILLING_OFFERS;
  const planText = (page: (typeof SEO_PAGES)[number] | undefined): string => {
    if (!page) return "";
    return JSON.stringify(page);
  };
  const pricingText = planText(SEO_PAGES.find((page) => page.path === "/pricing"));

  it("keeps the landing price copy aligned without importing billing into the bundle", () => {
    // 首页与落地页用 src/shared/pricing-copy.ts 的字面量，避免把账单模块预加载到首屏；
    // 一致性靠这条断言兜底。
    const monthly = offers.find((offer) => offer.id === "plus_monthly");
    const yearly = offers.find((offer) => offer.id === "plus_yearly");
    expect(monthly && yearly).toBeTruthy();
    expect(PLUS_MONTHLY_YUAN).toBe(monthly!.amount / 100);
    expect(PLUS_YEARLY_YUAN).toBe(yearly!.amount / 100);
  });

  it("quotes the current Plus prices on the pricing page", () => {
    const monthly = offers.find((offer) => offer.id === "plus_monthly");
    const yearly = offers.find((offer) => offer.id === "plus_yearly");
    expect(monthly && yearly).toBeTruthy();
    expect(pricingText).toContain(`¥${yuan(monthly!.amount)}/月`);
    expect(pricingText).toContain(`¥${yuan(yearly!.amount)}/年`);
  });

  it("quotes the current credit packs on the pricing page", () => {
    for (const offer of offers.filter((item) => item.kind === "credits")) {
      expect(pricingText, `${offer.id} 价格与数量`).toContain(
        `¥${yuan(offer.amount)} / ${offer.credits}`,
      );
    }
  });

  it("quotes every Plus offer and the credit limits in each index billing section", () => {
    const offersByInterval = offers.filter((offer) => offer.kind !== "credits");
    const quotes = offersByInterval.map(
      (offer) => `¥${offer.amount / 100}/${offer.interval === "month" ? "月" : "年"}`,
    );
    const shortBilling = llmsText.split("\n").find((line) => line.startsWith("- 计费："));
    const fullBilling = llmsFullText.split("\n").find((line) => line.startsWith("- 计费："));
    const [, fullPriceFacts] = /## 价格事实\n([\s\S]*?)\n## /.exec(llmsFullText) ?? [];
    for (const [section, text] of Object.entries({ shortBilling, fullBilling, fullPriceFacts })) {
      expect(text?.match(/¥[\d.]+\/[月年]/g), section).toEqual(quotes);
      expect(text, section).toContain(
        `一次性赠送 ${PLAN_CREDIT_DEFAULTS.free} credits、${PLUGIN_LIMITS.free} 个插件、${WECHAT_LINK_LIMITS.free} 个微信链接`,
      );
      expect(text, section).toContain(`每天 ${PLAN_CREDIT_DEFAULTS.plus} credits`);
      expect(text, section).toContain(`${WECHAT_LINK_LIMITS.plus} 个微信链接`);
      expect(text, section).toContain(
        `输出 token × ${OUTPUT_TOKEN_WEIGHT}）÷ ${TOKENS_PER_CREDIT}`,
      );
      expect(text, section).toContain(`AI 生图每张 ${IMAGE_CREDITS} credits`);
    }
  });

  it("exposes a valid price check date from the billing source", () => {
    expect(BILLING_PRICE_CHECKED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(`${BILLING_PRICE_CHECKED_AT}T00:00:00Z`))).toBe(false);
    expect(BILLING_PRICE_CHECKED_AT <= new Date().toISOString().slice(0, 10)).toBe(true);
  });
});

describe("/docs/faq structured data", () => {
  it("publishes every visible question as a FAQPage entry", () => {
    const seo = getPageSeo("/docs/faq");
    const graph = seo.structuredData?.["@graph"] as Array<Record<string, unknown>>;
    const faq = graph.find((item) => item["@type"] === "FAQPage") as
      | { "@id": string; mainEntity: { name: string; acceptedAnswer: { text: string } }[] }
      | undefined;
    expect(faq, "/docs/faq 缺少 FAQPage").toBeTruthy();
    expect(faq!["@id"]).toBe(`${seo.canonical}#faq`);
    expect(faq!.mainEntity).toHaveLength(FAQ_DOC_SECTIONS.length);
    FAQ_DOC_SECTIONS.forEach((section, index) => {
      expect(faq!.mainEntity[index].name).toBe(section.title);
      expect(faq!.mainEntity[index].acceptedAnswer.text).toBe(faqAnswerText(section.body));
    });
  });

  it("keeps answers free of markdown syntax", () => {
    for (const section of FAQ_DOC_SECTIONS) {
      const answer = faqAnswerText(section.body);
      expect(answer, section.id).not.toMatch(/\[.*?\]\(|\*\*|`/);
      expect(answer.length, section.id).toBeGreaterThan(30);
    }
  });

  it("does not add FAQPage to documents that have no question list", () => {
    for (const article of DOC_ARTICLES.filter((item) => item.slug !== "faq")) {
      const seo = getPageSeo(docPath(article.slug));
      const graph = seo.structuredData?.["@graph"] as Array<Record<string, unknown>>;
      expect(
        graph.some((item) => item["@type"] === "FAQPage"),
        article.slug,
      ).toBe(false);
    }
  });
});

describe("Muse discovery metadata and internal links", () => {
  it("points each canonical at itself and keeps OG fields in sync", () => {
    for (const [path, canonical] of [
      ["/wechat-muse", "https://wechatai.app/wechat-muse"],
      ["/developers/muse", "https://wechatai.app/developers/muse"],
    ] as const) {
      const seo = getPageSeo(`${path}?utm_source=wechat#faq`);
      expect(seo.indexable, path).toBe(true);
      expect(seo.canonical, path).toBe(canonical);
      const head = renderSeoHead(seo);
      expect(head, path).toContain(`property="og:url" content="${canonical}"`);
      expect(head, path).toContain(`property="og:title" content="${seo.title}"`);
      expect(head, path).toContain(`property="og:description" content="${seo.description}"`);
      expect(head, path).not.toContain('content="noindex');
    }
  });

  it("publishes the guide as an Article with FAQPage answers from the guide source", () => {
    const seo = getPageSeo("/developers/muse");
    expect(seo.ogType).toBe("article");
    const graph = (seo.structuredData?.["@graph"] ?? []) as Array<Record<string, unknown>>;
    expect(graph.find((item) => item["@type"] === "Article")).toMatchObject({
      url: "https://wechatai.app/developers/muse",
      mainEntityOfPage: "https://wechatai.app/developers/muse",
      headline: "Muse 接入指南",
      description: seo.description,
      dateModified: pageLastModified("/developers/muse"),
    });
    const faq = graph.find((item) => item["@type"] === "FAQPage") as
      | { "@id": string; mainEntity: { name: string; acceptedAnswer: { text: string } }[] }
      | undefined;
    expect(faq?.["@id"]).toBe("https://wechatai.app/developers/muse#faq");
    expect(faq?.mainEntity).toEqual(
      MUSE_FAQ.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    );
    for (const item of MUSE_FAQ) {
      expect(museGuide, item.question).toContain(`### ${item.question}`);
      expect(museGuide, item.question).toContain(item.answer);
    }
  });

  it("links the landing page and technical guide in both directions", () => {
    for (const path of [
      "/wechat-ai",
      "/wechat-clawbot",
      "/wechat-agent",
      "/compare/wechatai-vs-wechat-official-ai",
      "/compare/wechatai-vs-openclaw",
      "/compare/wechatai-vs-commercial-wechat-ai",
      "/pricing",
    ]) {
      const page = SEO_PAGES.find((item) => item.path === path);
      expect(
        page?.related.some((link) => link.href === "/wechat-muse"),
        path,
      ).toBe(true);
    }
    const muse = SEO_PAGES.find((page) => page.path === "/wechat-muse");
    const hrefs = muse?.related.map((link) => link.href) ?? [];
    for (const href of [
      "/developers/muse",
      "/app/plugins",
      "/pricing",
      "/wechat-agent",
      "/wechat-ai#options",
      "/compare/wechatai-vs-openclaw",
    ]) {
      expect(hrefs, href).toContain(href);
    }
    expect(museGuide).toContain("[微信接入 Muse](/wechat-muse)");
  });
});
