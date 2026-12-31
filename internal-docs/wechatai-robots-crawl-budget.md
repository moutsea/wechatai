# wechatai 屏蔽低价值页释放 Bing 抓取配额

- 卡片：`33bfcee6-f6c2-40bf-ba3c-5d9091aceafa`（external_id `wechatai-robots-crawl-budget-20261207`）
- 分支：`feature/wechatai-bing-2z0`
- 基线：`main` / `origin/main` `a8035097f508927b57230f9ac6c9c3d1d23faa34`
- PR 负责人：MoutLiang
- 范围：只调整 `public/robots.txt` 的抓取范围，并补上构建校验与回归测试；不改路由、页面、API、sitemap、部署或 Bing 后台配置。

## 根因与目标

Bing Webmaster Tools 报告本站抓取配额受限。线上站点是预渲染 SPA：匿名可访问的登录/注册/找回密码/验证邮箱页与工作台壳都返回 200，`/admin`、`/billing` 等旧路径返回 404，但这些 URL 仍可能被爬虫反复请求；带 `utm_*` 等查询参数的 URL 也会生成与 canonical 内容等价的抓取任务。原有 `robots.txt` 只屏蔽 `/api/`，没有把私有入口、工作台和查询参数挡在抓取之外。

本次目标是用最小规则把非内容 URL 移出 Bingbot 与通用爬虫的抓取面，同时保持全部内容页、sitemap、Agent 文档与 `/api/plugins/protocol` 可抓取。

## 前端路由分类

| 类别 | 路径 | 处理 |
| --- | --- | --- |
| 公开内容 | `/`、`/docs`、`/docs/:slug`、`/compare/:pair`、已注册的 `/:slug` 内容页、`/pricing`、`/terms`、`/privacy`、`/contact`、`/developers/{plugins,openclaw,hermes,muse,grok}`、已发布的多语种翻译页 | 放行 |
| Agent 文档 | `/llms.txt`、`/llms-full.txt`、`/developers/*.md` | 放行 |
| 旧指南 | `/guide` 及别名 | 放行，保留到 `/docs/getting-started` 的 301 以便合并信号 |
| 认证入口 | `/login`、`/register`、`/verify-email`、`/forgot-password`、`/reset-password` | 屏蔽 |
| 工作台 | `/app`、`/app/*`（含 `/app/tasks/:id`）、`/en/app`、`/es/app`、`/ja/app`、`/ko/app`、`/pt/app` 及其子路径 | 屏蔽 |
| 旧工作台顶层路径 | `/admin`、`/billing`、`/credits`、`/sessions`、`/tasks`、`/channels`（当前线上返回 404） | 屏蔽 |
| 邀请 | `/invite`、`/invite/:code`（303 进入注册流程） | 屏蔽 |
| API | `/api/`，例外 `/api/plugins/protocol` | 屏蔽 API，放行协议端点 |
| 查询参数 | 任意带 `?` 的 URL（如 `/?utm_source=...`、`/pricing?utm_source=...`） | 对 Bingbot 与 `*` 屏蔽 |

### 通配路由结论

`/:slug` 是 SEO 落地页路由，不能整段屏蔽；未注册的 slug 在生产静态层返回真实 404（`not_found_handling: "404-page"`），不是 200 软页面。`/compare/:pair`、`/docs/:slug` 的未知值同样返回 404。因此没有为通配路由增加 `Disallow`，避免误伤内容页。

### 查询参数结论

内容页 canonical 和 sitemap 都使用无参数 URL；查询参数只产生重复视图。因此对 Bingbot 与通用爬虫增加 `Disallow: /*?`。带参数 URL 不再消耗抓取预算，无参数 canonical 仍可抓取。`/api/` 的既有规则与协议端点例外保持不变。

## 实际改动

- `public/robots.txt`：在 Bingbot/通用搜索组与 `*` 组补齐认证、工作台（含 `/ja/app`）、旧顶层路径、邀请和查询参数规则；训练爬虫组保持全站禁止。
- `test/robots-policy.client.test.tsx`：解析 robots 规则，校验 `PRIVATE_PATHS`、`localizedDashboardPaths()`、旧路径与邀请路径对 Bingbot/`*` 均被屏蔽；校验 `PUBLIC_PATHS`、已发布翻译页、sitemap、Agent 文档和协议端点不被误伤；校验查询参数变体被屏蔽而 canonical 不被屏蔽。
- `scripts/verify-seo.mjs`：在构建产物上做同样的关键路径断言，防止 `public/robots.txt` 与部署产物脱节。

## 开发前基线（只读线上观测）

| 观测 | 2026-12-07 任务卡记录 | 2026-12-10 开发前复核 |
| --- | --- | --- |
| 线上 `robots.txt` | 只屏蔽 `/api/`，放行 `/api/plugins/protocol` | 同左；`https://wechatai.app/robots.txt` 200 |
| sitemap | 125 条内容页 | 147 条 URL，147 条 `lastmod`；`/sitemap.xml` 200 |
| Bingbot UA 访问认证页 | `/login`、`/register`、`/forgot-password`、`/reset-password`、`/verify-email` 200 | 同左 |
| Bingbot UA 访问工作台 | 未记录 | `/app`、`/app/billing`、`/en/app`、`/ko/app`、`/pt/app`、`/es/app` 200 |
| Bingbot UA 访问旧路径 | `/admin`、`/billing`、`/credits`、`/sessions`、`/tasks`、`/channels`、`/invite` 404 | 同左；`/invite/test-code` 303 |
| 未知路径 | 未记录 | `/this-is-not-a-page`、`/compare/foo`、`/docs/not-a-real-article`、`/en/not-a-real-page` 均 404 |
| 查询参数 | 未记录 | `/?utm_source=bing` 200 |

Bing Webmaster Tools 的抓取统计与已发现 URL 需要站点所有者授权账号；开发环境没有该权限，未读取或伪造后台数据。

## 验证

本地验证（2026-12-10）：

- `pnpm exec vitest run --config vitest.client.config.ts test/robots-policy.client.test.tsx`：3 项通过。
- `pnpm typecheck`：通过。
- `pnpm lint`：通过。
- `pnpm build`：通过；预渲染 147 个公开页面，`scripts/verify-seo.mjs` 输出 `SEO checks passed`，包含新增的 robots 路径断言。
- 未运行全量 `pnpm test`；本次改动只影响 robots 文本和对应校验，未触及服务端、客户端运行时或数据库。

部署后验收（由「部署与验收」执行）：

1. `curl -s https://wechatai.app/robots.txt`，确认包含 `/login`、`/app`、`/ja/app`、`/invite` 与 `/*?` 规则，且仍包含 `Sitemap:` 与 `/api/plugins/protocol` 放行。
2. 用 Bing Webmaster Tools 的 robots.txt tester 验证：`/pricing`、`/docs`、`/en/pricing`、`/` 可抓取；`/login`、`/app/tasks/example`、`/?utm_source=test` 被屏蔽。
3. 用 Bingbot UA 复测内容页与私有页 HTTP 状态；robots 屏蔽不会改变服务端 200/404，但应减少后续抓取请求。
4. 在 Bing Webmaster Tools 记录前后对照：

| 字段 | 部署前 | 部署后（7 天/14 天） | 来源 |
| --- | --- | --- | --- |
| 抓取请求数 | 待后台导出 | 待填 | Crawl Information |
| 已发现 URL 数 | 待后台导出 | 待填 | Crawl Information / Index Explorer |
| 抓取错误数 | 待后台导出 | 待填 | Crawl Information |
| sitemap 已提交 URL 数 | 147（2026-12-10 线上 XML） | 重新提交后待填 | Sitemap |
| 索引页数 | 待后台导出 | 待填 | Index Explorer |

后台字段名以实际界面为准；数据不足一个完整观察窗时记录实际起止日与复查日期，不推断提升幅度。

## 剩余限制

- 生产 robots 生效、Bing 抓取统计和已发现 URL 的变化属于外部平台验收，需部署后由有权限的账号完成；本次未部署、未合并、未操作 Bing 后台。
- `Disallow: /*?` 是站点级抓取策略：以后如果新增必须靠查询参数才能渲染的公开内容页，需要同时调整该规则和回归测试。
- `/admin`、`/billing` 等旧路径当前是 404；屏蔽它们是为了减少重复探测，不改变其 404 语义。
