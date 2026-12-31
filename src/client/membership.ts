import { BUILTIN_CHAT_ID, BUILTIN_IMAGE_CREDITS } from "../shared/credits";
import type { Locale } from "../shared/i18n";
import { formatCopy } from "../shared/i18n/dashboard";
import { proCopy } from "../shared/i18n/pro";
import type { Snapshot } from "../shared/types";

// A Pro upgrade preserves the selected conversation, including its provider or plugin.
export function usesBuiltInChat(data: Snapshot) {
  return (
    data.plan === "pro" &&
    !data.currentSession?.pluginInstanceId &&
    (data.currentSession?.assistantId ?? data.defaultModelId) === BUILTIN_CHAT_ID
  );
}

export function proImageCopy(locale: Locale, shortcut: Snapshot["imageShortcut"]) {
  const copy = proCopy[locale];
  // The command is assigned by the server to avoid conflicts with personal shortcuts.
  return {
    command: shortcut ? formatCopy(copy.image, { shortcut }) : "",
    price: formatCopy(copy.price, { cost: BUILTIN_IMAGE_CREDITS }),
  };
}

export function proChatIntro(data: Snapshot, connected: boolean, locale: Locale) {
  const copy = proCopy[locale];
  if (!usesBuiltInChat(data)) return copy.existing;
  const { command, price } = proImageCopy(locale, data.imageShortcut);
  return [connected ? copy.open : copy.scan, copy.chat, command, price].filter(Boolean).join(" ");
}

export function membershipExpiry(value: number, includeTime = false, locale = "zh-CN") {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(includeTime ? ({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const) : {}),
  }).format(value);
}
