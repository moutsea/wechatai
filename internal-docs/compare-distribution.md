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
