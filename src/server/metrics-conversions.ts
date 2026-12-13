import { shanghaiDay, shanghaiDaysAgo } from "../shared/analytics";
import type { FunnelEvent } from "../shared/funnel";
import type { FunnelStepStat } from "../shared/funnel-report";
import { getFunnelSummary } from "./analytics";
import { readAnalyticsCoverage, type AnalyticsCoverageReason } from "./analytics-coverage";

export type ConversionStage = {
  stage: FunnelEvent;
  events: number;
  visitorDays: number;
};

export type MetricsConversions = {
  service: "wechatai";
  documentationVersion: "1";
  timezone: "Asia/Shanghai";
  asOf: string;
  window: { from: string; to: string; days: number; includesToday: true };
  dataSource: "first_party_site_analytics";
  coverage: {
    complete: false;
    reason: AnalyticsCoverageReason;
    basis: string | null;
    checkedDay: string;
  };
  semantics: {
    observed: "stored_records_only";
    visitorDays: "sum_of_daily_deduplicated_visitors";
    events: "raw_event_count";
    eventCounts: "independent_events_not_a_cohort";
    conversionRate: null;
    registrationTotal: "GET /api/metrics/traffic conversions.total";
    demoPathExcluded: true;
  };
  funnel: {
    available: false;
    reason: AnalyticsCoverageReason;
    data: null;
    observed: { funnel: ConversionStage[]; side: ConversionStage[] } | null;
  };
};

function stages(stats: FunnelStepStat[]): ConversionStage[] {
  return stats.map(({ name, events, visitorDays }) => ({ stage: name, events, visitorDays }));
}

/**
 * Stored CTA and registration event aggregates. The complete window is always
 * unavailable because historical collection completeness cannot be proven;
 * `observed` exposes the stored counts without turning unknown into zero.
 * No rate is derived: daily-salted visitor hashes do not identify a person
 * across days, and adjacent events may come from different visitors.
 */
export async function readMetricsConversions(
  env: Env,
  days: number,
  at = new Date(),
): Promise<MetricsConversions> {
  const to = shanghaiDay(at);
  const from = shanghaiDaysAgo(days - 1, at);
  const {
    present,
    reason: budgetReason,
    basis: budgetBasis,
  } = await readAnalyticsCoverage(env, to, ["funnel_events", "anonymous_analytics_budget"]);
  const hasFunnel = present.has("funnel_events");
  const hasBudget = present.has("anonymous_analytics_budget");
  const reason: AnalyticsCoverageReason =
    hasFunnel && hasBudget ? budgetReason : "storage_unavailable";
  const observedEnabled = hasFunnel && hasBudget;
  const summary = observedEnabled ? await getFunnelSummary(env, days, at) : null;

  return {
    service: "wechatai",
    documentationVersion: "1",
    timezone: "Asia/Shanghai",
    asOf: at.toISOString(),
    window: { from, to, days, includesToday: true },
    dataSource: "first_party_site_analytics",
    coverage: {
      complete: false,
      reason,
      basis: observedEnabled ? budgetBasis : null,
      checkedDay: to,
    },
    semantics: {
      observed: "stored_records_only",
      visitorDays: "sum_of_daily_deduplicated_visitors",
      events: "raw_event_count",
      eventCounts: "independent_events_not_a_cohort",
      conversionRate: null,
      registrationTotal: "GET /api/metrics/traffic conversions.total",
      demoPathExcluded: true,
    },
    funnel: {
      available: false as const,
      reason,
      data: null,
      observed: summary
        ? {
            funnel: stages(summary.steps),
            side: stages(summary.side),
          }
        : null,
    },
  };
}
