# SEO-W9 微信 ClawBot 入口与扫码排障

2026-12-16 · `cbbac52c-7287-45ce-8d6f-643c541f94ae` · 依据原卡和上一会话原始需求。基线未找到卡面引用的 `docs/dev-requirements/seo-review-2026-12-16.md`。搜索需求下降 98% 为需求方背景，验收以页面和入口为准。

## 评估与分工

保留当前顶层卡，一个 PR，规模小，风险中等。中英两版共用 SEO 模板、预渲染和 FAQ 数据链路，需一起评审和回滚。PR 负责人为本卡「开发中」承接人，负责实现、测试、更新本文及提交 PR。使用现有 `feature/wechat-clawbot-a68`，目标 `main`，评估基线 `origin/main` 的 `7fb629d`。回滚仅撤销本 PR。

当前中英页面以插件使用教程开篇，涵盖模型、绑定、不回复和账号安全，FAQ 还涉及费用与群聊。首页已有页脚链接和连接帮助，卡面所述主导航尚缺微信 AI 入口。排障内容可独立上线，首页与导航主推切换由原需求指定的 SEO-W6 统一负责，两卡可并行，无阻塞前驱。W9 负责核对切换结果，若 W6 尚未交付，分别记录页面验收与待核的入口验收。

## 范围与冲突面

- 修改 `src/shared/seo-content/wechat-clawbot.ts` 和 `src/shared/i18n/en/wechat-clawbot.ts`。复用 `src/client/pages/seo-page.tsx` 和 `src/shared/seo.ts`，沿用现有路由、页面类型和结构化数据生成方式。页面内同语言 `/wechat-ai` 总览链接及 `src/shared/llms-docs.ts` 中对应旧摘要随文案校准。
- `scripts/verify-seo.mjs` 锁定中文旧 H1 和英文绑定用时，改为检查两版排障内容，保留可收录性检查。复用现有 SEO、英文页面和指南深链测试。若 W6 同改校验脚本或测试文件，以 W6 先合入的 `main` 为基线，保留其入口断言，再应用 W9 页级断言。
- 首页、导航及主推文案归 W6。保留必要的 ClawBot 连接帮助。排除模型页、其他语种、连接器、登录流程、全站模板重构和索引策略改动。保护首页预渲染 TDK、自指 canonical、hreflang 和结构化数据。

## 验收

1. 直接访问 `/wechat-clawbot`、`/en/wechat-clawbot`，检查预渲染 HTML 和客户端页面。两版 title、描述、H1、首段、摘要、步骤和 FAQ 围绕三个问题，用户能判断手机微信是否有入口、缺失时怎么办、扫码失败如何处理。说明插件内扫码、同机展示二维码的处理和过期后重新获取，不承诺开通或绕过入口。移除无关教程和营销卖点。
2. 从两版入门指南点击原 `#no-reply` 链接，仍能定位到可见的简短帮助转引，通往现有同语言排障内容。正文不展开第四个专题。核对总览链接分别到 `/wechat-ai` 和 `/en/wechat-ai`，旧摘要与页面一致。
3. 两个原 URL 正常返回 200，保留在 sitemap，允许抓取，无 noindex 或跳转，canonical 自指，语言互链有效。可见 FAQ 和现有 FAQPage 同源一致。检查首页受保护字段无回归。
4. 联合核对 W6 交付后的中英首页和桌面、移动主导航，主推链接指向同语言微信 AI 总览，ClawBot 仅作排障帮助。不得以页脚已有链接代替主推验收。

## 验证记录

评估阶段已静态核对双语数据、`test/i18n-en.client.test.tsx`、`test/browser/public-pages.spec.ts` 的锚点契约及构建断言。本文仅存仓库根 `internal-docs/`，公开文档使用 `DOC_ARTICLES` 和 `EN_DOC_ARTICLES` 显式注册，本文不注册、不进入文档 bundle 或 `/api/docs`。

开发阶段运行上述相关用例及 `pnpm build`（postbuild 含预渲染与 SEO 校验），检查产物无本文标题或任务 ID。重活串行，先查负载和 MemAvailable，已有重活或可用内存低于 2 GiB 时等待并说明。PR 记录本地结果、入口联验状态和剩余限制。评估阶段未运行功能构建、外部服务模拟或生产验收，无微信投递或持久化变更。

## 开发交付记录（2026-12-16）

- 基线：`origin/main` `7fb629d555f1910e0ec93e124c4907ff1edf0fa6`；开工前本分支最新提交 `7518eace5d57e67ec490835935a4ef76a007ba66`。无阻塞前驱。
- 根因与改动：原页是通用插件教程，首屏、步骤和 FAQ 分散在模型、绑定、不回复、账号安全；按卡面收窄为入口检查、入口缺失、插件内扫码与二维码过期排障三个问题。删除无关教程和营销卖点，不承诺开通或绕过入口。
- 实际改动：
  - `src/shared/seo-content/wechat-clawbot.ts`、`src/shared/i18n/en/wechat-clawbot.ts`：重写中英标题、描述、H1、首段、直答、步骤、章节和 FAQ；两版增加入口/缺失/插件内扫码/扫码失败/`#no-reply` 短转引，关联同语言 `/wechat-ai` 总览。
  - `src/shared/llms-docs.ts`：同步 ClawBot 页旧摘要为入口检查、缺失入口处理、插件内扫码与二维码过期排查。
  - `scripts/verify-seo.mjs`：用两版排障 H1、章节、内容标记、同语言 `#no-reply` 帮助链接、同语言总览链接、自指 canonical 和可收录标记替换旧中文 H1/英文绑定用时断言。
  - `test/wechat-clawbot-troubleshooting.client.test.tsx`：新增双语页面内容、FAQ 与 FAQPage 同源、语言互链、同语言总览和 `llms.txt` 摘要回归；扩展 `test/i18n-en.client.test.tsx` 与 `test/browser/public-pages.spec.ts` 的 `#no-reply` 深链/客户端渲染断言。
- 共用链路：两版共用 `SeoPageView`、`src/shared/seo.ts` 的 TDK/canonical/hreflang/FAQPage/站点地图、`localizedPublicHref` 同语言链接、入门指南 `#no-reply` 深链和 `llms-docs`。首页、导航和主推文案未改动。
- 本地验证（均在最后一次代码改动后执行）：
  - `pnpm lint`：通过。
  - `pnpm typecheck`：通过。仓库未提交 `.dev.vars`/`env.d.ts`，先按本地初始化生成忽略文件 `node scripts/setup-local.mjs && pnpm cf-typegen` 后通过。
  - `pnpm exec vitest run --config vitest.client.config.ts test/wechat-clawbot-troubleshooting.client.test.tsx test/i18n-en.client.test.tsx`：2 个文件、24 个用例通过。
  - `pnpm exec vitest run test/seo.test.ts test/i18n-en-pages.test.ts`：2 个文件、41 个用例通过。
  - `pnpm build`：通过；预渲染 140 个公开页，postbuild 输出 `SEO checks passed: rendered pages, metadata, indexing boundaries and social image.`。产物 `dist/client/wechat-clawbot.html`、`dist/client/en/wechat-clawbot.html` 均为 200 静态页、自指 canonical、`zh-CN`/`en`/`x-default` hreflang、`index, follow, max-image-preview:large`，站点地图包含两 URL 且 lastmod 为 `2026-12-16`；可见 FAQ 与 FAQPage 同源；`#no-reply` 仅保留短转引，分别指向 `/docs/faq#no-reply`、`/en/docs/faq#no-reply` 与同语言连接排查锚点；产物未包含本文标题或任务 ID。
  - `pnpm exec playwright test --config test/browser/playwright.config.ts public-pages.spec.ts -g "renders ClawBot troubleshooting page after client mount|getting-started guide reaches step tutorials"`：4 个浏览器用例通过（两版客户端渲染与两版指南深链）。
- 入口联验状态（W6）：待核对。远端 `main` 仍为 `7fb629d555f1910e0ec93e124c4907ff1edf0fa6`，远端分支未见 SEO-W6 交付分支；构建产物中英首页主导航仍只有首页/价格/文档/如何使用（Home/Pricing/Docs/How it works），首屏主推链接仍指向 Grok Bot，没有指向 `/wechat-ai`、`/en/wechat-ai` 的主推入口；页脚已有微信 AI 链接。按卡面要求不把页脚存在当作主推验收，待 W6 合入后重跑中英首页及桌面/移动主导航联验。
- 剩余限制与验收边界：已做本地预渲染、SEO 校验、单元/客户端/浏览器测试（外部 API 使用既有 fake API），未做生产部署与生产 HTTP 验收；合并与部署由「部署与验收」负责。无微信投递或持久化变更。当前环境 Node `v22.18.0` 低于 `engines` 的 `>=22.19.0`（仅警告，相关检查均通过）。

## PR #99 返工记录（2026-12-16）

- 中英摘要由共用 SEO 模板渲染到 `.seopage-answer`。两处摘要源文案把待确认和扫码失败合并为重新取码条件，与连接页 `scanned` 状态和排障表冲突。摘要现在指引已扫码用户回手机微信确认，二维码过期或扫不出时回「微信连接」选中原链接重新取码再扫。
- `pnpm test:client test/wechat-clawbot-troubleshooting.client.test.tsx` 通过两版正常公开路由验证渲染摘要。修前新增的中英两例失败，原有五例通过。修后七例通过。Lint 和类型检查通过。
- W6 的 PR #98 在本次核对时仍开放，头提交 `d894ed3` 增加了两版首屏的微信 AI 链接，桌面和移动共用的 `NAV` 尚无此入口。待 W6 合入后，从 `/`、`/en` 联验首屏与两端主导航的同语言微信 AI 链接，并复验 ClawBot 排障入口和首页受保护的 SEO 字段。

## PR #99 二次返工记录（2026-12-16）

- 中英 FAQ 和步骤四的源文案把有效码扫不出与二维码过期归为同一操作，步骤四还把未完成绑定当成重扫条件。连接页在等待状态用 `rebind` 显示「重新生成二维码」/ Generate new QR code，在过期状态用 `bind` 显示「获取二维码」/ Get QR code。两版 FAQ、步骤四及同根因的排障表现在按实际状态指引。待确认先回手机微信，需重扫时沿用原链接。可见 FAQ 和 FAQPage 继续共用同一个数据源。
- `pnpm test:client test/wechat-clawbot-troubleshooting.client.test.tsx` 从两版公开路由读取 FAQ 与步骤四。修前新增两例失败、原有七例通过，修后九例通过。可见 FAQ 与 FAQPage 一致性也通过。
- 原 PR 分支的 `pnpm check` 通过 lint、类型检查、119 个服务端测试文件（2,692 例）、52 个客户端测试文件（583 例）、构建和 SEO 校验。
- 在含 W6 #98（合并提交 `f28f897`）的 `origin/main` 快照 `f06ad90` 上叠加本 PR 后复验。140 个公开页预渲染及 SEO 校验通过，三个相关客户端测试文件共 50 例通过。Chromium 中现有导航测试 15 例通过，两版 ClawBot 渲染、原指南 `#no-reply` 深链和 W6 首页首屏测试共八例通过。
- W6 导航联验仍阻塞。Chromium 实测 `/` 和 `/en` 的桌面主导航（1280px）及展开的移动抽屉（390px）均缺同语言微信 AI 总览链接（`/wechat-ai`、`/en/wechat-ai`）。首屏两版均能点击微信 AI 进入同语言总览。导航由 W6 补齐后复验，浏览器联验使用本地构建和既有模拟 API。
