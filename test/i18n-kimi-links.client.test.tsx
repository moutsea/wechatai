import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { PageMetadata } from "../src/client/seo";
import { LocaleProvider } from "../src/client/locale";
import { renderPublicPage } from "../src/client/prerender";
import { alternateLocales, localizedPath } from "../src/shared/i18n";
import { getPageSeo, renderSeoHead, SITE_URL } from "../src/shared/seo";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const kimiPages = [
  ["/wechat-kimi", "zh-CN", "微信接入 Kimi：从 KimiSeek 一键导入开始"],
  [
    "/en/wechat-kimi",
    "en",
    "Connect Kimi to WeChat: start with KimiSeek one-click import",
  ],
  ["/ja/wechat-kimi", "ja-JP", "KimiSeek で Kimi を WeChat に接続する方法"],
  ["/ko/wechat-kimi", "ko-KR", "KimiSeek로 Kimi를 WeChat에 연결하는 방법"],
  ["/es/wechat-kimi", "es", "Conectar Kimi a WeChat mediante KimiSeek"],
  ["/pt/wechat-kimi", "pt-BR", "Como conectar o Kimi ao WeChat pelo KimiSeek"],
] as const;

function parseHtml(html: string) {
  return new DOMParser().parseFromString(html, "text/html");
}

function relatedLinks(path: string) {
  return [...parseHtml(renderPublicPage(path)).querySelectorAll(".seopage-related a")].map(
    (link) => link.getAttribute("href") ?? "",
  );
}

it.each(kimiPages)(
  "serves %s with localized body, self canonical and noindex",
  (path, htmlLang, h1) => {
    const seo = getPageSeo(path);
    expect(seo.indexable).toBe(false);
    expect(seo.canonical).toBe(`${SITE_URL}${path}`);
    expect(seo.htmlLang ?? "zh-CN").toBe(htmlLang);
    expect(seo.alternates).toBeUndefined();
    const head = renderSeoHead(seo);
    expect(head).toContain('content="noindex, follow"');
    expect(head).toContain(`rel="canonical" href="${SITE_URL}${path}"`);
    expect(head).not.toContain("hreflang=");

    const doc = parseHtml(renderPublicPage(path));
    expect(doc.querySelector("h1")?.textContent).toBe(h1);
    expect(doc.body.textContent).not.toContain("这个页面没有找到。");
    expect(doc.querySelector(".site-language-trigger")).not.toBeNull();
    for (const href of relatedLinks(path)) {
      const target = href.split("#", 1)[0];
      expect(target.startsWith("/"), href).toBe(true);
      expect(getPageSeo(target).canonical, href).toBe(`${SITE_URL}${target}`);
    }
  },
);

it("keeps Kimi language switching on published paths", () => {
  expect(alternateLocales("/wechat-kimi")).toEqual(["zh-CN", "en", "ja", "ko"]);
  for (const locale of alternateLocales("/wechat-kimi")) {
    const path = localizedPath(locale, "/wechat-kimi");
    expect(getPageSeo(path).canonical).toBe(`${SITE_URL}${path}`);
    expect(renderPublicPage(path)).not.toContain("这个页面没有找到。");
  }
});

it.each([
  "/wechat-clawbot-models",
  "/en/wechat-clawbot-models",
  "/wechat-glm",
  "/en/wechat-glm",
  "/ja/wechat-glm",
  "/ko/wechat-glm",
  "/es/wechat-glm",
  "/pt/wechat-glm",
])("removes the Kimi recommendation from %s", (path) => {
  expect(
    relatedLinks(path).some((href) => href.split(/[?#]/, 1)[0].endsWith("/wechat-kimi")),
  ).toBe(false);
});

it.each([
  ["/wechat-qwen", "/wechat-kimi", "微信接入 Kimi：从 KimiSeek 一键导入开始"],
  [
    "/en/wechat-qwen",
    "/en/wechat-kimi",
    "Connect Kimi to WeChat: start with KimiSeek one-click import",
  ],
  ["/ja/wechat-qwen", "/ja/wechat-kimi", "KimiSeek で Kimi を WeChat に接続する方法"],
  ["/ko/wechat-qwen", "/ko/wechat-kimi", "KimiSeek로 Kimi를 WeChat에 연결하는 방법"],
  ["/es/wechat-qwen", "/es/wechat-kimi", "Conectar Kimi a WeChat mediante KimiSeek"],
  ["/pt/wechat-qwen", "/pt/wechat-kimi", "Como conectar o Kimi ao WeChat pelo KimiSeek"],
])("keeps the Qwen recommendation to the localized Kimi page on %s", (qwen, kimi, h1) => {
  expect(relatedLinks(qwen)).toContain(kimi);
  const target = parseHtml(renderPublicPage(kimi));
  expect(target.querySelector("h1")?.textContent).toBe(h1);
  expect(target.body.textContent).not.toContain("这个页面没有找到。");
});

it.each(["ja", "ko", "es", "pt"])(
  "links to ClawBot access requirements on the %s Kimi page",
  (locale) => {
    const doc = parseHtml(renderPublicPage(`/${locale}/wechat-kimi`));
    expect(doc.querySelector(".seopage-faq")?.textContent).not.toContain("](/wechat-clawbot)");
    expect(doc.querySelector('.seopage-related a[href="/en/wechat-clawbot"]')).not.toBeNull();
  },
);

it("updates robots when navigating to Kimi and restores the indexable page robots", async () => {
  document.head
    .querySelectorAll("[data-seo]")
    .forEach((node) => node.remove());
  const seo = getPageSeo("/wechat-qwen");
  document.head.insertAdjacentHTML("beforeend", renderSeoHead(seo));
  document.documentElement.lang = seo.htmlLang ?? "zh-CN";
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  function Nav() {
    const navigate = useNavigate();
    return (
      <>
        <button type="button" onClick={() => navigate("/wechat-kimi")}>
          to-kimi
        </button>
        <button type="button" onClick={() => navigate("/wechat-qwen")}>
          to-qwen
        </button>
      </>
    );
  }
  try {
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={["/wechat-qwen"]}>
          <LocaleProvider>
            <PageMetadata />
            <Nav />
          </LocaleProvider>
        </MemoryRouter>,
      ),
    );
    const buttons = [...container.querySelectorAll("button")];
    await act(async () => buttons[0].click());
    await vi.waitFor(() => {
      expect(
        document.head
          .querySelector('link[data-seo][rel="canonical"]')
          ?.getAttribute("href"),
      ).toBe("https://wechatai.app/wechat-kimi");
      expect(
        document.head.querySelector('meta[data-seo][name="robots"]')?.getAttribute("content"),
      ).toBe("noindex, follow");
    });
    await act(async () => buttons[1].click());
    await vi.waitFor(() => {
      expect(
        document.head
          .querySelector('link[data-seo][rel="canonical"]')
          ?.getAttribute("href"),
      ).toBe("https://wechatai.app/wechat-qwen");
      expect(
        document.head.querySelector('meta[data-seo][name="robots"]')?.getAttribute("content"),
      ).toBe("index, follow, max-image-preview:large");
    });
  } finally {
    await act(async () => root.unmount());
    container.remove();
    document.head
      .querySelectorAll("[data-seo]")
      .forEach((node) => node.remove());
  }
});
