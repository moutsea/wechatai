# wechatai 统一公开页免费注册 CTA 文案

- 卡片：`58cc4018-0b25-4478-ac66-6022722cff8f`（设计打磨第 3 项）
- 分支：`feature/wechatai-cta-62k`，PR #84
- 基线：`main` / `origin/main` `667cabd`
- PR 负责人：MoutLiang
- 风险级别：低。只改公开页按钮文案与一个次级按钮样式，不改路由、埋点事件名、注册/登录/工作台分流、API 或 WeChat 投递链路。
- 依赖：无。原子任务，不拆卡。

## 根因

首页首屏、配置步骤、首页免费方案卡、桌面/移动导航、定价页免费卡、SEO 落地页各自在本地 copy 里维护注册按钮文案，取值不一致：中文首屏是「开始配置」，导航与定价是「免费开始」；英文导航是 "Get started"，其他位置是 "Start for free"；西语导航是 "Empezar"。

## 范围

- 新增 `src/shared/i18n/start-free.ts`，六种语言各一条免费注册文案，上述位置统一引用，删除各处重复的旧字段。
- 首页「看看怎么连接」从文字链接改为现有 `button secondary` 描边按钮，删除不再使用的 `.hero-how` 样式；保留 `/#how` 锚点和 `hero_cta_click` 埋点。

## 不做

- 不改已登录状态的「进入工作台」文案与跳转。
- 不改 SEO 页面通过 `page.ctaLabel` 单独指定的文案。
- 不改 Plus/年付按钮文案、注册页本身、价格或额度说明。

## 验收标准

1. 未登录时，`/`、`/en`、`/ja`、`/ko`、`/es`、`/pt` 及对应 `/pricing` 上，桌面导航、移动菜单、首屏主按钮、步骤区按钮、首页免费卡、定价免费卡文案一致：免费开始 / Start for free / 無料で始める / 무료로 시작 / Empezar gratis / Comece grátis。
2. 通用 SEO 落地页首屏（未设置 `ctaLabel` 时）和底部 CTA 使用同一文案。
3. 「看看怎么连接」显示为描边按钮，点击跳到 `/#how`，埋点不变。
4. 已登录时上述主按钮仍显示并跳转到工作台。
5. `pnpm build`（含预渲染与 SEO 校验）、类型检查、lint、客户端单测、公开页 Playwright 回归通过。

## 文件冲突面

`src/client/public-pages.tsx`、`src/client/site-header.tsx`、`src/client/pages/seo-page*.ts(x)`、`src/client/pages/pricing-plans.tsx`、`src/client/styles.css`、各语言 `src/shared/i18n/*/copy/{home,pricing,site-header,seo-page*,labels}.ts`、`test/browser/public-pages.spec.ts`。若有并行卡改这些文件，以先合并者为基线，后合并者 rebase。

## 验证记录

- 旧预渲染产物上用 Chromium 从首页复现文案不一致。
- 本地：`pnpm build` 通过（147 个公开页预渲染，SEO 校验通过）；公开页 Playwright 321 项通过（本地构建产物 + 模拟会话，覆盖六语文案、描边按钮、锚点、登录态分流）；客户端测试 565 项、类型检查、lint 通过。
- CI（PR #84）：check、secrets、Go backend 通过；部署步骤在 PR 上跳过。
- 生产验收：未做，待合并部署后人工检查。

## 剩余限制与待确认

- 仓库基线中没有 `docs/dev-requirements/design-polish-2026-12-12.md`，本次按任务描述实现。最终主文案（是否沿用「免费开始」及各语言译法）需设计评审确认。
- 不合并、不部署，由 PR 负责人处理。
