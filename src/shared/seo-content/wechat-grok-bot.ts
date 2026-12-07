import { IMAGE_CREDITS } from "../credits";
import { GROK_SETUP_MINUTES, GROK_WAITING_MESSAGE } from "../grok-bot-defaults";
import type { SeoPage } from "../seo-pages";

export const wechatGrokBotPage: SeoPage = {
  path: "/wechat-grok-bot",
  kind: "tutorial",
  title: "Grok Bot 接入微信：配置、发任务与不回复排查",
  description:
    "把自己的 Grok Bot 接进微信单聊，沿用原有模型和记忆。了解如何登记 Webhook、用快捷名发任务、排查没有回复，以及文字和图片如何计费。",
  eyebrow: "Grok Bot × 微信",
  h1: "把自己的 Grok Bot 接入微信",
  lede: "在微信单聊交给 Bot 一条文字任务，处理完的文字和图片可以回到同一段对话。",
  answer:
    "在微伴绑定微信并添加 Grok Bot 插件，把配置指令发给自己的 Bot。它通过「微伴」连接器登记接收任务的 Webhook Routine，沿用你已有的 Bot、模型和记忆。无需在微伴填写 Grok API Key，也无需自建转发服务器。",
  primaryKeyword: "Grok Bot 接入微信",
  secondaryKeywords: ["微信 Grok Bot 怎么用", "微信 Grok Bot 不回复", "Grok Bot Webhook 配置"],
  highlights: ["沿用自己的 Bot", "在微信用快捷名发任务", "回复可带图片"],
  ctaHref: "/app/wechat",
  ctaLabel: "绑定微信",
  secondaryCta: { label: "打开插件库", href: "/app/plugins" },
  sections: [
    {
      id: "connect",
      title: "用一段配置指令完成四步接入",
      body: `1. **复制配置指令。** 在[微信连接](/app/wechat)扫码绑定，到对应微信单聊发一次 \`/wx help\`。打开[插件库](/app/plugins)添加 Grok Bot，设置微信快捷名，在配置页生成并复制指令。
2. **发给自己的 Bot。** 把整段指令粘贴到你和 Grok Bot 的一对一对话。指令含连接凭据，只交给这个 Bot。
3. **配置连接器与 Routine。** 让 Bot 按指令配置名为「微伴」的 Remote HTTPS MCP 连接器，创建或更新名为「微伴微信任务」的 Routine。Routine 只用 Webhook 触发，已有同名项时更新并沿用。
4. **登记 Webhook。** 从生成指令起 ${GROK_SETUP_MINUTES} 分钟内，让 Bot 通过「微伴」调用 \`wechatai_register_webhook\`，在 POST 地址和 key 两栏分别填写该 Routine 的值（示例占位符为 \`<Webhook POST 地址>\` 和 \`<Webhook key>\`，key 不带 Bearer 前缀）。若 Bot 读不到这两项，可从 Grok Bot 桌面端的 Routine 复制，在微伴配置页手动填写。等当前连接凭据已连上，再回微信试发。`,
    },
    {
      id: "use",
      title: "在微信发任务，查看回复",
      body: `把下面的「快捷名」换成自己设置的名称。比如快捷名是 grok，可以先发 \`@grok 回复一句你好\`。

- \`@快捷名 任务\` 只把这条任务交给 Grok Bot，不会将它设为默认插件。
- \`/use 快捷名\` 切到 Grok Bot，之后直接发文字任务。
- \`/wx status\` 查看当前插件或模型。
- \`/exit\` 退出插件。微伴有可用的普通文本模型时，会切回普通聊天。如果只接入了 Grok Bot，退出后没有选中的模型。可以发 \`/use grok\` 重新进入，或发 \`@grok 任务\` 单次调用。

在中文工作台新建配置时，会默认使用「${GROK_WAITING_MESSAGE}」作为入队提示。收到提示表示微伴已接收任务。提示可以在插件配置中修改或关闭。Bot 领取并完成任务后，最终文字及随回复提交的图片会发回原微信会话。需要审批的操作在 Grok Bot 中确认。`,
    },
    {
      id: "no-reply",
      title: "没有回复时，先查任务有没有被领取",
      body: `| 现象 | 先查什么 | 怎么处理 |
| --- | --- | --- |
| 提示还没完成配置 | 配置页是否已保存 Routine 的 Webhook | 把配置指令发给 Bot 完成登记。已添加「微伴」但登记过期时，重新开放登记，完成后重发。 |
| 提示当前凭据还没连上 | Bot 是否用当前凭据调用过「微伴」工具 | 让 Bot 按指令连接并调用一次工具，成功后重发。原消息没有交给 Bot。 |
| 插件库显示「Grok Bot 派发服务暂未开放。」或微信提示派发暂不可用 | 当前账号能否看到插件、派发服务是否就绪 | 插件按账号展示。可见但派发未就绪时，等服务恢复后再发新任务。 |
| 提示正在重连 | 微信提示的是未交给 Bot，还是已领取后关闭 | 未领取的任务等重连完成后重发。已领取的可能仍在运行，结果不会回到此处，先查 Bot 运行记录。两种关闭情况均不扣平台 credits。 |
| 提示凭据已撤销 | 撤销前 Bot 是否已经领取任务 | 未领取的任务没有交给 Bot，需要继续时先重新连接。已领取后关闭的先查 Bot 运行记录再决定是否重发。两种情况均不扣平台 credits。 |
| 提示接收任务的 Routine 已更换 | 旧 Routine 是否已被唤醒但还没领取 | 这类任务已关闭且不扣平台 credits。确认新 Routine 已登记，再发任务。 |`,
    },
    {
      id: "billing",
      title: "成功回复如何计平台 credits",
      body: `每条成功任务只结算一次。输入计本条用户消息和领取时实际带上的历史文字，输出计最终保留的回复。首次领取时，取入队和领取两次配置中较小的回复输出上限。失败、取消或超时均不扣平台 credits。

图片只上传时不结算。Bot 用 \`wechatai_finish\` 成功提交结果后，每张实际采用的图片另计 ${IMAGE_CREDITS} credits。Bot 内部使用模型产生的费用由你与模型服务商结算。`,
    },
  ],
  faq: [
    {
      question: "我需要在微伴再买一个 Grok 模型吗？",
      answer:
        "这个接法使用你自己的 Grok Bot 和它已有的模型、记忆。在微伴只需绑定微信、配置插件和连接凭据。",
    },
    {
      question: "登记窗口过了，还要重建连接器吗？",
      answer:
        "如果 Bot 已添加「微伴」连接器，在配置页重新开放登记，把新的提醒发给它即可，原连接器和凭据可沿用。",
    },
    {
      question: "怎样只问 Grok Bot 一次？",
      answer:
        "在绑定的微信单聊发 @快捷名 加任务内容。这样只调用一次 Grok Bot，不会将它设为默认插件。当前没有会话时，微伴会为可用的文本模型建立会话，下一条普通消息由该模型处理。没有可用的文本模型且未选插件时，普通消息会提示你先选择。想继续和 Bot 聊，可以发 /use 快捷名。",
    },
    {
      question: "关掉入队提示，还能收到完成回复吗？",
      answer: "可以。这个开关控制接收任务时的提示，Bot 完成后的文字和图片仍走原微信会话。",
    },
    {
      question: "任务已领取后连接被撤销，可以直接重发吗？",
      answer:
        "先到 Grok Bot 查看运行记录。微伴已关闭原任务，Bot 一侧可能已执行操作。确认需要再执行时，重新连接后再发。",
    },
  ],
  related: [
    { label: "微信接入 Agent 的几种方式", href: "/wechat-agent" },
    { label: "把 Muse 助理接进微信", href: "/wechat-muse" },
    { label: "微信 AI 怎么选", href: "/wechat-ai-options" },
    { label: "Grok Bot 开发者接入指南", href: "/developers/grok" },
  ],
  updatedAt: "2026-12-06",
};
