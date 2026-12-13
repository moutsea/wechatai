import { PLAN_CREDIT_DEFAULTS } from "../credits";
import type { SeoPage } from "../seo-pages";

const howToAnswer =
  "想在微信里用自选 AI 模型，先检查手机微信「设置 → 插件」里是否有「微信 ClawBot」。有入口时，可在微伴生成连接二维码并用 ClawBot 扫码，再配置自己的模型 API Key，回到微信 ClawBot 单聊发消息。";

const recommendationAnswer =
  "微信 AI 助手可以按用途选。只需微信自带的搜索和问答，先试账号已开放的内置功能。想在 ClawBot 单聊用自己的模型 API Key，或接入已有的 OpenClaw、Hermes 等助手，可以选微伴。需要群聊自动回复时，应选明确支持该场景的方案。";

const noSubscriptionAnswer = `在微信 ClawBot 单聊使用微伴的普通文字 AI，无需订阅。免费版一次性赠送 ${PLAN_CREDIT_DEFAULTS.free} credits，用完后可按需单次购买加油包。普通模型聊天需要自备 API Key，模型 API 费用由模型服务商另计。`;

export const wechatAiAnswerPages = [
  {
    path: "/wechat-ai-how-to",
    kind: "article",
    title: "微信里怎么用 AI？ClawBot 单聊接入步骤",
    description: "先在手机微信检查 ClawBot 入口，再用微伴扫码绑定、配置自选模型并在单聊验证连接。",
    eyebrow: "微信 AI 问答",
    h1: "微信里怎么用 AI？",
    lede: "用微信 ClawBot 扫码连接微伴，配置模型后就能在微信单聊里发送问题。",
    answer: howToAnswer,
    primaryKeyword: "微信里怎么用 AI",
    secondaryKeywords: ["微信怎么接入 AI", "如何在微信里和 AI 聊天"],
    highlights: [],
    sections: [
      {
        id: "setup",
        title: "绑定后在原单聊测试",
        body: "1. 在微伴的「微信连接」页生成二维码。用手机微信打开「设置 → 插件 → 微信 ClawBot → 扫一扫」并完成绑定。\n2. 回到该 ClawBot 单聊发送 `/wx help`，确认微信连接可以收发消息。\n3. 在微伴「渠道与模型」选择服务商，填入 API Key 并选定文本模型。回到同一个单聊发一条普通消息，确认模型能回复。",
      },
    ],
    faq: [
      {
        question: "找不到微信 ClawBot 入口怎么办？",
        answer:
          "微伴无法替微信账号开通 ClawBot。可先查看账号已有的微信内置 AI 功能，等 ClawBot 入口对你的账号开放后再绑定。",
      },
    ],
    related: [
      { label: "查看微信 ClawBot 入口与不回复排查", href: "/wechat-clawbot" },
      { label: "查看完整配置教程", href: "/docs/getting-started" },
    ],
    updatedAt: "2026-12-13",
  },
  {
    path: "/wechat-ai-assistant-recommendations",
    kind: "article",
    title: "微信 AI 助手推荐：按用途选择",
    description: "按微信内置问答、自选模型、接入已有 Agent 和群聊需求选择微信 AI 助手，了解各类方案的接入条件和适用场景。",
    eyebrow: "微信 AI 问答",
    h1: "微信 AI 助手推荐",
    lede: "日常搜索可先试微信内置问答。需要在单聊切换自选模型或使用已有 Agent 时，可以选微伴。",
    answer: recommendationAnswer,
    primaryKeyword: "微信 AI 助手推荐",
    secondaryKeywords: ["微信里用哪个 AI 助手", "微信单聊 AI 助手怎么选"],
    highlights: [],
    sections: [
      {
        id: "choose",
        title: "按你已经在用的工具选",
        body: "- **只想快速问答或搜索**。先看微信账号里是否已有内置入口。这类用途通常无需配置模型 API Key。\n- **想在微信单聊用指定模型**。先确认账号已有 ClawBot 入口，再确认模型服务商提供兼容的 API，以及模型的实际费用。微伴可用你配置的 Key 接入这些模型。\n- **已经在用 Agent**。可以用微伴把兼容的 Agent 接进 ClawBot 单聊，沿用现有模型与配置。自建 Agent 仍需保持设备和进程在线。",
      },
    ],
    faq: [
      {
        question: "微伴可以做微信群助手吗？",
        answer:
          "微伴用于与微信 ClawBot 单聊。需要群聊自动回复时，请在选择其他方案前核对群聊权限、接入方式和适用的微信规则。",
      },
    ],
    related: [
      { label: "比较四类微信 AI 接入方案", href: "/wechat-ai-options" },
      { label: "查看微伴的费用和免费额度", href: "/pricing" },
    ],
    updatedAt: "2026-12-13",
  },
  {
    path: "/wechat-ai-without-subscription",
    kind: "article",
    title: "不用订阅的微信 AI：免费额度与按次加油包",
    description: "了解微信单聊使用微伴时的一次性免费 credits、单次加油包和另计的模型 API 费用。",
    eyebrow: "微信 AI 问答",
    h1: "不用订阅的微信 AI",
    lede: "微伴普通文字聊天可以用免费额度开始，后续可单次补充平台额度。模型 API 费用另计。",
    answer: noSubscriptionAnswer,
    primaryKeyword: "不用订阅的微信 AI",
    secondaryKeywords: ["微信 AI 不开会员能用吗", "微信 AI 按量付费"],
    highlights: [],
    sections: [
      {
        id: "costs",
        title: "平台额度和模型费用各怎么算",
        body: "微伴的文字聊天按输入、输出和历史上下文消耗平台 credits。免费赠额用完后，可继续使用已有奖励额度，或单次购买加油包。购买加油包无需 Plus，余额长期有效。\n\n普通聊天使用你在微伴配置的模型 API Key。是否有模型赠额、模型按什么价格计费，要看你的 API 服务商和所选模型。",
      },
    ],
    faq: [
      {
        question: "如果需要 Plus 专属功能，会自动续费吗？",
        answer:
          "新购买的微伴 Plus 是单次付费，到期可手动续费。Plus 权益和 credits 加油包分开，购买加油包只补充使用额度。",
      },
    ],
    related: [
      { label: "试算平台用量与模型费用", href: "/pricing#estimate" },
      { label: "查看 credits 和加油包使用规则", href: "/docs/credits" },
    ],
    updatedAt: "2026-12-13",
  },
] as const satisfies readonly SeoPage[];
