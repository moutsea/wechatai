# compare 对比页加分发入口

本卡 `b0a0eab6-0c7c-4505-b7be-52102daa934a` 按一个低风险 PR 交付。读者在了解价格或选择方案时，可以直接进入对比索引，再在微信官方内置 AI、自建 OpenClaw、商业微信 AI 平台三篇对比之间切换。这是一条公开页面导航链路，可以一起验收，回退该 PR 即可撤销新增入口，无数据迁移或外部服务依赖。

## 基线与范围

需求卡记录，2026-12-05 观察到对比页近 30 天 PV 不足 20。流量是需求背景。2026-12-06 在工作树 `44c3727` 上调用站点实际使用的 `renderPublicPage` 和 `renderSitemap`，检查匿名 HTML 中的锚点与 sitemap 的 `<loc>`，得到以下基线。

| 起点 | 本地可见的链接 | 本卡处理 |
| --- | --- | --- |
| 首页 `/` 价格段 | 有估算器和完整定价入口，缺少 `/compare` | 在 `src/client/public-pages.tsx` 的现有价格段链接旁补一个能说明目的地的文字链接 |
| `/pricing` | “继续了解”有 Muse 链接，缺少 `/compare` | 在 `src/shared/seo-content/pricing.ts` 的 `related` 中补一项，沿用 `PricingPage` 的 `SeoRelated` 渲染 |
| `/wechat-ai-options` | “全部对比”已直达索引，另有三篇详情入口 | 点击验收现有链接 |
| `/compare` 与三篇详情 | 索引正文已链接三篇；每篇均可回索引并直达另外两篇。四条中文 URL 都在 sitemap 中 | 逐条回归现有链接和 sitemap |

**语言边界。** 原始验收点名三个无前缀来源和目标 `/compare`，新增入口按这三个中文页面验收。英文已发布三篇详情，详情之间使用英文 URL，英文选型页及详情的 “All comparisons” 使用中文索引。注册表没有 `/en/compare`，现有 `test/i18n-en-t4-pages.test.ts` 明确覆盖这个回退约定。首页组件为多语言共用，中文入口文案仅在中文页面显示。

**范围外。** 新增译页、重写对比正文、全站导航或页脚改版、价格与额度调整、埋点及 PV 增长目标均另计。本需求文档仅存放在仓库根 `internal-docs/`，禁止复制到公开树、导入文档 bundle 或经 `/api/docs` 提供。

## 验收

1. 在本地或 PR 预览以匿名读者身份，分别从首页价格段、定价页“继续了解”和选型页点击对比入口。三次均到 `/compare`，能看到索引标题。检查预渲染 HTML 的对应区域均有可抓取的 `<a href="/compare">`。
2. 从索引分别点击以下三篇，核对 URL 与文章标题。进入每篇后直接打开另外两篇，并可返回索引。用实际链接导航，避免仅凭路由返回 200 误判为正确页面。
   - `/compare/wechatai-vs-wechat-official-ai`
   - `/compare/wechatai-vs-openclaw`
   - `/compare/wechatai-vs-commercial-wechat-ai`
3. 检查新构建的 `dist/client/sitemap.xml` 中有上述三篇及索引的四个规范 URL。复用 `scripts/verify-seo.mjs` 的逐页与 sitemap 校验，为缺口补入口断言，回归已有互链。串行执行 `pnpm build`、`pnpm test:seo`，在 PR 中记下结果。针对这份内部文档检查客户端和 Worker 产物无文件名或本卡 ID。
4. PR 负责人记录本地点击与构建验证；生产入口待另行发布后复验。本卡交付止于向 `main` 提交一个 OPEN PR，禁止合并或部署。

**评估时的验证结果。** 添加本文件后，在功能改动前串行运行了 `pnpm build` 和 `pnpm test:seo`，均退出 0。基线预渲染了 123 个公开页面；现有 SEO 检查在首页与定价页缺链时也能通过，因此开发要补这两处断言。检查 `dist/client` 和 `dist/wechatai` 的文件名及内容，均无本文件名和本卡完整 ID。Worker 代码未注册公开的 `/api/docs` 文档处理器。本次核验使用本地产物，未发起生产请求。本机 Node 为 22.18.0，低于仓库声明的 22.19.0 下限；最终 PR 以受支持版本复验。

## 分支、冲突与交接

- **分支与负责人。** 使用本卡已有分支 `feature/compare-s76`，PR base 为 `main`。评估时本地 `origin/main` 为 `01f2a90`，比工作树多一笔浏览器用例提交。开发先对齐届时的主线。本卡「开发中」指派执行者（profile `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`）对实现、验收和返工负责，在「开 PR」阶段维护同一 PR。
- **文件交集。** 定价估算器与 Plus 卖点卡 `94431e56` 共改 `src/shared/seo-content/pricing.ts`；免费总额卡 `08dab203` 还涉及 `src/client/public-pages.tsx`。计划这两张已有定价改动先合入，本卡以含其改动的 `main` 为同文件基线，只增链接。可并行开发，无需设置功能前驱。若信任信号卡 `d134f85a`、加油包入口卡 `22baf500` 或微信机器人入链卡 `464a56eb` 后续也改同一文件，计划以本卡先合入为基线；若实际顺序变化，后入者保留主线已有段落及 SEO 断言。
- **风险与回滚。** 主要风险是共用首页出现错语链接，或页面仅在客户端渲染出入口；分别以语言路由和预渲染 HTML 检查。两处新增入口及其回归断言随一个 PR 回退。评估阶段已完成上述本地基线核验，浏览器点击与最终 SEO 结果由开发随改动补记。

## 开发交付记录 · 2026-12-06

开发前已核对远端 `main` 为 `01f2a90e2bd77427a070ecd2bc974ddf767a889f`，看板无前驱。在同一任务分支对齐主线后，评估提交由 `6d6d512` 变为 `fc64a59`，`git range-diff` 确认补丁相同。

首页价格段和定价页“继续了解”各增加一个“对比微信 AI 接入方案”链接。首页用当前语言控制显示，定价页沿用中文 `related` 数据。新增的 SEO 断言在原构建产物上因首页缺链失败，修复后在三个指定区域都找到了索引入口。

| 本地检查（Node 22.23.5，pnpm 10.15.0） | 实际结果 |
| --- | --- |
| `pnpm check` | lint、类型检查通过。Worker 测试 116 个文件、2602 项通过；客户端测试 45 个文件、517 项通过。构建预渲染 123 个公开页面。 |
| `pnpm test:seo` | `SEO checks passed: rendered pages, metadata, indexing boundaries and social image.` sitemap 实际含索引与三篇详情的规范 URL；其余五种语言的首页与定价页均无新增中文文案。 |
| `pnpm test:browser --grep 'comparison navigation from'` | Chromium 3/3 通过。本地构建文件配合匿名 API 测试替身，逐个点击三个入口、索引至三篇、详情间六个方向与三处返回索引链接，同时核对 URL 和 H1。 |
| 本地 Wrangler 与 390px Chromium | 两个新增链接都在视口内，点击后显示索引标题。匿名请求 `/api/docs` 返回 401，直接请求本文路径返回 404。使用本地测试鉴权绑定。 |
| 构建隔离及连接器回归 | 客户端 327 个文件和 Worker 16 个文件均无本文文件名和完整卡号。`pnpm test:openclaw` 27/27 通过。 |

手机端实测截图见[首页价格段](evidence/compare-distribution/home.png)和[定价页“继续了解”](evidence/compare-distribution/pricing.png)。生产入口和发布后的 PV 尚待正式发布后观察。

## 开发交接 · 2026-12-08

`feature/compare-s76` 已有两个中文入口、SEO 断言和浏览器点击用例。上次独立评审 PASS 对应 `f7d5a7adb41885010916ff9871cc43bb56ba90fd`。此后分支在 `395c7d7` 同步了含 #68 的主线 `f06f0b8`。本次核对的 `main` 已到 `4338481`，其中首页、定价内容、SEO 校验和浏览器测试四个文件均有后续改动。

交接时唯一开放的 PR 为非草稿 #72。逐一比对其 137 个文件与本卡 7 个文件，唯一交集是 `scripts/verify-seo.mjs`。按 #72 先合入、本卡随后同步最新 `main` 的顺序处理，保留双方断言。这是共享文件的合入顺序，本卡无功能前驱。开发承接人沿用现有分支与用例，在同步后的最终提交上串行复验仓库检查、SEO、浏览器导航和内部文档隔离，并将实际 base、HEAD 与结果交独立评审。取得该 HEAD 的 PASS 后维护本卡唯一 PR，等待人工合并。
