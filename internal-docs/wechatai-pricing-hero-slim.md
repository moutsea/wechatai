# wechatai 定价页首屏瘦身

- 卡片：`afba9f03-f99a-4160-8283-1b96370c246f`（设计打磨第 5 项）
- 分支：`feature/wechatai-0cr`，一个 PR，base `main`，PR 保持 OPEN，不合并、不部署
- 基线：`main` / `origin/main` `23dc605`
- PR 负责人：MoutLiang
- 风险级别：低。只改 `/pricing` 公开页的文案结构、卡片样式和价格核查日期，不改价格数字、额度、结账 API、路由、埋点事件名或微信投递链路。
- 依赖：无前驱。原子任务，不拆卡：五处改动都在定价页首屏这一个评审单元内，可一次审清、一次回滚。

## 现状与根因（2026-12-12 三站审查，代码已核对）

| 问题 | 位置 |
| --- | --- |
| 副标题是一整段长文，条件句多（「服务开放时」「模型 API 费用另付」等） | `src/shared/seo-content/pricing.ts` 的 `intro`（同时作为 `lede`/`answer`）；英文在 `src/shared/i18n/en/copy/pricing.ts` |
| 月付、年付卡描述完全相同 | `src/client/pages/pricing-plans.tsx` 中 `descriptionAnnual`/`descriptionMonthly` 都等于 `plusDescription`；英文 copy 同样问题。ja/ko/es/pt 已各自不同 |
| Plus 卡没有强高亮 | `pricing-plans.css`：年付卡只有深色底，没有「推荐」类标记，与月付卡区分弱 |
| FAQ 窄栏与全宽卡片落差大 | `.pricing-faq { width: min(760px, 100%) }`，卡片区为整个 `main` 宽 |
| 价格核查日期停在 2026-11-18 | `src/shared/billing-offers.ts` 的 `BILLING_PRICE_CHECKED_AT` |

## 范围

1. 副标题拆成要点列表：保留一句简短的 `.seopage-answer` 直答（预渲染 SEO 校验要求该块存在，且 `answer` 仍供 JSON-LD 与 llms 文档使用），其下用 `<ul>` 列 3～4 条要点（免费版做什么、Plus 增加什么、小薇条件、模型费用另付）。要点数据放在定价页 copy 里，页面组件只负责渲染；未提供要点的语言回退到原段落。
2. 年付卡描述改为强调省钱，金额用现有 `yearlySaving` 计算（当前 9.9×12−88 = 30.8 元），不手写数字；月付卡描述保持「灵活、按月」的定位，两卡描述不同。
3. Plus 年付卡强高亮：加「推荐」标记，并加强边框/阴影，使其在三张卡中一眼可辨；复用现有 `plan-badge`、颜色变量，不新增设计系统组件。`?interval=` 的 `aria-current` 描边保持可见。
4. FAQ 区宽度与卡片区对齐（与 `.plans` 同宽），移动端断点下行为不变。
5. `BILLING_PRICE_CHECKED_AT` 更新为实施日；`pricingPage.updatedAt` 同步为实施日（页面内容变了，sitemap lastmod 跟着变）。更新前核对线上价格与 `BILLING_OFFERS` 一致。
6. 测试随改动更新：`test/pricing-plans.client.test.tsx` 断言两卡描述不同且年付描述含省下金额；断言首屏要点列表渲染；必要时同步 `test/browser/public-pages.spec.ts`。

语言范围：中文与英文两处问题都存在，一并修；ja/ko/es/pt 的两卡描述已可区分，不动其描述；这四种语言的副标题如无要点数据则保持原段落（见「剩余限制」）。

## 不做

- 不改价格数字：免费 ¥0、月付 ¥9.9、年付 ¥88。
- 不改额度口径：免费一次性 500 credits、Plus 每天 1000 credits（`PLAN_CREDIT_DEFAULTS`，以线上为准）。
- 不改 FAQ 问答内容、成本估算器、对比表、结账与登录分流、按钮文案。
- 不改 `src/shared/docs.ts` 里其他文档页的 `updatedAt`。
- 不做新的组件库、主题变量体系或 A/B 实验。

## 验收标准

1. `/pricing` 与 `/en/pricing` 首屏：H1 下为一句短直答加要点列表，不再是一整段长文；1440px 与 390px 视口下首屏文字行数比改前少。
2. 月付、年付卡描述不同；年付描述包含「省 ¥30.8」（英文对应 “Save ¥30.8”），金额来自 `BILLING_OFFERS` 计算。
3. 年付卡带「推荐」标记，边框/阴影强于月付卡；`?interval=month|year` 时对应卡描边仍可见。
4. FAQ 区左右边缘与卡片区对齐（桌面），移动端无横向溢出。
5. 页面显示的价格核查日期与 `<time datetime>` 为实施日；价格与额度数字与改前完全相同。
6. `pnpm build`（含 sanitize、预渲染、`verify-seo.mjs`）通过；`pnpm typecheck`、`pnpm lint`、`pnpm test` 通过；公开页 Playwright 回归通过。预渲染或 SEO 校验不通过不提 PR。

## 文件冲突面

`src/client/pages/pricing-page.tsx`、`src/client/pages/pricing-plans.tsx`、`src/client/pages/pricing-plans.css`、`src/shared/seo-content/pricing.ts`、`src/shared/i18n/{en,zh-CN}/copy/pricing.ts`（及 copy 类型定义）、`src/shared/billing-offers.ts`、`test/pricing-plans.client.test.tsx`、`test/browser/public-pages.spec.ts`。设计打磨其他项若并行改这些文件，以先合并者为基线，后合并者 rebase。

## 执行

- 每个原子改动一个 commit，commit 信息带任务编号 `afba9f03-f99a-4160-8283-1b96370c246f`。
- 重活（`pnpm build`、全量测试、Playwright）串行，开跑前看 load 与 MemAvailable。

## 实际改动与共用链路

- `SeoPage` 新增可选 `introPoints`；中文 `pricingPage` 与英文 copy 提供 4 条要点，`pricingPageFor` 透传；未提供要点的语言为 `undefined`，页面回退原段落。`answer` 仍进入 JSON-LD 与 `llmsFullText`。
- `PricingPage` 在直答下渲染 `<ul>`；桌面单行、移动端自然换行，复用现有颜色变量，无新增组件。
- 英文年度描述、省额与推荐文案通过 `pricingExtras` 合并进 `pricingCopyFor`；其他语言走原 `descriptionAnnual`/`badgeSave` 回退。
- 月付/年付描述由 `yearlySaving` 区分；年度卡徽标复用 `plan-badge`，`.plan-year` 增加绿色边框与更强阴影；`aria-current` 外描边保持可见。
- `.pricing-faq` 宽度从 `min(760px, 100%)` 改为 `100%`，与 `.plans` 同宽。
- `BILLING_PRICE_CHECKED_AT`、中文 `pricingPage.updatedAt`、英文 `pages.ts` 的 pricing `updatedAt` 同步为 2026-12-12。
- 共用链路：`getPageSeo("/pricing")` 与本地化页共用 `pricingPageFor`；sitemap lastmod 走 `pageLastModified`（中文 `updatedAt`、英文注册表）；llms 文档仍读取 `page.answer`。

## 剩余限制与待确认

- 仓库基线中没有 `docs/dev-requirements/design-polish-2026-12-12.md`，本次按卡片描述实现。
- 「Plus 卡强高亮」按“年付卡为推荐档”理解；若设计意图是月付卡或两张 Plus 卡同等高亮，需设计评审改定。
- ja/ko/es/pt 副标题是否也拆要点，需要各语言要点文案；本卡默认不新增这四种语言的翻译。
- 线上价格核对只能看公开页与仓库配置，不能核对 Stripe 后台；生产验收待合并部署后人工检查。

## 验证记录

- 分支：`feature/wechatai-0cr`；初始 base `origin/main` `23dc605`；代码提交 `8bb18da`（rebase 后）；本记录随后提交，最终 HEAD 以 PR #88 读回为准。
- 同仓串行：PR #87 于 2026-12-13T04:49Z 合入后，已把本分支 rebase 到 `main` `0ad3aae`（`0ae75d4`），未 force-push 覆盖他人提交。
- 线上价格核对（2026-12-12）：`https://wechatai.app/pricing` 显示 ¥9.9/月、¥88/年、¥9.9 / 5000 credits、¥29 / 20000 credits、¥59 / 50000 credits，与 `BILLING_OFFERS` 一致；线上核查日期原为 2026-11-18。
- 本地检查（rebase 后 HEAD，本机 20 核/31GB，`node v22.18.0`、`pnpm 10.15.0`）：
  - `pnpm typecheck`：通过。
  - `pnpm lint`：通过。
  - `pnpm test`：118 个 Worker 测试文件、2690 个用例通过；51 个客户端测试文件、575 个用例通过。首次全量运行出现 `personal-reminder-failures` 1 次 flaky 失败；该文件单独复跑 12/12 通过，全量复跑 2690/2690 通过。
  - `pnpm build`：Vite 构建、sanitize、预渲染 148 个公开页与 `scripts/verify-seo.mjs` 全部通过。
  - Playwright `test/browser/public-pages.spec.ts`：332 个用例通过（含新增的首屏、推荐卡、FAQ 对齐与移动端无横向溢出断言）。
- 首屏实测（Playwright，`.pricing-heading` 高度）：中文 1440px 213→187px、390px 286→252px；英文 1440px 243→187px、390px 388→325px。直答与要点总行数均少于改前段落。
- 价格核查日期按 UTC 写为 2026-12-12（本机本地时间为 2026-12-13），以满足 `test/seo.test.ts` 对“不得晚于当前 UTC 日期”的约束。
- CI 与生产验收：最终 HEAD 的 CI 适用检查见 PR #88；PR 保持 OPEN，未合并、未部署；生产验收待「部署与验收」执行。
