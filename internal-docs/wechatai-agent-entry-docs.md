# 公开 Agent 文档入口：/agents.md 与 /SKILL.md

## 背景
线上 `https://wechatai.app/agents.md` 与 `https://wechatai.app/SKILL.md` 返回 404。根因：这两个路径既没有 Worker 公开文档路由，也不在 `run_worker_first` 规则里，导航请求先命中静态资源，落到静态 404 页。AI agent 常按这两个约定路径找站点说明，现有说明只在 `/llms.txt`。

## 范围（只做这一件事）
- `src/shared/agent-doc-paths.ts`：两个路径常量，供路由、页脚、sitemap、构建配置共用。
- `src/server/plugin-docs.ts`：复用现有公开文档注册循环（CORS、ETag、仅 GET/HEAD）挂载两个路径，`Content-Type: text/markdown; charset=utf-8`。
- `src/shared/llms-docs.ts`：`/agents.md` 正文直接复用 `llmsText`；`/SKILL.md` 为 `name`/`description` frontmatter + `llmsText`。计费口径沿用现有常量（免费版一次性 500 credits，Plus 每天 1000 credits，模型 API 费用由服务商另收），不另写。
- `wrangler.jsonc`、`vite.config.ts`：两个路径加入 `run_worker_first`。
- `src/client/site-footer.tsx`：共用页脚开发者分组加两个链接（各语言共用）。
- `src/shared/seo.ts`：sitemap 加两个 URL。
- 测试与校验：`test/plugin-docs.test.ts`、`test/seo.test.ts`、`scripts/verify-seo.mjs`。

## 不做范围
- 不新写独立的 agent 文档正文，不复制计费数字，不做多语言版本。
- 不改 `/llms.txt`、`/llms-full.txt` 内容和现有文档路由行为。
- 不新增文档 bundle 条目，不进 `/api/docs`；本需求文档留在 `internal-docs/`，不进公开树。
- 不改 robots.txt、IndexNow 流程（sitemap 差异会被既有 IndexNow 发布步骤自动带上，不额外处理）。
- 不涉及微信投递链路。

## 验收标准
1. 未登录 `GET /agents.md`、`GET /SKILL.md`（含浏览器导航请求，`Accept: text/html`）返回 200、`text/markdown; charset=utf-8`，不再是静态 404。
2. `/agents.md` 正文与 `/llms.txt` 逐字一致；`/SKILL.md` 去掉 frontmatter 后与 `/llms.txt` 逐字一致，frontmatter 含 `name: wechatai` 和单行 `description`。
3. 两个路径支持 ETag/304，非 GET/HEAD 返回 405，与现有公开文档一致。
4. 各语言首页 SSR 页脚含 `href="/agents.md"` 与 `href="/SKILL.md"`。
5. sitemap 恰好多出这两个 URL，其余条目不变。
6. `pnpm lint`、`pnpm typecheck`、公开文档与 SEO 回归测试、`pnpm build`（含预渲染 SEO 校验）通过。
7. 生产验收（发布后，由负责人执行）：`curl -I https://wechatai.app/agents.md` 与 `/SKILL.md` 返回 200 Markdown。本 PR 内不完成。

## 风险级别
低。只新增只读公开路由和链接，复用现有文档中间件；主要风险是 `run_worker_first` 配置漏写导致线上仍走静态 404，已由构建配置注入和 `verify-seo.mjs` 预览探测覆盖。

## 依赖
无前置任务，不阻塞其他卡。

## 文件冲突面
与当前 `origin/main`（23dc605）无同文件改动；`site-footer.tsx`、`seo.ts` 是高频共用文件，若后续有卡同时改，以先合并者为基线，后者 rebase。

## 分支策略
- Base：`main`
- 工作分支：`feature/wechatai-agent-fsc`（已存在，PR #82）。
- 不合并、不部署；合入 main 可能触发自动部署，由负责人决定。

## PR 负责人
当前卡执行者；PR #82 https://github.com/moutsea/wechatai/pull/82

## 当前进度（2026-12-13）
- 实现提交 15464f5 已推送，PR #82 CI（check、secrets、Go backend）通过，可合并。
- 本文档补记需求评估。

## 原子性判定
一件事：让两个约定 agent 入口可访问并可被发现。改动跨路由、页脚、sitemap、构建配置，但都服务同一入口，可一次审清，revert 单个提交即可回滚。判定为原子任务，不拆分。
