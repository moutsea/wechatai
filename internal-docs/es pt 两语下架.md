# es pt 两语下架

2026-12-16 · 需求评审 · Kandev `3fa92d15-bdf7-4175-bdec-809c7914be88`

依据卡面转述的 2026-12-15 SEO 报告。当前检出和本地 `origin/main` 均缺少卡面引用的 `docs/dev-requirements/seo-review-2026-12-15.md`。153 页是历史快照，西葡市场需求是报告判断。以同一 PR 基线的实际 URL 集验收。

## 交付决定

本卡一个 PR，规模中等。两语的索引、语言互链和公开切换入口共用同一份译文登记，需同步撤下并整单回滚。对 `/es`、`/pt` 两个前缀分别覆盖以下九条源路径，首页对应前缀本身。

`/`、`/pricing`、`/wechat-ai`、`/wechat-bot`、`/wechat-deepseek`、`/wechat-claude`、`/wechat-glm`、`/wechat-kimi`、`/wechat-qwen`。

选择保留完整预渲染译文，返回 HTTP 200 和 `noindex, follow`。旧书签、价格页回跳和外链仍可用，爬虫可在重抓时读取移除指令。已收录 URL 允许抓取，避免 robots.txt 屏蔽、空壳、伪错误页或统一跳首页。PR 写明选择、理由和已收录页处理方式。实际退索引时间取决于搜索引擎重抓。

## 共享链路与边界

`src/shared/i18n/load.ts` 自动登记译文。`src/shared/seo.ts` 的 `translatedPageSeo`、`pageAlternates`、`renderSitemap` 和 `src/client/locale.tsx` 使用的 `alternateLocales` 目前都把已登记公开译文视为可推荐目标。复用现有 `indexable` 和 robots 输出，在共享层统一筛选公开索引及切换候选。保留 `publishedLocalizedPaths()` 供 `scripts/prerender.mjs` 生成旧页。检查客户端接管和站内跳转后的 head。

**中风险**。全局删除语言或翻译登记会影响工作台、登录及购买回跳。仅调整上述公开页的收录和发现入口。排除私有工作台语言、支付、账号、翻译扩写、日韩扩页、配置及迁移。卡面六语保护按明确下架要求仅移除西葡关联，保留其余语言互链、中文 `x-default`、首页预渲染 TDK、自指 canonical、三类结构化数据及 `/wechat-clawbot` 正文和 FAQ。

## 基线与责任

- 沿用 `feature/es-pt-f2p`，评估 HEAD `b2e5ae5`，PR 目标 `main`。开发先核对最新远端基线。本地 `origin/main` 为 `bb980b3`，已含同词页面合并 #93、主市场确认 #95 和英文侧收缩 #94。以这三卡先行合入后的 `main` 为准，无待解锁前驱。
- 冲突面为 `src/shared/seo.ts`、`src/shared/i18n/index.ts`、语言菜单、`scripts/locale-expectations.ts`、`scripts/verify-seo.mjs` 及 i18n、SEO、浏览器用例。保留先行卡的路径调整和校验，按最新基线重算差集。
- PR 负责人为本卡「开发中」执行人（profile `916bf250-fb21-4262-9419-f9aad4e07699`），负责实现、测试、证据及评审修正。独立评审通过后由提 PR 环节创建或复用唯一 PR。回滚该 PR 可一起恢复两语索引、互链与菜单，复验旧页及 sitemap，搜索引擎恢复收录仍需重抓。

## 验收标准

1. 独立列举两组九页，逐条验证本地预览 HTTP、首屏 HTML 和浏览器接管后的完整译文、robots 及自指 canonical。尾斜杠按既有规则归一后同样禁止索引。未登记的 `/es/docs`、`/pt/docs` 仍为真实 404。
2. 同基线 sitemap 恰好移除这 18 条，其他 URL 与 lastmod 保持一致。扫描全部公开页，无 `es`、`pt`、`pt-BR` 或指向这两个前缀的 hreflang，退索引页不输出语言互链。剩余页面按实际登记自指互指，`x-default` 指向对应中文页。复核上述保护项。
3. 桌面及手机公开语言菜单均移除西葡选项。验证保留语言的切换、查询参数和锚点，遍历公开内链无死链，抽查旧页导航、价格页回跳和两语工作台可用。
4. 更新现有构建校验和相关测试，区分可访问与可索引页面。记录 base/head、逐页结果和 sitemap 差集。串行运行相关测试、`pnpm check` 和本地预览 SEO 检查，重活前检查负载、其他重活与可用内存。本文仅放根目录 `internal-docs/`，检查构建产物、文档 bundle、直链及 `/api/docs` 均不暴露本文。

本轮仅评估需求与核对源码。当前工作区无法解析 `vite`，预渲染入口未能启动。构建、HTTP 和浏览器验证随开发交付，生产响应及实际收录状态待上线后另验。

## 开发交付记录

2026-12-16 · 开发 · 本文件随实现一并提交。

### 基线与依赖

- 分支 `feature/es-pt-f2p` 原评估 HEAD `b2e5ae5`，先 fast-forward 到 `origin/main` `bb980b3`（含 #93 `8546707`、#95 `3ff4264`、#94 `bb980b3`），随后按同仓串行规则等待 #96 合入 `5303d5a`，再把最新 `main` 合并进本分支。
- #96 同时改了公开内链、`src/shared/i18n/index.ts` 和多个 i18n 测试；合并无文本冲突，只把 #96 新增的显式切换用例目标从西班牙语改为日语，以继续验证保留语言的查询参数与锚点。
- 首次安装前 `node_modules` 只有 `.pnpm` 缓存，`vite` 无法解析；执行 `pnpm install --frozen-lockfile` 后恢复。
- `pnpm typecheck` 需要本地生成的 `env.d.ts`；执行 `pnpm cf-typegen` 并创建未入库的 `.dev.vars` 后通过。

### 实际改动

- `src/shared/i18n/index.ts`：新增西葡九条公开源路径的下架登记，提供 `isRetiredPublicSourcePath`、`isRetiredPublicTranslation`、`indexableTranslationsForPath`；切换候选与可索引译文共用该登记。
- `src/shared/seo.ts`：下架译文保留 200 响应、完整标题/描述、自指 canonical 和页面结构化数据，输出 `noindex, follow`，不输出 hreflang；sitemap 只登记可索引译文；其余页面互链与中文 `x-default` 不变。
- `src/client/language-switcher.tsx`：公开语言菜单改用同一份可索引译文清单；下架页切换到保留语言时继续保留查询参数和锚点。
- `scripts/locale-expectations.ts`、`scripts/verify-seo.mjs`：区分可访问与可索引页面，校验 18 条下架 URL、sitemap 差集、head、菜单触发器和 404 边界。
- 相关单元、客户端与浏览器用例同步更新。

### 验证结果

| 检查 | 结果 |
| --- | --- |
| `pnpm lint` | 通过 |
| `pnpm typecheck` | 通过 |
| `pnpm vitest run` | 119 个文件、2692 项通过 |
| `pnpm test:client` | 51 个文件、574 项通过 |
| `pnpm build` | 预渲染 140 个公开页面；`verify-seo` 静态检查通过 |
| sitemap | 142 → 124 条 `<loc>`；恰好删除 18 条，新增 0 条，其余行逐字一致 |
| 本地预览 `node scripts/verify-seo.mjs http://127.0.0.1:5186` | 通过（HTTP 200、HTML lang、robots、canonical、别名 301、404） |
| 全量浏览器套件 | 566 项通过（含公开页组、下架页、菜单、404 与两语工作台） |

逐页抽检：`/es`、`/pt`、`/es/pricing`、`/pt/wechat-qwen` 等均返回 200，`<html lang>` 正确，canonical 自指，robots 为 `noindex, follow`，无 hreflang；`/es/docs`、`/pt/docs` 为真实 404；尾斜杠 301 回到无斜杠 URL。

构建产物未包含本文标题或正文；`/api/docs` 不是现有路由，未暴露本文。

### 剩余限制

- PR 仅保持 OPEN，等待人工合并；不合并、不部署。生产响应和搜索引擎实际退索引需上线后重抓验证。
- 已收录 URL 的移除时间取决于搜索引擎重抓，本次只保证抓取时读到 `noindex, follow`。
