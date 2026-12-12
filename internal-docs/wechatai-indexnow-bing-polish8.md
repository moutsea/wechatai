# 设计打磨第 8 项：IndexNow 部署后自动提交与 Bing 验证

- 卡片：`5e901f8c-7e50-4382-9bb6-ff0f185d2a77`
- 分支：`feature/wechatai-indexnow-bi-ouq`，目标 `main`，PR #83（OPEN）
- 基线：分支基于 `667cabd`；评估时 `origin/main` 为 `23dc605`，其间新增的提交（PR #84、#86）不碰本卡文件，`git merge-tree` 无冲突
- PR 负责人：MoutLiang
- 风险级别：低到中。改动本地发布入口 `pnpm deploy:edge`，并调用外部服务 IndexNow。提交失败不得改变 Worker 发布结果。不改 CI 工作流、robots、sitemap 内容口径。不合并、不部署。
- 依赖：无前驱卡。复用 PR #80（`421919b`）已合并的 `scripts/indexnow-submit.mjs --changed-since` 和 `deploy-edge.yml` 中的快照与提交步骤，以及 `internal-docs/gsc-bing.md` 的 Bing 所有权记录。
- 需求来源：任务说明引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 在 `main` 和本分支中都不存在，本卡按任务说明原文执行。

## 原子性判定

一张卡、一个 PR，只做一件事：让搜索引擎在网站发布后得到通知，并确认 Bing 站点验证状态。Bing 部分只有一段内部复核记录，没有代码改动，按「只改几处文案并入语义最近的卡」并入本卡，在验收第 4 条点名。不拆卡，不建子任务。

## 现状核实（2026-12-13 只读复核）

| 项 | 证据 | 结论 |
| --- | --- | --- |
| CI 发布链 | `deploy-edge.yml` 在发布前抓快照，发布成功后运行 `indexnow-submit.mjs --changed-since`。main 最近一次发布（run `49014654199`，`23dc605`）三步均成功，日志为「0 个变更 URL，未提交。」 | 审查结论「IndexNow 不在部署链」对 CI 链已过时，PR #80 已接入。还没有出现 200/202 回执，因为最近几次发布没有 URL 新增或 `lastmod` 变化。 |
| 本地发布链 | `docs/deployment.md` 第 1 节当时让人工运行 `pnpm deploy`，原脚本只构建并 `publish:edge`，不提交 IndexNow。 | 真实缺口。PR #83 新增 `scripts/deploy-edge.mjs`，并把文档中的本地发布命令统一为 `pnpm deploy:edge`。 |
| `pnpm deploy` 命令名 | pnpm 10.15.0 的内置 `deploy` 命令遮住同名项目脚本。在无 workspace 的临时项目中复现：`pnpm deploy` 报 `ERR_PNPM_CANNOT_DEPLOY`，`pnpm deploy:edge` 执行项目脚本。`docs/go-backend-deployment.md` 的审查记录已有同一结论。 | 文档已统一只写 `pnpm deploy:edge`，不再把 `pnpm deploy` 作为可用入口。 |
| Bing 验证 | 生产首页无 `msvalidate.01`，`/BingSiteAuth.xml` 返回 404。`internal-docs/gsc-bing.md` 记录站点所有者在 2026-12-07 确认 Bing 所有权并打开过 Search Performance，验证方式未记录。 | 用户于 2026-12-13 确认：Bing 在 2026-12-07 通过 Google Search Console 导入验证。站上没有 Bing meta 和 `BingSiteAuth.xml` 属正常，不新增验证文件。 |

## 范围

1. `scripts/deploy-edge.mjs`（已在 PR #83）：发布前抓取线上 sitemap 快照，调用 `pnpm run publish:edge`，发布成功且快照成功时运行 `indexnow-submit.mjs --changed-since`。快照失败、提交失败只输出警告，退出码等于发布结果。`--dry-run`、`--help`、`--version` 时跳过 IndexNow。
2. `package.json`：`deploy` 脚本改为调用 `scripts/deploy-edge.mjs`，`deploy:edge` 别名不变。
3. 文档更正：`docs/deployment.md` 第 1 节发布命令改为 `pnpm deploy:edge`；第 7 节把本地入口写成 `pnpm deploy:edge`，去掉「`pnpm deploy` 可用」的说法。
4. `internal-docs/gsc-bing.md`：记录 2026-12-12 公开复核结果（已在 PR #83），并补写「Bing 验证方式：2026-12-07 从 GSC 导入，用户 2026-12-13 确认」，同时删掉「具体授权方式尚未记录」一句。

## 不做

- 不改 `deploy-edge.yml`、`ci.yml`、`indexnow-submit.mjs` 的差异逻辑。
- 不改 robots、sitemap 生成和 `lastmod` 规则。
- 不加重试、队列、告警或状态持久化。IndexNow 是尽力通知。
- 不在开发阶段向 IndexNow 发送真实 POST，不真实发布 Worker。
- 不新增 Bing 验证 meta、XML 或 DNS 记录。用户已确认使用 GSC 导入。

## 文件冲突面

`scripts/deploy-edge.mjs`（新文件）、`package.json`（仅 `deploy` 一行）、`docs/deployment.md`（第 1 节发布命令、第 7 节）、`internal-docs/gsc-bing.md`、本文档。评估时 main 上没有其他提交改这些位置。若其他卡改 `package.json` 的 scripts，以先合并者为基线，后者 rebase。

## 验收标准

1. `pnpm test:indexnow` 全部通过（评估时 20/20）。
2. 本地发布入口模拟（PATH 中放一个假的 `pnpm`，不真实发布）在 PR 中写明命令和结果：发布成功且有变更时调用提交脚本；发布失败时不提交且退出码非零；快照失败时跳过提交、退出码等于发布结果；提交失败只警告、退出码为 0；`--dry-run` 不抓快照也不提交；临时快照文件被清理。
3. `pnpm lint`、`pnpm typecheck` 通过，提交前 `pnpm check:public` 通过。本卡不改运行时代码，不跑浏览器回归，完整生产构建由 PR CI 的 check 覆盖。
4. 文档：`docs/deployment.md` 中所有本地发布命令写成 `pnpm deploy:edge`；`internal-docs/gsc-bing.md` 写明 Bing 验证方式为 2026-12-07 GSC 导入，并注明由用户确认。公开文档用 `public/<key>.txt` 指代证明文件，不写 key 值。
5. PR 写明 base/head SHA、改动文件清单，并把以下三类结论分开写：本地模拟通过、CI 历史日志（零变更）、上线后真实回执待验。

## 本地验证记录（2026-12-13）

- `pnpm test:indexnow`：20 项通过。
- `pnpm lint`、`pnpm typecheck`、`pnpm check:public`：通过。`typecheck` 前按 CI 流程生成 `.dev.vars` 与 `env.d.ts`。
- 本地发布入口模拟：临时目录内前置假 `pnpm`，sitemap 与 IndexNow HTTP 由 Node `--require` 预加载桩代替；未构建真实产物、未发布 Worker、未向 IndexNow 发送真实 POST。执行 `pnpm deploy:edge` 的七个场景均符合预期：
  1. 发布成功且有新增或 `lastmod` 变化：提交 2 个 URL，模拟 HTTP 202。
  2. 零变更：输出「0 个变更 URL，未提交。」，不发送 POST。
  3. 构建失败：退出码 1，不抓快照、不发布、不提交。
  4. 发布失败：退出码 1，不提交。
  5. 快照失败：跳过提交，发布照常执行，退出码 0。
  6. 提交失败：输出 HTTP 500，警告后退出码 0。
  7. `--dry-run`：不抓快照、不发送 POST，`--dry-run` 传给 `publish:edge`。
  每个到达快照步骤的场景结束后，临时 sitemap 快照目录均被清理。
- 真实发布回执：待上线后首次有 URL 变更的发布验证。

## 上线后验收（部署与验收阶段，需相应权限）

1. 第一次有 URL 新增或 `lastmod` 变化的发布中，Actions 日志或本地终端里有 IndexNow 批次、URL 数和 200/202 状态。在那之前，「自动提交有回执」这一条不算验收完成。
2. 如果发布后长时间没有内容变更，可以由有权限的人手动运行一次 `node scripts/indexnow-submit.mjs --dry-run`，确认后去掉 `--dry-run` 全量提交一次，作为首次回执基线。
3. 如需复查，由有权限的人在 Bing Webmaster Tools 确认站点仍为已验证（GSC 导入）。「IndexNow 已接受」和「已抓取或收录」分开记录，后者以站长平台为准。

## 剩余限制

- 变更判定依赖手动维护的 `updatedAt`；`workflow_dispatch` 重跑或快照失败时需要手动补交。
- 本地入口的快照与 CI 一样取自线上，两条入口在同一次内容变更上先后运行时，第二次差异为 0，这是预期行为。
- Bing 验证依赖 GSC 属性和导入授权。若 GSC 属性失效或撤销授权，Bing 验证需要另行处理。
