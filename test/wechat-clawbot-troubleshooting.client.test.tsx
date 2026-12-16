import { describe, expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";
import { llmsText } from "../src/shared/llms-docs";
import { getPageSeo } from "../src/shared/seo";

const cases = [
  {
    path: "/wechat-clawbot",
    h1: "微信 ClawBot 找不到入口或扫码失败怎么排查",
    overviewHref: "/wechat-ai",
    faqHref: "/docs/faq#no-reply",
    reconnectHref: "/docs/wechat-connection#reconnect",
    qrFaq: "二维码过期或扫不出来，需要新建链接吗？",
    qrRetry: {
      confirm: /已扫码但待确认时，先回手机微信完成确认/,
      regenerate: /二维码还有效但确实扫不出时，点击「重新生成二维码」/,
      expired: /页面提示二维码已过期时，点击「获取二维码」/,
      originalLink: /选中原链接/,
    },
    markers: [
      /我 → 设置 → 功能 → 插件 → 微信 ClawBot/,
      /更新微信/,
      /完全退出微信/,
      /微伴无法替你开通/,
      /没有绕过插件入口的绑定方式/,
      /连接新的 OpenClaw/,
      /另一台设备/,
      /重新生成/,
      /旧二维码、旧截图都不能复用/,
    ],
    removed: [/ClawBot 是什么/, /会不会封号/, /群聊/],
  },
  {
    path: "/en/wechat-clawbot",
    h1: "WeChat ClawBot entry missing or QR scan failing: how to troubleshoot",
    overviewHref: "/en/wechat-ai",
    faqHref: "/en/docs/faq#no-reply",
    reconnectHref: "/en/docs/wechat-connection#reconnect",
    qrFaq: "The QR code expired or will not scan. Do I need a new link?",
    qrRetry: {
      confirm: /If you have scanned the code and confirmation is pending, finish confirming in WeChat on your phone first/,
      regenerate: /If the QR code is still valid but will not scan, click “Generate new QR code”/,
      expired: /If the page says the QR code has expired, click “Get QR code”/,
      originalLink: /select the original link/i,
    },
    markers: [
      /Me → Settings → Features → Plugins → WeChat ClawBot/,
      /fully quit and reopen/,
      /Wechatai cannot enable it for you/,
      /no binding method that bypasses the plugin entry/,
      /Connect a new OpenClaw/,
      /computer or another device/,
      /generate a new code/,
      /Old QR codes and screenshots cannot be reused/,
    ],
    removed: [/What ClawBot is/, /banned/, /group chat/],
  },
] as const;

describe("ClawBot entry and scan troubleshooting pages", () => {
  it.each([
    {
      path: "/wechat-clawbot",
      confirmation: /已扫码但待确认时，回到手机微信完成确认。/,
      retry: /二维码过期或确实扫不出时，在「微信连接」选中原链接重新获取二维码再扫。/,
    },
    {
      path: "/en/wechat-clawbot",
      confirmation: /If you have scanned the code and confirmation is pending, complete it on your phone in WeChat\./,
      retry: /If the QR code expires or cannot be scanned, select the original link under WeChat connection and generate a new QR code\./,
    },
  ])("$path distinguishes pending confirmation from a failed scan in its summary", (item) => {
    const document = new DOMParser().parseFromString(renderPublicPage(item.path), "text/html");
    const summary = document.querySelector(".seopage-answer")?.textContent ?? "";
    expect(summary).toMatch(item.confirmation);
    expect(summary).toMatch(item.retry);
  });

  it.each(cases)("$path focuses on entry, missing entry, and scan failure", (item) => {
    const seo = getPageSeo(item.path);
    expect(seo.indexable).toBe(true);
    expect(seo.canonical).toBe(`https://wechatai.app${item.path}`);
    expect(seo.title).not.toMatch(/How to Use the WeChat ClawBot Plugin|绑定、入口与不回复/);
    expect(seo.description).toMatch(
      item.path.startsWith("/en/") ? /entry|scan|QR/i : /入口|扫码|二维码/,
    );

    const document = new DOMParser().parseFromString(renderPublicPage(item.path), "text/html");
    expect(document.querySelector("h1")?.textContent).toBe(item.h1);
    for (const id of ["entry", "missing", "scan", "scan-fail", "no-reply"]) {
      expect(document.querySelector(`#${id}`), `${item.path}#${id}`).not.toBeNull();
    }

    const text = document.querySelector("main")?.textContent ?? "";
    for (const marker of item.markers) expect(text, item.path).toMatch(marker);
    for (const removed of item.removed) expect(text, item.path).not.toMatch(removed);

    const related = document.querySelector(".seopage-related");
    expect(related?.querySelector(`a[href="${item.overviewHref}"]`)).not.toBeNull();
    const wrongOverview = item.path.startsWith("/en/") ? "/wechat-ai" : "/en/wechat-ai";
    expect(related?.querySelector(`a[href="${wrongOverview}"]`)).toBeNull();

    const noReply = document.querySelector("#no-reply");
    expect(noReply?.querySelector(`a[href="${item.faqHref}"]`)).not.toBeNull();
    expect(noReply?.querySelector(`a[href="${item.reconnectHref}"]`)).not.toBeNull();
    expect(noReply?.querySelector("table")).toBeNull();
    expect(noReply?.textContent).not.toMatch(/24 小时|24 hours/);
  });

  it.each(cases)("$path keeps visible FAQ and FAQPage schema in sync", (item) => {
    const seo = getPageSeo(item.path);
    const graph = seo.structuredData?.["@graph"] as
      | Array<Record<string, unknown>>
      | undefined;
    const schema = graph?.find((node) => node["@type"] === "FAQPage") as
      | {
          mainEntity: Array<{
            name: string;
            acceptedAnswer: { text: string };
          }>;
        }
      | undefined;
    expect(schema?.mainEntity.length).toBeGreaterThan(0);

    const visible = [
      ...new DOMParser()
        .parseFromString(renderPublicPage(item.path), "text/html")
        .querySelectorAll("#faq details"),
    ].map((details) => ({
      question: details.querySelector("summary")?.textContent?.trim(),
      answer: details.querySelector("p")?.textContent?.trim(),
    }));
    expect(visible).toEqual(
      schema?.mainEntity.map((entry) => ({
        question: entry.name,
        answer: entry.acceptedAnswer.text,
      })),
    );
  });

  it.each(cases)("$path gives the correct action for each QR code state", (item) => {
    const document = new DOMParser().parseFromString(renderPublicPage(item.path), "text/html");
    const faq = [...document.querySelectorAll("#faq details")].find(
      (details) => details.querySelector("summary")?.textContent === item.qrFaq,
    );
    const surfaces = {
      FAQ: faq?.querySelector("p")?.textContent ?? "",
      "step four": document.querySelector(".seopage-steps > li:nth-child(4) small")?.textContent ?? "",
    };

    for (const [surface, copy] of Object.entries(surfaces)) {
      expect.soft(copy, surface).toMatch(item.qrRetry.confirm);
      expect.soft(copy, surface).toMatch(item.qrRetry.regenerate);
      expect.soft(copy, surface).toMatch(item.qrRetry.expired);
      expect.soft(copy, surface).toMatch(item.qrRetry.originalLink);
    }
  });

  it("keeps the bilingual page alternates and llms summary aligned", () => {
    const zh = getPageSeo("/wechat-clawbot");
    const en = getPageSeo("/en/wechat-clawbot");
    expect(zh.alternates).toEqual([
      { hreflang: "zh-CN", href: "https://wechatai.app/wechat-clawbot" },
      { hreflang: "en", href: "https://wechatai.app/en/wechat-clawbot" },
      { hreflang: "x-default", href: "https://wechatai.app/wechat-clawbot" },
    ]);
    expect(en.alternates).toEqual(zh.alternates);

    expect(llmsText).toContain(
      "入口检查、找不到入口的处理、插件内扫码与二维码过期排查。",
    );
    expect(llmsText).not.toContain("插件入口、扫一扫绑定步骤、不回复排查。");
  });
});
