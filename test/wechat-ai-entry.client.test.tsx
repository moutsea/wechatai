import { expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";
import { getPageSeo, renderSeoHead } from "../src/shared/seo";

function parse(path: string) {
  const seo = getPageSeo(path);
  return new DOMParser().parseFromString(
    `<html lang="${seo.htmlLang ?? "zh-CN"}"><head>${renderSeoHead(seo)}</head><body>${renderPublicPage(path)}</body></html>`,
    "text/html",
  );
}

const overviewPages = [
  {
    path: "/wechat-ai",
    heading: "微信 AI：把你的大模型接进微信聊天",
    answerLead: "微信 AI 指的是在微信内直接调用大模型",
    firstQuestion: "微信 AI 是微信官方功能吗？",
  },
  {
    path: "/en/wechat-ai",
    heading: "WeChat AI: bring your own model into WeChat chat",
    answerLead: "WeChat AI means calling a large language model directly inside WeChat",
    firstQuestion: "Is WeChat AI an official WeChat feature?",
  },
] as const;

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
] as const)(
  "shows both first-screen topic links and keeps CTA and footer on %s",
  (path, aiHref, aiLabel, grokHref, grokLabel) => {
    const document = parse(path);
    const links = [...document.querySelectorAll<HTMLAnchorElement>(".landing-copy > p.hero-link a")];
    expect(links.map((link) => [link.getAttribute("href"), link.textContent])).toEqual([
      [aiHref, aiLabel],
      [grokHref, grokLabel],
    ]);
    expect(document.querySelectorAll(".landing-copy .hero-actions .button")).toHaveLength(2);
    expect(document.querySelector(`.landing-footer a[href="${aiHref}"]`)).not.toBeNull();
  },
);

it.each([
  {
    source: "/wechat-deepseek",
    scope: "#start-here",
    href: "/wechat-ai",
    crossLanguageHref: "/en/wechat-ai",
    label: "微信 AI 接入指南",
    heading: overviewPages[0].heading,
  },
  {
    source: "/en/wechat-deepseek",
    scope: "#start-here",
    href: "/en/wechat-ai",
    crossLanguageHref: "/wechat-ai",
    label: "WeChat AI setup guide",
    heading: overviewPages[1].heading,
  },
  {
    source: "/docs/getting-started",
    scope: "#next",
    href: "/wechat-ai",
    crossLanguageHref: "/en/wechat-ai",
    label: "微信 AI 接入指南",
    heading: overviewPages[0].heading,
  },
  {
    source: "/en/docs/getting-started",
    scope: "#next",
    href: "/en/wechat-ai",
    crossLanguageHref: "/wechat-ai",
    label: "WeChat AI setup guide",
    heading: overviewPages[1].heading,
  },
])(
  "links $source to the same-language WeChat AI overview",
  ({ source, scope, href, crossLanguageHref, label, heading }) => {
    const document = parse(source);
    const link = document.querySelector<HTMLAnchorElement>(`${scope} a[href="${href}"]`);
    expect(link?.textContent).toBe(label);
    expect(document.querySelector(`${scope} a[href="${crossLanguageHref}"]`)).toBeNull();
    expect(parse(href).querySelector("h1")?.textContent).toBe(heading);
  },
);

it.each([
  ["/wechat-gpt", "/wechat-ai#options", "微信 AI 的几种接入方案"],
  ["/en/wechat-gpt", "/en/wechat-ai#options", "WeChat AI connection options"],
  ["/wechat-ai-ban-risk", "/wechat-ai#options", "微信 AI 的几种接入方案对比"],
  ["/en/wechat-ai-ban-risk", "/en/wechat-ai#options", "WeChat AI options compared"],
  ["/wechat-ai-ban-risk", "/wechat-ai#privacy", "隐私说明"],
  ["/en/wechat-ai-ban-risk", "/en/wechat-ai#privacy", "privacy note"],
  [
    "/compare/wechatai-vs-wechat-official-ai",
    "/wechat-ai#options",
    "微信 AI 的几种接入方案",
  ],
  [
    "/en/compare/wechatai-vs-wechat-official-ai",
    "/en/wechat-ai#options",
    "WeChat AI options compared",
  ],
])("reuses the existing body link %s -> %s", (source, href, label) => {
  const document = parse(source);
  const link = document.querySelector<HTMLAnchorElement>(
    `.seopage-prose > section[id]:not(#faq) a[href="${href}"]`,
  );
  expect(link?.textContent).toBe(label);
  const [target, hash] = href.split("#");
  expect(parse(target).getElementById(hash)).not.toBeNull();
  expect(parse(target).querySelectorAll(`#${hash} h2`)).toHaveLength(1);
});

it.each(overviewPages)(
  "publishes a direct answer and FAQ matching JSON-LD on $path",
  ({ path, answerLead, firstQuestion }) => {
    const document = parse(path);
    const answer = document.querySelector(".seopage-hero .seopage-answer")?.textContent ?? "";
    expect(answer).toContain(answerLead);

    const visibleFaq = [...document.querySelectorAll("#faq details")].map((item) => ({
      question: item.querySelector("summary")?.textContent ?? "",
      answer: item.querySelector("p")?.textContent ?? "",
    }));
    expect(visibleFaq.length).toBeGreaterThan(0);
    expect(visibleFaq[0].question).toBe(firstQuestion);

    const graph = JSON.parse(
      document.querySelector('script[type="application/ld+json"]')!.textContent!,
    )["@graph"] as Array<Record<string, unknown>>;
    const faqPage = graph.find((node) => node["@type"] === "FAQPage") as
      | {
          mainEntity: Array<{
            "@type": string;
            name: string;
            acceptedAnswer: { "@type": string; text: string };
          }>;
        }
      | undefined;
    expect(faqPage?.mainEntity).toEqual(
      visibleFaq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    );
  },
);

it.each([
  ["/", "/wechat-ai"],
  ["/en", "/en/wechat-ai"],
])("keeps the footer WeChat AI entry separate on %s", (path, href) => {
  expect(parse(path).querySelector(`.landing-footer a[href="${href}"]`)).not.toBeNull();
});

it.each([
  ["/compare/wechatai-vs-wechat-official-ai", "/wechat-ai"],
  ["/en/compare/wechatai-vs-wechat-official-ai", "/en/wechat-ai"],
])("keeps the related WeChat AI entry separate on %s", (path, href) => {
  expect(parse(path).querySelector(`.seopage-related a[href="${href}"]`)).not.toBeNull();
});

it.each(overviewPages)("keeps $path section anchors for cross-page links", ({ path }) => {
  const document = parse(path);
  for (const id of ["options", "privacy"]) {
    expect(document.getElementById(id), `${path}#${id}`).not.toBeNull();
  }
});
