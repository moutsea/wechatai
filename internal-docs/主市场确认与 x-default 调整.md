# 主市场确认与 x-default 调整

任务 `79fec2f7-dca3-4632-b76b-20426f3ca03f`，依据 2026-12-15 SEO 评估卡及同卡上一会话的用户确认。卡片引用的 `docs/dev-requirements/seo-review-2026-12-15.md` 在当前基线缺失，本记录仅覆盖本卡决定。

## 市场决定与范围

2026-12-15 20:52（新加坡时间），用户确认以中文为主。六语首页的 `x-default` 统一保留 `https://wechatai.app/`。本卡只记录决定并核查六语首页，验收证据随本文件交付。

现有 `src/shared/i18n/index.ts` 将 `zh-CN` 定为无前缀默认语言，`en`、`ja`、`ko`、`es`、`pt` 的 `pages.ts` 均登记了 `/`。`src/shared/seo.ts` 的 `pageAlternates` 按页面组生成互链，并用默认语言的对应路径生成 `x-default`。现有逻辑符合决定。风险低，修改共享默认语言会波及其他页面组及路由，故无需修改运行时代码。首页预渲染 TDK、自指 canonical、六语互链、三类结构化数据、其他页面组及 `/wechat-clawbot` 正文和 FAQ 均排除在改动范围外。

## 验收标准

1. 本文件载明用户决定、时间和唯一目标 URL。逐页读取本地预渲染 HTML 的 head，核对 `zh-CN → /`、`en → /en`、`ja-JP → /ja`、`ko-KR → /ko`、`es → /es`、`pt-BR → /pt`。每页 canonical 唯一且自指，六个语言链接各一次，包含自身并完整互指，另有且仅有一个 `x-default` 指向中文首页。
2. 复用 `pnpm build` 的预渲染和 `scripts/verify-seo.mjs` 校验，结合 `scripts/locale-expectations.ts` 核查输出。构建前检查负载、MemAvailable 和已有重活，有重活或可用内存低于 2 GiB 时等待，重活串行。
3. 确认需求文件仅位于根目录 `internal-docs/`，公开文档 bundle 和本地 `/api/docs` 响应均无本卡 ID 或标题。记录验证版本、方法和实际结果，区分源码检查、本地构建、模拟响应与线上实测。

## 交付与回滚

- 单卡单 PR，规模小。市场确认依赖已满足，无前置卡。PR 负责人为本卡开发承接人，负责核查、补记证据与评审反馈，按工作流提交或复用唯一 OPEN PR，禁止合并或部署。
- 基线 `main`，复用 `feature/x-default-dyl`（分叉点 `b2e5ae5`）。评估时本地 `origin/main` 为 `8546707`。唯一预期写入及冲突面为本文件，无已知同文件前驱。回滚时单独撤销该文档 PR。
- 评估阶段已核对源码登记与默认目标；当时工作区缺少 `node_modules/.bin`。实际构建、六页产物及本地 API 核查已在下方补录，生产验收未确认。

## 开发验证记录（2026-12-16）

环境：Node v22.19.0（官方 linux-x64 二进制）、pnpm 10.15.0。分支 `feature/x-default-dyl` 已对齐 `origin/main` `8546707`，本文件提交前 base 为 `8546707`，提交后的 PR head 另见 PR。开工时另一 Next.js 构建在跑，等待其退出、MemAvailable 21 GiB 后串行执行重活。

### 源码与构建

- `pnpm install --frozen-lockfile` 后执行 `pnpm build`，退出 0：预渲染 140 个公开页面，`scripts/verify-seo.mjs` 输出 `SEO checks passed: rendered pages, metadata, indexing boundaries and social image.`。
- 单独执行 `pnpm test:seo` 再次退出 0，输出同上。
- `pnpm build` 的 `postbuild` 已包含 `sanitize-build.mjs`、`prerender.mjs` 与 `verify-seo.mjs`；本卡未改运行时代码，`src/shared/i18n/index.ts` 与 `src/shared/seo.ts` 的现有实现已满足决定。

### 六语首页 head（本地构建产物）

逐页读取 `dist/client/{index,en,ja,ko,es,pt}.html` 并断言，全部通过：

| 页面 | `html lang` | canonical（唯一、自指） |
| --- | --- | --- |
| `index.html` | `zh-CN` | `https://wechatai.app/` |
| `en.html` | `en` | `https://wechatai.app/en` |
| `ja.html` | `ja-JP` | `https://wechatai.app/ja` |
| `ko.html` | `ko-KR` | `https://wechatai.app/ko` |
| `es.html` | `es` | `https://wechatai.app/es` |
| `pt.html` | `pt-BR` | `https://wechatai.app/pt` |

六页各含 7 个 `hreflang` 链接：`zh-CN`、`en`、`ja-JP`、`ko-KR`、`es`、`pt-BR` 各一次并完整互指（含自身），另有且仅有一个 `x-default` 指向 `https://wechatai.app/`；`og:url` 与 canonical 一致。首页 TDK、结构化数据与 `/wechat-clawbot` 未在本卡改动。

### 文档隔离（本地源码、构建产物与模拟响应）

- 源码检查：`src/`、`docs/`、`public/` 及构建入口（`index.html`、`vite.config.ts`、`wrangler.jsonc`、`scripts/`）均无本卡 ID、标题或 `internal-docs` 引用。
- 构建产物：扫描 `dist/`（含 `dist/client` 与 `dist/wechatai`），无本卡 ID、标题、文件名或 `internal-docs` 目录。
- 模拟响应：用 `wrangler.jsonc` 的本地 Workers 测试环境直接请求 `/api/docs`，匿名返回 401，响应体不含本卡 ID 或标题；`/llms.txt` 与 `/llms-full.txt` 均返回 200 且不含标记。临时测试文件已删除，未进入提交。
- 未做线上实测：未部署，生产 `/api/docs` 与线上首页 head 未验证，由「部署与验收」完成。

### 结论

本卡范围仅为市场决定、六语首页核查与记录；PR 只应包含本文件。回滚时单独撤销该文档 PR。
