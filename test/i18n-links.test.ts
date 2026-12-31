import { describe, expect, it } from "vitest";
import "../src/shared/i18n/load";
import {
  hasRegisteredTranslation,
  localizedPath,
  publishedTranslations,
  splitLocalePath,
} from "../src/shared/i18n";
import { localizedHref } from "../src/client/locale";
import { renderPublicPage } from "../src/client/prerender";

const NON_CONTENT_PREFIXES = [
  "/app",
  "/register",
  "/login",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
  "/api/",
  "/images/",
];

function isContentHref(href: string) {
  if (!href.startsWith("/") || href.startsWith("//")) return false;
  if (href.endsWith(".md")) return false;
  const path = href.split(/[?#]/, 1)[0];
  if (path === "/llms.txt" || path === "/favicon.svg") return false;
  return !NON_CONTENT_PREFIXES.some((prefix) => path === prefix || path.startsWith(prefix));
}

function contentHrefs(html: string) {
  return [
    ...new Set(
      [...html.matchAll(/href="([^"]+)"/g)]
        .map((match) => match[1])
        .filter(isContentHref),
    ),
  ];
}

describe("public content link language", () => {
  it("resolves the current language first, then the same English page", () => {
    expect(localizedHref("ja", "/wechat-ai#cost")).toBe("/ja/wechat-ai#cost");
    expect(localizedHref("ja", "/docs/commands?ref=footer#flags")).toBe(
      "/en/docs/commands?ref=footer#flags",
    );
    expect(localizedHref("es", "/wechat-muse")).toBe("/en/wechat-muse");
    expect(localizedHref("en", "/wechat-ai")).toBe("/en/wechat-ai");
    // No current or English page exists: keep the source path, never invent a prefix.
    expect(localizedHref("ja", "/docs/not-registered")).toBe("/docs/not-registered");
    // Registered Japanese workspace routes keep their prefix; registration keeps the locale return.
    expect(localizedHref("ja", "/app/tasks/task-1")).toBe("/ja/app/tasks/task-1");
    expect(localizedHref("ja", "/register")).toBe("/register?returnTo=%2Fja%2Fapp");
  });

  it("keeps every public link on non-Chinese pages in the page language or English", () => {
    const pages = publishedTranslations().filter(
      (page) => !(page.path === "/app" || page.path.startsWith("/app/")),
    );
    const violations: string[] = [];
    for (const page of pages) {
      const pagePath = localizedPath(page.locale, page.path);
      const html = renderPublicPage(pagePath);
      for (const href of contentHrefs(html)) {
        const path = href.split(/[?#]/, 1)[0];
        const target = splitLocalePath(path);
        if (target) {
          if (!hasRegisteredTranslation(target.locale, target.path))
            violations.push(`${pagePath} -> ${href} targets an unregistered ${target.locale} page`);
          continue;
        }
        violations.push(`${pagePath} -> ${href} has no ${page.locale} or English page`);
      }
    }
    expect(violations).toEqual([]);
  });
});
