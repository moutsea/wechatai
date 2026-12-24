# 核查 wechatai 索引警告具体网址

2026-12-24 · Kandev `c12874d8-cf02-4c33-8aa9-bf07f5be980c` · 需求评估

## 要回答的问题

Search Console（GSC）通知 wechatai.app 新增“网页会自动重定向”这一未编入索引的原因。邮件没有列出网址。要查明哪些地址按设计跳转，哪些本应直接展示内容却跳走，是否有跳转源被提交进 sitemap。现阶段告警对应的网址、总数和根因均未知。

## 交付边界

- 维持当前独立顶层卡，一个 PR。规模小，风险中等，主要风险是把候选误报为 Google 样本、误撤已生效的永久跳转或泄露私有参数。无前驱卡。公开站点可读即可开展候选核查。
- 以 `main` 为基线和 PR 目标，评估时本地 `origin/main` 与 `feature/wechatai-qlz` 均为 `75385d694e924965b8f0dea8a4209bf9139a66dc`。沿用此分支。PR 负责人为本卡「开发中」承接人，负责取证、验证、提交及返工。「开 PR」执行人核对最终 HEAD 的独立评审 PASS 后创建或复用唯一 OPEN PR。禁止合并或部署。
- 交付逐网址报告，更新本文即可。没有确证缺陷就只交付内部记录。若复现同一原因导致的误跳或错误收录条目，只修该原因并补回归。修法有歧义或涉及收录策略，先列出具体网址、证据和选择，等用户决定。独立的其他问题另行评估。范围不含其他站点、全站 SEO 调整、监控、GSC 设置或提交验证。
- 当前写入面仅本文。取证只读 `public/_redirects`、`public/robots.txt`、`public/_headers`、`scripts/prerender.mjs`、`src/shared/seo.ts` 和 `src/shared/i18n/index.ts`。指南迁移、[同词页面合并](同词页面合并.md)和既有下架规则已在基线中，无同批改同文件的卡。整单回滚撤销该 PR，若变动 301 还需复查缓存。仅报告时回滚不影响线上。

## 原始清单和替代证据

本次评估访问 Google 报告入口超时，云端硬盘连接也未成功，仓库内没有该告警导出。已询问可用的只读访问方式或脱敏导出。未取得 GSC 示例，受影响数量不能记为零。[此前的站点验证与成效报表](gsc-bing.md)无法说明这次有哪些网址。

1. 有权限时核准通知对应的站点属性，打开「网页索引 → 网页会自动重定向」，导出可得的全部示例。记录属性、筛选范围、报告日期、取数时间和方式、界面总数、导出行数、去重数与截断情况。逐个保留原路径、语言、尾斜杠和查询串的区别，标明最后抓取日（如有）。同一网址兼有两种来源时保留两种标记。
2. 暂无原表时按原卡授权继续。用线上 sitemap 的每个 `loc` 检查是否直接可达。候选来自手写 301、预渲染生成的规范化别名和 robots 对应的典型重复地址。记录选择依据、覆盖数与未查范围。下方已核实的行可复用，站点或规则变化时复查。候选不能替代 GSC 名单，拿到原表后再逐条对照。
3. 原始导出、账号信息、授权材料和含敏感参数的完整链接不入库。仓库中的报告只写可公开的 URL，敏感值脱敏并保留可对应的行号。只在仓库根 `internal-docs/` 留存需求和核查记录，禁止放入公开树、文档注册表、bundle 或 `/api/docs`。

## 评估时的线上实测

2026-12-24 08:53–08:57 UTC，以下路径统一以 `https://wechatai.app` 为前缀。匿名 GET 禁止自动跟随，记录首跳后分别 GET 目标，核对响应头、HTML 标题、H1、robots 和 canonical。线上 `/robots.txt` 返回 200，与仓库文件逐字节一致。按 Googlebot 组匹配路径及查询串。`/sitemap.xml` 返回 200，解析到 120 条互异的同站 URL。这里只核对了下列地址和 sitemap 的成员关系，尚未逐条请求全部 120 项。

### 跳转候选

逐个请求了 `public/_redirects` 的全部 36 个旧址和定价页的 2 个构建别名。38 个源均返回 **301**，原始 `Location` 等于同一行的目标，空响应体，无 `X-Robots-Tag` 或 HTTP canonical，HTML 标签不适用。源均命中 `Allow: /` 且不在 sitemap。4 个目标均直接返回 200。全部符合现有规则，无需修改。

| 实测源路径（每个均为 301） | Location | 分类依据 |
| --- | --- | --- |
| `/guide`、`/guide/`、`/guide.html` | `/docs/getting-started` | 指南迁移 |
| `/wechat-ai-assistant-recommendations`、`/wechat-ai-assistant-recommendations/`、`/wechat-ai-assistant-recommendations.html` | `/wechat-ai` | 同语言旧页合并 |
| `/wechat-ai-how-to`、`/wechat-ai-how-to/`、`/wechat-ai-how-to.html` | `/wechat-ai` | 同语言旧页合并 |
| `/wechat-ai-image`、`/wechat-ai-image/`、`/wechat-ai-image.html` | `/wechat-ai` | 同语言旧页合并 |
| `/wechat-ai-options`、`/wechat-ai-options/`、`/wechat-ai-options.html` | `/wechat-ai` | 同语言旧页合并 |
| `/wechat-ai-partner`、`/wechat-ai-partner/`、`/wechat-ai-partner.html` | `/wechat-ai` | 同语言旧页合并 |
| `/wechat-ai-privacy`、`/wechat-ai-privacy/`、`/wechat-ai-privacy.html` | `/wechat-ai` | 同语言旧页合并 |
| `/wechat-ai-without-subscription`、`/wechat-ai-without-subscription/`、`/wechat-ai-without-subscription.html` | `/wechat-ai` | 同语言旧页合并 |
| `/en/wechat-ai-image`、`/en/wechat-ai-image/`、`/en/wechat-ai-image.html` | `/en/wechat-ai` | 同语言旧页合并 |
| `/en/wechat-ai-options`、`/en/wechat-ai-options/`、`/en/wechat-ai-options.html` | `/en/wechat-ai` | 同语言旧页合并 |
| `/en/wechat-ai-partner`、`/en/wechat-ai-partner/`、`/en/wechat-ai-partner.html` | `/en/wechat-ai` | 同语言旧页合并 |
| `/en/wechat-ai-privacy`、`/en/wechat-ai-privacy/`、`/en/wechat-ai-privacy.html` | `/en/wechat-ai` | 同语言旧页合并 |
| `/pricing/`、`/pricing.html` | `/pricing` | 预渲染生成的规范化别名 |

### 落地页与参数对照

这些页面都返回 **200**，没有 Location 或 noindex，HTML robots 含 `index, follow`。canonical 列省略相同的站点前缀。

| 路径 | Googlebot | sitemap | canonical | 内容证据与分类 |
| --- | --- | --- | --- | --- |
| `/docs/getting-started` | 放行 | 有 | 自指 | 中文微信 AI 使用指南，符合迁移目标 |
| `/wechat-ai` | 放行 | 有 | 自指 | 中文微信 AI 接入主页，符合合并目标 |
| `/en/wechat-ai` | 放行 | 有 | 自指 | 英文 WeChat AI 主页，符合合并目标 |
| `/pricing` | 放行 | 有 | 自指 | 免费版、Plus 与 Pro 的定价页，符合预期 |
| `/pricing?utm_source=bing` | `/*?` 屏蔽 | 无 | `/pricing` | 取自现有 robots 测试，响应体与无参数页相同，属预期重复页，未发生跳转 |

本地已将表中路径与线上响应头、正文、sitemap 和仓库规则交叉核对。公开源码、预渲染入口和公开目录均未引用本文。本阶段仅新增内部记录，未运行构建或测试套件，未验证新构建产物和运行时接口。按本次快照，sitemap 还有 116 项待逐条请求。

## 开发验收

1. 报告分列 GSC 原表、候选和目标对照。每个 URL 可查到来源、观测时间、首跳码、原始 Location、后续各跳、最终 URL 与状态、语言和内容证据、源与目标的 robots 命中规则、响应头与 HTML 的 noindex、canonical、sitemap 归属、分类及处理。共用目标证据可按路径引用。无标签写明缺失或不适用，超时和证据冲突标为待核。合计与来源清单对得上，未取得原表时明确保留缺口。
2. 按 `scripts/prerender.mjs` 区分首页 `/index.html`、其他公开 HTML 页的尾斜杠与 `.html` 别名，以及内部 200 重写。按 `renderSitemap()` 和 `isPublicPageIndexable()` 判断收录范围。保留既有西葡下架页和各语言 Kimi 页的 noindex 策略。对 `/agents.md`、`/SKILL.md` 检查实际 Markdown 正文和响应头，HTML canonical 不适用。robots 屏蔽本身不代表发生跳转。
3. 公开内容误跳、sitemap 列入跳转源、循环或错语言等须从原 URL 复现并定位至规则、路由或生成逻辑。对照已有规范，记录根因、上下游影响和修复前后证据。预期旧址和重复页保持原状。没有生产变更时，明确区分线上现状、本地修复验证和待发布后复验项，不宣称 Google 已恢复收录。
4. 仅报告时复核清单、证据与文档隔离。若改行为，沿用 `test/seo.test.ts`、`test/robots-policy.client.test.tsx` 和 `scripts/verify-seo.mjs` 等相关检查，补失败用例并跑相关测试、类型检查、lint 与构建。参照 `test/plugin-docs.test.ts` 检查匿名 `/api/docs`、公开文档及发现入口均无本卡标题、卡号或报告内容。全量测试和构建串行，开始前检查负载、已有重活和 MemAvailable，已有重活或可用内存小于 2 GiB 时等待并说明。

## 开发复核（2026-12-24 09:03–09:11 UTC）

基线 `feature/wechatai-qlz` 与本地 `origin/main` 均为 `75385d694e924965b8f0dea8a4209bf9139a66dc`。本轮为只读生产 HTTP 观察加本地构建核对；未修改站点行为代码，未合并、未部署、未操作搜索平台设置。

### 来源、数量与结论

| 来源 | 数量 | 结果 | 处理 |
| --- | --- | --- | --- |
| GSC「网页索引 → 网页会自动重定向」原表 | 未知 | **原表仍缺失，待核** | 评估时入口超时、云端硬盘未连接，仓库无导出；已询问只读访问或脱敏导出，尚未取得。受影响数量不记为零，候选不能替代原表 |
| 手写 301 候选 | 36 | 全部 301，单跳到 200 目标 | 预期旧址，保留 |
| 预渲染生成的规范化别名 | 279 | 全部 301，单跳到 200 目标 | 预期别名，保留 |
| 线上 sitemap 目标 | 120 | 全部 200 直达，0 条跳转源 | 保留，全部可索引标记正确 |
| 西葡下架页与各语言 Kimi 页 | 22 | 全部 200 + `noindex, follow`，不在 sitemap | 保留既有策略 |
| 内部 200 重写 | 55 条规则 | 46 条精确实例 + 9 条通配各抽 1 例，全部 200 且无 Location | 非跳转，保留 |
| 参数重复对照 | 1 | 200，非跳转，robots 屏蔽 `/*?` | 预期重复页，保留 |
| `/agents.md`、`/SKILL.md` | 2 | 200 Markdown，正文与 `/llms.txt` 一致 | 保留 |

**结论：**当前线上 sitemap 没有跳转源；所有 301 源都指向 200 目标，无循环、链式跳转、错语言或本应直接展示内容却跳走的情况。315 个跳转源（36 手写 + 279 生成）均属既有设计。没有复现出根因明确的缺陷，按交付边界仅更新本内部报告，不改行为代码，不宣称 Google 已恢复收录。GSC 样本取得后仍需按原路径、语言、尾斜杠和查询串逐条对照。

### 快照、口径与仓库对照

- 2026-12-24 09:03:52 UTC 匿名 GET `/robots.txt`：200，1745 字节，SHA-256 `4026aaf82348660ba8ae341301f2277a74936469a4e35d182bb2d7da95166cd0`，与仓库 `public/robots.txt` 逐字节一致。Googlebot 组含 `Allow: /`、`Disallow: /*?`、`Disallow: /api/`、账号路径及 `/app`、`/en/app`、`/es/app`、`/ja/app`、`/ko/app`、`/pt/app` 等。
- 2026-12-24 09:03:52 UTC 匿名 GET `/sitemap.xml`：200，`application/xml`，`cache-control: public, max-age=3600`，11034 字节，SHA-256 `ad394e866c29d5010386e2c8635e91ad9dc3e0830e292003a3f3c3743213bead`；120 条互异同站 `<loc>`，118 条带 `lastmod`（2 条 Markdown 无 `lastmod`）。
- 本地 `pnpm build` 生成 `dist/client/sitemap.xml` 与线上 `sitemap.xml` 逐字节一致；`dist/client/_redirects` 共 315 条 301（36 条手写 + 279 条生成）和 55 条 200 内部重写（46 条精确 + 9 条通配）。
- 取证方式：匿名 GET，禁用跟随与 Cookie，逐跳核对首跳与目标。所有 120 个 sitemap loc 及 22 个 noindex 目标均单独请求；315 个跳转源均单独请求并核对响应头与目标状态。Googlebot 规则按 `public/robots.txt` 的 Googlebot 组路径/查询串匹配计算。

### 跳转候选（315 个源，全部单跳 301）

共用响应证据：315 个源均返回 301，响应体 0 字节，无 `X-Robots-Tag`、无 `Link` canonical、无 HTML canonical（不适用）；首跳 `Location` 即最终目标，随后目标直接 200；源均命中 Googlebot `Allow: /`，均不在 sitemap。

| 来源类型 | 源数量 | 首跳与原始 Location | 终态与目标 | 说明 |
| --- | --- | --- | --- | --- |
| 手写规则 | 36 | 301；原始 `Location` 与上文「跳转候选」表逐行一致 | `/docs/getting-started`、`/wechat-ai`、`/en/wechat-ai` 均 200 | 12 个旧址 ×（裸路径、`/`、`.html`），09:05–09:07 UTC 全量复测与 08:53–08:57 UTC 初始证据一致 |
| 首页规范化别名 | 1 | 301；`Location: /` | `/` 200 | `/index.html` → `/` |
| 其他公开页尾斜杠别名 | 139 | 301；`Location: X` | `X` 200 | `X/` → `X`；139 个非根公开 HTML 路径 = sitemap 中 117 个非根 HTML + 22 个 noindex 非根路径 |
| 其他公开页 `.html` 别名 | 139 | 301；`Location: X` | `X` 200 | `X.html` → `X`；路径集合同上 |

279 条生成规则覆盖 140 个公开 HTML 目标。118 个可索引目标见下表（含首页），22 个 noindex 目标见后表。逐条比对结果为 279/279 状态 301、原始 Location 等于表中目标、目标 200、响应体为空、无 noindex 头。按目标查找时，同一行的两列分别列出实际请求的尾斜杠别名和 `.html` 别名。

| 目标路径（原始 Location，终态 200） | 实测尾斜杠源 | 实测 `.html` 源 |
| --- | --- | --- |
| `/` | — | `/index.html` |
| `/docs` | `/docs/` | `/docs.html` |
| `/docs/getting-started` | `/docs/getting-started/` | `/docs/getting-started.html` |
| `/docs/channels-models` | `/docs/channels-models/` | `/docs/channels-models.html` |
| `/docs/model-providers` | `/docs/model-providers/` | `/docs/model-providers.html` |
| `/docs/wechat-connection` | `/docs/wechat-connection/` | `/docs/wechat-connection.html` |
| `/docs/commands` | `/docs/commands/` | `/docs/commands.html` |
| `/docs/sessions` | `/docs/sessions/` | `/docs/sessions.html` |
| `/docs/attachments` | `/docs/attachments/` | `/docs/attachments.html` |
| `/docs/credits` | `/docs/credits/` | `/docs/credits.html` |
| `/docs/faq` | `/docs/faq/` | `/docs/faq.html` |
| `/docs/cloud-agent` | `/docs/cloud-agent/` | `/docs/cloud-agent.html` |
| `/docs/ds-chat` | `/docs/ds-chat/` | `/docs/ds-chat.html` |
| `/docs/image-generation` | `/docs/image-generation/` | `/docs/image-generation.html` |
| `/docs/roleplay` | `/docs/roleplay/` | `/docs/roleplay.html` |
| `/docs/personal-assistant` | `/docs/personal-assistant/` | `/docs/personal-assistant.html` |
| `/docs/notifications` | `/docs/notifications/` | `/docs/notifications.html` |
| `/docs/wechat-ai-assistant` | `/docs/wechat-ai-assistant/` | `/docs/wechat-ai-assistant.html` |
| `/docs/deepseek-in-wechat` | `/docs/deepseek-in-wechat/` | `/docs/deepseek-in-wechat.html` |
| `/docs/multiple-openclaw-in-wechat` | `/docs/multiple-openclaw-in-wechat/` | `/docs/multiple-openclaw-in-wechat.html` |
| `/docs/hermes-in-wechat` | `/docs/hermes-in-wechat/` | `/docs/hermes-in-wechat.html` |
| `/docs/grok-bot` | `/docs/grok-bot/` | `/docs/grok-bot.html` |
| `/wechat-ai` | `/wechat-ai/` | `/wechat-ai.html` |
| `/wechat-clawbot` | `/wechat-clawbot/` | `/wechat-clawbot.html` |
| `/wechat-muse` | `/wechat-muse/` | `/wechat-muse.html` |
| `/xiaowei` | `/xiaowei/` | `/xiaowei.html` |
| `/wechat-grok-bot` | `/wechat-grok-bot/` | `/wechat-grok-bot.html` |
| `/wechat-ai-ban-risk` | `/wechat-ai-ban-risk/` | `/wechat-ai-ban-risk.html` |
| `/wechat-clawbot-models` | `/wechat-clawbot-models/` | `/wechat-clawbot-models.html` |
| `/bring-your-own-api-key` | `/bring-your-own-api-key/` | `/bring-your-own-api-key.html` |
| `/wechat-deepseek` | `/wechat-deepseek/` | `/wechat-deepseek.html` |
| `/wechat-claude` | `/wechat-claude/` | `/wechat-claude.html` |
| `/wechat-gpt` | `/wechat-gpt/` | `/wechat-gpt.html` |
| `/wechat-grok` | `/wechat-grok/` | `/wechat-grok.html` |
| `/wechat-kimi` | `/wechat-kimi/` | `/wechat-kimi.html` |
| `/wechat-qwen` | `/wechat-qwen/` | `/wechat-qwen.html` |
| `/wechat-glm` | `/wechat-glm/` | `/wechat-glm.html` |
| `/wechat-agent` | `/wechat-agent/` | `/wechat-agent.html` |
| `/compare` | `/compare/` | `/compare.html` |
| `/compare/wechatai-vs-wechat-official-ai` | `/compare/wechatai-vs-wechat-official-ai/` | `/compare/wechatai-vs-wechat-official-ai.html` |
| `/compare/wechatai-vs-openclaw` | `/compare/wechatai-vs-openclaw/` | `/compare/wechatai-vs-openclaw.html` |
| `/compare/wechatai-vs-commercial-wechat-ai` | `/compare/wechatai-vs-commercial-wechat-ai/` | `/compare/wechatai-vs-commercial-wechat-ai.html` |
| `/wechat-character-card` | `/wechat-character-card/` | `/wechat-character-card.html` |
| `/wechat-bot` | `/wechat-bot/` | `/wechat-bot.html` |
| `/pricing` | `/pricing/` | `/pricing.html` |
| `/developers/plugins` | `/developers/plugins/` | `/developers/plugins.html` |
| `/developers/openclaw` | `/developers/openclaw/` | `/developers/openclaw.html` |
| `/developers/hermes` | `/developers/hermes/` | `/developers/hermes.html` |
| `/developers/muse` | `/developers/muse/` | `/developers/muse.html` |
| `/developers/grok` | `/developers/grok/` | `/developers/grok.html` |
| `/terms` | `/terms/` | `/terms.html` |
| `/privacy` | `/privacy/` | `/privacy.html` |
| `/contact` | `/contact/` | `/contact.html` |
| `/en` | `/en/` | `/en.html` |
| `/ja` | `/ja/` | `/ja.html` |
| `/ko` | `/ko/` | `/ko.html` |
| `/es` | `/es/` | `/es.html` |
| `/pt` | `/pt/` | `/pt.html` |
| `/en/docs` | `/en/docs/` | `/en/docs.html` |
| `/en/docs/getting-started` | `/en/docs/getting-started/` | `/en/docs/getting-started.html` |
| `/en/docs/channels-models` | `/en/docs/channels-models/` | `/en/docs/channels-models.html` |
| `/en/docs/model-providers` | `/en/docs/model-providers/` | `/en/docs/model-providers.html` |
| `/en/docs/wechat-connection` | `/en/docs/wechat-connection/` | `/en/docs/wechat-connection.html` |
| `/en/docs/commands` | `/en/docs/commands/` | `/en/docs/commands.html` |
| `/en/docs/sessions` | `/en/docs/sessions/` | `/en/docs/sessions.html` |
| `/en/docs/attachments` | `/en/docs/attachments/` | `/en/docs/attachments.html` |
| `/en/docs/credits` | `/en/docs/credits/` | `/en/docs/credits.html` |
| `/en/docs/faq` | `/en/docs/faq/` | `/en/docs/faq.html` |
| `/en/docs/cloud-agent` | `/en/docs/cloud-agent/` | `/en/docs/cloud-agent.html` |
| `/en/docs/ds-chat` | `/en/docs/ds-chat/` | `/en/docs/ds-chat.html` |
| `/en/docs/image-generation` | `/en/docs/image-generation/` | `/en/docs/image-generation.html` |
| `/en/docs/roleplay` | `/en/docs/roleplay/` | `/en/docs/roleplay.html` |
| `/en/docs/personal-assistant` | `/en/docs/personal-assistant/` | `/en/docs/personal-assistant.html` |
| `/en/docs/notifications` | `/en/docs/notifications/` | `/en/docs/notifications.html` |
| `/en/docs/wechat-ai-assistant` | `/en/docs/wechat-ai-assistant/` | `/en/docs/wechat-ai-assistant.html` |
| `/en/docs/deepseek-in-wechat` | `/en/docs/deepseek-in-wechat/` | `/en/docs/deepseek-in-wechat.html` |
| `/en/docs/multiple-openclaw-in-wechat` | `/en/docs/multiple-openclaw-in-wechat/` | `/en/docs/multiple-openclaw-in-wechat.html` |
| `/en/docs/hermes-in-wechat` | `/en/docs/hermes-in-wechat/` | `/en/docs/hermes-in-wechat.html` |
| `/en/docs/grok-bot` | `/en/docs/grok-bot/` | `/en/docs/grok-bot.html` |
| `/en/wechat-ai` | `/en/wechat-ai/` | `/en/wechat-ai.html` |
| `/ja/wechat-ai` | `/ja/wechat-ai/` | `/ja/wechat-ai.html` |
| `/ko/wechat-ai` | `/ko/wechat-ai/` | `/ko/wechat-ai.html` |
| `/es/wechat-ai` | `/es/wechat-ai/` | `/es/wechat-ai.html` |
| `/pt/wechat-ai` | `/pt/wechat-ai/` | `/pt/wechat-ai.html` |
| `/en/wechat-clawbot` | `/en/wechat-clawbot/` | `/en/wechat-clawbot.html` |
| `/en/wechat-muse` | `/en/wechat-muse/` | `/en/wechat-muse.html` |
| `/en/wechat-grok-bot` | `/en/wechat-grok-bot/` | `/en/wechat-grok-bot.html` |
| `/en/wechat-ai-ban-risk` | `/en/wechat-ai-ban-risk/` | `/en/wechat-ai-ban-risk.html` |
| `/en/wechat-clawbot-models` | `/en/wechat-clawbot-models/` | `/en/wechat-clawbot-models.html` |
| `/en/bring-your-own-api-key` | `/en/bring-your-own-api-key/` | `/en/bring-your-own-api-key.html` |
| `/en/wechat-deepseek` | `/en/wechat-deepseek/` | `/en/wechat-deepseek.html` |
| `/ja/wechat-deepseek` | `/ja/wechat-deepseek/` | `/ja/wechat-deepseek.html` |
| `/ko/wechat-deepseek` | `/ko/wechat-deepseek/` | `/ko/wechat-deepseek.html` |
| `/es/wechat-deepseek` | `/es/wechat-deepseek/` | `/es/wechat-deepseek.html` |
| `/pt/wechat-deepseek` | `/pt/wechat-deepseek/` | `/pt/wechat-deepseek.html` |
| `/en/wechat-claude` | `/en/wechat-claude/` | `/en/wechat-claude.html` |
| `/ja/wechat-claude` | `/ja/wechat-claude/` | `/ja/wechat-claude.html` |
| `/ko/wechat-claude` | `/ko/wechat-claude/` | `/ko/wechat-claude.html` |
| `/es/wechat-claude` | `/es/wechat-claude/` | `/es/wechat-claude.html` |
| `/pt/wechat-claude` | `/pt/wechat-claude/` | `/pt/wechat-claude.html` |
| `/en/wechat-gpt` | `/en/wechat-gpt/` | `/en/wechat-gpt.html` |
| `/en/wechat-grok` | `/en/wechat-grok/` | `/en/wechat-grok.html` |
| `/en/wechat-kimi` | `/en/wechat-kimi/` | `/en/wechat-kimi.html` |
| `/ja/wechat-kimi` | `/ja/wechat-kimi/` | `/ja/wechat-kimi.html` |
| `/ko/wechat-kimi` | `/ko/wechat-kimi/` | `/ko/wechat-kimi.html` |
| `/es/wechat-kimi` | `/es/wechat-kimi/` | `/es/wechat-kimi.html` |
| `/pt/wechat-kimi` | `/pt/wechat-kimi/` | `/pt/wechat-kimi.html` |
| `/en/wechat-qwen` | `/en/wechat-qwen/` | `/en/wechat-qwen.html` |
| `/ja/wechat-qwen` | `/ja/wechat-qwen/` | `/ja/wechat-qwen.html` |
| `/ko/wechat-qwen` | `/ko/wechat-qwen/` | `/ko/wechat-qwen.html` |
| `/es/wechat-qwen` | `/es/wechat-qwen/` | `/es/wechat-qwen.html` |
| `/pt/wechat-qwen` | `/pt/wechat-qwen/` | `/pt/wechat-qwen.html` |
| `/en/wechat-glm` | `/en/wechat-glm/` | `/en/wechat-glm.html` |
| `/ja/wechat-glm` | `/ja/wechat-glm/` | `/ja/wechat-glm.html` |
| `/ko/wechat-glm` | `/ko/wechat-glm/` | `/ko/wechat-glm.html` |
| `/es/wechat-glm` | `/es/wechat-glm/` | `/es/wechat-glm.html` |
| `/pt/wechat-glm` | `/pt/wechat-glm/` | `/pt/wechat-glm.html` |
| `/en/wechat-agent` | `/en/wechat-agent/` | `/en/wechat-agent.html` |
| `/en/compare/wechatai-vs-wechat-official-ai` | `/en/compare/wechatai-vs-wechat-official-ai/` | `/en/compare/wechatai-vs-wechat-official-ai.html` |
| `/en/compare/wechatai-vs-openclaw` | `/en/compare/wechatai-vs-openclaw/` | `/en/compare/wechatai-vs-openclaw.html` |
| `/en/compare/wechatai-vs-commercial-wechat-ai` | `/en/compare/wechatai-vs-commercial-wechat-ai/` | `/en/compare/wechatai-vs-commercial-wechat-ai.html` |
| `/en/wechat-character-card` | `/en/wechat-character-card/` | `/en/wechat-character-card.html` |
| `/en/wechat-bot` | `/en/wechat-bot/` | `/en/wechat-bot.html` |
| `/ja/wechat-bot` | `/ja/wechat-bot/` | `/ja/wechat-bot.html` |
| `/ko/wechat-bot` | `/ko/wechat-bot/` | `/ko/wechat-bot.html` |
| `/es/wechat-bot` | `/es/wechat-bot/` | `/es/wechat-bot.html` |
| `/pt/wechat-bot` | `/pt/wechat-bot/` | `/pt/wechat-bot.html` |
| `/en/pricing` | `/en/pricing/` | `/en/pricing.html` |
| `/ja/pricing` | `/ja/pricing/` | `/ja/pricing.html` |
| `/ko/pricing` | `/ko/pricing/` | `/ko/pricing.html` |
| `/es/pricing` | `/es/pricing/` | `/es/pricing.html` |
| `/pt/pricing` | `/pt/pricing/` | `/pt/pricing.html` |
| `/en/developers/plugins` | `/en/developers/plugins/` | `/en/developers/plugins.html` |
| `/en/developers/openclaw` | `/en/developers/openclaw/` | `/en/developers/openclaw.html` |
| `/en/developers/hermes` | `/en/developers/hermes/` | `/en/developers/hermes.html` |
| `/en/developers/muse` | `/en/developers/muse/` | `/en/developers/muse.html` |
| `/en/developers/grok` | `/en/developers/grok/` | `/en/developers/grok.html` |
| `/en/terms` | `/en/terms/` | `/en/terms.html` |
| `/en/privacy` | `/en/privacy/` | `/en/privacy.html` |
| `/en/contact` | `/en/contact/` | `/en/contact.html` |

### Sitemap 120 项目标对照

共用证据：120 项均匿名 GET 直接返回 200，无 Location、无后续跳转；HTML 页均 `meta robots="index, follow, max-image-preview:large"`、canonical 自指、无 `X-Robots-Tag`；2 个 Markdown 页无 HTML robots/canonical（不适用）。全部命中 Googlebot `Allow: /`，全部在 sitemap 中。语言分布：zh-CN 52、en 50、ja-JP 8、ko-KR 8、Markdown 2。

| 路径 | 语言 | H1 / 正文证据 | 分类及处理 |
| --- | --- | --- | --- |
| `/` | zh-CN | 把你的 AI， 接入微信 | 语言首页；保留 |
| `/en` | en | Bring your AI into WeChat | 语言首页；保留 |
| `/ja` | ja-JP | あなたの AI を、 WeChat へ | 语言首页；保留 |
| `/ko` | ko-KR | 당신의 AI를 위챗으로 | 语言首页；保留 |
| `/docs` | zh-CN | 在微信里，用好你的 AI。 | 文档；保留 |
| `/en/docs` | en | Put your AI to work in WeChat. | 文档；保留 |
| `/docs/getting-started` | zh-CN | 微信 AI 使用指南：配置 AI 渠道并扫码连接 | 文档；保留 |
| `/en/docs/getting-started` | en | WeChat AI guide: configure a model and connect by QR code | 文档；保留 |
| `/docs/channels-models` | zh-CN | 微信 AI 渠道与模型：API Key 与输入输出设置 | 文档；保留 |
| `/en/docs/channels-models` | en | WeChat AI channels and models: API keys, input and output limits | 文档；保留 |
| `/docs/model-providers` | zh-CN | 支持的模型服务商：DeepSeek、KimiSeek 与第三方 API | 文档；保留 |
| `/en/docs/model-providers` | en | Supported model providers: DeepSeek, KimiSeek and third-party APIs | 文档；保留 |
| `/docs/wechat-connection` | zh-CN | 连接微信：扫码绑定 AI 与管理多个链接 | 文档；保留 |
| `/en/docs/wechat-connection` | en | Connect WeChat: scan to bind AI and manage multiple links | 文档；保留 |
| `/docs/commands` | zh-CN | 微信命令速查：切换 AI 模型、插件与会话 | 文档；保留 |
| `/en/docs/commands` | en | WeChat command reference: switch models, plugins and sessions | 文档；保留 |
| `/docs/sessions` | zh-CN | 微信 AI 会话与上下文：新建、切换与自动摘要 | 文档；保留 |
| `/en/docs/sessions` | en | WeChat AI sessions and context: new, switch and automatic summaries | 文档；保留 |
| `/docs/attachments` | zh-CN | 微信 AI 图片、文件与语音使用教程 | 文档；保留 |
| `/en/docs/attachments` | en | WeChat AI images, files and voice guide | 文档；保留 |
| `/docs/credits` | zh-CN | 微伴会员与 credits：额度、计费与邀请奖励 | 文档；保留 |
| `/en/docs/credits` | en | Wechatai membership and credits: allowance, billing and referral rewards | 文档；保留 |
| `/docs/faq` | zh-CN | 微信 AI 常见问题：连接、模型和插件排查 | 文档；保留 |
| `/en/docs/faq` | en | WeChat AI FAQ: connection, model and plugin troubleshooting | 文档；保留 |
| `/docs/cloud-agent` | zh-CN | 小薇 · 云端助手：在微信处理文件与任务 | 文档；保留 |
| `/en/docs/cloud-agent` | en | Xiaowei cloud assistant: files and tasks in WeChat | 文档；保留 |
| `/docs/ds-chat` | zh-CN | DS Chat 联网问答：在微信配置模型与搜索 API | 文档；保留 |
| `/en/docs/ds-chat` | en | DS Chat web answers: configure models and search APIs in WeChat | 文档；保留 |
| `/docs/image-generation` | zh-CN | 微信 AI 生图教程：模型配置、提示词与图片保存 | 文档；保留 |
| `/en/docs/image-generation` | en | WeChat AI image generation: model setup, prompts and saving images | 文档；保留 |
| `/docs/roleplay` | zh-CN | 微信 AI 角色扮演教程：角色卡与世界书怎么用 | 文档；保留 |
| `/en/docs/roleplay` | en | WeChat AI roleplay: character cards and world books | 文档；保留 |
| `/docs/personal-assistant` | zh-CN | 微信个人助理：记事、记账、待办与定时提醒 | 文档；保留 |
| `/en/docs/personal-assistant` | en | WeChat personal assistant: notes, expenses, to-dos and reminders | 文档；保留 |
| `/docs/notifications` | zh-CN | 微信消息提醒 Webhook：订单、告警与任务推送 | 文档；保留 |
| `/en/docs/notifications` | en | WeChat notification webhook: orders, alerts and build results | 文档；保留 |
| `/docs/wechat-ai-assistant` | zh-CN | 不想部署 OpenClaw？在微信使用云端 AI 助手小薇 | 文档；保留 |
| `/en/docs/wechat-ai-assistant` | en | No OpenClaw deployment? Use Xiaowei, the cloud AI assistant, in WeChat | 文档；保留 |
| `/docs/deepseek-in-wechat` | zh-CN | 如何在微信里使用 DeepSeek | 文档；保留 |
| `/en/docs/deepseek-in-wechat` | en | How to use DeepSeek in WeChat | 文档；保留 |
| `/docs/multiple-openclaw-in-wechat` | zh-CN | 如何在微信里使用多个 OpenClaw | 文档；保留 |
| `/en/docs/multiple-openclaw-in-wechat` | en | How to use multiple OpenClaw agents in WeChat | 文档；保留 |
| `/docs/hermes-in-wechat` | zh-CN | 如何在微信里使用 Hermes | 文档；保留 |
| `/en/docs/hermes-in-wechat` | en | How to use Hermes in WeChat | 文档；保留 |
| `/docs/grok-bot` | zh-CN | 如何把自己的 Grok Bot 接入微信 | 文档；保留 |
| `/en/docs/grok-bot` | en | How to connect your Grok Bot to WeChat | 文档；保留 |
| `/wechat-ai` | zh-CN | 微信 AI：把你的大模型接进微信聊天 | 落地页；保留 |
| `/en/wechat-ai` | en | WeChat AI: bring your own model into WeChat chat | 落地页；保留 |
| `/ja/wechat-ai` | ja-JP | WeChat AI：自分の大規模モデルを WeChat の会話へ | 落地页；保留 |
| `/ko/wechat-ai` | ko-KR | 위챗 AI: 내 대형 모델을 위챗 대화에 연결 | 落地页；保留 |
| `/wechat-clawbot` | zh-CN | 微信 ClawBot 找不到入口或扫码失败怎么排查 | 落地页；保留 |
| `/en/wechat-clawbot` | en | WeChat ClawBot entry missing or QR scan failing: how to troubleshoot | 落地页；保留 |
| `/wechat-muse` | zh-CN | 微信接入 Muse 托管助理：连接、切换与不回复排查 | 落地页；保留 |
| `/en/wechat-muse` | en | Connect a hosted Muse assistant to WeChat: setup, switching, and no-reply checks | 落地页；保留 |
| `/xiaowei` | zh-CN | 小薇：在微信交代任务，不用安装或部署 | 落地页；保留 |
| `/wechat-grok-bot` | zh-CN | 把自己的 Grok Bot 接入微信 | 落地页；保留 |
| `/en/wechat-grok-bot` | en | Connect your own Grok Bot to WeChat | 落地页；保留 |
| `/wechat-ai-ban-risk` | zh-CN | 微信用 AI 会被封号吗：三类接法的风险差异 | 落地页；保留 |
| `/en/wechat-ai-ban-risk` | en | Can AI get your WeChat account banned? Three access methods, three risk profiles | 落地页；保留 |
| `/wechat-clawbot-models` | zh-CN | 微信 ClawBot 支持哪些模型？ | 落地页；保留 |
| `/en/wechat-clawbot-models` | en | Which models does WeChat ClawBot support? | 落地页；保留 |
| `/bring-your-own-api-key` | zh-CN | 用自己的 API Key，把 AI 接进微信 | 落地页；保留 |
| `/en/bring-your-own-api-key` | en | Connect AI to WeChat with your own API key | 落地页；保留 |
| `/wechat-deepseek` | zh-CN | 想在微信里用 DeepSeek？从这里开始 | 落地页；保留 |
| `/en/wechat-deepseek` | en | Want to use DeepSeek in WeChat? Start here | 落地页；保留 |
| `/ja/wechat-deepseek` | ja-JP | WeChat で DeepSeek を使いたい方は、ここから | 落地页；保留 |
| `/ko/wechat-deepseek` | ko-KR | 위챗에서 DeepSeek을 쓰고 싶다면 여기서 시작하세요 | 落地页；保留 |
| `/wechat-claude` | zh-CN | 微信接入 Claude：绕开桥接的那条路 | 落地页；保留 |
| `/en/wechat-claude` | en | Connect Claude to WeChat: the path that skips the bridge | 落地页；保留 |
| `/ja/wechat-claude` | ja-JP | Anthropic の API で Claude を WeChat に接続する方法 | 落地页；保留 |
| `/ko/wechat-claude` | ko-KR | Anthropic API로 Claude를 WeChat에 연결하는 방법 | 落地页；保留 |
| `/wechat-gpt` | zh-CN | 微信接入 GPT：跳过部署这一步 | 落地页；保留 |
| `/en/wechat-gpt` | en | Connect GPT to WeChat: skip the deployment | 落地页；保留 |
| `/wechat-grok` | zh-CN | 用自己的 xAI API Key 在微信里和 Grok 聊天 | 落地页；保留 |
| `/en/wechat-grok` | en | Chat with Grok in WeChat using your own xAI API key | 落地页；保留 |
| `/wechat-qwen` | zh-CN | 微信接入通义千问：用硅基流动渠道跑通 | 落地页；保留 |
| `/en/wechat-qwen` | en | Connect Qwen to WeChat with a SiliconFlow channel | 落地页；保留 |
| `/ja/wechat-qwen` | ja-JP | SiliconFlow 経由で Qwen を WeChat に接続する方法 | 落地页；保留 |
| `/ko/wechat-qwen` | ko-KR | SiliconFlow로 Qwen을 WeChat에 연결하는 방법 | 落地页；保留 |
| `/wechat-glm` | zh-CN | 微信接入 GLM：用硅基流动渠道配置 | 落地页；保留 |
| `/en/wechat-glm` | en | Connect GLM to WeChat through SiliconFlow | 落地页；保留 |
| `/ja/wechat-glm` | ja-JP | SiliconFlow で GLM を設定して WeChat で使う方法 | 落地页；保留 |
| `/ko/wechat-glm` | ko-KR | SiliconFlow를 통해 WeChat에서 GLM 사용하기 | 落地页；保留 |
| `/wechat-agent` | zh-CN | 把 Agent 接进微信，而不只是模型 | 落地页；保留 |
| `/en/wechat-agent` | en | Connect an agent to WeChat, not just a model | 落地页；保留 |
| `/compare` | zh-CN | 微信 AI 对比：先看三类方案再选 | 对比页；保留 |
| `/compare/wechatai-vs-wechat-official-ai` | zh-CN | 微伴 vs 微信官方内置 AI：先分清你要的是哪一类能力 | 对比页；保留 |
| `/en/compare/wechatai-vs-wechat-official-ai` | en | Wechatai vs the built-in WeChat AI: first decide which capability you need | 对比页；保留 |
| `/compare/wechatai-vs-openclaw` | zh-CN | 微伴 vs 自建 OpenClaw：把运行和维护也算进成本 | 对比页；保留 |
| `/en/compare/wechatai-vs-openclaw` | en | Wechatai vs self-hosted OpenClaw: count runtime and upkeep as cost | 对比页；保留 |
| `/compare/wechatai-vs-commercial-wechat-ai` | zh-CN | 微伴 vs 商业微信 AI 平台：费用和模型归谁管 | 对比页；保留 |
| `/en/compare/wechatai-vs-commercial-wechat-ai` | en | Wechatai vs commercial WeChat AI platforms: who controls fees and models | 对比页；保留 |
| `/wechat-character-card` | zh-CN | 微信角色卡导入教程：PNG、V2 JSON 与兼容说明 | 落地页；保留 |
| `/en/wechat-character-card` | en | Importing WeChat character cards: PNG, V2 JSON, and compatibility | 落地页；保留 |
| `/wechat-bot` | zh-CN | 微信机器人怎么弄：先选对路线 | 落地页；保留 |
| `/en/wechat-bot` | en | How to build a WeChat bot: choose the right route first | 落地页；保留 |
| `/ja/wechat-bot` | ja-JP | WeChat ボットの作り方：まず経路を選ぶ | 落地页；保留 |
| `/ko/wechat-bot` | ko-KR | 위챗 봇 만드는 방법: 먼저 경로를 고르세요 | 落地页；保留 |
| `/pricing` | zh-CN | 免费开始，按需升级 Plus 或 Pro | 定价页；保留 |
| `/en/pricing` | en | Start free, upgrade to Plus or Pro | 定价页；保留 |
| `/ja/pricing` | ja-JP | 無料で始めて、必要に応じて Plus または Pro へ | 定价页；保留 |
| `/ko/pricing` | ko-KR | 무료로 시작하고 Plus 또는 Pro로 업그레이드하세요 | 定价页；保留 |
| `/developers/plugins` | zh-CN | 插件协议， 从这里开始。 | 开发者指南；保留 |
| `/en/developers/plugins` | en | The plugin protocol, starting here. | 开发者指南；保留 |
| `/developers/openclaw` | zh-CN | OpenClaw 接入指南 | 开发者指南；保留 |
| `/en/developers/openclaw` | en | OpenClaw connection guide | 开发者指南；保留 |
| `/developers/hermes` | zh-CN | Hermes 接入指南 | 开发者指南；保留 |
| `/en/developers/hermes` | en | Hermes connection guide | 开发者指南；保留 |
| `/developers/muse` | zh-CN | Muse 接入指南 | 开发者指南；保留 |
| `/en/developers/muse` | en | Muse connection guide | 开发者指南；保留 |
| `/developers/grok` | zh-CN | Grok Bot 开发者接入指南 | 开发者指南；保留 |
| `/en/developers/grok` | en | Grok Bot developer guide | 开发者指南；保留 |
| `/terms` | zh-CN | 服务协议 | 信息页；保留 |
| `/en/terms` | en | Terms of Service | 信息页；保留 |
| `/privacy` | zh-CN | 隐私政策 | 信息页；保留 |
| `/en/privacy` | en | Privacy Policy | 信息页；保留 |
| `/contact` | zh-CN | 联系我们 | 信息页；保留 |
| `/en/contact` | en | Contact Us | 信息页；保留 |
| `/agents.md` | — | 200 `text/markdown; charset=utf-8`，15711 字节；正文 `# Wechatai · 微伴`，与 `/llms.txt` 逐字节一致；HTML canonical 不适用 | Agent 发现 Markdown；保留 |
| `/SKILL.md` | — | 200 `text/markdown; charset=utf-8`，15893 字节；frontmatter `name: wechatai`，其后正文与 `/llms.txt` 逐字节一致；HTML canonical 不适用 | Agent 发现 Markdown；保留 |

### 预期 noindex 的公开页（22 项，不在 sitemap）

共用证据：全部直接 200，无 Location、无 `X-Robots-Tag`，`meta robots="noindex, follow"`，canonical 自指，命中 Googlebot `Allow: /`（未被 robots 屏蔽），不在 sitemap。保留 200 + noindex 策略，避免旧书签和外链失效。其规范化别名也已在 279 条生成规则中实测 301 回各自 200 页面。

| 路径 | 状态 | 语言 | H1 / 正文证据 | HTML robots | canonical | sitemap | Googlebot | 分类及处理 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/es` | 200 | es | Trae tu IA a WeChat | noindex, follow | `https://wechatai.app/es` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/pricing` | 200 | es | Empieza gratis y elige Plus o Pro | noindex, follow | `https://wechatai.app/es/pricing` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/wechat-ai` | 200 | es | IA para WeChat: lleva tu propio modelo al chat de WeChat | noindex, follow | `https://wechatai.app/es/wechat-ai` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/wechat-bot` | 200 | es | Cómo crear un bot de WeChat: elige primero la ruta correcta | noindex, follow | `https://wechatai.app/es/wechat-bot` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/wechat-deepseek` | 200 | es | ¿Quieres usar DeepSeek en WeChat? Empieza aquí | noindex, follow | `https://wechatai.app/es/wechat-deepseek` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/wechat-claude` | 200 | es | Cómo usar Claude en WeChat con la API de Anthropic | noindex, follow | `https://wechatai.app/es/wechat-claude` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/wechat-glm` | 200 | es | Cómo usar GLM en WeChat a través de SiliconFlow | noindex, follow | `https://wechatai.app/es/wechat-glm` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/wechat-kimi` | 200 | es | Conectar Kimi a WeChat mediante KimiSeek | noindex, follow | `https://wechatai.app/es/wechat-kimi` | 否 | Allow: `/` | 西葡下架；保留 |
| `/es/wechat-qwen` | 200 | es | Cómo conectar Qwen a WeChat con SiliconFlow | noindex, follow | `https://wechatai.app/es/wechat-qwen` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt` | 200 | pt-BR | Leve sua IA para o WeChat | noindex, follow | `https://wechatai.app/pt` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/pricing` | 200 | pt-BR | Comece grátis e escolha Plus ou Pro | noindex, follow | `https://wechatai.app/pt/pricing` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/wechat-ai` | 200 | pt-BR | WeChat AI: leve seu próprio modelo para o chat do WeChat | noindex, follow | `https://wechatai.app/pt/wechat-ai` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/wechat-bot` | 200 | pt-BR | Como criar um bot para WeChat: escolha a rota certa primeiro | noindex, follow | `https://wechatai.app/pt/wechat-bot` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/wechat-deepseek` | 200 | pt-BR | Quer usar DeepSeek no WeChat? Comece aqui | noindex, follow | `https://wechatai.app/pt/wechat-deepseek` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/wechat-claude` | 200 | pt-BR | Como usar o Claude no WeChat pela API da Anthropic | noindex, follow | `https://wechatai.app/pt/wechat-claude` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/wechat-glm` | 200 | pt-BR | Como usar o GLM no WeChat com a SiliconFlow | noindex, follow | `https://wechatai.app/pt/wechat-glm` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/wechat-kimi` | 200 | pt-BR | Como conectar o Kimi ao WeChat pelo KimiSeek | noindex, follow | `https://wechatai.app/pt/wechat-kimi` | 否 | Allow: `/` | 西葡下架；保留 |
| `/pt/wechat-qwen` | 200 | pt-BR | Como conectar o Qwen ao WeChat pela SiliconFlow | noindex, follow | `https://wechatai.app/pt/wechat-qwen` | 否 | Allow: `/` | 西葡下架；保留 |
| `/wechat-kimi` | 200 | zh-CN | 微信接入 Kimi：从 KimiSeek 一键导入开始 | noindex, follow | `https://wechatai.app/wechat-kimi` | 否 | Allow: `/` | Kimi 停更；保留 |
| `/en/wechat-kimi` | 200 | en | Connect Kimi to WeChat: start with KimiSeek one-click import | noindex, follow | `https://wechatai.app/en/wechat-kimi` | 否 | Allow: `/` | Kimi 停更；保留 |
| `/ja/wechat-kimi` | 200 | ja-JP | KimiSeek で Kimi を WeChat に接続する方法 | noindex, follow | `https://wechatai.app/ja/wechat-kimi` | 否 | Allow: `/` | Kimi 停更；保留 |
| `/ko/wechat-kimi` | 200 | ko-KR | KimiSeek로 Kimi를 WeChat에 연결하는 방법 | noindex, follow | `https://wechatai.app/ko/wechat-kimi` | 否 | Allow: `/` | Kimi 停更；保留 |

### 内部 200 重写与参数对照

部署后的 `_redirects` 有 46 条精确重写和 9 条通配重写。下表列出这 55 条规则对应的每次匿名 GET。精确规则逐条请求，通配规则各请求一个完整路径。全部 200 直达，无 Location，浏览器 URL 保持为请求路径。

共用响应证据为对应语言的 HTML 工作台壳页面，响应头 `X-Robots-Tag: noindex`，HTML `meta robots="noindex, follow"`，无 H1 或 canonical。Googlebot 按请求路径命中 `Disallow: /app` 或对应语言的 `Disallow: /<语言>/app`，55 个请求路径均不在 sitemap。分类为内部 200 重写，保留现有规则。

| 实测请求路径 | 匹配规则及重写目标 | 响应语言 |
| --- | --- | --- |
| `/ko/app/channels` | 精确路径，原路径 | ko-KR |
| `/ko/app/assistants` | 精确路径，原路径 | ko-KR |
| `/ko/app/plugins` | 精确路径，原路径 | ko-KR |
| `/ko/app/tasks` | 精确路径，原路径 | ko-KR |
| `/ko/app/wechat` | 精确路径，原路径 | ko-KR |
| `/ko/app/sessions` | 精确路径，原路径 | ko-KR |
| `/ko/app/billing` | 精确路径，原路径 | ko-KR |
| `/ko/app/credits` | 精确路径，原路径 | ko-KR |
| `/ko/app/invite` | 精确路径，原路径 | ko-KR |
| `/ko/app/notices` | 精确路径，原路径 | ko-KR |
| `/ko/app/admin` | 精确路径，原路径 | ko-KR |
| `/pt/app/channels` | 精确路径，原路径 | pt-BR |
| `/pt/app/assistants` | 精确路径，原路径 | pt-BR |
| `/pt/app/plugins` | 精确路径，原路径 | pt-BR |
| `/pt/app/tasks` | 精确路径，原路径 | pt-BR |
| `/pt/app/wechat` | 精确路径，原路径 | pt-BR |
| `/pt/app/sessions` | 精确路径，原路径 | pt-BR |
| `/pt/app/billing` | 精确路径，原路径 | pt-BR |
| `/pt/app/credits` | 精确路径，原路径 | pt-BR |
| `/pt/app/invite` | 精确路径，原路径 | pt-BR |
| `/pt/app/notices` | 精确路径，原路径 | pt-BR |
| `/pt/app/admin` | 精确路径，原路径 | pt-BR |
| `/ja/app/billing` | 精确路径，原路径 | ja-JP |
| `/ja/app/credits` | 精确路径，原路径 | ja-JP |
| `/es/app/channels` | 精确路径，原路径 | es |
| `/es/app/assistants` | 精确路径，原路径 | es |
| `/es/app/plugins` | 精确路径，原路径 | es |
| `/es/app/tasks` | 精确路径，原路径 | es |
| `/es/app/wechat` | 精确路径，原路径 | es |
| `/es/app/sessions` | 精确路径，原路径 | es |
| `/es/app/billing` | 精确路径，原路径 | es |
| `/es/app/credits` | 精确路径，原路径 | es |
| `/es/app/invite` | 精确路径，原路径 | es |
| `/es/app/notices` | 精确路径，原路径 | es |
| `/es/app/admin` | 精确路径，原路径 | es |
| `/en/app/channels` | 精确路径，原路径 | en |
| `/en/app/assistants` | 精确路径，原路径 | en |
| `/en/app/plugins` | 精确路径，原路径 | en |
| `/en/app/tasks` | 精确路径，原路径 | en |
| `/en/app/wechat` | 精确路径，原路径 | en |
| `/en/app/sessions` | 精确路径，原路径 | en |
| `/en/app/billing` | 精确路径，原路径 | en |
| `/en/app/credits` | 精确路径，原路径 | en |
| `/en/app/invite` | 精确路径，原路径 | en |
| `/en/app/notices` | 精确路径，原路径 | en |
| `/en/app/admin` | 精确路径，原路径 | en |
| `/app/tasks/demo-id` | `/app/tasks/*` → `/app/tasks` | zh-CN |
| `/ko/app/tasks/demo-id` | `/ko/app/tasks/*` → `/ko/app/tasks` | ko-KR |
| `/ko/app/anything` | `/ko/app/*` → `/ko/app` | ko-KR |
| `/pt/app/tasks/demo-id` | `/pt/app/tasks/*` → `/pt/app/tasks` | pt-BR |
| `/pt/app/anything` | `/pt/app/*` → `/pt/app` | pt-BR |
| `/es/app/tasks/demo-id` | `/es/app/tasks/*` → `/es/app/tasks` | es |
| `/es/app/anything` | `/es/app/*` → `/es/app` | es |
| `/en/app/tasks/demo-id` | `/en/app/tasks/*` → `/en/app/tasks` | en |
| `/en/app/anything` | `/en/app/*` → `/en/app` | en |

- 参数对照 `/pricing?utm_source=bing`：200，无 Location，canonical 为 `https://wechatai.app/pricing`，不在 sitemap，命中 Googlebot `Disallow: /*?`。robots 屏蔽本身不代表发生跳转，保持现状。

### 隔离与验证结果

- 文档隔离：本报告仅位于仓库根 `internal-docs/`。`src/`、`public/`、`index.html`、`docs/`、`scripts/` 及构建产物 `dist/` 均无本卡标题、卡号 `c12874d8-cf02-4c33-8aa9-bf07f5be980c` 或正文关键词；线上匿名 GET `/llms.txt`、`/llms-full.txt`、`/developers/plugins.md` 均为 200 且无本卡内容，`/api/docs` 返回 401。原始导出、账号信息、凭据与敏感参数未入库，本报告只含公开路径。
- 本地验证（基线 `75385d6`，工作分支 `feature/wechatai-qlz`，本卡仅提交本文）：`pnpm lint` 通过；`pnpm typecheck` 通过；`pnpm vitest run test/seo.test.ts test/plugin-docs.test.ts` 通过；`pnpm vitest run --config vitest.client.config.ts test/robots-policy.client.test.tsx` 通过；`pnpm build` 通过（预渲染 140 个公开页、`verify-seo` 通过）；`pnpm check:public` 通过。
- 区分取证口径：上述 120 项、315 个跳转源、22 个 noindex 页、55 次重写与 Markdown/参数核对为**生产 HTTP 观察**（2026-12-24 09:03–09:11 UTC）；构建、SEO 校验与单测为**本地验证**；**GSC 结果缺失**，未取得原表、未验证 Google 索引/警告更新，也未有生产变更需要发布后复验。

剩余限制：GSC 原表仍待只读访问或脱敏导出；拿到后需按原路径、语言、尾斜杠、查询串和最后抓取日逐条比对，若出现当前规则之外的旧地址再单独立项。Google 重新抓取和警告消失时间不受本报告控制。
