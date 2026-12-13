import type { SeoPage } from "../seo-pages";
import { CLOUD_AGENT_COST_NOTE, IMAGE_CREDIT_COST_NOTE } from "../pricing-copy";

export const xiaoweiPage: SeoPage = {
  path: "/xiaowei",
  kind: "product",
  title: "小薇：在微信交代任务的云端 AI 助手",
  description:
    "小薇是微伴云端 AI 助手：不用安装或部署，在微信发任务、处理文件并接收结果。需要 Plus、模型 API Key 与 ClawBot 入口，开放状态以插件页为准。",
  eyebrow: "小薇 × 微信",
  h1: "小薇：在微信交代任务，不用安装或部署",
  lede: "小薇运行在微伴云端。你在微信说明要做什么，或先发文件再提要求，它会把处理结果发回微信，不用安装软件，也不用维护一台常开的设备。运营方开放后可用，以插件页状态为准。",
  answer:
    "小薇是微伴的云端 AI 助手：在微信交代任务、发文件，它在云端处理并把文字或文件发回来，不用安装或部署。使用前需要 Plus 会员、一个支持工具调用的文本模型 API Key，以及微信 ClawBot 入口；模型 API 费用另付服务商。运营方开放后可用，以插件页状态为准。",
  primaryKeyword: "小薇 云端助手",
  secondaryKeywords: [
    "微信 AI 助手",
    "微信 云端 agent",
    "微伴 小薇",
    "不用部署的微信 AI",
    "微信 文件处理 AI",
  ],
  highlights: [
    "Plus 会员：开通后仍需在插件页确认小薇已开放",
    "自备文本模型 API Key，模型 API 费用另付服务商",
    "微信 ClawBot 入口：在手机微信「设置 → 插件」中检查",
  ],
  ctaHref: "/app/plugins",
  ctaLabel: "配置小薇 / 查看开放状态",
  secondaryCta: { label: "查看小薇教程", href: "/docs/cloud-agent" },
  stepsSummary: "三步开始",
  steps: [
    {
      title: "启用小薇并选好模型",
      text: "打开插件页找到小薇，添加配置并启用。执行模型可以默认跟随当前微信的普通文本模型，也可以固定选择一个支持工具调用的模型。",
    },
    {
      title: "连接微信",
      text: "在微伴的微信连接页扫码绑定微信；手机微信需要先能找到 ClawBot 入口。已连接的微信可以直接使用。",
    },
    {
      title: "在微信发出第一条任务",
      text: "发送 /use 小薇 进入小薇，再说明要做什么。处理文件时先发附件，等「已暂存附件」提示后再发完整要求，结果会尝试发回原对话，也可在云端任务页查看。",
    },
  ],
  sections: [
    {
      id: "what",
      title: "小薇能替你做什么",
      body: `![小薇，微伴云端助手](/images/plugins/xiaowei.webp)

小薇是一个运行在微伴云端的 AI Agent 助手。和普通模型聊天不同，它可以围绕一个任务连续处理，并使用云端工具生成文件：

- **转换文档**：把 Markdown 或文字整理成 Word、PDF。
- **整理资料**：从会议记录中提取结论和待办，生成文档。
- **改写成稿**：把零散笔记整理成有标题、分章节的初稿，再导出文件。

你负责提供材料和说清要求，不用安装 OpenClaw、租服务器或让一台电脑一直开机。具体能力、文件限制和任务规则以[小薇插件说明](/docs/cloud-agent)为准。`,
    },
    {
      id: "requirements",
      title: "开始前要准备什么",
      body: `三项条件需要同时满足：

1. **Plus 会员**：小薇面向 Plus 会员，运营方开放后才能配置。开通 Plus 不等于小薇已开放。
2. **支持工具调用的文本模型 API Key**：先在[渠道与模型](/app/channels)接入服务商，导入可用模型，并确认服务商账户有余额或额度。[查看配置教程](/docs/channels-models)。模型 API 费用另付服务商。
3. **微信 ClawBot 入口**：在手机微信「我 → 设置 → 插件」中确认能找到 ClawBot；没有入口时，微伴无法替你开通。[查看扫码连接步骤](/docs/wechat-connection#connect)。

开始付费前，先在[插件页](/app/plugins)查看小薇当前是否可用，并确认自己的微信能找到 ClawBot 入口。`,
    },
    {
      id: "cost",
      title: "费用怎么算",
      body: `平台使用 credits 计量，模型 API 费用由你的服务商另收。

- ${CLOUD_AGENT_COST_NOTE}
- ${IMAGE_CREDIT_COST_NOTE}

Plus 与 credits 的费用见[价格页](/pricing)，可按自己的模型单价估算每天用量。`,
    },
    {
      id: "difference",
      title: "和普通聊天、自建 OpenClaw 有什么区别",
      body: `普通聊天适合一问一答；小薇会围绕任务在云端执行，能处理附件并生成可下载的文件。它使用你在微伴配置的文本模型，平台按规则计 credits，模型 API 账单仍由服务商收取。

和自建 OpenClaw 相比，小薇不需要你维护运行设备和进程，也不能直接访问你电脑上的文件、操作浏览器或执行自主定时任务。需要这些能力时，可以[连接已有 OpenClaw](/developers/openclaw)。`,
    },
  ],
  faq: [
    {
      question: "使用小薇一定要 Plus 吗？",
      answer:
        "是。小薇面向 Plus 会员，且需要运营方已开放；开通 Plus 后仍要回到插件页确认小薇可用。普通聊天和部分插件不要求 Plus。",
      guide: { label: "查看套餐与权益", href: "/pricing" },
    },
    {
      question: "模型 API 费用由谁支付？",
      answer:
        "由你支付给模型服务商。小薇使用你在微伴配置的文本模型，平台按规则计 credits；模型 API 费用不包含在 Plus 或 credits 内。",
      guide: { label: "配置渠道与模型", href: "/docs/channels-models" },
    },
    {
      question: "现在能马上使用小薇吗？",
      answer:
        "不一定。小薇在运营方开放后可用，能否配置以插件页显示的状态为准。未开放时可以先看教程、准备 Plus 与模型 API Key，或先用普通聊天。",
      guide: { label: "查看开放状态", href: "/app/plugins" },
    },
    {
      question: "小薇和普通聊天有什么区别？",
      answer:
        "普通聊天以对话为主；小薇围绕任务执行，能处理附件、在云端使用工具并生成文件，再把结果发回微信。任务进度可在云端任务页查看。",
      guide: { label: "阅读小薇使用教程", href: "/docs/cloud-agent" },
    },
  ],
  related: [
    { label: "小薇使用教程", href: "/docs/cloud-agent" },
    { label: "渠道与模型配置", href: "/docs/channels-models" },
    { label: "连接微信", href: "/docs/wechat-connection" },
    { label: "价格与 credits", href: "/pricing" },
  ],
  updatedAt: "2026-12-13",
};
