# Grok Bot 微信着陆页与站内入口

**交付决定：沿用当前顶层卡，一个 PR。** 已有 Grok Bot 的用户应能从微伴首页或 Agent 选型页找到接入方法，并在微信里分清任务已入队、已完成和需要处理的异常。中英文着陆页、指向它的入口及抓取索引描述同一项能力，可一起验收和回滚。

| 项目 | 约定 |
| --- | --- |
| 当前卡 | `d51f7cf2-9667-4758-b1fe-26d903c16f8f`，承接登记卡 `4add8181-e51b-4f65-beb1-bf068a8b450a` 的 G1、G5 及 G4/G7 中属于着陆页的入口和检查。登记评估见提交 `ba07d79` 的 `internal-docs/seo-geo-grok-bot-p0.md`。 |
| 依赖与分支 | 无前驱。仓库 `moutsea/wechatai`，复用本卡独立工作树及主题分支 `feature/grok-bot-zfm`。评估时 HEAD 与本地 `origin/main` 均为 `01f2a90`。PR 以 `main` 为目标。 |
| PR 负责人 | 本卡「开发中」执行人（工作流配置 `codex-review`），负责中英文内容、测试、评审修订及一个 OPEN PR。合并和部署由维护者另行决定。 |
| 规模与风险 | 规模中，风险中。共享首页及索引会影响已有页面的搜索呈现。错误的重发建议可能让已领取任务再执行一次，错误的结算描述会误导用户。 |

## 仓库现状与修改边界

插件库已有 `wechatai/grok`。公开着陆页走另一条链路：`src/shared/seo-content/index.ts` 的 `SEO_CONTENT` 派生出 `SEO_PATHS` 与公开页面列表，英文内容由 `src/shared/i18n/load.ts` 发现并注册。评估基线有 Muse 的两种语言版本，缺少 Grok Bot 对应条目。首页 hero 和短索引的「已有 Agent」枚举也漏了 Grok Bot。长索引复用短索引的产品事实，但从 `SEO_PAGES` 单独生成着陆页列表。

- **页面与入口。** 仿照 Muse 新增 `src/shared/seo-content/wechat-grok-bot.ts`、`src/shared/i18n/en/wechat-grok-bot.ts`，复用现有 `SeoPage` 和本地化链接。更新中英首页 hero 与 meta description、`/wechat-agent` 正文及 related、`/wechat-ai-options` 与 `/wechat-muse` 的 related。页面只有中文无前缀版和 `/en` 版。
- **抓取入口。** 更新 `src/shared/llms-docs.ts` 的产品事实、内置插件、「已有 Agent」和短索引页面链接。沿用长索引派生机制及 `src/server/plugin-docs.ts` 的两个文本响应。基线的产品事实位于短索引；交 PR 时若 `main` 仍无 W11 独立事实表，在 PR 说明以 `llms.txt` 为准。若已出现，向该表补同一事实。
- **范围外。** 用户教程 `/docs/grok-bot`、开发者指南 `/developers/grok` 及双向链接分别归各自已有卡；先核对目标在基线已发布再挂链接。普通 xAI 模型页 `/wechat-grok`、其他语言、插件运行时、投递机制与定价调整均属范围外。本文仅放仓库根 `internal-docs/`，公开内容直接取产品事实，不引用本文。

## 开发验收

1. **接入路径。** 中文 `/wechat-grok-bot` 和英文 `/en/wechat-grok-bot` 均按「是什么 → 四步配置 → 微信用法 → 不回复排查 → 计费 → 5–7 个 FAQ」组织。首屏直答说明沿用自己的 Bot、模型与记忆，无需在微伴填 Grok API Key 或自建转发服务器。四步写清从已绑定微信的插件配置复制指令、发给自己的 Bot、配置名为「微伴」的 Remote HTTPS MCP 和「微伴微信任务」Webhook Routine、在 30 分钟内登记 Routine 的 POST 地址与 key。用占位符展示示例。以 `src/shared/grok-bot.ts` 的 `grokSetupPrompt`、`grokRoutineInstructions`、`GROK_SETUP_MINUTES` 为准。
2. **微信用法与反馈。** 写明 `/use 快捷名` 持续切换、`@快捷名 任务` 单次调用、`/exit` 退出和 `/wx status` 查状态。展示默认入队提示「任务已加入 Grok Bot 队列，完成后会在这里回复。」说明提示可改或关闭，以及成功后的最终文字、图片如何回到该微信会话。以 `src/shared/waiting-message.ts`、`test/grok.test.ts` 对照提示与最终结果。
3. **排错顺序及重发。** 中英文排错表依次列出未配置、未连当前凭据、派发未就绪、重连中、已撤销、Routine 已更换。每行给出现象、首查项和处理办法。插件库根据 `grokBotVisible` 展示，根据 `grokBotReady` 开放派发；可见但未就绪时显示「Grok Bot 派发服务暂未开放。」未配置或未连当前凭据时，先完成登记或让 Bot 使用当前连接器再重发。重连或撤销时，未领取任务不会交给 Bot，已领取后关闭的任务可能仍在执行，先查 Bot 运行记录。更换 Routine 时，旧 Routine 已唤醒但尚未领取的任务关闭。按 `src/server/personal-account.ts` 与 `src/shared/grok-bot.ts` 的实际状态及提示解释哪些任务不扣平台 credits。
4. **计费。** 文字成功结算一次，只计本条用户消息、实际携带的历史与保留的最终回复。首次领取按入队、领取两次配置中较小的输出上限。失败、取消、超时不扣平台 credits。图片在成功提交 `wechatai_finish` 后由共用 relay 按采用张数及 `IMAGE_CREDITS` 计费，单独上传不触发结算。把模型商收费单独说明。用 `docs/billing.md`、`src/server/grok/tasks.ts`、`src/server/openclaw-relay.ts` 核对，展示数值时复用 `src/shared/credits.ts` 的常量。
5. **可发现性。** 从每种语言至少两个不同站内页面点击真实入链，进入同语言着陆页。逐一核对首页文案、Agent 正文和 related、选型及 Muse 的 related；着陆页 related 能返回同语言 Agent、Muse、选型页。首页、Agent、选型的原 title 和 H1 保留。Agent 正文只介绍已核实的 Routine Webhook 接法。两个新 URL 的本地 GET 均为 200，预渲染 HTML 中有页面专属 H1、直答和正文；自引用 canonical、互指 hreflang、sitemap 与实际发布语言一致。逐个打开新增链接并确认目标内容，排除 SPA 兜底 200。
6. **两个索引。** 对 Worker 实际 GET `/llms.txt` 和 `/llms-full.txt`，两者均应返回 200 和 `text/plain`。分别核对着陆页 URL、30 分钟登记窗口、五类连接或任务状态（未配置、未连当前凭据、重连、撤销、更换 Routine）及上述计费边界。派发未就绪另作服务可用性说明。长索引应保留既有页面和开发者条目。

## 共享文件、验证和回滚

首页涉及 `src/client/public-pages.tsx`、`src/shared/seo.ts`、`src/shared/i18n/en/copy/home.ts`。Agent、选型、Muse 使用各自的中英内容模块。若机器人入链卡 `464a56eb` 或对比分发卡 `b0a0eab6` 先合入，以上游已合入的首页、选型及测试为基线叠加 Grok 入口；若本卡先合入，后续卡以本卡版本为基线保留 Grok 入口。两项都没有功能前驱关系。

教程卡 `94ca6512` 和指南卡 `2fc663bf` 已分别关联 PR #66 与 #65。按登记顺序，共享 SEO 断言、索引及互链优先以本卡为基线，其次教程，最后指南。若实际合入次序不同，以当时 `main` 已发布的路由、已有索引条目和断言为基线；复用已落地的文章关联，避免同一个链接出现两次。

开发阶段复用 `test/plugin-docs.test.ts` 的 Worker 请求与 `scripts/verify-seo.mjs` 的预渲染检查。运行重活前检查 load、MemAvailable 和已有构建或全量测试，已有重活或可用内存低于 2 GiB 时等待。串行运行 `pnpm check`（含构建和 postbuild）、`pnpm test:seo`，再按第 5、6 项记录本地访问结果。核对发布产物和公开文档响应（含 `/api/docs`）均不含本文文件名、卡号及内部正文。

本次评估已核对本地 Git 基线、页面与翻译注册、Worker 路由和产品实现。构建产物与 HTTP 回归待实现后验证。微信投递和结算只用作本卡文案依据；测试中的本地存储或模拟外部服务应单列，真实微信回执、手机可见结果和生产收录只记录实际观察。

回滚以本 PR 为单位，一并撤回两页的注册、入链、索引和对应检查。若后续页面已经发布，回滚补丁只摘除其指向已撤页面的链接及对应断言，保留独立教程、指南和其他产品入口。无需数据迁移。

## 开发验收记录

基线为 `main@01f2a90e2bd77427a070ecd2bc974ddf767a889f`，本分支已包含评估提交 `4c405d1`，无前驱。改动前用正常公开页面渲染入口请求两个路径，均得到「这个页面没有找到。」根因是公开页面目录与英文翻译表缺少 Grok Bot。现已注册两页、补全入链和抓取索引，并同步公开流量路径清单。页面与插件共用登记时长和默认提示，图片费用沿用既有常量。

| 检查 | 实测结果 |
| --- | --- |
| 全量检查 | Node 22.19.0、pnpm 10.15.0。`pnpm check` 通过 lint 和类型检查，Worker 测试 116 个文件、2,602 项通过；客户端 46 个文件、519 项通过。生成 125 个公开页面，postbuild 输出 `SEO checks passed`。 |
| 真实站内入口 | 在本地构建上用 Chromium 点击中英首页 hero、Agent 正文及 related、选型和 Muse 的 related，均进入同语言的 Grok Bot 专页。专页 related 均能返回同语言的 Agent、选型和 Muse。双语首页、Agent、选型共六个既有页面的 title 和 H1 与基线一致。 |
| 公开 HTML | `GET /wechat-grok-bot` 和 `GET /en/wechat-grok-bot` 均为 200、`text/html`，首次响应含页面专属 H1 和直答。各页有四步、六行排错和五个 FAQ，各自 canonical 正确；hreflang 为 zh-CN、en、x-default。sitemap 仅收录这两个 Grok Bot URL。绑定和插件两个配置入口均返回 200 控制台页面。 |
| Worker 索引 | `pnpm test:seo http://127.0.0.1:5174` 通过。实际 GET 两份索引均为 200、`text/plain; charset=utf-8`，逐份核对了页面 URL、30 分钟登记、连接及派发状态、文字与图片结算边界。基线没有 W11 独立事实表，产品事实以 `/llms.txt` 为准。 |
| 内部资料隔离 | 扫描 `dist/` 的 345 个文件，需求文件名、卡号和内部正文标记均未命中。内部文档直链返回 404。静态预览未载入开发鉴权配置时 `/api/docs` 返回通用 500；用同一构建及本地开发配置复测，匿名请求返回 401 JSON。 |
| 连接器与生产边界 | `pnpm test:openclaw` 在本地运行 27 项通过。Grok 入队、领取、关闭、回传及结算的回归使用本地 Worker 存储和模拟外部服务。本次未使用生产账号获取真实微信回执或验证搜索引擎收录。 |

本地预览截图：[中文桌面](evidence/grok-bot-landing/zh-desktop.png) · [英文手机](evidence/grok-bot-landing/en-mobile.png)

### 首次评审返工

两种语言的用法说明都把 `/exit` 写成必然返回普通聊天。实际退出时，微伴会查找可用的普通文本模型。仅接入 Grok Bot 的用户会收到「已退出插件，当前未选择模型」。两页现已说明这个条件，并列出重新进入和单次调用的命令。

新增的两条预渲染回归用例在旧文案上均失败，修正后均通过。本地 Worker 模拟微信收发，验证了退出后直接发文字会提示未选模型，`@grok 任务` 可单次入队，`/use grok` 可重新进入并继续发任务。本地 HTTP 首次响应和站内点击后的中英文文案一致。`pnpm check` 通过（Worker 2,602 项、客户端 521 项），本地 HTTP 的 `test:seo` 和 27 项 OpenClaw 测试均通过。

### 第二次评审返工

中英 Grok Bot FAQ、Agent 页的多 Agent 命令说明和两个索引的共用文案都假定用户已有模型。仅接入 Grok Bot 时，`/exit` 会清空选择，随后 `@grok 任务` 可以单次入队，下一条普通消息仍提示「当前未选择模型或插件」。本轮修正了这五处文案：单次调用保留当前选择，退出插件时只有可用的普通文本模型才能接手聊天。

旧文案上，两种语言的页面回归和两份 Worker 索引回归共 4 例失败，修改后同组页面 6/6、索引 13/13 通过。本地 Worker 模拟微信收发，再次验证退出后、单次任务入队后均提示未选择，重新发送 `/use grok` 后普通消息可入队。本次未使用生产微信账号。

`pnpm check` 通过 lint、类型检查、2,602 项 Worker 测试、523 项客户端测试及 125 页预渲染。构建后的本地 HTTP 通过 `test:seo`，两份索引均返回 200 并包含修正后的说明。浏览器核对了双语 FAQ 与 Agent 命令和首次 GET 一致，每种语言实点 4 个来源及 3 个回链。OpenClaw 测试 27/27 通过。

### 第三次评审返工

设置中的「删除聊天记录」会清空当前会话，已配置的文本模型仍可用。此时发送 `@grok 任务`，微信连接器会先建立普通模型会话，再把这一条任务交给 Grok。上一版将仅接入 Grok 时的选择提示也写给了有文本模型的用户。

中英着陆页用法和 FAQ、Agent 页的多 Agent 命令及两份索引的共用说明已区分单次任务和后续普通消息。当前没有会话时，有可用文本模型就会建立会话，由该模型处理下一条普通消息；没有可用文本模型且未选插件时才会提示选择。更新后的页面和 Worker 回归在旧文案上共 4 例失败，修正后同组页面 6/6、索引 13/13 通过。

通过本地微信连接器收发消息，并模拟微信回执和模型商。仅接 Grok 的账号在退出插件后发 `@grok 测试` 收到入队回执，再发「你好」收到未选提示。有文本模型的账号清空记录后执行同样的单次调用，`/wx status` 从「当前还没有会话」变为「当前为普通模型对话」。模拟模型商收到随后发送的「你好」并回复，本地余额从 100 变为 99.985 credits。

`pnpm check` 通过 lint、类型检查、2,602 项 Worker 测试、523 项客户端测试及 125 页预渲染。本地 HTTP 的 `test:seo` 和 27 项 OpenClaw 回归均通过。浏览器实点每种语言的 4 个入口来源及 3 个回链，页面说明与两份 Worker 索引均覆盖两种结果。345 个构建文件未检出内部资料标记。本轮未使用生产微信或验证搜索收录。
