import type { SeoPage } from "../seo-pages";
import { CLOUD_AGENT_COST_NOTE } from "../pricing-copy";

export const wechatClawbotModelsPage: SeoPage = {
  path: "/wechat-clawbot-models",
  kind: "product",
  title: "微信 ClawBot 支持哪些模型？通道与模型的关系",
  description:
    "ClawBot 本身不提供模型，也不带 API Key。它支持哪些模型取决于你绑定哪一端。这篇讲三种协议、常见组合、换模型，以及模拟测试与真实实测的区别。",
  eyebrow: "ClawBot × 模型",
  h1: "微信 ClawBot 支持哪些模型？",
  lede: "搜这个问题的人通常在找一份模型清单。真实答案是：ClawBot 没有清单 —— 它是通道，模型在你绑定的那一端。",
  answer:
    "ClawBot 不内置任何模型，也不提供 API Key。它能「支持」哪些模型，取决于你绑定的是什么服务：如果绑定的是自带 Key 的中转服务，则可以配置采用 OpenAI Chat Completions、OpenAI Responses 或 Anthropic Messages 协议的模型；如果绑定的是某个封装好的 Agent，则受该 Agent 自身支持范围的限制。",
  primaryKeyword: "微信 ClawBot 支持哪些模型",
  secondaryKeywords: [
    "微信 ClawBot 模型",
    "ClawBot 能用 GPT 吗",
    "ClawBot 需要自己买 API 吗",
    "微信 ClawBot DeepSeek",
  ],
  highlights: ["通道与模型是两层", "三种协议适配，功能逐项核对", "换模型不用重新绑定"],
  sections: [
    {
      id: "two-layers",
      title: "为什么这个问题没有统一答案",
      body: `「ClawBot 支持哪些模型」之所以各家答案不同，是因为它其实在问两件不同的事：

- **问通道**：ClawBot 这条链路本身对模型有没有限制？答案是几乎没有 —— 它转发消息与附件，不解析模型品牌，也不决定模型能力。
- **问你绑定的服务**：那个服务支持哪些模型？答案取决于它实现了什么协议、填得进谁的 Key、账号开通了哪些模型。

所以正确的问题是：**我要绑定的那一端，支持哪些模型？** 微伴这一端的答案是：提供三种协议的适配；模型和功能仍需测试确认。

这也解释了一个常见困惑：有人在教程里看到「ClawBot 支持 GPT-4o、Claude、DeepSeek」，有人看到「只支持某一家」。两种说法可能都对 —— 它们描述的是各自绑定的服务，不是 ClawBot 本体。`,
    },
    {
      id: "protocols",
      title: "三种协议，按服务商接口选择",
      body: `添加渠道时，选择服务商后会自动填好协议与地址。使用第三方地址或需要更换协议时，选择「自定义（第三方渠道 / 其他协议）」，按服务商文档填写：

| 协议 | 常见适用对象 | 说明 |
| --- | --- | --- |
| OpenAI Chat Completions | DeepSeek、Moonshot、智谱等声明兼容该接口的服务 | 兼容实现较多；以服务商文档列出的路径和字段为准 |
| OpenAI Responses | OpenAI 官方接口、部分声明兼容的代理服务 | 文字与工具调用需按具体模型验证，不自动启用供应商内置工具 |
| Anthropic Messages | Claude 官方接口、声明兼容的实现 | 请求走 \`/v1/messages\` 与 \`x-api-key\` 头；具体模型能力按官方文档核对 |

判断方法很简单：打开你的 API 服务商文档，看它给的示例是 \`/v1/chat/completions\`、\`/v1/responses\` 还是 \`/v1/messages\`，三者分别对应上表。填错协议是最常见的「配置完不回复」原因。

三种协议的字段差异、输入输出上限设置，[渠道与模型](/docs/channels-models) 里有逐项说明。`,
    },
    {
      id: "compatibility",
      title: "功能兼容范围：先确认聊天，再按需测试",
      body: `微伴适配下表中的三种协议。**适配使用模拟接口测试，不代表已实测每个供应商或验证你的账号**；具体模型是否可用，需要用自己的 Key 测试。实现核对日期：2026-11-09。

| 能力 | Chat Completions | Responses | Anthropic Messages | 条件与失败处理 |
| --- | --- | --- | --- | --- |
| 普通文字聊天 | 有适配与模拟接口测试覆盖 | 有适配与模拟接口测试覆盖 | 有适配与模拟接口测试覆盖 | 需有效 Key、正确模型 ID 与余额；先测试连接 |
| 插件工具调用 | 有适配与模拟接口测试覆盖 | 有适配与模拟接口测试覆盖 | 有适配与模拟接口测试覆盖 | 原生工具流程需上游支持工具字段；DS Chat 首次明确拒绝工具时可尝试 JSON 动作兼容流程，仍会真实执行搜索或阅读；其他插件按自身要求核对 |
| 图片 / 文件输入 | 有拼装与模拟接口测试覆盖 | 有拼装与模拟接口测试覆盖 | 有拼装与模拟接口测试覆盖 | 需要 Plus；图片还需模型视觉能力，文件受格式和解析限制 |
| 联网搜索 | 通过 DS Chat 配置 | 通过 DS Chat 配置 | 通过 DS Chat 配置 | 另配搜索服务；普通模型不会因协议兼容自动联网 |
| AI 生图 | 独立插件 | 独立插件 | 独立插件 | 使用 images/generations 接口与支持的图像模型，不是聊天协议自动提供的能力 |
| 微信语音 | 微信附带转写时按文字处理 | 同左 | 同左 | 无转写请改发文字；没有 AI 语音回复 |
| 任意第三方 / 自建模型 | 未逐个实测 | 未逐个实测 | 未逐个实测 | 兼容声明不保证所有参数可用，先确认服务地址公网可达 |

**先用三步确认能否正常使用**。测试连接和聊天会消耗 credits，上游 API 也可能计费；可先看 [费用估算](/pricing#estimate)。

1. **测试连接**：在[渠道与模型](/app/channels)找到文本模型，点击闪电图标「测试连接」。失败时按错误提示检查 Key、模型 ID 和余额；字段说明见[配置文档](/docs/channels-models)。
2. **微信发一句话**：连接微信后发「你好，请用一句话介绍自己」，确认收到回复。用 \`/wx status\` 核对当前配置的模型，不以模型自我介绍判断型号。只需要文字聊天，到这里即可。
3. **按需测试其他功能**：需要联网时，先配置 DS Chat 的搜索 API，再问一个需要最新信息的问题，打开回复中的来源核对日期与内容。需要图片或文件时，Plus 用户可分别发送一张清晰图片和一份可提取文字的 PDF，请模型转述内容；图片还要求模型支持视觉。只使用文字聊天的用户无需为测试附件升级，格式与大小限制见[附件说明](/docs/attachments)。`,
      details: {
        summary: "高级排障：记录测试条件与结果",
        body: `遇到难以复现的问题，或需要比较不同供应商时，再补充这些信息：

- **配置与时间**：记录服务商、协议、完整模型 ID、测试时间和页面上的实际请求地址预览；同时确认账号是否有该模型的权限。
- **失败位置**：分别记录测试连接、微信文字、联网和附件的结果，保留错误提示。DS Chat 在首次请求被明确拒绝工具调用时可尝试 JSON 动作兼容流程；不能据此推断其他插件也支持这种方式。
- **费用**：需要核账时，对照服务商用量与账单、微伴 credits 明细，分开记录两笔费用。
- **提交问题**：附上能复现问题的最少步骤及错误提示，隐去 API Key、手机号、二维码和私人聊天内容。一次成功只说明该模型在当时配置下完成了该项测试，不代表其他账号或功能也可用。

实现依据：[协议与模型约束测试](https://github.com/moutsea/wechatai/blob/main/test/model-compatibility.test.ts)、[工具调用测试](https://github.com/moutsea/wechatai/blob/main/test/llm-tools.test.ts)、[附件测试](https://github.com/moutsea/wechatai/blob/main/test/attachments.test.ts)。这些测试使用模拟接口，覆盖请求构造、解析和错误处理，不能验证真实供应商的网络、限速、计费、工具调用质量或图片识别效果，也不代表开启了供应商客户端的内置工具。源码公开不等于独立安全审计。`,
      },
    },
    {
      id: "combinations",
      title: "常见组合：按任务条件选，不按品牌排名",
      body: `同样接进微信，差别来自你选的具体模型 ID、账号权限和插件配置。下面按任务条件给出可核对的选法，而不是「哪个品牌更好」：

- **只需中文日常对话、预算有限**：先查服务商价目表里各模型 ID 的输入/输出单价，用 [费用估算](/pricing#estimate) 按你的实际用量算一遍；再配一个便宜且支持文字聊天的模型。参考配置见 [在微信里使用 DeepSeek](/wechat-deepseek)。
- **要读长文档或改代码**：核对候选模型的上下文窗口与最大输出，确认你的输入上限能装下材料；需要本机文件或命令时，只能走 Agent 桥接，API 对话做不到。见 [在微信里使用 Claude](/wechat-claude)。
- **要工具调用或与外部服务打通**：先核对插件要求，再验证真实执行结果。原生工具流程需模型支持对应字段；DS Chat 可在首次明确不支持工具时尝试 JSON 动作兼容流程，但仍需模型正确返回动作。协议兼容不等于供应商内置工具可用。见 [在微信里使用 GPT](/wechat-gpt)。
- **要图片输入**：需要 Plus 附件功能，并且模型本身支持视觉；先用一张图验证，别按品牌推断。
- **已有自建 / 中转服务**：只要兼容上述三种协议之一即可接，适合已有网关或私有部署的团队；地址必须公网可达。

一个稳妥做法是**按任务配两个模型**：日常文字用你核算后成本合适的那个，长文或复杂任务用另一个，先用 \`/wx models\` 查看编号，再用 \`/wx model 编号\` 切换。旧聊天记录会保留，但不会自动把当前上下文交给另一个模型。`,
    },
    {
      id: "switch",
      title: "怎么换模型，以及换模型时会发生什么",
      body: `查看状态、列出模型、切换模型是三个不同的操作：

- **查看当前模型或插件**：\`/wx status\`。
- **查看当前渠道的模型编号**：\`/wx models\`。
- **切换普通模型**：\`/wx model 编号\`，例如 \`/wx model 2\`。
- **切换渠道**：先发 \`/wx channels\` 查看编号，再发 \`/wx channel 编号\`；进入该渠道后，再查看和选择模型。

切换普通模型时，会进入**目标模型最近的活动会话**，没有则新建。旧会话及聊天记录保留，但当前上下文不会自动带到目标模型；需要继续讨论的材料，请在目标会话里重新发送。想使用目标模型开一段空白对话，可以再发 \`/wx new\`。

如果原本在插件中，切换普通模型会**退出插件模式**，不会修改插件配置里的回答模型。想回到插件，先用 \`/wx plugins\` 查看别名，再发 \`/use 别名\`。

这些切换命令本身不扣 credits，也不需要重新绑定微信。切换后可用 \`/wx status\` 确认当前状态。

命令的完整清单见 [微信命令速查](/docs/commands)。`,
    },
    {
      id: "cost",
      title: "模型费用的归属：谁收你的钱",
      body: `这是「ClawBot 支持哪些模型」背后真正的决策问题 —— 不同模式的钱付给谁完全不同：

- **平台卖 token**：你付钱给平台，平台再向模型服务商付钱。方便，但通常无法逐笔核对上游单价，切换供应商也受平台支持范围限制。
- **自带 API Key**：你直接付给模型服务商，按官方价目表结算；微伴只收 credits 用于消息中转计量。透明，且随时可以换一家你核对过单价与可用性的服务。

微伴的普通模型聊天与可选的[小薇](/docs/cloud-agent)都使用你配置的模型与 API Key。${CLOUD_AGENT_COST_NOTE}`,
    },
  ],
  faq: [
    {
      question: "ClawBot 自带模型吗？",
      answer:
        "不带。ClawBot 是微信侧的接入通道，只负责传递消息。模型由你绑定的服务提供，因此「ClawBot 支持哪些模型」取决于那一端实现了什么协议。",
    },
    {
      question: "用 ClawBot 需要自己买 API Key 吗？",
      answer:
        "取决于你绑定的服务。绑自带 Key 的中转服务时，需要你先在模型服务商开通并拿到 Key；绑平台型服务时，通常由平台代收模型费用，不需要你单独买 Key。",
    },
    {
      question: "能同时接多个模型吗？",
      answer:
        "能。用 /wx models 查看当前渠道的模型编号，再用 /wx model 编号切换；跨渠道先用 /wx channels 和 /wx channel 编号。切换不需要重新绑定微信，但会进入目标模型自己的会话，上下文不会自动互通。",
    },
    {
      question: "ClawBot 支持本地部署的模型吗？",
      answer:
        "只要该模型对外暴露兼容上述三种协议之一的 HTTP 接口，就可以接进来。注意本地模型需要有一个外网可访问的地址，纯局域网地址微伴无法访问。",
    },
    {
      question: "换模型会重新扣 credits 吗？",
      answer:
        "换模型本身不扣 credits。文字聊天按加权 token 计 credits，费率不随模型品牌变化；AI 生图每张 5 credits，描述文字另计。模型调用费用由你的 API 服务商单独收取。",
    },
  ],
  related: [
    { label: "微信 ClawBot 插件怎么用", href: "/wechat-clawbot" },
    { label: "自带 API Key 的微信 AI", href: "/bring-your-own-api-key" },
    { label: "渠道与模型配置（文档）", href: "/docs/channels-models" },
    { label: "在微信里使用 DeepSeek", href: "/wechat-deepseek" },
    { label: "在微信里使用 Claude", href: "/wechat-claude" },
    { label: "用自己的 xAI Key 在微信里使用 Grok", href: "/wechat-grok" },
    { label: "在微信里使用 Kimi", href: "/wechat-kimi" },
    { label: "在微信里使用通义千问", href: "/wechat-qwen" },
    { label: "在微信里使用 GLM", href: "/wechat-glm" },
    { label: "价格与免费额度", href: "/pricing" },
  ],
  updatedAt: "2026-12-07",
};
