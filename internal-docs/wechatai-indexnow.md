# wechatai 发布后自动向 IndexNow 提交变更 URL

- 卡片：`3616db05-b7fe-4063-8dc6-d4f713b778fd`
- 分支：`feature/wechatai-indexnow-hyv`，目标 `main`
- 基线：`origin/main` `d8b92adb330ddc2f4e15a9b020a940223dce7b69`
- PR 负责人：MoutLiang
- 风险级别：中。改动生产发布工作流，并调用外部服务。提交失败不得影响或回滚已完成的网站发布。按工作流口径属于核心改动（CI/部署工作流），「已提 PR」「部署与验收」阶段不得自行合并，必须先取得用户对当前 PR/HEAD 的明确授权。不改 sitemap 生成逻辑。
- 依赖：无前驱卡。复用 W10 已合并的 PR #44/#45（`bff6c8f`、`514bc98`）：证明文件 `public/adacad20e0b6d67566f23bc30dcbfaad.txt`、`scripts/indexnow-submit.mjs` 和 `pnpm test:indexnow`。
- 原子性：一张卡、一个 PR，只做一件事：「网站发布成功后提交变更 URL」。可以整体回滚：回滚 PR 后恢复为纯手动提交，证明文件不受影响。

## 背景与根因

W10 交付了手动提交通道，CI 只跑 `test:indexnow`，从来不真正提交。新页和更新页只能等搜索引擎通过 sitemap 被动发现。2026-12-10 只读复核线上状态：证明文件 200，内容与 key 一致；`/sitemap.xml` 200，147 条 `loc` 都带 `lastmod`；`/robots.txt` 200。

现有发布链路：推送到 `main` 后，`ci.yml` 中 check、secrets、backend 三项通过，先跑 `deploy-backend`。它的 `deployed` 输出等于其发布步骤成功（`VPS_DEPLOY_PAUSED=true`、release-head 过期或失败时为 false），为 true 才调用 `deploy-edge.yml`。`deploy-edge.yml` 依次执行 `pnpm build:edge`、release-head 检查和 `Publish Cloudflare Worker`。`deploy-edge.yml` 也支持 `workflow_dispatch` 手动重跑。

`lastmod` 由 `src/shared/seo.ts` 的 `pageLastModified()` 从手动维护的 `updatedAt` 常量取值，翻译页取各自的 `updatedAt`。注释明确禁止用构建时间冒充。`scripts/prerender.mjs` 在 `postbuild` 阶段写出 `dist/client/sitemap.xml`，`build:edge` 同样会产出该文件。因此，「新构建 sitemap 与发布前线上 sitemap 的差异」等于本次发布真正新增或更新的内容 URL。

## 方案（采用 CI 部署后步骤，不另建机制）

1. 扩展 `scripts/indexnow-submit.mjs`，新增 `--changed-since <旧 sitemap 文件>`：
   - 新 sitemap 固定读取 `<仓库根>/dist/client/sitemap.xml`。复用现有 `parseSitemap` 的解析方式，并读取每条的 `lastmod`。
   - 选出两类 URL：旧文件中不存在的 `loc`，以及 `lastmod` 与旧值不同的 `loc`（含旧条目缺少 `lastmod` 的情况）。顺序沿用新 sitemap。从 sitemap 中删除的 URL 不提交。
   - 旧文件解析出 0 条 `loc`（例如返回的是 HTML 错误页）时报错并退出，不提交，避免把全站误判为新增。
   - 差异为 0 时输出「0 个变更 URL，未提交」并以成功退出。现有 `--url`/`--file`/默认全量模式中，空列表报错的行为保持不变。
   - 与 `--url`、`--file` 互斥，支持 `--dry-run`。key 读取、本站 HTTPS 校验、10,000 条分批、不跟随跳转、响应脱敏全部沿用现有实现。
2. 修改 `.github/workflows/deploy-edge.yml`：
   - 在 `Publish Cloudflare Worker` 之前增加只读快照步骤：`release-head` 为当前提交时，用 curl 设置超时、失败即报错，取线上 `https://wechatai.app/sitemap.xml` 存到 `$RUNNER_TEMP`。步骤设为 `continue-on-error`，失败时只记录警告，不影响发布。
   - 给发布步骤加 `id`。发布成功且快照成功后，运行 `node scripts/indexnow-submit.mjs --changed-since <快照>`。该步骤设置 `continue-on-error: true` 和短超时。日志保留每批的 HTTP 状态、URL 数和公开 URL 列表，key 仍按现有逻辑脱敏。
   - 不新增 secret、权限、依赖或重试机制。证明文件不新增、不轮换，也不在日志中输出。
3. 全量提交只作手动兜底：沿用 `node scripts/indexnow-submit.mjs [--dry-run]`，读取线上 sitemap。快照失败、手动重跑（此时差异为 0）或需要补交时由人工执行。
4. 文档：`docs/deployment.md` 第 7 节补写「发布后自动提交变更 URL、失败不阻断发布、手动全量或单 URL 兜底命令、IndexNow 回执不等于已收录」。`.github/README.md` 在发布说明中补一句同样的边界。

## 不做

- 不改 sitemap 生成、`lastmod` 规则、robots、路由或页面内容。
- 不接 Bing Webmaster API，不做 GSC 提交，不新增 IndexNow 搜索引擎端点。
- 不提交被删除的 URL，不做失败重试、队列、状态持久化或通知。
- 不改 `ci.yml`（`test:indexnow` 已在其中），不改 `deploy-backend.yml` 的触发条件。
- 本卡不合并、不部署，也不在开发阶段向 IndexNow 发送真实 POST。

## 文件冲突面

`scripts/indexnow-submit.mjs`、`scripts/indexnow-submit.node-test.mjs`、`.github/workflows/deploy-edge.yml`、`docs/deployment.md`（仅第 7 节）、`.github/README.md`、本文档。评估时没有发现其他进行中的卡改这几个文件。若有卡同时改 `deploy-edge.yml`，以先合并的一张为基线，后合并的卡再 rebase。

## 验收标准

1. 用 `node:test` 覆盖以下 `--changed-since` 场景：新增 URL、`lastmod` 变化、旧条目缺 `lastmod`、未变 URL 不提交、删除 URL 不提交、差异为 0 时成功且不发 POST、旧文件无 `loc` 时失败且不发 POST、与 `--url`/`--file` 互斥、`--dry-run` 不发 POST。原有用例全部保持通过。
2. 工作流审查：快照步骤在发布前执行且失败不阻断；提交步骤只在发布成功且快照成功时执行，失败不改变部署结论；没有新增 secret 或权限；release-head 判定为非当前提交时两个步骤都不执行。
3. 本地使用真实构建产物：`pnpm build` 产出 `dist/client/sitemap.xml`。用只读取回的线上 sitemap 运行 `--changed-since <线上快照> --dry-run`，列出的 URL 与两份 sitemap 的人工 diff 一致，并记录条数。
4. 文档按「方案 4」更新。公开文档用 `public/<key>.txt` 指代证明文件，不写出 key 值，也不写其他私有信息。本文档不进入 `docs/`、`public/`、文档 bundle 或 `/api/docs`。
5. PR 附上命令结果、dry-run 证据、base/head SHA 和改动文件清单。

## 验证计划（本地，串行）

开工前检查 load、`MemAvailable` 及已有的重活进程。依次执行 `pnpm test:indexnow`、`pnpm lint`、`pnpm typecheck`、`pnpm build`（会运行 verify-seo），然后运行上面的 dry-run。提交前对准备提交的文件运行 `pnpm check:public`。本次不改服务端和客户端运行时，不跑浏览器回归。

## 上线后验收（由「部署与验收」执行，需要相应权限）

1. 合并后的首次 main 发布：在 Actions 日志中核对快照步骤成功，提交步骤输出变更 URL 数和 HTTP 状态（200/202 为接受）。若本次没有内容变更，应显示「0 个变更 URL」。
2. 按需求在上线后手动触发一次提交：先运行 `node scripts/indexnow-submit.mjs --dry-run` 确认条数，再去掉 `--dry-run` 执行一次线上全量提交，作为首次提交基线。记录日期、URL 数、每批 HTTP 状态和脱敏后的响应。
3. 记录时把「IndexNow 已接受」与「搜索引擎已抓取或收录」分开。后者以站长平台或实际搜索结果为准，不作推断。
4. 卡片原文验收：至少一次真实部署中，新增或更新页面的 URL 由自动步骤提交，Actions 日志里有 200/202 返回记录（URL、批次、状态码）。若首次发布没有内容变更，就以下一次含内容变更的发布为准，在那之前卡片不算验收完成。
5. 由有站点权限的账号在 Bing Webmaster Tools 查看 IndexNow 提交记录（界面上的名称以实际为准），或查看新页的发现、收录时间，记录观察日期和结果。数据还没出来时，记下控制台提示和复查日期，不推断收录加速的效果。

## 剩余限制

- 变更判定依赖手动维护的 `updatedAt`：内容改了但没更新日期，就不会自动提交，需要手动 `--url`。
- `workflow_dispatch` 重跑或快照失败时差异为空或被跳过，需要手动兜底。
- IndexNow 是尽力而为的通知，返回 200/202 只代表已接受，不保证抓取或收录。提交失败只记录在日志里，不重试、不告警。
