# wechat-kimi 页处理

2026-12-16 · Kandev `6e0f461f-f405-4edd-8f51-430f645b7cea` · 单卡单 PR · 小规模 · 中风险

## 依据与决策

卡片记录 `wechat kimi` 搜索量归零。基线缺少所引 `docs/dev-requirements/seo-review-2026-12-16.md`，以卡片范围和仓库实际路由为准。`src/shared/i18n/index.ts` 现有退索引逻辑仅覆盖西、葡译页，中文源页和英、日、韩译页仍可索引。`scripts/verify-seo.mjs` 同时校验预渲染和 sitemap，需同步调整预期。

采用 `noindex, follow` 降级。保留六种语言的正文、原 URL 和直接访问能力，避免重定向影响书签和 Qwen 的既有入口。索引标记、站点地图和相关内链共同完成一次降级，整体评审、上线和回滚。

## 范围与验收

1. 从 `/wechat-kimi` 及 `/en`、`/ja`、`/ko`、`/es`、`/pt` 对应路径直访，均返回 200、对应语言正文和自指 canonical。预渲染 HTML 与浏览器切换后的 robots 均为 `noindex, follow`。切回可索引页面时恢复其原有 robots。
2. 复用 `src/shared/seo.ts` 的索引判断和 robots 输出。六条路径都从 sitemap 排除，相对基线仅减少中、英、日、韩四条。逐项比较 URL 集合，保留西、葡已有降级行为。避免扩大整批西、葡退索引规则的作用范围。
3. 移除 `wechat-clawbot-models` 中英文和 `wechat-glm` 各语言指向 Kimi 的推荐项，检查渲染后链接。Qwen 属于明确保护范围，保留其 Kimi 链接，逐语言点击验证能打开对应正文。核对 Kimi 页内链及语言切换无死链。
4. 对照基线检查 Claude、DeepSeek、GPT、Grok、Grok Bot、Qwen 六组页面的内容、链接和索引状态。保护首页预渲染 TDK、自指 canonical、hreflang 和结构化数据。范围排除模型服务、流量统计、微信投递及其他 SEO 优化。
5. 随 PR 更新 `test/seo.test.ts`、相关多语言与链接回归、`scripts/verify-seo.mjs` 及本内部记录。构建前检查负载、重活和 MemAvailable，已有重活或不足 2 GiB 时等待并说明。串行执行构建和重型检查，核对 postbuild 预渲染结果、本地预览响应与实际导航。记录本地结果，生产抓取及收录变化另行观察。

## 交付与回滚

- 基线 `origin/main`（`7fb629d`），使用现有 `feature/wechat-kimi-q3x` 向 `main` 提一个 PR。PR 负责人为本卡开发执行人（当前指派 `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`），负责实现、验证及评审跟进。评估阶段止于转开发。
- 无前置卡或外部服务依赖。共用文件冲突面为 `src/shared/seo.ts`、`src/shared/i18n/index.ts`、上述推荐项、SEO 校验及测试。以已合入的 #97 为基线。风险集中在误伤其他语言和首页，按路径差集及保护页回归控制。
- 回滚时整体撤回本 PR，恢复原索引、sitemap 和推荐项，无数据迁移。本文仅存于根目录 `internal-docs/`，禁止纳入公开文档、文档 bundle 或 `/api/docs`。

## 开发交付记录

2026-12-16 · 开发 · 本文件随实现一并提交。

### 基线与依赖

- 分支 `feature/wechat-kimi-q3x`，基线 `origin/main` `7fb629d555f1910e0ec93e124c4907ff1edf0fa6`（#97 已合入）。无前置卡、无外部服务依赖；未建集成分支，未合并或部署。
- 解释器为 Node `v22.18.0`、pnpm `10.15.0`（引擎提示要求 `>=22.19.0`，未阻塞检查）。本地先执行 `pnpm install --frozen-lockfile`，生成未入库的 `env.d.ts` 与 `.dev.vars` 后通过类型检查。

### 实际改动

- `src/shared/i18n/index.ts`：新增 `/wechat-kimi` 路径级退索引清单 `DEINDEXED_PUBLIC_PATHS`、`isDeindexedPublicPath`、`isPublicPageIndexable`，与仅覆盖 `es`/`pt` 九条路径的 `RETIRED_PUBLIC_TRANSLATION_PATHS` 分离，避免扩大西葡规则作用范围；`indexableTranslationsForPath` 复用统一索引判断；`alternateLocales` 保留西葡退索引语言入口规则，同时让仍发布但因路径退索引的 Kimi 页保留既有语言切换候选。
- `src/shared/seo.ts`：中文源页与译页统一使用 `isPublicPageIndexable` 决定 `indexable`、`noindex, follow`、hreflang/OG 与 sitemap；Kimi 六语页保留完整正文、自指 canonical 与页面结构化数据，只输出 `noindex, follow`；sitemap 同时过滤源页和译文；西葡既有下架行为不变。
- 移除 `wechat-clawbot-models` 中英文和 `wechat-glm` 中、英、日、韩、西、葡六语 `related` 中指向 Kimi 的推荐项；`wechat-qwen` 六语 Kimi 链接与 Kimi 页自身内容保持不变。
- `scripts/locale-expectations.ts`：页面的 `indexable` 直接复用 `getPageSeo(path).indexable`，并导出 `switcherLocales` 供回归用例复用同一语言菜单规则。
- `scripts/verify-seo.mjs`：校验六条 Kimi 路径均在 sitemap 外、非索引译文集合精确等于西葡 18 条加英日韩 Kimi 三条、sitemap URL 集合精确匹配；本地预览冒烟补充自指 canonical 断言。
- 更新 `test/seo.test.ts`、`test/i18n-en-pages.test.ts`、多语言客户端回归与浏览器回归；`test/i18n-kimi-links.client.test.tsx` 覆盖六语 Kimi noindex/自指 canonical/正文、Kimi 内链与语言切换、推荐项移除、Qwen 链接及客户端导航 robots 恢复；浏览器新增六语 Qwen → Kimi → 可索引页面导航与 robots 恢复用例。

### 验证结果

| 检查 | 实际结果 |
| --- | --- |
| `pnpm lint` | 通过，无告警错误 |
| `pnpm typecheck` | 通过（先执行 `pnpm cf-typegen` 生成本地 `env.d.ts` 与 `.dev.vars`） |
| `pnpm test` | Workers：119 个文件、2692 项通过（290.76s）；客户端：51 个文件、596 项通过（45.87s） |
| `pnpm build` | 通过；预渲染 140 个公开页面；`verify-seo` 输出 `SEO checks passed: rendered pages, metadata, indexing boundaries and social image.` |
| sitemap 基线差集 | 基线用 `git archive 7fb629d` 隔离构建：124 → 120 条 `<loc>`；恰好移除 `/wechat-kimi`、`/en/wechat-kimi`、`/ja/wechat-kimi`、`/ko/wechat-kimi` 四条（lastmod 分别为 2026-11-18、2026-11-20、2026-12-07、2026-12-07），新增 0 条，其余行逐字一致 |
| 本地预览 `node scripts/verify-seo.mjs http://127.0.0.1:5186` | 通过；六语 Kimi 直访均为 HTTP 200、对应 `html lang`/正文、自指 canonical、`noindex, follow`；Sitemap 无 Kimi 六语 URL |
| Playwright 导航 | 6 项 Qwen → Kimi → 可索引页面用例通过；138 项页面组元数据/语言切换用例全部通过（含 Kimi 六语与保护组） |
| 保护页基线对照 | 以隔离基线构建对照首页六语及 Claude、DeepSeek、GPT、Grok、Grok Bot、Qwen 六组共 38 个页面：TDK、canonical、hreflang、robots、JSON-LD 与正文链接一致；仅 8 个按需求移除 Kimi 推荐的页面（`wechat-clawbot-models` 中英、`wechat-glm` 六语）链接与正文变化 |
| Kimi 页内链/语言切换 | 六语 Kimi 页内链目标均命中已发布 canonical；语言菜单仍由 `zh-CN`/`en`/`ja`/`ko` 组成（西葡按既有规则不列入），目标均返回已发布页面；Qwen 六语 Kimi 链接均指向对应语言 Kimi 正文 |

构建前检查本机 load 与 `MemAvailable`：检测到其他仓库 CI 测试进程，先等待两个测试进程退出；本工作区随后在 load 约 1.6–2.2/20 核、可用内存约 20 GiB 下串行执行全量测试、构建、预览检查和浏览器用例。另有外部 runner 的其他仓库单核测试持续运行，未与本工作区共享写文件。

### 本地与外部边界

- 已在本机验证的是本地持久化构建产物、预渲染 HTML、`vite preview` HTTP 响应和 Playwright（使用本地构建文件与模拟 API）。生产域名响应、搜索引擎抓取及实际退索引收录速度需上线后观察。
- 六语 Kimi 页面保持可直接访问且无重定向；如需恢复，整体回滚本 PR 即可恢复原 robots、sitemap 与推荐项，无需数据迁移。
