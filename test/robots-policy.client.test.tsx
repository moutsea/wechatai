import "../src/shared/i18n/load";
import robots from "../public/robots.txt?raw";
import { describe, expect, it } from "vitest";
import {
  localizedDashboardPaths,
  PRIVATE_PATHS,
  PUBLIC_PATHS,
  publishedLocalizedPaths,
} from "../src/shared/seo";

type Directive = "allow" | "disallow";
type Rule = { directive: Directive; path: string };
type Group = { agents: string[]; rules: Rule[] };

function parseRobots(text: string): Group[] {
  const groups: Group[] = [];
  let group: Group | undefined;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/#.*/, "").trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const directive = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (directive === "user-agent") {
      if (!group || group.rules.length > 0) {
        group = { agents: [], rules: [] };
        groups.push(group);
      }
      group.agents.push(value.toLowerCase());
    } else if ((directive === "allow" || directive === "disallow") && group) {
      group.rules.push({ directive, path: value });
    }
  }
  return groups;
}

const groups = parseRobots(robots);

function rulesFor(agent: string): Rule[] {
  const group = groups.find((item) => item.agents.includes(agent));
  if (!group) throw new Error(`${agent}: robots.txt group missing`);
  return group.rules;
}

function ruleMatches(pattern: string, url: string): boolean {
  const anchored = pattern.endsWith("$");
  const literal = anchored ? pattern.slice(0, -1) : pattern;
  const source = literal.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(url);
}

function isBlocked(agent: string, url: string): boolean {
  const [match] = rulesFor(agent)
    .filter((rule) => ruleMatches(rule.path, url))
    .sort((a, b) => b.path.length - a.path.length || (a.directive === "allow" ? -1 : 1));
  return match?.directive === "disallow";
}

const nonContentPaths = [
  ...PRIVATE_PATHS,
  ...localizedDashboardPaths(),
  "/app/tasks/deployment-smoke",
  "/en/app/tasks/deployment-smoke",
  "/admin",
  "/billing",
  "/credits",
  "/sessions",
  "/tasks",
  "/channels",
  "/invite",
  "/invite/referral-code",
] as const;

const contentPaths = [
  ...PUBLIC_PATHS,
  ...publishedLocalizedPaths(),
  "/guide",
  "/sitemap.xml",
  "/robots.txt",
  "/llms.txt",
  "/developers/plugins.md",
  "/api/plugins/protocol",
] as const;

describe("robots crawl policy", () => {
  it("blocks private application and legacy paths for Bingbot and generic crawlers", () => {
    for (const agent of ["bingbot", "*"]) {
      for (const path of nonContentPaths) {
        expect(isBlocked(agent, path), `${agent}: ${path}`).toBe(true);
      }
      expect(isBlocked(agent, "/api/private")).toBe(true);
    }
  });

  it("keeps content pages, sitemap and the protocol endpoint crawlable", () => {
    for (const agent of ["bingbot", "*"]) {
      for (const path of contentPaths) {
        expect(isBlocked(agent, path), `${agent}: ${path}`).toBe(false);
      }
    }
    expect(robots).toContain("Sitemap: https://wechatai.app/sitemap.xml");
  });

  it("blocks query-string duplicates without blocking canonical content", () => {
    for (const agent of ["bingbot", "*"]) {
      for (const path of [
        "/?utm_source=bing",
        "/pricing?utm_source=bing",
        "/docs?from=navigation",
      ]) {
        expect(isBlocked(agent, path), `${agent}: ${path}`).toBe(true);
      }
      expect(isBlocked(agent, "/")).toBe(false);
      expect(isBlocked(agent, "/pricing")).toBe(false);
      expect(isBlocked(agent, "/docs")).toBe(false);
    }
  });
});
