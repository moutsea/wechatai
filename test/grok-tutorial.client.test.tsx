import { afterAll, expect, it, vi } from "vitest";
import { renderPublicPage } from "../src/client/prerender";
import { workspaceLabel } from "../src/client/workspace-copy";
import * as pages from "../src/shared/seo-pages";
import {
  clearRegisteredTranslations,
  publishedTranslations,
  registerTranslations,
} from "../src/shared/i18n";

const landingPath = "/wechat-grok-bot";
const tutorialPath = "/docs/grok-bot";
const registrations = publishedTranslations();
const render = (path: string) =>
  new DOMParser().parseFromString(renderPublicPage(path), "text/html");

afterAll(() => {
  vi.restoreAllMocks();
  clearRegisteredTranslations();
  for (const page of registrations) registerTranslations(page.locale, [page]);
});

it.each([
  ["zh-CN", ""],
  ["en", "/en"],
])("publishes a complete %s tutorial", (locale, prefix) => {
  const path = prefix + tutorialPath;
  expect(render(prefix + "/docs").querySelector(`main a[href="${path}"]`)).toBeTruthy();
  const article = render(path).querySelector("article.docs-prose")!;
  const words = new Intl.Segmenter(locale, { granularity: "word" }).segment(article.textContent!);
  expect(Array.from(words).filter((word) => word.isWordLike).length).toBeGreaterThanOrEqual(250);
  expect(article.querySelector("#register table")).toBeTruthy();
  if (locale === "en") {
    const library = article.querySelector("#add")?.textContent;
    expect(library).toContain(workspaceLabel("en", "添加另一组配置"));
    const registration = article.querySelector("#register");
    const controlLabels = Array.from(
      registration?.querySelectorAll("ol strong") ?? [],
      (node) => node.textContent,
    );
    expect(controlLabels).toContain(workspaceLabel("en", "生成配置指令"));
    expect(controlLabels).toContain(workspaceLabel("en", "复制配置指令"));
    expect(registration?.textContent).toContain("生成配置指令");
    expect(article.querySelector("#first-task figcaption")?.textContent).toContain(
      "configuration created in Chinese",
    );
  }
  expect(article.querySelectorAll("#first-task .docs-plugin-bubble")).toHaveLength(3);
  expect(article.querySelectorAll("#troubleshoot tbody tr")).toHaveLength(5);
  const developer = prefix + "/developers/grok";
  expect(article.querySelector(`#register a[href="${developer}"]`)).toBeTruthy();
  expect(render(developer).querySelector(`main a[href="${path}"]`)).toBeTruthy();
  const landingAvailable = !!render(prefix + landingPath).querySelector("main#seopage-content");
  expect(!!article.querySelector(`a[href="${prefix + landingPath}"]`)).toBe(landingAvailable);
});

it("links both ways in each language when its landing page is published", () => {
  const findPage = pages.findSeoPage;
  const source = { ...findPage("/wechat-muse")!, path: landingPath, related: [] };
  vi.spyOn(pages, "findSeoPage").mockImplementation((path) =>
    path === landingPath ? source : findPage(path),
  );
  registerTranslations("en", [{ ...source, content: { ...source, h1: "Grok Bot for WeChat" } }]);
  for (const prefix of ["", "/en"]) {
    const tutorial = prefix + tutorialPath;
    const landing = prefix + landingPath;
    expect(render(landing).querySelector(`.seopage-related a[href="${tutorial}"]`)).toBeTruthy();
    expect(render(tutorial).querySelector(`.docs-prose a[href="${landing}"]`)).toBeTruthy();
  }
});
