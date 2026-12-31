/**
 * 首页问答与 FAQPage 结构化数据共用的事实源。
 * 价格与额度来自共享常量，教程链接在可见回答后展示。
 */
import { PLAN_CREDIT_DEFAULTS } from "./credits";
import { homeCopy as homeCopyEn } from "./i18n/en/copy/home";
import { homeCopy as homeCopyEs } from "./i18n/es/copy/home";
import { homeCopyPt } from "./i18n/pt/copy/home";
import { homeCopy as homeCopyJa } from "./i18n/ja/copy/home";
import { homeCopy as homeCopyKo } from "./i18n/ko/copy/home";
import type { Locale } from "./i18n";
import { PLUGIN_LIMITS } from "./plugin-access";
import { WECHAT_LINK_LIMITS } from "./wechat-links";
import { PLUS_MONTHLY_YUAN, PLUS_YEARLY_YUAN } from "./pricing-copy";

const yuan = (value: number) => `¥${value}`;

export type LandingFaqItem = {
  question: string;
  answer: string;
  guide: { href: string; label: string };
};

export const LANDING_FAQ: readonly LandingFaqItem[] = [
  {
    question: "需要自己准备 API Key 吗？",
    answer:
      "Pro 内置 DeepSeek Flash 和前沿顶级生图模型，微信扫码即用。无需配置 AI 渠道、填写 API Key 或计算 Token，聊天和生图只扣 credits。使用自备模型或小薇需配置自己的模型 API Key，模型费用另付服务商。接入已有 Muse、Hermes 或 OpenClaw，沿用各自的模型配置；只接收服务通知则不需要模型 Key。",
    guide: { href: "/docs/channels-models", label: "查看 API Key 与模型配置教程" },
  },
  {
    question: "免费版有额度吗？会过期吗？",
    answer: `有。免费版永久免费，一次性赠送 ${PLAN_CREDIT_DEFAULTS.free} credits，支持 ${WECHAT_LINK_LIMITS.free} 个微信连接、${PLUGIN_LIMITS.free} 个插件配置。一次性赠额长期有效，用完后不再补发；模型 API 费用另付服务商。`,
    guide: { href: "/pricing#estimate", label: "估算自己的每日用量" },
  },
  {
    question: "Plus 多少钱？比免费版多什么？",
    answer: `Plus ${yuan(PLUS_MONTHLY_YUAN)}/月或 ${yuan(PLUS_YEARLY_YUAN)}/年，每天 ${PLAN_CREDIT_DEFAULTS.plus} credits、${WECHAT_LINK_LIMITS.plus} 个微信连接，插件配置不限，支持图片与文件输入，还可启用小薇 AI 云端助手。小薇需配置模型，模型 API 费用另付；月付与年付权益相同，单次购买，不自动续费。`,
    guide: { href: "/xiaowei", label: "了解小薇能做什么与使用条件" },
  },
  {
    question: "支持哪些模型？",
    answer:
      "支持接入 DeepSeek、Claude、GPT，以及 Kimi、通义千问、MiniMax 等模型，在同一个微信里按需切换。可使用官方或兼容渠道，具体可用模型取决于服务商和你的 API Key；图片、工具等能力也需模型与渠道支持。",
    guide: { href: "/docs/channels-models", label: "查看支持的渠道与模型配置" },
  },
  {
    question: "微信机器人怎么选接入路线？",
    answer:
      "想在自己的微信里和 AI 单聊，可以用微信 ClawBot 插件。想给团队发内部通知，可以选企业微信自建应用。用非官方协议让个人号自动回复好友有封号风险。",
    guide: { href: "/wechat-bot", label: "比较三条微信机器人接入路线与风险" },
  },
  {
    question: "从注册到在微信里聊上，要几步？",
    answer:
      "先确认微信有 ClawBot 入口。Pro 用户扫码连接微信即可发消息。使用自备模型时，先填写 API Key 并配置模型；手机浏览时，用电脑或另一台设备展示二维码。已有 Agent 可按对应指南连接，无需另配本站模型。",
    guide: { href: "/docs/getting-started", label: "跟着入门教程开始" },
  },
  {
    question: "可以先不注册，看看界面上有什么吗？",
    answer:
      "可以。公开教程有配置步骤和真实界面截图，无需注册即可阅读；首页的对话、任务和扫码展示是功能示意。注册、扫码和使用 Pro 内置模型均无需 API Key。自备模型和小薇需要单独配置。",
    guide: { href: "/docs/getting-started", label: "先看配置步骤与界面" },
  },
  {
    question: "API Key 和聊天记录存在哪？",
    answer:
      "API Key 加密保存在微伴服务端，用于向你配置的服务商发起请求，不会下发到浏览器。聊天记录归属于你的账号；免费版不能在网页查看历史正文，但可以删除会话。删除微伴记录不会删除微信或服务商的副本。",
    guide: { href: "/privacy", label: "查看隐私政策与数据处理范围" },
  },
] as const;

/** English questions and answers; links stay identical to the Chinese source. */
export const LANDING_FAQ_EN: readonly LandingFaqItem[] = homeCopyEn.faq;
export const LANDING_FAQ_KO: readonly LandingFaqItem[] = homeCopyKo.faq;

/** Japanese questions and answers; doc links fall back to the Chinese guides. */
export const LANDING_FAQ_JA: readonly LandingFaqItem[] = homeCopyJa.faq;

/** Spanish questions and answers; doc links fall back to the Chinese guides. */
export const LANDING_FAQ_ES: readonly LandingFaqItem[] = homeCopyEs.faq;

/** Brazilian Portuguese questions and answers; links mirror the Chinese source. */
export const LANDING_FAQ_PT: readonly LandingFaqItem[] = homeCopyPt.faq;

/** Selects the FAQ copy used by both the rendered page and its FAQPage JSON-LD. */
export function landingFaq(locale: Locale): readonly LandingFaqItem[] {
  return locale === "en" ? LANDING_FAQ_EN
    : locale === "ja" ? LANDING_FAQ_JA
    : locale === "ko" ? LANDING_FAQ_KO
    : locale === "es" ? LANDING_FAQ_ES
    : locale === "pt" ? LANDING_FAQ_PT
    : LANDING_FAQ;
}
