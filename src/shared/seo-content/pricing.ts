import type { SeoPage } from "../seo-pages";
import { BILLING_OFFERS } from "../billing-offers";
import { BUILTIN_IMAGE_CREDITS, IMAGE_CREDITS, PLAN_CREDIT_DEFAULTS, PRO_MONTHLY_CREDITS, TOPUP_PATH } from "../credits";
import { WECHAT_LINK_LIMITS } from "../wechat-links";
import { DEFAULT_LOCALE, type Locale } from "../i18n";
import { pricingCopyFor } from "../i18n/copy";
import { approxYuan, creditExample } from "../pricing-copy";

const monthly = BILLING_OFFERS.find((offer) => offer.id === "plus_monthly")!;
const yearly = BILLING_OFFERS.find((offer) => offer.id === "plus_yearly")!;
const monthlyPrice = `¥${monthly.amount / 100}/月`;
const yearlyPrice = `¥${yearly.amount / 100}/年`;

const example = creditExample("zh-CN");
const packs = BILLING_OFFERS.filter((offer) => offer.kind === "credits")
  .map((offer) => `¥${offer.amount / 100} / ${offer.credits} credits`)
  .join("、");
const answer = "开通 Pro，用微信扫码就能聊天、生图。无需 API Key，用量自动换算成 credits。";
const introPoints = [
  `免费版：微信文字问答，赠 ${PLAN_CREDIT_DEFAULTS.free} credits`,
  `Plus：附件、插件、${WECHAT_LINK_LIMITS.plus} 个微信连接、网页记录`,
  `Pro：免配 AI 渠道，每月 ${PRO_MONTHLY_CREDITS.toLocaleString("zh-CN")} credits`,
  "自备模型与小薇的 API 费用另付服务商",
];

export const pricingPage: SeoPage = {
  path: "/pricing",
  kind: "pricing",
  title: `免费版、Plus 与 Pro 定价 · 免配 AI 渠道，扫码即用`,
  description: `Pro 内置聊天和生图，无需配置 AI 渠道。免费版一次性赠送 ${PLAN_CREDIT_DEFAULTS.free} credits，可试算每天用量。Plus ${monthlyPrice}或 ${yearlyPrice}，单次购买，不自动续费。自备模型与小薇的 API 费用另付。`,
  eyebrow: "价格与方案",
  h1: "免费开始，按需升级 Plus 或 Pro",
  lede: answer,
  answer,
  introPoints,
  primaryKeyword: "微信 AI 价格",
  secondaryKeywords: ["微伴 价格", "微信 ai 收费", "微信 ai 免费额度", "clawbot 收费吗"],
  highlights: [],
  sections: [],
  faq: [
    {
      question: "会员费包含模型费用吗？",
      answer:
        "Pro 内置聊天和生图仅扣 credits，无需另付 API 费用。自备模型和小薇的 API 费用另付模型服务商。已有 Muse、Hermes、OpenClaw 沿用各自的模型与费用配置。",
      guide: { label: "了解模型配置", href: "/docs/channels-models" },
    },
    {
      question: "credits 怎么用？每天的额度会累积吗？",
      answer: `Pro 每月发放 ${PRO_MONTHLY_CREDITS.toLocaleString('zh-CN')} credits。同一余额按服务计费。以 ${example.input} 个未命中输入和 ${example.output} 个输出为例，Pro 内置聊天消耗 ${example.builtin} credits，自备模型消耗 ${example.own} credits。内置生图每张 ${BUILTIN_IMAGE_CREDITS} credits，含提示词。自备 API 生图每张 ${IMAGE_CREDITS} credits，提示词另计。免费版一次性赠送 ${PLAN_CREDIT_DEFAULTS.free} credits，未使用余额跨日保留。Plus 每天赠送 ${PLAN_CREDIT_DEFAULTS.plus} credits，当天有效、不累积。服务通知的 Webhook 推送不扣 credits。`,
      guide: { label: "查看完整计费规则", href: "/docs/credits" },
    },
    {
      question: "额度用完了怎么办？",
      answer: `立即补充额度可购买加油包。Pro 用户预购 Plus 不会增加当期额度。可选加油包有 ${packs}。加油包无需 Plus，购买的 credits 长期有效；购买加油包不会解锁 Plus 专属功能。`,
      guide: { label: "查看 credits 加油包", href: "/app" + TOPUP_PATH },
    },
    {
      question: "Plus 的小薇 AI 能做什么？",
      answer:
        "小薇是在微伴云端运行的助手，可以处理文件、生成文档并执行任务，将结果发回微信。无需自行安装或部署，配置文本模型后即可启用。执行次数、存储额度与服务状态以插件页为准；模型 API 费用另付。",
      guide: { label: "认识小薇与使用条件", href: "/xiaowei" },
    },
    {
      question: "Plus 多少钱？会自动续费吗？",
      answer: `Plus ${monthlyPrice}，或 ${yearlyPrice}（折合约 ${approxYuan(yearly.amount / 12)}/月）。新购买的会员均为单次付费，不自动续费；提前续费会顺延有效期。到期未续费则恢复免费版，已购买的 credits 保留。历史自动续费订阅可在「管理订阅」中取消后续续费。`,
    },
    {
      question: "购买后可以退款吗？",
      answer:
        "如需退款，请提供订单信息联系我们。我们会根据实际订单、使用情况及适用法律处理，具体以服务协议为准。",
      guide: { label: "联系支持", href: "/contact" },
    },
    {
      question: "开始使用前，需要准备什么？",
      answer:
        "先确认手机微信已有 ClawBot 入口，微伴无法替账号开通该入口。Pro 内置聊天和生图，扫码连接后即可使用。自备模型和小薇需准备模型 API Key，自备生图还需配置图片模型与插件。手机扫码连接时，可用电脑或另一台设备展示二维码。",
      guide: { label: "查看入门教程", href: "/docs/getting-started" },
    },
  ],
  related: [
    { label: "微信接入 Muse 托管助理", href: "/wechat-muse" },
    { label: "对比微信 AI 接入方案", href: "/compare" },
  ],
  updatedAt: "2026-12-12",
};

/**
 * Page-owned copy for the rendered pricing page and its JSON-LD. Structure,
 * paths, amounts and links stay on `pricingPage`; only wording changes.
 */
export function pricingPageFor(locale: Locale = DEFAULT_LOCALE): SeoPage {
  const copy = pricingCopyFor(locale);
  if (!copy) return pricingPage;
  return {
    ...pricingPage,
    title: copy.seo.title,
    description: copy.seo.description,
    eyebrow: copy.seo.eyebrow,
    h1: copy.seo.h1,
    lede: copy.seo.lede,
    answer: copy.seo.answer,
    introPoints: copy.seo.introPoints,
    primaryKeyword: copy.seo.primaryKeyword,
    secondaryKeywords: copy.seo.secondaryKeywords,
    faq: copy.seo.faq,
    related: copy.seo.related,
  };
}
