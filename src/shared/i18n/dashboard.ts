import type { Locale } from "./index";
import type { ChatSession, Snapshot } from "../types";
import { dashboardCopy as zh } from "./zh-CN/copy/dashboard";
import { dashboardCopy as en } from "./en/copy/dashboard";
import { dashboardCopy as es } from "./es/copy/dashboard";
import { dashboardCopy as ja } from "./ja/copy/dashboard";
import { dashboardCopy as ko } from "./ko/copy/dashboard";
import { dashboardCopy as pt } from "./pt/copy/dashboard";

export const dashboardCopy = { "zh-CN": zh, en, es, ja, ko, pt } satisfies Record<
  Locale,
  typeof zh
>;

export function localizedSessionTitle(locale: Locale, session: Pick<ChatSession, "title" | "autoTitle">) {
  return hasDefaultSessionTitle(session) ? dashboardCopy[locale].dashboard.newConversation : session.title;
}

export function formatCopy(template: string, values: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token));
}

export function hasDefaultSessionTitle(session: Pick<ChatSession, "title" | "autoTitle">) {
  // Older sessions predate the flag and used the original default title as their marker.
  return session.autoTitle ?? session.title === zh.dashboard.newConversation;
}

export function sessionChannelName(locale: Locale, session: Snapshot["currentSession"]) {
  // A real channel can have the same name as either system label.
  if (!session || session.channelId) return session?.channelName;
  if (session.channelName === zh.dashboard.remoteAgent) return dashboardCopy[locale].dashboard.remoteAgent;
  if (session.channelName === zh.dashboard.executionModelUnavailable)
    return dashboardCopy[locale].dashboard.executionModelUnavailable;
  return session.channelName;
}

export function sessionAssistantName(
  locale: Locale,
  { currentSession: session, plugins }: Pick<Snapshot, "currentSession" | "plugins">,
) {
  if (!session || session.channelId) return session?.assistantName;
  const plugin = plugins?.find((p) => p.id === session.pluginInstanceId);
  if (plugin) return plugin.name;
  const copy = dashboardCopy[locale].dashboard;
  if (session.assistantName === zh.dashboard.deletedPlugin) return copy.deletedPlugin;
  if (session.assistantName === zh.dashboard.model) return copy.model;
  if (session.assistantName === zh.dashboard.cloudName) return copy.cloudName;
  return session.assistantName;
}
