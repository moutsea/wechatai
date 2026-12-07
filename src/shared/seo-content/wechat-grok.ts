import type { SeoPage } from "../seo-pages";

export function createWechatGrokPage(hasBotGuide: () => boolean): SeoPage {
  return {
    path: "/wechat-grok",
    kind: "tutorial",
    title: "微信接入 Grok：用自己的 xAI API Key 聊天",
    description:
      "用自己的 xAI API Key 在微伴添加 Grok 渠道、同步文本模型、测试连接，再从绑定的微信单聊确认回复。了解 xAI 账单、微伴 credits 和已有 Grok Bot 的接法。",
    eyebrow: "Grok × 微信",
    h1: "用自己的 xAI API Key 在微信里和 Grok 聊天",
    lede: "普通聊天使用你在微伴选定的 Grok 文本模型。要延续已有 Grok Bot 的工具和记忆，请在插件库里连接那个 Bot。",
    answer:
      "可以。已有用户在绑定的微信单聊中实测了 Grok 普通文字聊天。你需要一个可调用文本模型的 xAI API Key。在微伴添加 Grok（xAI）渠道并测试模型，然后在微信里用 /wx status 确认当前渠道和模型，发一句话即可。",
    primaryKeyword: "微信接入 Grok",
    secondaryKeywords: ["微信用 Grok", "xAI API Key 接入微信", "微信 Grok 普通聊天"],
    highlights: ["自备 xAI API Key", "在手机上确认当前模型", "模型费用由 xAI 单独结算"],
    sections: [
      {
        id: "setup",
        title: "从添加渠道到收到第一条回复",
        body: `1. 打开[渠道与模型](/app/channels)，点击「添加渠道」，选择「Grok（xAI）」。预设会填入 Responses 协议和服务地址 \`https://api.x.ai/v1\`。在渠道表单中输入自己的 xAI API Key 并保存。
2. 查看新渠道自动导入的**文本模型**。要重新同步，点击「获取可用模型」，从列表中选择你的 Key 有权调用的文本模型。
3. 在该模型行点击闪电图标「测试连接」，等待测试成功。如果失败，按提示核对所选型号、Key 权限和 xAI API 余额。
4. 在[连接微信](/app/wechat)确认链接已连接，首次使用时按提示扫码绑定。在对应的微信单聊发送 \`/wx status\` 核对当前渠道和模型。如果显示其他模型或插件，按下方 FAQ 切换，再问「请用一句话解释月相」。看到回答出现在同一手机会话，即可继续聊天。`,
      },
      {
        id: "billing",
        title: "模型调用和微信聊天怎样计费？",
        body: "获取模型列表和发送 `/wx status` 不消耗微伴 credits。「测试连接」会发起一次模型请求。成功的连接测试和普通对话都会使用平台 credits，模型调用还会计入你自己的 xAI API 账单。发 `/wx balance` 可查平台余额，模型用量到 xAI 控制台核对。详见[平台费用说明](/pricing)。",
      },
    ],
    faq: [
      {
        question: "我已经有 Grok Bot，应该选哪个入口？",
        answer:
          "想继续使用那个 Bot 的工具和记忆，请在微伴插件库添加 Grok Bot 配置，按提示把连接指令发给自己的 Bot。想直接和 xAI 文本模型聊天，就在「渠道与模型」使用自己的 API Key。",
      },
      {
        question: "同步到了 Grok Imagine 图像模型，可以用来测试文字聊天吗？",
        answer:
          "请在文本模型列表选择型号。Grok Imagine 图像模型会归入生图分类。如果列表里只有图像模型，请到 xAI 核对这把 Key 可用的文本模型，再重新同步。",
      },
      {
        question: "网页测试成功，微信里却在用另一个模型，怎么切换？",
        answer:
          "在绑定的单聊发送 /wx channels 查看渠道编号，用 /wx channel 编号 选择 xAI 渠道，再用 /wx models 和 /wx model 编号 选择文本模型。发 /wx status 核对后再问一句。已有微信链接可以继续使用。",
      },
    ],
    get related() {
      return [
        {
          label: "已有 Grok Bot 的微信接入",
          href: hasBotGuide() ? "/wechat-grok-bot" : "/app/plugins",
        },
        { label: "微信 ClawBot 支持哪些模型", href: "/wechat-clawbot-models" },
      ];
    },
    updatedAt: "2026-12-07",
  };
}
