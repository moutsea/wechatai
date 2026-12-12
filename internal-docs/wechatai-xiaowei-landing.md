# 小薇独立落地页 `/xiaowei`

本卡 `ab713ca7` 是一个原子任务、一个 PR：新增中文营销落地页 `/xiaowei`，并把营销入口改指到它。来源是 2026-12-12 三站审查（设计打磨第 4 项）。卡片描述引用的 `docs/dev-requirements/design-polish-2026-12-12.md` 不在仓库中，本文以用户在会话里贴出的需求正文为准。

风险级别：低。只新增一条静态承接页并改几处链接，无后端、计费、配置或数据改动；撤回本 PR 即可回滚。主要风险是文案让用户误以为小薇已开放、可以直接付费使用。

## 背景

- 现在小薇的公开入口都指向教程页 `/docs/cloud-agent`（`src/shared/docs.ts:196`，正文 `src/client/pages/docs-content.ts:64` 起）。教程页的横幅图压住标题，首屏没有主 CTA。
- 前置条件分散在教程「开始前」一节（`docs-content.ts:78-86`）：Plus、支持工具调用的文本模型 API Key、微信 ClawBot 入口。访客要通读才能凑齐。
- 生产和预发配置都是 `CLOUD_AGENT_ENABLED: "false"`（`wrangler.jsonc:64`、`:119`），代码里另有「仅对管理员开放内测」分支（`src/server/config.ts:46-51`、`src/shared/cloud-agent.ts:33`）。小薇目前对普通用户未开放。

## 已确认的决定（2026-12-12，用户答复）

- 路径：`/xiaowei`。
- 主 CTA：「配置小薇 / 查看开放状态」指向 `/app/plugins`，未登录时走现有登录跳转。首屏如实写明开放状态与 Plus、模型 API Key 前置条件；不承诺立即可用，不引导为未开放功能付费。
- 入口改指只改营销入口：首页 Plus 方案卡（`src/client/public-pages.tsx:203`）、首页 FAQ（`src/shared/landing-faq.ts:39`）、`/pricing` FAQ（`src/shared/seo-content/pricing.ts:53`）。应用内链接和各 SEO 页正文里的「小薇指南」链接保持 `/docs/cloud-agent`。
- 只做中文。英文等多语言版本另开卡，本卡不做。

## 范围

1. 新增 `src/shared/seo-content/xiaowei.ts`，导出一个 `SeoPage`（`kind: "product"`），登记到 `src/shared/seo-content/index.ts`。放在 Muse 等产品页附近，具体位置决定 sitemap 顺序。复用 `src/client/pages/seo-page.tsx` 的通用渲染，不新写页面组件。
   - 首屏：H1、lede 和 `answer` 写清价值主张（云端运行、不用安装或部署、在微信交代任务、处理文件并回传结果）。`highlights` 写三项前置条件：Plus 会员、自备文本模型 API Key（费用另付服务商）、微信 ClawBot 入口。开放状态写成「运营方开放后可用，以插件页状态为准」。
   - `ctaHref: "/app/plugins"`，`ctaLabel` 按上面的决定。`secondaryCta` 指向教程 `/docs/cloud-agent`。
   - `steps` 三步开始：启用小薇（选模型）→ 连接微信 → 在微信发第一条任务。与教程第一步、第二步一致（`docs-content.ts:89` 起）。
   - 价格段复用 `CLOUD_AGENT_COST_NOTE`、`IMAGE_CREDIT_COST_NOTE`（`src/shared/pricing-copy.ts:18-19`），不另写价格数字。
   - FAQ 至少覆盖：要不要 Plus、模型费用谁付、现在能不能用、和普通聊天的区别。FAQ 自动生成 FAQPage 结构化数据。
   - 图片用已有的 `/images/plugins/xiaowei.webp`，不能压住标题。
2. 互链：落地页的 `related` 和正文链接到 `/docs/cloud-agent`、`/pricing`、`/docs/channels-models`、`/docs/wechat-connection`。教程页在「开始前」或开头加一条指向 `/xiaowei` 的链接（`docs-content.ts`）。
3. 营销入口改指：上面三处。
4. sitemap 和 llms：sitemap 和 `llms-full.txt` 由 `SEO_PATHS`、`SEO_PAGES` 自动生成（`src/shared/seo.ts:54`、`src/shared/llms-docs.ts:118`）。`llms.txt` 的「产品与选型页面」是手写列表（`src/shared/llms-docs.ts:62` 起），需要手工加一行 `/xiaowei`。
5. 构建校验：在 `scripts/verify-seo.mjs` 的 `landingPages`（`:116` 起）加入 `xiaowei.html` 和它的 H1，证明预渲染运行了页面组件。如 `src/server/metrics-traffic-paths.ts` 的公开页清单有测试要求，同步加入 `/xiaowei`。
6. 测试：新增 `test/xiaowei.client.test.tsx`（参照 `test/wechat-muse.client.test.tsx`），覆盖 H1、前置条件、开放状态文案、主 CTA 和次 CTA 的目标、到教程的链接。`test/seo.test.ts` 已对全部 `SEO_PAGES` 校验 canonical、面包屑、FAQPage 和站内链接存在，新页会自动纳入。

## 不做

- 不改教程页 `/docs/cloud-agent` 的版式和横幅图，只加一条互链；横幅压标题的问题如要修另开卡。
- 不改应用内入口（`dashboard-onboarding.tsx`、`cloud-tasks.tsx`、插件页）和各 SEO 页正文里的小薇链接。
- 不做多语言页面，不改 `/en` 路由。
- 不改后端、`CLOUD_AGENT_ENABLED`、准入逻辑、计费或价格，不加依赖，不新增结构化数据类型（沿用通用 `WebPage` + `BreadcrumbList` + `FAQPage`）。

## 验收标准

1. `/xiaowei` 预渲染为可索引页面：canonical 为 `https://wechatai.app/xiaowei`，含 `BreadcrumbList` 和 `FAQPage`，标题和描述在全站唯一（`test/seo.test.ts` 通过）。
2. 首屏（桌面和 390 px 手机宽度）不滚动即可看到：价值主张、Plus 与模型 API Key 前置条件、开放状态说明、主 CTA。主 CTA 实际指向 `/app/plugins`，次 CTA 指向 `/docs/cloud-agent`。图片不压标题，页面无横向溢出。
3. 文案不出现「立即可用」「马上开通使用」之类承诺，不把开通 Plus 写成使用小薇的直接下一步；写明模型 API 费用另付服务商。
4. 三步开始与教程步骤一致；落地页与教程互链双向可点。
5. `/xiaowei` 出现在 `sitemap.xml`、`llms.txt`、`llms-full.txt` 中；`scripts/verify-seo.mjs` 校验通过。
6. 首页 Plus 方案卡、首页 FAQ、`/pricing` FAQ 的小薇链接指向 `/xiaowei`；其余 `/docs/cloud-agent` 链接不变。
7. 运行 `pnpm check`，以及与公开页相关的 `pnpm test:browser`（`test/browser/public-pages.spec.ts`，如加了 `/xiaowei` 用例）。全量检查、构建、浏览器测试串行执行；开始前看 load 和 `MemAvailable`，已有重活或可用内存不足 2 GiB 就等待并说明。评估阶段未运行这些检查。
8. 本文件只在仓库根 `internal-docs/`，不被 `src/` 导入，不进 `public/`、文档 bundle 或 `/api/docs`；构建产物中不含本文件名或卡号。

## 依赖、冲突与交付

- 无前驱卡，无需拆分。
- 文件冲突面：`src/shared/seo-content/index.ts`、`src/shared/llms-docs.ts`、`scripts/verify-seo.mjs`、`src/shared/seo-content/pricing.ts`、`src/shared/landing-faq.ts`、`src/client/public-pages.tsx`、`src/client/pages/docs-content.ts`。都是追加一行或改一个 href。若有其它卡同时改这些文件，先合并者为基线，后合并者 rebase 后保留双方条目。
- 分支：`feature/wechatai-brw`，评估时与 `origin/main`（`667cabd`）一致。开发前刷新远端，以最新 `origin/main` 为基线。PR 目标 `main`。
- PR 负责人：本卡「开发中」步骤指派的开发负责人，负责改动、测试、验收证据和唯一 PR。PR 保持 OPEN，本卡不合并、不部署。
- 剩余限制：小薇生产未开放，上线后页面只能说明开放状态，访客无法立即使用；英文版另开卡。
