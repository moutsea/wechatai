import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";
import englishDocs from "../src/shared/i18n/en/docs";
import { AVAILABLE_LOCALES, LOCALE_DEFINITIONS } from "../src/shared/i18n";
import {
  getPageSeo,
  publishedLocalizedPaths,
  renderSeoHead,
  renderSitemap,
  SITE_URL,
} from "../src/shared/seo";

function parse(path: string) {
  const seo = getPageSeo(path);
  return new DOMParser().parseFromString(
    `<html lang="${seo.htmlLang ?? "zh-CN"}"><head>${renderSeoHead(seo)}</head><body>${renderPublicPage(path)}</body></html>`,
    "text/html",
  );
}

/** Switcher endonyms (中文, 日本語) are allowed in link text, not in attributes. */
function withoutLanguageLabels(text: string) {
  return AVAILABLE_LOCALES.reduce(
    (result, locale) => result.replaceAll(LOCALE_DEFINITIONS[locale].label, ""),
    text,
  );
}

function hanResidue(document: Document) {
  const text = withoutLanguageLabels(document.body.textContent ?? "");
  const attributes = [...document.querySelectorAll("[alt], [aria-label], [title], [placeholder]")]
    .flatMap((element) =>
      ["alt", "aria-label", "title", "placeholder"].map(
        (name) => element.getAttribute(name) ?? "",
      ),
    )
    .join(" ");
  return `${text} ${attributes}`.match(/\p{Script=Han}+/gu) ?? [];
}

describe("published English pages", () => {
  it("renders the complete English homepage and keeps only registered links prefixed", () => {
    const document = parse("/en");
    expect(document.querySelector("h1")?.textContent).toContain("Bring your AI");
    expect(document.querySelector("h1")?.textContent).toContain("into WeChat");
    expect(document.title).toBe("WeChat AI: DeepSeek, Claude, GPT, and agents | Wechatai");
    expect(document.documentElement.lang).toBe("en");

    const header = document.querySelector(".site-header-nav");
    expect(header?.querySelector('a[href="/en"]')?.textContent).toBe("Home");
    expect(header?.querySelector('a[href="/en/pricing"]')?.textContent).toBe("Pricing");
    expect(header?.querySelector('a[href="/en/docs"]')?.textContent).toBe("Docs");
    expect(header?.querySelector('a[href="/en#how"]')).not.toBeNull();

    const footer = document.querySelector(".landing-footer");
    expect(footer?.querySelector('a[href="/en/pricing"]')).not.toBeNull();
    expect(footer?.querySelector('a[href="/en/docs"]')?.textContent).toBe("Docs and tutorials");
    expect(footer?.querySelector('a[href="/en/wechat-ai"]')).not.toBeNull();

    expect(document.querySelectorAll(".landing-faq details")).toHaveLength(7);
    expect(document.querySelector(".landing-faq summary")?.textContent).toContain(
      "Do I need my own API key?",
    );
    expect(document.querySelectorAll(".landing-pricing .plan")).toHaveLength(3);
    expect(
      document.querySelector(
        '.landing-pricing .plan-plus a[href="/en/pricing?interval=year#plan-year"]',
      ),
    ).not.toBeNull();
    expect(document.querySelector(".hero-connections img")?.getAttribute("alt")).toContain(
      "connected by lines into WeChat below",
    );
    expect(document.querySelectorAll(".scene-task-examples li").length).toBe(3);
    expect(document.querySelector(".scene-task-examples")?.textContent).toContain(
      "Meeting notes to conclusions and action items",
    );
    expect(document.querySelector(".landing-repository")?.getAttribute("aria-label")).toContain(
      "View the moutsea/wechatai GitHub repository",
    );
    expect(hanResidue(document)).toEqual([]);
  });

  it.each([
    ["/en", "ai-wechat-connections-en"],
    ["/", "ai-wechat-connections"],
  ])("serves the matching hero artwork at both resolutions on %s", (path, filename) => {
    const image = parse(path).querySelector(".hero-connections img");
    const asset = `/images/landing/${filename}`;
    expect(image?.getAttribute("src")).toBe(`${asset}.webp`);
    expect(image?.getAttribute("srcset")).toBe(`${asset}-640.webp 640w, ${asset}.webp 1280w`);
  });

  it("documents how generated image sizes affect metering, retries and old configurations", () => {
    const text = parse("/en/developers/plugins").querySelector(
      'section[id="AI 生图插件 1.0"] h2 + p',
    )?.textContent;
    expect(text).toMatch(/automatically added size .*not counted toward input tokens/i);
    expect(text).toMatch(
      /if the upstream rejects the size, Wechatai does not retry without the parameter/i,
    );
    expect(text).toMatch(/fixed size values from older clients are ignored/i);
    expect(text).toMatch(/fixed sizes are still removed automatically from older configurations/i);
  });

  it("limits the English homepage privacy statement to proactive review", () => {
    const document = parse("/en");
    const statements = [...document.querySelectorAll(".landing-privacy-item p")];
    const inspection = statements.find((p) => p.textContent?.includes("chats or attachments"));
    expect(inspection?.textContent).toContain(
      "We do not proactively review your chats or attachments.",
    );
    expect(inspection?.previousElementSibling?.textContent).toBe("No proactive review");
  });

  it.each(["/en", "/en/pricing"])(
    "shows one shared billing period and renewal terms on %s",
    (path) => {
      const document = parse(path);
      expect(document.querySelectorAll(".billing-interval")).toHaveLength(1);
      expect(document.querySelector(".plans-fineprint")?.textContent).toContain(
        "One-time payment, no auto-renewal.",
      );
      expect(document.querySelector(".plan-pro .plan-price strong")?.textContent).toBe("¥888");
    },
  );

  it("keeps the homepage hero body to the positioning sentence in every locale", () => {
    const names = ["DeepSeek", "Claude", "GPT", "Muse", "Hermes", "OpenClaw"];
    for (const path of ["/", "/en", "/ja", "/ko", "/pt", "/es"]) {
      const document = parse(path);
      const body = document.querySelector(".landing-copy > p.hero-body")?.textContent ?? "";
      expect(body).not.toBe("");
      const useCases = document.querySelector(".landing-use-cases")?.textContent ?? "";
      for (const name of names) {
        expect(body).not.toContain(name);
        expect(useCases).toContain(name);
      }
    }
    expect(parse("/").querySelector(".landing-copy > p.hero-body")?.textContent).toBe(
      "微伴将模型与 Agent 接入微信，支持聊天、生图，以及云端助手小薇的文件与任务处理。",
    );
  });

  it.each([
    [
      "/",
      "/wechat-ai",
      "微信 AI 接入指南",
      "/wechat-grok-bot",
      "接入自己的 Grok Bot",
    ],
    [
      "/en",
      "/en/wechat-ai",
      "WeChat AI setup guide",
      "/en/wechat-grok-bot",
      "Connect your own Grok Bot",
    ],
  ])("renders the topic links as their own row on %s", (path, aiHref, aiLabel, grokHref, grokLabel) => {
    const document = parse(path);
    expect(document.querySelector(".landing-copy > p.hero-body")?.textContent).not.toContain(
      "Grok Bot",
    );
    const links = [...document.querySelectorAll<HTMLAnchorElement>(".landing-copy > p.hero-link a")];
    expect(links.map((link) => [link.getAttribute("href"), link.textContent])).toEqual([
      [aiHref, aiLabel],
      [grokHref, grokLabel],
    ]);
    for (const link of links) expect(link.closest(".hero-body")).toBeNull();
  });

  it("shows Xiaowei task examples based on documented file and document tasks", () => {
    const examples = [...parse("/").querySelectorAll(".scene-task-examples li")].map(
      (node) => node.textContent,
    );
    expect(examples).toEqual([
      "Markdown 转 Word",
      "提取会议结论与待办",
      "整理笔记生成文档初稿",
    ]);
  });

  it("renders English pricing copy, plans, FAQ, estimator and related links", () => {
    const document = parse("/en/pricing");
    expect(
      document.querySelector('.pricing-faq-guide[href="/app/billing?offer=credits_5000"]')?.textContent,
    ).toContain("View credit packs");
    expect(document.querySelector("h1")?.textContent).toBe(
      "Start free, upgrade to Plus or Pro",
    );
    expect(document.title).toBe(
      "Free, Plus and Pro pricing · Built-in chat and images with Pro | Wechatai",
    );
    expect(document.documentElement.lang).toBe("en");

    const planTitles = [...document.querySelectorAll(".plan h3")].map((node) => node.textContent);
    expect(planTitles).toEqual(["Free", "Plus", "Pro"]);
    const introPoints = [...document.querySelectorAll(".pricing-intro-points li")].map(
      (node) => node.textContent,
    );
    expect(introPoints).toHaveLength(4);
    expect(introPoints.join(" ")).toContain("Free: text chat");
    expect(introPoints.join(" ")).toContain("Pro includes chat and images with 50,000 credits a month");
    expect(introPoints.join(" ")).toContain("Your own models and Xiaowei incur separate API charges");
    expect(document.querySelector(".plan-plus .plan-note")?.textContent).toContain("¥30.8");
    expect(document.querySelector(".plan-pro .plan-badge")?.textContent).toContain("No API key");
    expect(document.querySelector(".plan-plus .plan-price strong")?.textContent).toBe("¥88");
    expect(document.querySelector(".plan-plus .plan-price-unit")?.textContent).toBe("/ year");
    expect(document.querySelector("#estimate .cost-results")?.textContent).toContain(
      "exceeds the initial Free grant by 20 credits",
    );
    for (const plan of [".plan-plus", ".plan-pro"]) {
      const names = [...document.querySelectorAll(`${plan} .plan-features li > span`)];
      expect(names.map((row) => row.textContent)).toEqual([
        plan === ".plan-pro" ? "Monthly credits" : "Daily credits",
        "WeChat connections",
        "Plugin configurations",
        "Image and file input",
        "View chat history on the web",
        "Xiaowei AI cloud assistant",
        "Built-in chat and images",
      ]);
      expect(document.querySelector(`${plan} .plan-highlights dd`)?.textContent).toBe(plan === ".plan-pro" ? "50,000" : "1,000");
    }
    expect(document.querySelectorAll(".pricing-faq details")).toHaveLength(8);
    expect(document.querySelector(".pricing-estimate summary")?.textContent).toContain(
      "Estimate my daily usage",
    );
    expect(document.querySelector(".cost-estimator h2")?.textContent).toBe(
      "Estimate your text usage first",
    );
    expect(document.querySelector(".seopage-related h2")?.textContent).toBe("Continue exploring");
    expect(document.querySelector('.seopage-related a[href="/en/wechat-muse"]')?.textContent).toContain(
      "Muse managed assistant for WeChat",
    );
    expect(document.querySelector('.pricing-breadcrumb a[href="/en"]')?.textContent).toBe("Home");
    expect(hanResidue(document)).toEqual([]);
  });

  it.each(["/en/pricing", "/pricing"])(
    "links the same breadcrumb home in HTML and JSON-LD on %s",
    (path) => {
      const document = parse(path);
      const home = document.querySelector(".pricing-breadcrumb a[href]")!;
      const json = document.querySelector('script[type="application/ld+json"]')!.textContent!;
      const graph = JSON.parse(json)["@graph"] as Array<Record<string, unknown>>;
      expect(graph.find((node) => node["@type"] === "BreadcrumbList")?.itemListElement).toMatchObject([
        {
          position: 1,
          name: home.textContent,
          item: new URL(home.getAttribute("href")!, SITE_URL).href,
        },
        { position: 2, item: `${SITE_URL}${path}` },
      ]);
    },
  );

  it("keeps page-owned JSON-LD copy aligned with the visible English content", () => {
    const seo = getPageSeo("/en/pricing");
    const graph = seo.structuredData?.["@graph"] as Array<Record<string, unknown>>;
    const service = graph.find((node) => node["@type"] === "Service")!;
    expect(service.name).toBe("Wechatai Free, Plus and Pro");
    expect(service.serviceType).toBe("WeChat AI integration service");
    expect(service["@id"]).toBe("https://wechatai.app/pricing#plans");
    const offers = service.offers as Array<Record<string, unknown>>;
    expect(offers.map((offer) => [offer.name, offer.price])).toEqual([
      ["Free", 0],
      ["Plus Monthly", 9.9],
      ["Plus Yearly", 88],
      ["Pro Monthly", 99],
      ["Pro Yearly", 888],
    ]);
    const faq = graph.find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string }>;
    };
    expect(faq.mainEntity).toHaveLength(7);
    expect(faq.mainEntity[0].name).toBe("Does the membership include model fees?");
    expect(JSON.stringify(graph)).not.toMatch(/页面未找到|价格与方案/);

    const home = getPageSeo("/en");
    const homeGraph = home.structuredData?.["@graph"] as Array<Record<string, unknown>>;
    expect(homeGraph).toContainEqual(
      expect.objectContaining({
        "@type": "WebPage",
        "@id": "https://wechatai.app/en#webpage",
        name: "WeChat AI: DeepSeek, Claude, GPT, and agents | Wechatai",
        inLanguage: "en",
      }),
    );
    const homeFaq = homeGraph.find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string }>;
    };
    expect(homeFaq.mainEntity[0].name).toBe("Do I need my own API key?");
  });

  it("documents that clearing Muse history removes bodies without deleting receipts", () => {
    const paragraph = [...parse("/en/developers/muse").querySelectorAll("main p")].find((p) =>
      p.textContent?.includes("delete all session records"),
    );
    expect(paragraph?.textContent).toMatch(
      /(?:reply |response )?bodies from (?:the )?corresponding receipts and (?:the )?result cache/i,
    );
    expect(paragraph?.textContent).toMatch(/retain\w* .*settlement and deduplication/i);
    expect(paragraph?.textContent).toMatch(
      /does not synchronously delete Muse's existing local records, long-term memory or files/i,
    );
  });

  it("keeps the existing Chinese pages and publishes only the approved localized URLs", () => {
    const home = parse("/");
    expect(home.querySelector("h1")?.textContent).toContain("把你的 AI");
    expect(home.querySelector('.site-header-nav a[href="/pricing"]')?.textContent).toBe("价格");
    expect(
      home.querySelector('.landing-pricing .plan-plus a[href="/pricing?interval=year#plan-year"]'),
    ).not.toBeNull();

    const pricing = parse("/pricing");
    expect(pricing.querySelector("h1")?.textContent).toBe("免费开始，按需升级 Plus 或 Pro");
    expect(pricing.querySelector(".pricing-intro-points")?.querySelectorAll("li")).toHaveLength(4);
    expect(pricing.querySelector(".pricing-intro-points")?.textContent).toContain("小薇");
    expect(pricing.querySelector(".plan-plus .plan-note")?.textContent).toContain("省 ¥30.8");
    expect(pricing.querySelector(".plan-pro .plan-badge")?.textContent).toContain("免 API Key");
    expect(pricing.querySelector(".plan-plus h3")?.textContent).toBe("Plus");
    expect(pricing.querySelector(".pricing-faq details summary")?.textContent).toContain(
      "会员费包含模型费用吗？",
    );

    const expected = [
      "/en",
      "/en/bring-your-own-api-key",
      "/en/compare/wechatai-vs-commercial-wechat-ai",
      "/en/compare/wechatai-vs-openclaw",
      "/en/compare/wechatai-vs-wechat-official-ai",
      "/en/developers/grok",
      "/en/developers/hermes",
      "/en/developers/muse",
      "/en/developers/openclaw",
      "/en/developers/plugins",
      ...englishDocs.map(({ path }) => `/en${path}`),
      "/en/pricing",
      "/en/terms",
      "/en/privacy",
      "/en/contact",
      "/en/wechat-agent",
      "/en/wechat-ai",
      "/en/wechat-ai-ban-risk",
      "/en/wechat-bot",
      "/en/wechat-character-card",
      "/en/wechat-claude",
      "/en/wechat-clawbot",
      "/en/wechat-clawbot-models",
      "/en/wechat-deepseek",
      "/en/wechat-glm",
      "/en/wechat-gpt",
      "/en/wechat-grok",
      "/en/wechat-grok-bot",
      "/en/wechat-kimi",
      "/en/wechat-muse",
      "/en/wechat-qwen",
      "/ja",
      "/ja/pricing",
      "/ja/wechat-ai",
      "/ja/wechat-bot",
      "/ja/wechat-claude",
      "/ja/wechat-deepseek",
      "/ja/wechat-glm",
      "/ja/wechat-kimi",
      "/ja/wechat-qwen",
      "/ko",
      "/ko/pricing",
      "/ko/wechat-ai",
      "/ko/wechat-bot",
      "/ko/wechat-claude",
      "/ko/wechat-deepseek",
      "/ko/wechat-glm",
      "/ko/wechat-kimi",
      "/ko/wechat-qwen",
      "/es",
      "/es/pricing",
      "/es/wechat-ai",
      "/es/wechat-bot",
      "/es/wechat-claude",
      "/es/wechat-deepseek",
      "/es/wechat-glm",
      "/es/wechat-kimi",
      "/es/wechat-qwen",
      "/pt",
      "/pt/pricing",
      "/pt/wechat-ai",
      "/pt/wechat-bot",
      "/pt/wechat-claude",
      "/pt/wechat-deepseek",
      "/pt/wechat-glm",
      "/pt/wechat-kimi",
      "/pt/wechat-qwen",
    ].sort();
    expect(publishedLocalizedPaths().sort()).toEqual(expected);
    const retired = expected.filter(
      (path) => path === "/es" || path === "/pt" || path.startsWith("/es/") || path.startsWith("/pt/"),
    );
    expect(retired).toHaveLength(18);
    const deindexed = ["/en/wechat-kimi", "/ja/wechat-kimi", "/ko/wechat-kimi"];
    const sitemap = renderSitemap();
    const localized = [
      ...sitemap.matchAll(/<loc>https:\/\/wechatai\.app(\/(?:en|ja|ko|es|pt)[^<]*)<\/loc>/g),
    ].map(([, path]) => path);
    expect(localized.sort()).toEqual(
      expected.filter((path) => !retired.includes(path) && !deindexed.includes(path)),
    );
    expect(sitemap).not.toContain("<loc>https://wechatai.app/wechat-kimi</loc>");
  });

  it("lists both published DeepSeek tutorial links in the maintenance record", () => {
    const guidePaths = ["/docs/getting-started", "/en/docs/getting-started"];
    const links = guidePaths.map((path) => {
      const deepseek = [...parse(path).querySelectorAll("#next a")].find((link) =>
        link.textContent?.includes("DeepSeek"),
      );
      const href = deepseek?.getAttribute("href");
      expect(href, path).toBeTruthy();
      return href;
    });
    const record = readFileSync("internal-docs/英文侧收缩与步骤词内容.md", "utf8");
    const listedLinks = [...record.matchAll(/^\| `([^`]+)` \| `([^`]+)` \|/gm)].map(
      ([, zh, en]) => [zh, en],
    );
    expect(listedLinks).toContainEqual(links);
  });

  it("routes both getting-started guides to the maintained step tutorials in the same language", () => {
    const cases = [
      {
        guide: "/docs/getting-started",
        clawbot: "/wechat-clawbot#no-reply",
        deepseek: "/docs/deepseek-in-wechat",
        banRisk: "/wechat-ai-ban-risk",
      },
      {
        guide: "/en/docs/getting-started",
        clawbot: "/en/wechat-clawbot#no-reply",
        deepseek: "/en/docs/deepseek-in-wechat",
        banRisk: "/en/wechat-ai-ban-risk",
      },
    ] as const;

    for (const item of cases) {
      const guide = parse(item.guide);
      expect(guide.querySelector(`#start a[href="${item.clawbot}"]`), item.guide).not.toBeNull();
      expect(guide.querySelector(`#next a[href="${item.deepseek}"]`), item.guide).not.toBeNull();
      expect(guide.querySelector(`#next a[href="${item.banRisk}"]`), item.guide).not.toBeNull();

      const clawbot = parse(item.clawbot.split("#")[0]);
      expect(clawbot.querySelector("#no-reply"), item.clawbot).not.toBeNull();
      const englishPrefix = item.guide.startsWith("/en/") ? "/en" : "";
      expect(
        clawbot.querySelector(`#no-reply a[href="${englishPrefix}/docs/faq#no-reply"]`),
        item.clawbot,
      ).not.toBeNull();
      expect(
        clawbot.querySelector(
          `#no-reply a[href="${englishPrefix}/docs/wechat-connection#reconnect"]`,
        ),
        item.clawbot,
      ).not.toBeNull();
      expect(parse(item.deepseek).querySelector("h1")?.textContent, item.deepseek).toContain(
        "DeepSeek",
      );
      expect(parse(item.banRisk).querySelector("#self-check"), item.banRisk).not.toBeNull();
    }

    // English readers must not be sent to the Chinese copies of these pages.
    const english = parse("/en/docs/getting-started");
    for (const href of [
      "/wechat-clawbot#no-reply",
      "/docs/deepseek-in-wechat",
      "/wechat-ai-ban-risk",
    ]) {
      expect(english.querySelector(`#start a[href="${href}"], #next a[href="${href}"]`)).toBeNull();
    }
  });
});
