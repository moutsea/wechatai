import { anonymousAnalyticsDailyLimit } from "./analytics-budget";

export type AnalyticsCoverageReason =
  | "storage_unavailable"
  | "collection_disabled"
  | "collection_budget_limited"
  | "coverage_unknown";

/**
 * Probe the tables one analytics report depends on and reuse the current-day
 * budget evidence shared by the traffic and conversion reports. Historical
 * coverage cannot be inferred from reserved permits, so the base reason stays
 * `coverage_unknown` unless the current configuration proves a narrower case.
 */
export async function readAnalyticsCoverage(
  env: Env,
  day: string,
  tables: readonly string[],
): Promise<{
  present: ReadonlySet<string>;
  reason: AnalyticsCoverageReason;
  basis: string | null;
}> {
  const names = [...new Set(tables)];
  const rows = await env.DB.prepare(
    `SELECT name FROM sqlite_master WHERE type='table' AND name IN (${names.map(() => "?").join(",")})`,
  )
    .bind(...names)
    .all<{ name: string }>();
  const present = new Set((rows.results ?? []).map((row) => row.name));
  const hasBudget = present.has("anonymous_analytics_budget");
  const limit = anonymousAnalyticsDailyLimit(env);
  // Only today's current permit availability can be compared with the current limit.
  const reserved = hasBudget
    ? await env.DB.prepare("SELECT reserved FROM anonymous_analytics_budget WHERE day=?")
        .bind(day)
        .first<number>("reserved")
    : null;
  let reason: AnalyticsCoverageReason = "coverage_unknown";
  let basis: string | null = null;
  if (!hasBudget) reason = "storage_unavailable";
  else if (limit === 0) {
    reason = "collection_disabled";
    basis = "current_budget_config";
  } else if (reserved !== null && reserved >= limit) {
    reason = "collection_budget_limited";
    basis = "current_day_permits_fully_reserved";
  }
  return { present, reason, basis };
}
