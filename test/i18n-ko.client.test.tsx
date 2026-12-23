import { describe, expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";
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

function hanResidue(document: Document) {
  const text = document.body.textContent ?? "";
  const attributes = [...document.querySelectorAll("[alt], [aria-label], [title], [placeholder]")]
    .flatMap((element) =>
      ["alt", "aria-label", "title", "placeholder"].map(
        (name) => element.getAttribute(name) ?? "",
      ),
    )
    .join(" ");
  return `${text} ${attributes}`.match(/\p{Script=Han}+/gu) ?? [];
}

describe("published Korean pages", () => {
  it("serves the Korean homepage with Korean chrome and localized links", () => {
    const document = parse("/ko");
    expect(document.documentElement.lang).toBe("ko-KR");
    expect(document.title).toBe("위챗 AI: DeepSeek, Claude, GPT와 에이전트 | Wechatai");
    expect(document.querySelector("h1")?.textContent).toContain("당신의 AI를");
    expect(document.querySelector("h1")?.textContent).toContain("위챗으로");

    const header = document.querySelector(".site-header-nav");
    expect(header?.querySelector('a[href="/ko"]')?.textContent).toBe("홈");
    expect(header?.querySelector('a[href="/ko/pricing"]')?.textContent).toBe("가격");
    // /ko/docs is not registered, so the header falls back to the English docs page.
    expect(header?.querySelector('a[href="/en/docs"]')?.textContent).toBe("문서");
    expect(header?.querySelector('a[href="/ko#how"]')).not.toBeNull();

    const image = document.querySelector(".hero-connections img");
    expect(image?.getAttribute("src")).toBe("/images/landing/ai-wechat-connections-en.webp");
    expect(image?.getAttribute("alt")).toContain("위챗");

    expect(document.querySelectorAll(".landing-pricing .plan")).toHaveLength(3);
    expect(
      document.querySelector('.landing-pricing .plan-plus a[href="/ko/pricing?interval=year#plan-year"]'),
    ).not.toBeNull();

    const footer = document.querySelector(".landing-footer");
    expect(footer?.querySelector('a[href="/ko/pricing"]')?.textContent).toBe(
      "가격 및 무료 크레딧",
    );
    expect(footer?.querySelector('a[href="/ko/wechat-ai"]')?.textContent).toBe(
      "위챗 AI 어시스턴트",
    );

    expect(document.querySelectorAll(".landing-faq details")).toHaveLength(7);
    expect(document.querySelector(".landing-faq summary")?.textContent).toContain(
      "모델 API 키를 직접 준비해야 하나요?",
    );
    expect(hanResidue(document)).toEqual([]);
  });

  it("renders Korean pricing copy, plans, FAQ, estimator and JSON-LD", () => {
    const document = parse("/ko/pricing");
    expect(document.documentElement.lang).toBe("ko-KR");
    expect(document.title).toBe(
      "무료, Plus, Pro 요금 비교 · Pro 내장 채팅과 이미지 생성 | Wechatai",
    );
    expect(document.querySelector("h1")?.textContent).toBe(
      "무료로 시작하고 Plus 또는 Pro로 업그레이드하세요",
    );
    expect(document.querySelector('meta[property="og:locale"]')?.getAttribute("content")).toBe(
      "ko_KR",
    );
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://wechatai.app/ko/pricing",
    );

    const planTitles = [...document.querySelectorAll(".plan h3")].map((node) => node.textContent);
    expect(planTitles).toEqual(["무료", "Plus", "Pro"]);
    expect(document.querySelector(".plan-plus .plan-price strong")?.textContent).toBe("¥88");
    expect(document.querySelector(".plan-plus .plan-price-unit")?.textContent).toBe("/ 년");
    expect(document.querySelectorAll(".pricing-faq details")).toHaveLength(8);
    expect(document.querySelector(".pricing-estimate summary")?.textContent).toContain(
      "하루 사용량 예측하기",
    );
    expect(document.querySelector(".cost-estimator h2")?.textContent).toBe(
      "먼저 텍스트 사용량을 예측하세요",
    );
    expect(document.querySelector(".cost-results strong")?.textContent).toBe("18 크레딧");
    expect(document.querySelector(".seopage-related h2")?.textContent).toBe("계속 알아보기");
    expect(document.querySelector('.pricing-breadcrumb a[href="/ko"]')?.textContent).toBe("홈");

    const graph = JSON.parse(
      document.querySelector('script[type="application/ld+json"]')!.textContent!,
    )["@graph"] as Array<Record<string, unknown>>;
    const service = graph.find((node) => node["@type"] === "Service")!;
    expect(service.name).toBe("Wechatai 무료, Plus 및 Pro");
    expect(service.serviceType).toBe("위챗 AI 연결 서비스");
    expect((service.offers as Array<Record<string, unknown>>).map((offer) => offer.name)).toEqual([
      "무료",
      "Plus 월간",
      "Plus 연간",
      "Pro 월간",
      "Pro 연간",
    ]);
    const faq = graph.find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string }>;
    };
    expect(faq.mainEntity).toHaveLength(7);
    expect(faq.mainEntity[0].name).toBe("멤버십 요금에 모델 비용이 포함되나요?");
    expect(JSON.stringify(graph)).not.toMatch(/页面未找到|价格与方案|免费版/);
    expect(hanResidue(document)).toEqual([]);
  });

  it("shows how Plus members enable Xiaowei on the Korean homepage", () => {
    const scene = parse("/ko").querySelector(".use-case-cloud .use-case-copy p");
    expect(scene?.textContent).toMatch(
      /서비스가 열리면 Plus 회원은 .*텍스트 모델.*설정한 뒤 플러그인 페이지에서 .*직접 활성화/,
    );
  });

  it("shows the same Xiaowei activation requirements in the Korean pricing FAQ and FAQPage", () => {
    const document = parse("/ko/pricing");
    const question = "Plus의 Xiaowei AI는 무엇을 할 수 있나요?";
    const details = [...document.querySelectorAll(".pricing-faq details")].find(
      (item) => item.querySelector("summary")?.textContent === question,
    );
    const answer = details?.querySelector(".pricing-faq-answer p")?.textContent;
    const graph = JSON.parse(
      document.querySelector('script[type="application/ld+json"]')!.textContent!,
    )["@graph"];
    const faq = graph.find((node: { "@type": string }) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    expect(answer).toMatch(
      /서비스가 열리면 Plus 회원은 .*텍스트 모델.*설정한 뒤 플러그인 페이지에서 .*직접 활성화/,
    );
    expect(faq.mainEntity.find((item) => item.name === question)?.acceptedAnswer.text).toBe(answer);
  });

  it.each([
    ["/", "/en", "/ko", "/ja"],
    ["/pricing", "/en/pricing", "/ko/pricing", "/ja/pricing"],
    ["/wechat-ai", "/en/wechat-ai", "/ko/wechat-ai", "/ja/wechat-ai"],
    ["/wechat-bot", "/en/wechat-bot", "/ko/wechat-bot", "/ja/wechat-bot"],
    ["/wechat-deepseek", "/en/wechat-deepseek", "/ko/wechat-deepseek", "/ja/wechat-deepseek"],
  ])("publishes self-canonicals and reciprocal hreflang for %s", (zh, en, ko, ja) => {
    const expected = {
      "zh-CN": `${SITE_URL}${zh}`,
      en: `${SITE_URL}${en}`,
      "ja-JP": `${SITE_URL}${ja}`,
      "ko-KR": `${SITE_URL}${ko}`,
      "x-default": `${SITE_URL}${zh}`,
    };
    for (const path of [zh, en, ko]) {
      const head = parse(path).head;
      const canonical = [...head.querySelectorAll('link[rel="canonical"]')];
      expect.soft(canonical.map((link) => link.getAttribute("href")), path).toEqual([
        `${SITE_URL}${path}`,
      ]);
      for (const [lang, href] of Object.entries(expected)) {
        const alternates = [...head.querySelectorAll(`link[rel="alternate"][hreflang="${lang}"]`)];
        expect.soft(alternates.map((link) => link.getAttribute("href")), `${path}: ${lang}`)
          .toEqual([href]);
      }
    }
  });

  it("renders the Korean WeChat AI landing page with localized chrome and links", () => {
    const document = parse("/ko/wechat-ai");
    expect(document.documentElement.lang).toBe("ko-KR");
    expect(document.title).toBe("위챗 AI 어시스턴트: 내 대형 모델을 위챗에 연결 | Wechatai");
    expect(document.querySelector("h1")?.textContent).toBe(
      "위챗 AI: 내 대형 모델을 위챗 대화에 연결",
    );
    expect(document.querySelector(".seopage-skip")?.textContent).toBe("본문으로 건너뛰기");
    expect(document.querySelector(".seopage-breadcrumb a")?.getAttribute("href")).toBe("/ko");
    expect(document.querySelector("#seopage-faq-title")?.textContent).toBe("자주 묻는 질문");
    expect(document.querySelector(".seopage-cta h2")?.textContent).toBe(
      "연결 조건을 확인하고 위챗 AI 설정을 시작하세요",
    );
    expect(document.querySelector('.seopage-related a[href="/ko/wechat-deepseek"]')).not.toBeNull();
    expect(document.querySelector('.seopage-related a[href="/en/wechat-gpt"]')).not.toBeNull();
    expect(document.querySelector('.seopage-hero a[href="/ko/pricing#estimate"]')).not.toBeNull();
    expect(document.querySelectorAll("#faq details")).toHaveLength(6);
    expect(document.querySelector("#faq summary")?.textContent).toContain(
      "위챗 AI는 위챗 공식 기능인가요?",
    );
    expect(hanResidue(document)).toEqual([]);
  });

  it("attributes the Xiaowei model and separate API fees correctly in all descriptions", () => {
    const document = parse("/ko/wechat-ai");
    for (const selector of [
      'meta[name="description"]',
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
    ]) {
      const description = document.querySelector(selector)?.getAttribute("content");
      expect(description, selector).toContain("Xiaowei는 사용자가 설정한 모델을 사용");
      expect(description, selector).toContain("모델 API 요금은 서비스 제공자에게 별도로 지불");
    }
  });

  it("limits the Korean DeepSeek recommendation to the capabilities on the Chinese landing page", () => {
    const item = [...parse("/ko/wechat-ai").querySelectorAll("#models li")].find((node) =>
      node.textContent?.startsWith("DeepSeek"),
    );
    expect(item?.textContent).toContain("중국어에 강해 일상 질의응답과 글쓰기");
    expect(item?.textContent).not.toContain("한국어");
  });

  it("renders the Korean DeepSeek landing page with its CTA and cost estimator link", () => {
    const document = parse("/ko/wechat-deepseek");
    expect(document.title).toBe(
      "위챗에서 DeepSeek 사용하는 방법: 연결 방식, 요금, 가이드 | Wechatai",
    );
    expect(document.querySelector("h1")?.textContent).toBe(
      "위챗에서 DeepSeek을 쓰고 싶다면 여기서 시작하세요",
    );
    expect(document.querySelector(".seopage-actions a")?.textContent).toBe(
      "DeepSeek 위챗 가이드 보기",
    );
    expect(document.querySelector(".seopage-actions a")?.getAttribute("href")).toBe(
      "/en/docs/deepseek-in-wechat",
    );
    const pricing = document.querySelector('.seopage-actions a[href="/ko/pricing#estimate"]');
    expect(pricing?.textContent).toBe("먼저 사용 비용 예측");
    expect(document.querySelectorAll("#faq details")).toHaveLength(8);
    expect(document.querySelector("#faq summary")?.textContent).toContain(
      "위챗에서 DeepSeek을 어떻게 사용하나요?",
    );
    expect(document.body.textContent).toContain("ClawBot 진입점");
    expect(hanResidue(document)).toEqual([]);
  });

  it("renders the Korean WeChat bot comparison without Chinese copy", () => {
    const document = parse("/ko/wechat-bot");
    expect(document.title).toBe("위챗 봇 만드는 방법: 세 가지 경로와 위험 경계 | Wechatai");
    expect(document.querySelector("h1")?.textContent).toBe(
      "위챗 봇 만드는 방법: 먼저 경로를 고르세요",
    );
    expect(document.querySelectorAll("#faq details")).toHaveLength(5);
    expect(document.querySelector('.seopage-related a[href="/ko/wechat-ai"]')?.textContent)
      .toContain("위챗 AI 연결 방식 비교");
    expect(document.querySelector(".seopage-compare-table")).toBeNull();
    expect(document.body.textContent).toContain("ClawBot 플러그인");
    expect(hanResidue(document)).toEqual([]);
  });

  it("publishes only the registered Korean URLs and 404s the rest", () => {
    expect(publishedLocalizedPaths().filter((path) => path.startsWith("/ko")).sort()).toEqual([
      "/ko",
      "/ko/pricing",
      "/ko/wechat-ai",
      "/ko/wechat-bot",
      "/ko/wechat-claude",
      "/ko/wechat-deepseek",
      "/ko/wechat-glm",
      "/ko/wechat-kimi",
      "/ko/wechat-qwen",
    ]);
    const sitemap = renderSitemap();
    for (const path of [
      "/ko",
      "/ko/pricing",
      "/ko/wechat-ai",
      "/ko/wechat-bot",
      "/ko/wechat-deepseek",
    ]) {
      const lastmod = getPageSeo(path).canonical && "2026-11-21";
      expect(sitemap).toContain(
        `<loc>${SITE_URL}${path}</loc><lastmod>${lastmod}</lastmod>`,
      );
    }
    expect(sitemap).not.toContain("https://wechatai.app/ko/docs");
    expect(sitemap).not.toContain("https://wechatai.app/ko/wechat-gpt");
    expect(sitemap).not.toContain("https://wechatai.app/ko/wechat-kimi");
    expect(sitemap).not.toContain("https://wechatai.app/wechat-kimi");

    for (const path of ["/ko/docs", "/ko/wechat-gpt"]) {
      const seo = getPageSeo(path);
      expect(seo.indexable, path).toBe(false);
      expect(seo.canonical, path).toBeUndefined();
      expect(renderPublicPage(path), path).toContain("这个页面没有找到。");
      expect(renderPublicPage(path), path).not.toContain("site-language");
    }
  });
});
