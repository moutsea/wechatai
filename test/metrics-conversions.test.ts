import { env, createExecutionContext } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import funnelMigration from "../migrations/0016_funnel_events.sql?raw";
import budgetMigration from "../migrations/0020_analytics_budget.sql?raw";
import worker from "../src/server/index";
import { getFunnelSummary } from "../src/server/analytics";
import { readMetricsConversions, type MetricsConversions } from "../src/server/metrics-conversions";
import { FUNNEL_SIDE_EVENTS, FUNNEL_STEPS, type FunnelSummary } from "../src/shared/funnel-report";
import usageGuide from "../docs/metrics-conversions.md?raw";

const at = new Date("2026-11-25T08:00:00.000Z");
const token = "test-only-conversions-token-0123456789abcdef";
let logs: MockInstance[];

beforeEach(async () => {
  for (const migration of [funnelMigration, budgetMigration])
    await env.DB.exec(migration.replace(/^--.*$/gm, "").replace(/\n/g, " "));
  await env.DB.batch(
    ["funnel_events", "anonymous_analytics_budget"].map((table) =>
      env.DB.prepare(`DELETE FROM ${table}`),
    ),
  );
  logs = ["log", "info", "warn", "error"].map((method) =>
    vi.spyOn(console, method as "log" | "info" | "warn" | "error").mockImplementation(() => {}),
  );
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function bindings(overrides: Record<string, unknown> = {}): Env {
  return {
    ...env,
    METRICS_API_TOKEN: token,
    ANALYTICS_DAILY_EVENT_BUDGET: "10000",
    API_LIMIT: { limit: vi.fn(async () => ({ success: true })) },
    ...overrides,
  } as unknown as Env;
}
function request(
  b = bindings(),
  query = "",
  headers: Record<string, string> = { authorization: `Bearer ${token}` },
) {
  return worker.fetch(
    new Request(`https://wechatai.app/api/metrics/conversions${query}`, { headers }),
    b,
    createExecutionContext(),
  );
}
function consoleText() {
  return logs.flatMap((spy) => spy.mock.calls.map((args) => args.map(String).join(" "))).join("\n");
}
async function event(
  name: string,
  overrides: { day?: string; visitor?: string; path?: string; session?: string } = {},
) {
  const row = {
    day: "2026-11-25",
    visitor: "visitor-fixture",
    path: "/",
    session: "SESSION_SENTINEL",
    ...overrides,
  };
  await env.DB.prepare(
    "INSERT INTO funnel_events(day,name,props,path,visitor_hash,session_id,country,device,created_at,event_id) VALUES (?,?,?,?,?,?,?,?,?,?)",
  )
    .bind(
      row.day,
      name,
      JSON.stringify({ fixture: "PROPS_SENTINEL" }),
      row.path,
      row.visitor,
      row.session,
      "COUNTRY_SENTINEL",
      "DEVICE_SENTINEL",
      at.getTime(),
      crypto.randomUUID(),
    )
    .run();
}
function stages(summary: FunnelSummary) {
  return {
    funnel: summary.steps.map(({ name, events, visitorDays }) => ({
      stage: name,
      events,
      visitorDays,
    })),
    side: summary.side.map(({ name, events, visitorDays }) => ({
      stage: name,
      events,
      visitorDays,
    })),
  };
}

describe("conversion stored aggregates", () => {
  it("matches the documented example using a synthetic stored dataset", async () => {
    await event("hero_cta_click", { visitor: "cta-visitor" });
    await event("hero_cta_click", { visitor: "cta-visitor" });
    await event("signup_submit", { visitor: "signup-visitor" });
    await event("verify_sent", { visitor: "signup-visitor" });
    const json = usageGuide.match(/```json\n([\s\S]*?)\n```/)![1];
    expect(await readMetricsConversions(bindings(), 1, at)).toEqual(JSON.parse(json));
  });

  it("reuses the shared funnel window, daily dedup, /demo exclusion and stage order", async () => {
    await event("hero_cta_click", { day: "2026-11-24", visitor: "same" });
    await event("hero_cta_click", { visitor: "same" });
    await event("hero_cta_click", { visitor: "same" });
    await event("signup_submit", { visitor: "other" });
    await event("signup_submit", { path: "/demo", visitor: "demo" });
    await event("verify_done", { path: "/demo/workbench", visitor: "demo" });
    await event("unknown_event", { visitor: "unknown" });
    await event("verify_sent", { day: "2026-11-20", visitor: "old" });

    const report = await readMetricsConversions(bindings(), 2, at);
    const summary = await getFunnelSummary(env, 2, at);
    expect(report.window).toEqual({ ...summary.range, includesToday: true });
    expect(report.coverage).toEqual({
      complete: false,
      reason: "coverage_unknown",
      basis: null,
      checkedDay: "2026-11-25",
    });
    expect(report.funnel.observed).toEqual(stages(summary));
    expect(report.funnel.observed!.funnel.map((row) => row.stage)).toEqual(
      FUNNEL_STEPS.map((step) => step.name),
    );
    expect(report.funnel.observed!.side.map((row) => row.stage)).toEqual(
      FUNNEL_SIDE_EVENTS.map((step) => step.name),
    );
    expect(report.funnel.observed!.funnel.find((row) => row.stage === "signup_submit")).toEqual({
      stage: "signup_submit",
      events: 1,
      visitorDays: 1,
    });
    expect(report.funnel.observed!.funnel.find((row) => row.stage === "verify_done")).toEqual({
      stage: "verify_done",
      events: 0,
      visitorDays: 0,
    });
    expect(report.funnel.observed!.side.find((row) => row.stage === "hero_cta_click")).toEqual({
      stage: "hero_cta_click",
      events: 3,
      visitorDays: 2,
    });
    expect(JSON.stringify(report)).not.toContain("unknown_event");
    expect(report.funnel.available).toBe(false);
    expect(report.funnel.data).toBeNull();
  });

  it("reports known collection limits while keeping the stored aggregate", async () => {
    await event("signup_submit");
    const disabled = await readMetricsConversions(
      bindings({ ANALYTICS_DAILY_EVENT_BUDGET: "0" }),
      7,
      at,
    );
    expect(disabled.coverage).toMatchObject({
      complete: false,
      reason: "collection_disabled",
      basis: "current_budget_config",
    });
    expect(disabled.funnel.observed!.funnel[0]).toEqual({
      stage: "signup_submit",
      events: 1,
      visitorDays: 1,
    });

    await env.DB.prepare("INSERT INTO anonymous_analytics_budget VALUES (?,32,16)")
      .bind("2026-11-25")
      .run();
    const limited = await readMetricsConversions(
      bindings({ ANALYTICS_DAILY_EVENT_BUDGET: "32" }),
      7,
      at,
    );
    expect(limited.coverage).toMatchObject({
      reason: "collection_budget_limited",
      basis: "current_day_permits_fully_reserved",
    });
    expect(limited.funnel.observed!.funnel[0].events).toBe(1);
  });
});

describe("conversion availability", () => {
  it.each(["funnel_events", "anonymous_analytics_budget"])(
    "marks storage unavailable when %s is missing",
    async (table) => {
      await event("signup_submit");
      await env.DB.exec(`DROP TABLE ${table}`);
      const report = await readMetricsConversions(bindings(), 7, at);
      expect(report.coverage).toEqual({
        complete: false,
        reason: "storage_unavailable",
        basis: null,
        checkedDay: "2026-11-25",
      });
      expect(report.funnel).toEqual({
        available: false,
        reason: "storage_unavailable",
        data: null,
        observed: null,
      });
    },
  );

  it("does not depend on page views or signup attribution tables", async () => {
    await event("signup_submit");
    const report = await readMetricsConversions(bindings(), 7, at);
    expect(report.funnel.observed!.funnel[0]).toEqual({
      stage: "signup_submit",
      events: 1,
      visitorDays: 1,
    });
  });

  it("returns a safe 503 for a malformed or failing database", async () => {
    await env.DB.exec("DROP TABLE funnel_events; CREATE TABLE funnel_events (id INTEGER)");
    try {
      const response = await request(bindings(), "?days=7");
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ error: "unavailable" });
      expect(consoleText()).toContain('"reason":"internal_error"');
      expect(consoleText()).not.toContain("no such column");
    } finally {
      await env.DB.exec("DROP TABLE funnel_events");
    }

    const failing = await request(
      bindings({
        DB: {
          prepare() {
            throw new Error("SQL person@example.test SENTINEL");
          },
        },
      }),
      "?other=QUERY_SENTINEL",
    );
    expect(failing.status).toBe(503);
    expect(await failing.json()).toEqual({ error: "unavailable" });
    expect(consoleText()).not.toMatch(/SENTINEL|person@example.test|SQL/);
  });
});

describe("conversion HTTP boundary", () => {
  it("returns only the documented fields without credentials, sessions or PII", async () => {
    await event("signup_submit", { visitor: "VISITOR_SENTINEL" });
    const sql: string[] = [];
    const database = new Proxy(env.DB, {
      get(target, key) {
        if (key === "prepare")
          return (query: string) => {
            sql.push(query);
            return target.prepare(query);
          };
        const value = Reflect.get(target, key, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const response = await request(bindings({ DB: database }), "?days=7", {
      authorization: `Bearer ${token}`,
      cookie: "COOKIE_SENTINEL",
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const report = await response.json<MetricsConversions>();
    expect(Object.keys(report).sort()).toEqual(
      [
        "service",
        "documentationVersion",
        "timezone",
        "asOf",
        "window",
        "dataSource",
        "coverage",
        "semantics",
        "funnel",
      ].sort(),
    );
    expect(Object.keys(report.coverage).sort()).toEqual(
      ["complete", "reason", "basis", "checkedDay"].sort(),
    );
    expect(Object.keys(report.funnel).sort()).toEqual(
      ["available", "reason", "data", "observed"].sort(),
    );
    expect(Object.keys(report.funnel.observed!).sort()).toEqual(["funnel", "side"].sort());
    expect(Object.keys(report.funnel.observed!.funnel[0]).sort()).toEqual(
      ["stage", "events", "visitorDays"].sort(),
    );
    const text = JSON.stringify(report) + consoleText();
    for (const value of [
      token,
      "VISITOR_SENTINEL",
      "SESSION_SENTINEL",
      "PROPS_SENTINEL",
      "COUNTRY_SENTINEL",
      "DEVICE_SENTINEL",
      "visitor_hash",
      "session_id",
      "event_id",
      "user_id",
      "props",
    ])
      expect(text).not.toContain(value);
    expect(consoleText()).toContain('"route":"/api/metrics/conversions"');
    expect(sql.length).toBeGreaterThan(0);
    expect(sql.every((query) => /^(SELECT|WITH)\b/.test(query.trim()))).toBe(true);
  });

  it.each([
    "",
    "0",
    "-1",
    "91",
    "1.5",
    "1e2",
    "0x7",
    " 7",
    "7 ",
    "NaN",
    "Infinity",
    "7abc",
    "07.0",
  ])("rejects invalid days %s before querying D1", async (days) => {
    const prepare = vi.fn(() => {
      throw new Error("DB_SENTINEL");
    });
    const response = await request(
      bindings({ DB: { prepare } }),
      `?days=${encodeURIComponent(days)}`,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_query" });
    expect(prepare).not.toHaveBeenCalled();
    expect(consoleText()).toContain('"reason":"invalid_query"');
    expect(consoleText()).not.toContain("SENTINEL");
  });

  it.each([
    ["", 7],
    ["?days=1", 1],
    ["?days=07", 7],
    ["?days=90", 90],
  ] as const)("uses the administrator window semantics for %s", async (query, days) => {
    const response = await request(bindings(), query);
    expect(response.status).toBe(200);
    expect((await response.json<MetricsConversions>()).window.days).toBe(days);
  });

  it.each([undefined, "", "Bearer ", "Bearer wrong", `Basic ${token}`])(
    "rejects invalid credentials %s without business reads",
    async (authorization) => {
      const prepare = vi.fn(() => {
        throw new Error("DB_SENTINEL");
      });
      const response = await request(
        bindings({ DB: { prepare } }),
        "",
        authorization === undefined ? {} : { authorization },
      );
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "unauthorized" });
      expect(prepare).not.toHaveBeenCalled();
      expect(consoleText()).not.toContain("SENTINEL");
    },
  );
});
