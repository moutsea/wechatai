import { BUILTIN_CHAT_ID, BUILTIN_IMAGE_CREDITS } from "../shared/credits";
import type { Snapshot } from "../shared/types";

export function proChatIntro(data: Snapshot, connected: boolean) {
  if (data.currentSession?.pluginInstanceId || data.defaultModelId !== BUILTIN_CHAT_ID) {
    return "已有会话保留原配置。发送 /wx channels 可切换到「微伴内置」，使用 Pro 内置聊天和生图。";
  }
  return `内置 DeepSeek Flash 已就绪，${connected ? "打开微信就能聊" : "微信扫码就能聊"}。无需配置 AI 渠道，不用算 Token，只看 credits 余额。发送「@${data.imageShortcut} 一幅山水画」即可生图，每张 ${BUILTIN_IMAGE_CREDITS} credits。`;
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
