import type { SeoPage } from "../seo-pages";

export const wechatMusePage: SeoPage = {
  path: "/wechat-muse",
  kind: "tutorial",
  title: "微信接入 Muse：托管助理怎么接、怎么用、不回复怎么办",
  description:
    "微信接入 Muse 托管助理的完整路径：扫码绑定微信并发 /wx help，在插件里生成连接指令交给 Muse，按 SETUP.md 注册并启用 hook，再用 /use muse 或 @muse 发任务；附不回复排查顺序。",
  eyebrow: "Muse × 微信",
  h1: "微信接入 Muse 托管助理：连接、切换与不回复排查",
  lede: "这里不是让微伴再配一个模型，而是把你自己已有的 Muse 托管助理接进微信：任务在 Muse 的环境里执行，微伴负责收发文字并计费。",
  answer:
    "微信接入 Muse 分三步：一、在微伴「微信连接」扫码绑定，并在对应微信对话发送 /wx help；二、到插件页添加 Muse，先点「连接 Muse」生成指令，再点「复制 Muse 连接指令」，粘贴进自己的 Muse 主聊天；指令 10 分钟内有效，过期后重新生成，由 Muse 在 Python 3.10+ 环境执行安装、按生成的 SETUP.md 注册并启用 hook（不要在本机终端执行；安装完成或 dry run 通过都不等于在线）；三、微伴实际轮询成功后显示「Muse 已连接」，此时在微信发送 /use muse 进入该助手，或用 @muse 单次调用，实际快捷名以配置为准。不回复时按「微信已绑定 → hook 已启用 → 微伴实际轮询成功」的顺序排查。",
  primaryKeyword: "微信接入 muse",
  secondaryKeywords: [
    "muse 接入微信",
    "muse 微信机器人",
    "微信 muse 插件",
    "muse 微信怎么用",
    "微信 muse 不回复",
  ],
  highlights: [
    "复用现有微信连接，不用另配模型",
    "连接指令 10 分钟内有效",
    "收发文字，回复可带图片",
  ],
  ctaHref: "/app/wechat",
  ctaLabel: "扫码绑定微信",
  secondaryCta: { label: "添加 Muse 插件", href: "/app/plugins" },
  stepsSummary: "三步概览",
  commands: [
    { label: "建立回复通道", command: "/wx help" },
    { label: "切到 Muse", command: "/use muse" },
    { label: "单次调用", command: "@muse 任务内容" },
    { label: "核对当前插件", command: "/wx status" },
  ],
  steps: [
    {
      title: "绑定微信，发一次 /wx help",
      text: "在微伴的微信连接页扫码绑定，再到对应的微信对话发送 /wx help，建立能收到回复的通道。扫码本身不需要配置模型。",
    },
    {
      title: "在插件里先连接、再复制指令",
      text: "打开插件页添加 Muse，先点「连接 Muse」生成一次性连接指令，再点「复制 Muse 连接指令」粘贴到你自己的 Muse 主聊天。指令 10 分钟内有效，过期后重新生成。不要在本机终端执行，也不要公开分享含一次性配对信息的指令。",
    },
    {
      title: "显示已连接后，在微信切换过去",
      text: "Muse 在 Python 3.10+ 环境执行安装，按生成的 SETUP.md 注册并启用 hook。微伴实际轮询成功后才会显示「Muse 已连接」，安装完成或 dry run 通过都不算在线。此时在微信发送 /use muse，或用 @muse 做单次调用，实际快捷名以配置为准。",
    },
  ],
  sections: [
    {
      id: "what",
      title: "这里说的 Muse：托管助理，不是 Muse Code 或模型 API",
      body: `微伴接入的是你**已有的 Muse 托管助理**，靠的是 Muse 的 hook 运行环境：

- 前提是你会用 Muse 的托管环境，并且它支持 hook。hook 负责被唤醒、领取任务、回传结果。
- 模型、工具、长期记忆和模型服务费用都留在 Muse 那一侧。微伴不会用自己选的普通聊天模型替换它，也不会改写它的记忆。
- 不需要在微伴填写 Muse 的 API Key，也不占用微伴的模型渠道。

因此这既不是 Muse Code 接入，也不是 Muse 模型 API 接入：那两种是另一套用法。Muse 侧的安装、hook 接法与连接器契约见 [Muse 接入指南](/developers/muse)。`,
    },
    {
      id: "connect",
      title: "完整接入步骤：从扫码绑定到第一条任务",
      body: "",
      details: {
        summary: "六步接入说明",
        body: `1. **绑定微信。** 登录微伴，在[微信连接](/app/wechat)扫码绑定。扫码这一步不需要模型，也不需要你先配好 Muse。
2. **建立回复通道。** 在刚刚绑定的那个微信对话里发送 \`/wx help\`，微伴会回一份命令说明，表示这条对话能收到回复。
3. **添加插件并生成指令。** 打开[插件页](/app/plugins)，在插件库中添加「Muse」，在弹窗里点「连接 Muse」即可生成一次性连接指令。页面会显示 10 分钟倒计时，过期后在弹窗里重新生成即可，不需要重新扫码。
4. **把指令交给 Muse。** 点击「复制 Muse 连接指令」，粘贴到你自己的 Muse **主聊天**，让它执行。**不要在本机终端执行** —— 安装程序必须落在 Muse 的托管环境里，而不是你的电脑上。
5. **让 Muse 注册并启用 hook。** Muse 执行安装后会在它的环境里生成 \`SETUP.md\`，按其中的说明注册并启用 hook。安装要求 Python 3.10+，只用标准库，不需要额外装依赖、开放端口或重启 Muse。
6. **确认连接，切进插件。** 回到微伴，等插件状态变成「Muse 已连接」。然后在微信发送 \`/use muse\` 切到 Muse，再发一条文字任务；也可以用 \`@muse\` 做单次调用，实际快捷名以插件配置里的「快捷名称」为准。

有两条容易忽略的约束。第一，安装程序只保存配对信息和本配置的脚本，**不会自动调用 Muse 的 hook 管理工具**；安装成功或 dry run 通过都不等于已连接，只有实际轮询成功才显示在线。第二，本接入复用微伴已有的微信连接，不要让 Muse 再运行其他 iLink 机器人去连同一个微信 bot。

重新配对会替换旧凭据和旧返回路由。请先等当前任务完成、结果回传后再连接；如果仍有处理中任务或待回传结果，安装程序会阻止替换。`,
      },
    },
    {
      id: "use",
      title: "接好之后：在微信里怎么用、什么能传",
      body: `先让当前对话指向 Muse：

- \`/use muse\` 把 Muse 设为当前对话的插件，之后直接发文字任务即可；\`/exit\` 回到普通模型。
- \`@muse 任务内容\` 只把这一次发给 Muse，不改变当前默认入口。
- \`/wx help\`、\`/wx status\`、\`/wx new\` 始终由微伴处理；\`/wx status\` 可以核对当前对话用的是不是 Muse 插件。
- \`/wx new\` 会建立新的返回路由和近期聊天记录，但**不会清除 Muse 自己的记忆**，也不能取消它已经开始执行的工具操作。

发给 Muse 的只有**文字**和微信已经转写好的语音；Muse 的回复除了文字，还可以附带最多 4 张图片（例如画图结果），微信里先收到文字再收到图片。发给 Muse 的图片和文件、视频、工具审批和 Muse 原生命令都不转发：需要看附件时切回普通模型或小薇，需要批准的操作请在 Muse 里完成。

Muse 侧拿到的是最近 10 条、每条最多 3000 字符的近期片段，按返回路由分别保存；同一托管环境里的长期记忆、工具和文件仍然共享，不要把同一个 Muse 环境交给互不信任的人一起用。`,
    },
    {
      id: "no-reply",
      title: "微信 Muse 不回复：按这个顺序排查",
      body: `排查顺序固定为：**微信已绑定 → hook 已启用 → 微伴实际轮询成功**。跳过前三步直接重装或重新配对，往往只会让问题更难看清。

| 现象 | 先查什么 | 怎么处理 |
| --- | --- | --- |
| 插件一直不显示「Muse 已连接」 | hook 是否注册并启用 | 让 Muse 读取生成的 \`SETUP.md\`，在本环境注册并启用 hook；查看该配置 hook 的启用状态和日志 |
| 显示已连接，微信发任务没反应 | 当前对话指向哪里 | 发 \`/wx status\` 核对当前插件，再发 \`/use muse\` 切到 Muse 后重发任务 |
| 刚生成指令就没动静 | 指令是否过期 | 连接指令 10 分钟内有效，过期后重新生成；同一指令可在原环境重试 |
| 配对后旧任务的结果一直没回来 | 是否重新配对过 | 重新配对会替换旧凭据与旧返回路由，先等当前任务完成且结果回传；网页上主动断开旧连接后，旧队列不再回传 |
| 长任务中途失败 | worker 是否还在续租 | 长任务每约 60 秒续租，超过十分钟未续租会标记失败且不自动重跑工具，需要重新发任务 |
| 微信上下文失效 | 返回通道是否还热 | 待执行任务保留 24 小时；返回通道失效时，先在原微信对话发一条消息恢复，再重发任务 |
| 回复被截断 | 输出上限 | 正文前会出现「回复已截断」提示；调高上限只对新请求生效，可让 Muse 先给完整摘要再分次展开 |
| 提示额度不足 | credits 余额 | 发 \`/wx balance\` 查看，开通 Plus 或补充额度后再发 |

Muse 的 hook 默认每 5 秒触发一次，单次最多等 15 秒长轮询，有消息时立即返回，所以「Muse 已连接」通常会很快出现。若长期离线，问题多在 Muse 环境这一侧：检查该配置 hook 的启用状态和日志，而不是反复重新扫码。`,
    },
    {
      id: "billing",
      title: "计费与费用边界",
      body: `微伴只按**实际转入的文字**和**最终返回的文字**计 credits：

- 5,000 输入 tokens = 1 credit，输出权重 ×8；回复附带的图片每张 5 credits。
- Muse 内部的历史、系统提示词、工具输入和内部调用不计入微伴 credits；失败不收取成功账单；等待提示和平台来源提示不计费。
- 超出本次输出上限时只按实际接收的正文计费，截断提示不计 credits，被裁掉的部分也不会补发。
- 模型服务费用以 Muse 所使用的一方为准，微伴不代办，也不承诺这部分的金额。

插件名额按会员等级算：Free 用户最多配置 1 个插件，Plus 不限。停用插件不会释放名额，需要删除配置。价格与 credits 套餐见[价格与 credits](/pricing)。

凭据与发送队列保存在 Muse 环境的 \`~/hooks/state/wechatai-muse/<配置 ID>/\` 下，不能公开、提交到仓库或贴进聊天。断开连接后旧凭据不能再投递。`,
    },
  ],
  faq: [
    {
      question: "Muse 托管助理和 Muse Code、Muse 模型 API 有什么区别？",
      answer:
        "微伴接入的是已有 Muse 托管助理的 hook：Muse 在自己的托管环境里接收任务、调用自己的模型和工具，再把最终文字回传微信。Muse Code 是面向编程的工具，模型 API 是给程序调用的接口，两者都不是本页的连接方式；微伴也不需要你提供 Muse 的 API Key。",
    },
    {
      question: "Free 用户能配置几个 Muse 插件？",
      answer:
        "最多 1 个插件。Free 用户再添加第二个插件会被拦下并提示升级；停用插件不会释放名额，需要删除不用的配置才能腾出位置。Plus 会员的插件数量不限。",
    },
    {
      question: "连接指令过期了怎么办？",
      answer:
        "连接指令 10 分钟内有效。过期后在插件弹窗里重新生成即可，同一条指令在过期前可以在原环境重试，不需要重新扫码绑定微信。",
    },
    {
      question: "插件显示在线就等于接好了吗？",
      answer:
        "不等于。只有 Muse 实际轮询成功才会显示在线，安装完成或 dry run 通过都不算。显示已连接后，仍要在微信发一条任务并收到最终回复，才算端到端跑通。",
    },
    {
      question: "微信 Muse 不回复，最该先查什么？",
      answer:
        "按「微信已绑定、hook 已启用、实际轮询成功」检查：先在对应微信对话发 /wx help 确认回复通道，再让 Muse 按 SETUP.md 确认 hook 已注册启用并查看日志，最后用 /wx status 确认当前对话已经切到 Muse。",
    },
    {
      question: "Muse 能收发图片、文件，或在微信里批准工具操作吗？",
      answer:
        "连接器 1.1.0 起，Muse 的回复可以附带最多 4 张 PNG、JPEG 或 WebP 图片。旧版用户可按 Muse 接入文档原地升级，保留配对和待回传回复。发给 Muse 的图片和文件、视频、工具审批和 Muse 原生命令都不经微伴传递。需要附件时切回普通模型或小薇，需要批准的操作请在 Muse 里完成。",
    },
    {
      question: "用 Muse 时微伴怎么计费？",
      answer:
        "按实际转入和最终返回的文字计量：5,000 输入 tokens = 1 credit，输出权重 ×8。Muse 内部的模型调用、工具输入和记忆不计入微伴 credits，失败的请求不收取成功账单；Muse 所用模型服务的费用由你与自己的服务商结算。",
    },
  ],
  related: [
    { label: "把自己的 Grok Bot 接入微信", href: "/wechat-grok-bot" },
    { label: "Muse 接入指南", href: "/developers/muse" },
    { label: "插件库（登录后添加 Muse）", href: "/app/plugins" },
    { label: "把 Agent 接进微信", href: "/wechat-agent" },
    { label: "微信 AI 怎么选", href: "/wechat-ai#options" },
    { label: "微伴 vs 微信官方内置 AI", href: "/compare/wechatai-vs-wechat-official-ai" },
    { label: "微伴 vs 自建 OpenClaw", href: "/compare/wechatai-vs-openclaw" },
    { label: "微伴 vs 商业微信 AI 平台", href: "/compare/wechatai-vs-commercial-wechat-ai" },
    { label: "微信命令速查", href: "/docs/commands" },
    { label: "连接微信（文档）", href: "/docs/wechat-connection" },
    { label: "价格与 credits", href: "/pricing" },
  ],
  updatedAt: "2026-12-06",
};
