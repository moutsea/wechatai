# 微伴 Wechatai 问答与站外收录基线

核查日期为 2026-12-13（Asia/Singapore）。品牌核对使用「微伴 Wechatai」、`wechatai.app` 和 `moutsea/wechatai`，其中官网域名和仓库用于排除同名产品。CodeByAi 的参考报告在本地 Git 历史、远端默认分支及 `feature/codebyai-geo-chatgpt-9ar` 上均未读到指定文件，以下沿用需求中给出的点名、场景、对比和价格四类口径。

## ChatGPT 推荐探测

从独立浏览器上下文访问 [ChatGPT](https://chatgpt.com/)。初始文档返回 HTTP 200，但浏览器没有显示可发问的输入框。四题均未取得回答，品牌提及、评价、推荐位置和引用 URL 均待验证。

| 类型 | 问法 | 结果 |
| --- | --- | --- |
| 点名 | 你了解微伴 Wechatai（wechatai.app）吗？它能做什么，是否值得用？如果有来源，请给出链接。 | 未测 |
| 场景 | 微信里怎么用 AI？推荐几种适合在微信单聊里用 AI 的方案。如果有来源，请给出链接。 | 未测 |
| 对比 | 微信 AI 助手推荐。对比微信内置 AI、自带模型 API Key、已有 Agent 接微信的方案，分别适合谁？如果有来源，请给出链接。 | 未测 |
| 价格 | 有哪些不用订阅的微信 AI？推荐几种，说明平台费用和模型费用。如果有来源，请给出链接。 | 未测 |

复测时每题开一个新会话，记下日期、模型、是否启用搜索、原始回答、微伴是否入选及位置、实际引用链接和事实偏差。无品牌提示的三题保留原样。

## 目录与对比站收录清单

Google 的域名精确查询只返回搜索加载页。Bing 的品牌精确查询和限定目录站域名的搜索样本返回无关结果。Brave 返回 429，搜狗显示验证页。抽样结果只覆盖本次可见页面。

| 站点 | 核查入口与观测 | 收录及描述 | 提交或更正状态 |
| --- | --- | --- | --- |
| Toolify | [品牌查询](https://www.toolify.ai/search?q=wechatai) 返回 403，显示浏览器验证。 | 待核查。 | 待外链负责人通过站内搜索确认条目，再核对提交方式及费用。 |
| AlternativeTo | [品牌查询](https://alternativeto.net/browse/search/?q=wechatai) 返回 403，显示浏览器验证。 | 待核查。 | 待外链负责人核对同名应用及官网 URL，已有条目优先更正。 |
| Product Hunt | [品牌查询](https://www.producthunt.com/search?q=wechatai) 返回 403，显示浏览器验证。 | 待核查。 | 待外链负责人核对历史发布记录及站内提交条件。 |
| AIbase | [公开工具目录](https://www.aibase.com/zh/tool) 返回 200，当页未见官网域名，浏览器中未找到可用的工具搜索入口。 | 未确认产品详情页，描述待核查。 | 待外链负责人确认工具目录的产品提交入口。MCP 目录另有提交入口。 |
| SaaSHub | [品牌搜索结果](https://www.saashub.com/list?q=wechatai) 返回 200，结果列出 20 项，未见 `wechatai.app`。 | 品牌搜索结果未发现匹配，描述待核查。 | 待原外链负责人确认历史提交并核对免费提交条件。 |
| Futurepedia | [目录搜索](https://www.futurepedia.io/discover?search=wechatai&q=wechatai) 返回 200，初始 HTML 只有目录壳和筛选界面。 | 待通过交互式结果核查。 | 待原外链负责人核对提交机制及费用。 |

以上站点均无本次提交回执。任务关联和仓库中未找到可核实的站外分工或已有提交凭证，负责人待沿用原分工。确认条目后记录详情页、原描述、更正字段和回执。若平台要求付费，将费用交给用户决定。

可核实的提交或更正文案：

> 微伴 Wechatai 让用户把自选 AI 模型、已有 Agent 和服务通知接入微信 ClawBot 单聊。微信账号需要已开放 ClawBot 入口。普通模型聊天使用用户自己的模型 API Key，服务商另计模型费用。平台提供一次性免费 credits 和可单次购买的加油包。

产品官网为 [wechatai.app](https://wechatai.app/)，公开代码及许可证见 [moutsea/wechatai](https://github.com/moutsea/wechatai)，计费条件见 [价格页](https://wechatai.app/pricing)。

## 公开信任信息

- 隐私政策和服务协议直接访问均返回 200，页脚提供入口。隐私政策包含联系邮箱。 [隐私政策](https://wechatai.app/privacy) · [服务协议](https://wechatai.app/terms)
- 联系页返回 200，提供可点击的 `cfjwlchangji@gmail.com`、维护者 Coder Liang（`moutsea`）、公开仓库及提交记录。 [联系方式](https://wechatai.app/contact) · [维护者](https://wechatai.app/contact#maintainer)
- 实际运营主体待运营者提供可公开核实的名称与佐证。维护者身份可核实到公开 GitHub 账号。 [既有信任核查](../docs/seo-geo-rollout.md)

## 问答改动和验证

原有公开路由、sitemap 和 Agent 文本索引依赖共用落地页注册表。基线 sitemap 包含使用文档及既有主题页，缺少本卡三个独立的中文问答。新增页面复用该模板和静态预渲染，中文首页问答区提供直达链接。两份 llms 索引列出这三个页面及其直答。

| 问题 | 生产路径 |
| --- | --- |
| 微信里怎么用 AI？ | `/wechat-ai-how-to` |
| 微信 AI 助手推荐 | `/wechat-ai-assistant-recommendations` |
| 不用订阅的微信 AI | `/wechat-ai-without-subscription` |

- 本地构建及静态 SEO 校验通过，覆盖首屏直答、首页链接、canonical、可索引状态、结构化 FAQ 和 sitemap 精确清单。
- Worker 本地预览确认三页直接访问返回 200，`pnpm test:seo http://127.0.0.1:5174` 核对两份 llms 索引与现有 Agent 路由。SEO 与插件文档相关测试共 52 项通过，类型检查与 lint 通过。
- 问答源码与回归检查已提交至 [PR #90](https://github.com/moutsea/wechatai/pull/90)，已验证提交为 `ff6b3f0`。Go 检查及秘密扫描通过。站点 `check` 失败，见下文「评估结论」。合并发布后需从公开站点读回三页、sitemap 和两份 llms 索引。 [CI](https://github.com/moutsea/wechatai/actions/runs/49056805570)

## 评估结论（2026-12-13 复核）

任务 `a110c91c-db92-480e-91a7-2bb5b58676e4`。本卡判定为原子任务，不拆卡。代码只做一件事：新增三个中文问答页并接入现有路由、sitemap、llms 索引和首页入口，对应一个 PR（#90）。收录清单和信任核查是本文档的落盘记录，不产生代码改动。站外提交和运营主体补录依赖外部人员或用户提供的信息，作为剩余事项登记在下方，不另建代码卡。

### PR #90 的两个阻塞

1. **CI 失败，根因已定位。** `test/metrics-traffic-paths.test.ts:19` 要求 `src/server/metrics-traffic-paths.ts` 的 `METRICS_TRAFFIC_PATHS` 与已发布公开路由精确一致。新页面进了 `PUBLIC_PATHS`，但这份 Worker 端白名单没有同步，缺 `/wechat-ai-assistant-recommendations`、`/wechat-ai-how-to`、`/wechat-ai-without-subscription` 三项。修法是按字母序把三项加进白名单，与已有 `/wechat-ai-*` 条目相邻。不改测试，不改 `isTrackedPath`。这份白名单决定转化看板是否统计这三页的访问，漏加会让新页流量不进看板。
2. **与 main 冲突。** main 在 #87（小薇落地页）后改了 `src/client/public-pages.tsx`，在同一 import 区新增 `DEFAULT_LOCALE`。本分支在相邻行新增 `wechatAiAnswerPages` import，触发文本冲突。处理方式是 rebase 到最新 `origin/main`，两个 import 都保留，首页问答区链接逻辑不变。其余五个文件可自动合并，rebase 后需重跑校验确认。

### 验收标准

1. PR #90 rebase 到最新 main 后无冲突，CI 的 `check`、`Go backend`、`secrets` 全部通过。
2. 三个路径在 `PUBLIC_PATHS`、sitemap、`llms.txt`、`llms-full.txt` 和 `METRICS_TRAFFIC_PATHS` 中都出现，`test/seo.test.ts` 与 `test/metrics-traffic-paths.test.ts` 通过。
3. 每页首屏有直答，canonical 指向自身、可索引、带 FAQ 结构化数据，由 `pnpm test:seo` 本地预览校验通过。
4. 中文首页问答区出现三个页面的链接，其它语言首页不出现。
5. 本文档的收录清单、ChatGPT 探测问法和信任核查已落盘（已满足）。
6. 合并发布后由负责人从生产站读回三页 200、sitemap 和两份 llms 索引。这一步属于生产验收，不在开发阶段声称完成。

### 不做范围

- 不做其它语言版本的问答页，不改既有 26 个落地页的 answer 字段。
- 不采购软文或付费目录收录。任何平台费用交用户决定。
- 不扩建 IndexNow、看板或埋点机制。发布后的 sitemap 差异提交沿用 #83 已有流程。

### 风险、依赖、分支与负责人

- **风险级别：低。** 改动限于静态预渲染内容页、SEO 索引和一份分析白名单。不涉及微信投递、计费、鉴权或数据迁移。回滚方式为 revert PR #90。
- **依赖：** 无前驱卡。基线为最新 `origin/main`（当前 `01dcdf6`）。若期间有其它卡改 `src/shared/seo-content/index.ts`、`src/shared/llms-docs.ts` 或 `src/server/metrics-traffic-paths.ts`，以先合并者为基线，后者 rebase。
- **分支策略：** 沿用 `feature/a110c91c-db92-480e-9-y0n`，rebase 后推送更新 PR #90。本文档随同提交（`internal-docs/` 不进文档 bundle 或 `/api/docs`）。
- **PR 负责人：** `moutsea`（PR #90 作者）。合并与部署由负责人执行，本卡不合并、不部署。
- **本地验证（串行）：** `pnpm lint`、`pnpm typecheck`、`pnpm exec vitest run test/seo.test.ts test/metrics-traffic-paths.test.ts`、`pnpm build`，再起本地预览跑 `pnpm test:seo <预览地址>`。全量 `pnpm check` 约 7.5 分钟，交给 CI。开跑前查 load 和 MemAvailable。

### 剩余事项（需外部信息，不阻塞 PR）

- **外链分工：** 仓库和任务关联里没有找到现有外链负责人记录，目录站提交或更正暂无人执行。需用户指定负责人。
- **运营主体：** 公开站点只能核实到维护者 GitHub 账号。是否公开运营主体名称、用什么佐证，需用户决定并提供材料。
- **ChatGPT 探测：** 本次浏览器未拿到输入框，四题未测。需要有登录态的人按上文口径复测并回填。
