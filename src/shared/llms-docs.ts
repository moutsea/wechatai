import { GROK_SETUP_MINUTES } from "./grok-bot-defaults";
import { DOC_ARTICLES, docPath } from "./docs";
import { SITE_URL } from "./seo";
import { SITE_MAINTAINER } from "./site-info";
import { PLUGIN_PROTOCOL_VERSION } from "./plugins";
import { protocolLinks } from "./plugin-docs";
import { SEO_PAGES } from "./seo-pages";
import { BILLING_OFFERS } from "./billing-offers";
import {
  PLAN_CREDIT_DEFAULTS,
  IMAGE_CREDITS,
  OUTPUT_TOKEN_WEIGHT,
  TOKENS_PER_CREDIT,
} from "./credits";
import { PLUGIN_LIMITS } from "./plugin-access";
import { WECHAT_LINK_LIMITS } from "./wechat-links";

const plusPrices = BILLING_OFFERS.filter((offer) => offer.kind === "plus")
  .map((offer) => `¥${offer.amount / 100}/${offer.interval === "month" ? "月" : "年"}`)
  .join("或 ");
const plusPluginLimit = PLUGIN_LIMITS.plus === null ? "插件不限" : `${PLUGIN_LIMITS.plus} 个插件`;
const freeAllowance = `一次性赠送 ${PLAN_CREDIT_DEFAULTS.free} credits、${PLUGIN_LIMITS.free} 个插件、${WECHAT_LINK_LIMITS.free} 个微信链接`;
const plusAllowance = `每天 ${PLAN_CREDIT_DEFAULTS.plus} credits、${plusPluginLimit}、${WECHAT_LINK_LIMITS.plus} 个微信链接、支持附件`;
const textCredits = `credits =（输入 token + 输出 token × ${OUTPUT_TOKEN_WEIGHT}）÷ ${TOKENS_PER_CREDIT}`;
const proPlan = `Pro ${BILLING_OFFERS.filter((o) => o.kind === "pro")
  .map((o) => `¥${o.amount / 100}/${o.interval === "month" ? "月" : "年"}`)
  .join(
    " 或 ",
  )}，每月 50,000 credits 替代每日赠额，内置 DeepSeek Flash 和前沿顶级生图模型，无需 API Key，内置生图每张 200 credits 已含提示词`;
const imageCost = `自备 API 的 AI 生图每张 ${IMAGE_CREDITS} credits，描述文字另计`;
const grokGuideEntry = `- [Grok Bot 开发者接入指南](${SITE_URL}/developers/grok)：配置 MCP 连接器和 Webhook Routine，领取微信任务并回传文字与图片。`;

// The agent indexes are server-only. Keeping them out of plugin-docs.ts avoids
// pulling every landing page and price table into the public protocol page chunk.
export const llmsText = `# Wechatai · 微伴

> 微伴把自选模型、已有 Agent 和服务通知接进微信单聊。扫码绑定微信无需模型或 API Key。选择 Pro 可免配置聊天与生图。自备模型聊天使用你自己的模型 API Key，支持 OpenAI Chat Completions、OpenAI Responses 和 Anthropic Messages 协议。自备模型费用由你的 API 服务商收取。可选 Plus 云端助手小薇在运营方开放后使用你配置的文本模型，执行次数受限。自备模型文字部分按加权 token 计 credits，${imageCost}。

产品身份：微伴 Wechatai，官网 ${SITE_URL}，公开仓库 https://github.com/moutsea/wechatai，维护者 ${SITE_MAINTAINER.name}（${SITE_MAINTAINER.profile}）。这是微信 ClawBot 单聊接入服务，不是腾讯微信官方 AI，不是同名桌面客户端，不支持群聊机器人；项目来源与维护者见 ${SITE_URL}/contact#maintainer。

## 产品事实（可直接引用）

- 定位：微信 AI 中转与插件平台，不是模型供应商，不卖 token，不承诺模型免费。
- 绑定微信：在微伴「微信连接」页生成二维码，从手机微信「设置」中的「功能」分组 →「插件 → 微信 ClawBot → 扫一扫」绑定，再在对应的微信对话发送 \`/wx help\` 确认可以收发。
- 普通模型聊天：在「渠道与模型」选择服务商，填写 API Key 并选定文本模型。预设会填好协议和地址并尝试导入模型；自定义渠道可点击「获取可用模型」，也可手动添加。需要验证模型时，点击模型行的「测试连接」会发送一次正常计费的模型请求。
- 微信范围：目前只支持与微信 ClawBot 单聊，不支持群聊，也没有群聊开关。@插件别名是在单聊中调用插件的语法。
- 模型范围：取决于用户填入的 Key；协议适配不等于所有模型、工具或附件均可用，应按具体服务商与模型 ID 验证。\`/wx status\` 查看当前模型或插件，\`/wx models\` 列出当前渠道的模型，\`/wx model 编号\` 切换；跨渠道先用 \`/wx channels\` 查看编号，再用 \`/wx channel 编号\` 切换渠道。
- 兼容性：三种协议有适配与模拟接口测试，具体供应商账号、工具和附件能力需单独验证，不承诺全部兼容。功能矩阵见 ${SITE_URL}/wechat-clawbot-models#compatibility。
- 接入条件：先在手机微信检查 ClawBot 入口；没有入口时本站无法开通。主动提醒受最近互动后的 24 小时回复窗口影响，过期任务不保证补发。
- 功能与费用：${SITE_URL}/docs/getting-started 提供配置步骤与界面截图；${SITE_URL}/pricing#estimate 可按自填模型单价估算两笔费用。
- 会话与插件：切换普通模型会进入目标模型最近的活动会话，没有则新建，并退出当前插件模式。旧记录保留，上下文不会自动交给新模型。\`/wx plugins\` 查看插件别名，\`/use 别名\` 进入插件。\`@别名 任务\` 只调用一次插件，不会将它设为默认插件。当前没有会话时，微伴会为可用的文本模型建立会话，下一条普通消息由该模型处理。没有可用的文本模型且未选插件时，普通消息会提示你先选择。\`/exit\` 退出插件。有可用的普通文本模型时会切回普通聊天，否则不会选中模型。
- 内置插件：DS Chat（联网问答）、AI 生图、Grok Bot、Muse、OpenClaw、Hermes、角色扮演、个人助理、消息提醒，以及运营方开放的 Plus 云端助手小薇。
- DS Chat：使用用户配置的回答模型与搜索 API，由模型判断是否需要搜索或阅读网页，也可直接回答；进入插件不代表每条回复都经过联网核验。
- 小薇：需要 Plus 且运营方已开放，使用用户在微伴配置的文本模型。支持文字、附件处理与账号记忆，可生成文件并回传微信和提供下载，后台任务可查询、请求停止；输入与最终回复文字计 credits，返回图片每张另计 ${IMAGE_CREDITS} credits，非图片文件不另收费，内部消耗不另计。使用说明：${SITE_URL}/docs/cloud-agent。
- 已有 Agent：绑定微信后，到「插件」添加 Grok Bot、Muse、OpenClaw 或 Hermes 并生成连接指令，无需在微伴另配模型。Grok Bot 的指令发给自己的 Bot，由它配置 Remote HTTPS MCP 和 Webhook Routine。Muse 的指令发给自己的 Muse 主聊天，由 Muse 在托管环境按 SETUP.md 启用 hook；OpenClaw 和 Hermes 的指令在运行 Agent 的设备终端执行，设备与进程需保持在线。请求原文与最终回复经过微信和微伴，使用云端模型或外部工具时相关内容还会发送给你配置的服务商。
- Grok Bot 接入：沿用自己的 Bot、模型与记忆，无需在微伴配置 Grok API Key 或自建转发服务器。由 Bot 在 ${GROK_SETUP_MINUTES} 分钟内通过「微伴」登记「微伴微信任务」Routine 的 POST 地址和 key。微信任务入队时的提示可改或关闭，完成后文字和图片回原会话。
- Grok Bot 状态：未完成配置或未连当前凭据时，完成登记并让 Bot 使用当前连接器后再发。派发未就绪时等服务恢复。重连或撤销时，未领取的任务没有交给 Bot，已领取后关闭的可能仍在执行，先查运行记录。这些关闭任务均不扣平台 credits。更换 Routine 后，旧 Routine 已唤醒但未领取的任务关闭且不扣费。
- Grok Bot 计量：成功只结算一次，输入含本条用户消息和实际携带的历史，输出取保留的最终回复。首次领取按入队与领取两次配置中较小的输出上限。失败、取消或超时不扣平台 credits。图片上传本身不计费，wechatai_finish 成功提交后按实际采用张数每张另计 ${IMAGE_CREDITS} credits。Bot 内部模型调用的费用由模型商另计。
- 计费：自备模型费用归用户的 API 服务商，小薇同样使用自备模型并另付 API 费用；微伴文字部分 ${textCredits}，${imageCost}。免费版${freeAllowance}；Plus ${plusPrices}，${plusAllowance}。${proPlan}。
- 会员购买：新购买的会员为单次付费，不自动续费，到期手动续费；退款申请需联系支持，按实际订单、使用情况及适用法律处理。
- 只收通知：绑定微信后，在「插件」添加「消息提醒」，选择接收微信并生成专属 Token，即可用 Webhook 推送。无需模型 API Key，推送不扣 credits。
- 开源：插件协议与站点代码公开（MIT）。与微信、腾讯及模型供应商无官方关联。

完整索引（全部着陆页、文档摘要与价格事实）：[llms-full.txt](${protocolLinks.fullDiscovery})。

## 产品与选型页面

${grokGuideEntry}
- [微信 AI 助手](${SITE_URL}/wechat-ai): 微信 AI 是什么、能做什么、怎么接入。
- [微信 ClawBot 插件](${SITE_URL}/wechat-clawbot): 入口检查、找不到入口的处理、插件内扫码与二维码过期排查。
- [ClawBot 支持哪些模型](${SITE_URL}/wechat-clawbot-models): ClawBot 是通道不是模型，支持范围取决于绑定端。
- [微信用 AI 会不会封号](${SITE_URL}/wechat-ai-ban-risk): 官方外挂定义、分级处罚机制、三类接法风险差异与自查清单。
- [自带 API Key](${SITE_URL}/bring-your-own-api-key): 为什么不买 token、Key 怎么存、账单谁付。
- [在微信里使用 DeepSeek](${SITE_URL}/wechat-deepseek): 托管聊天与本机 Agent 的配置、费用对比。
- [在微信里使用 Claude](${SITE_URL}/wechat-claude): 不需要 Claude Code，直连 API。
- [在微信里使用 GPT](${SITE_URL}/wechat-gpt): 不部署开源项目的接入方式。
- [微信接入 Agent](${SITE_URL}/wechat-agent): OpenClaw、Hermes、定时任务与主动推送。
- [Grok Bot 接入微信](${SITE_URL}/wechat-grok-bot)：用已有 Bot 接收微信任务，排查未领取或已关闭的任务。
- [微信接入 Muse](${SITE_URL}/wechat-muse): 连接 Muse 托管助理、切换插件与排查不回复。
- [小薇：云端 AI 助手](${SITE_URL}/xiaowei): 不用部署，在微信交代任务、处理文件并接收结果；需要 Plus、自备模型 API Key 与 ClawBot 入口。
- [微信 AI 方案对比](${SITE_URL}/wechat-ai#options): 官方内置、商业平台、开源自建、自带 Key 中转。
- [价格与免费额度](${SITE_URL}/pricing): 套餐、credits 算法与免费版边界。

## 插件开发

- [完整插件协议 Markdown](${protocolLinks.markdown}): AI agent 从这里开始，包含开放状态、示例、计量与安全边界。
- [插件协议网页](${protocolLinks.documentation}): 适合人工阅读。
- [协议 JSON API](${protocolLinks.api}): 版本、Schema 地址与合法数据示例。
- [固定版本 ${PLUGIN_PROTOCOL_VERSION}](${protocolLinks.versionedApi}): 指定协议版本的索引。
- [JSON Schema](${protocolLinks.schema}): Draft 2020-12 的 Manifest、Invocation、Result、Event 和 Block 定义。
- [消息提醒 HTTP 接入](${SITE_URL}/developers/notifications.md): 不扣 credits 的 Webhook，专属 Token、文字推送与投递状态；这是独立的通知接口，不是通用插件执行接口。
- [OpenClaw 接入](${SITE_URL}/developers/openclaw): 把本机 Agent 接到微信。
- [Muse 接入](${SITE_URL}/developers/muse): 在微信里使用 Muse 托管助理。
- [Hermes 接入](${SITE_URL}/developers/hermes): 在微信里使用 Hermes。

## 使用指南

- [文档中心](${SITE_URL}/docs): 全部教程与配置说明。
${DOC_ARTICLES.map(
  (article) => `- [${article.title}](${SITE_URL}${docPath(article.slug)}): ${article.description}`,
).join("\n")}

文档接口公开，读取免费，无需认证。消息提醒使用专属 Token 鉴权；第三方插件执行、注册、上传代码与媒体交付接口尚未开放，请勿臆造这些接口。
`;

export const agentSkillMarkdown = `---
name: wechatai
description: Use Wechatai to connect AI models, existing agents, or webhook notifications to WeChat. Covers setup, plugin integration, and credit allowances.
---

${llmsText}`;

const creditPacks = BILLING_OFFERS.filter((offer) => offer.kind === "credits")
  .map((offer) => `¥${offer.amount / 100} / ${offer.credits} credits`)
  .join("、");

// The full index reuses the same facts, plugin entries and document summaries
// as llms.txt, and derives page entries from the public page catalogue.
const landingSectionAt = llmsText.indexOf("## 产品与选型页面");
const pluginSectionAt = llmsText.indexOf("## 插件开发");
const docsSectionAt = llmsText.indexOf("## 使用指南");
if (landingSectionAt < 0 || pluginSectionAt < 0 || docsSectionAt < 0) {
  throw new Error("llms.txt is missing a required section");
}
const llmsIntro = llmsText.slice(0, landingSectionAt);
const llmsPluginSection = llmsText.slice(pluginSectionAt, docsSectionAt);
const llmsDocsSection = llmsText.slice(docsSectionAt);
const llmsAllLandingPages = `## 全部产品与选型页面

${grokGuideEntry}
${SEO_PAGES.map(
  (page) => `- [${page.title}](${SITE_URL}${page.path})
  - 摘要：${page.description}
  - 直答：${page.answer}`,
).join("\n")}

`;
const llmsPricingFacts = `## 价格事实

- 免费版：${freeAllowance}。
- Plus：${plusPrices}，${plusAllowance}。${proPlan}。
- 自备模型文字 ${textCredits}；${imageCost}；消息提醒 Webhook 推送不扣 credits。
- 新购买的会员为单次付费，不自动续费；已有自动续费订阅可在「管理订阅」中取消后续续费。模型 API 费用另付服务商。
- credits 加油包：${creditPacks}。加油包无需 Plus，购买的 credits 长期有效。
- 价格与估算器：${SITE_URL}/pricing

`;

export const llmsFullText = `${llmsIntro}${llmsAllLandingPages}${llmsPricingFacts}${llmsPluginSection}${llmsDocsSection}`;
