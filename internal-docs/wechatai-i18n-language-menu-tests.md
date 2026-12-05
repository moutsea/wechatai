# Wechatai i18n 浏览器用例适配语言下拉（T7/T9/T10）

## 评审结论

当前卡 `b580f800-aeda-4c9d-a917-06ca8ae8a9cb` 可作为一个原子任务交付。三个语种的用例都在验证同一个页头语言控件，可以用同一个测试助手和同一套断言规则修复。主线改动可凭现有语言页独立验收，也可整 PR 回退。预计为小到中等规模，主要工作是迁移已有断言和在三个基线上复验。

- **风险低。** 提交面限测试与本需求记录。主要风险是过宽的定位器误选桌面或移动端菜单，或让闭合菜单中的链接缺失误通过 404 测试。用可见范围内的唯一触发器、精确可访问名和真实导航结果验收。
- **PR 负责人为 `codex-review`。** 开发阶段在本卡分支完成改动和验收。最终 HEAD 经独立评审通过后，由「评审通过」阶段的 `codex-review` 创建或复用本卡唯一的 OPEN PR，base 为 `main`。交付止于 OPEN PR，禁止合并、自动合并和部署，后续自动流转同样受此限制。

## 基线与依赖

- 沿用 `feature/wechatai-i18n-t7-t9-yvs`。评审时工作区 HEAD 与本地 `origin/main` 都是 `9ef0eca662beee9312375acd3bd1153ab0af878c`。本地 `main` 落后于该引用，开发和开 PR 前重新核实远端 `main`，在 PR 记录实际 base/head 完整 SHA。
- 下拉交互所需的 #33 已在主线（`3fc8796335aeed0f930927383e16de0957e6b884`）。T7 #22 和后续修正 #26 也已进入该主线。主线开发无阻塞前驱，使用现有 `ja` 五页以及 `zh-CN`、`en`、`ko` 已发布页面验收共用改动。 [#33](https://github.com/moutsea/wechatai/pull/33) · [T7 #22](https://github.com/moutsea/wechatai/pull/22) · [T7 #26](https://github.com/moutsea/wechatai/pull/26)
- T9 西语与 T10 葡语的五页及专属用例仍在各自 PR。复现分别使用 T9 `37c73142a556e0628997ef52fc6cff0fe705b945`、T10 `1d15f858686e34f22630bff070d7b649a25e1d1b`，各用隔离的本地目录，分别保留改动前后的结果。以同一共用助手临时迁移分支独有的菜单断言，记录可供原卡复用的用例位置和具体改法。两个语种的产品改动和分支专属测试继续由原 PR 持有。 [T9 #29](https://github.com/moutsea/wechatai/pull/29) · [T10 #30](https://github.com/moutsea/wechatai/pull/30)
- **共享文件冲突。** T9 与 T10 都改了 `test/browser/public-pages.spec.ts`、`test/i18n-en.client.test.tsx` 和 `test/i18n-ja.client.test.tsx`。其中浏览器公共页规格是本卡预期修改面，其余两个文件按复现结果核对菜单断言。共享测试的合并基线顺序按本卡 → T9 → T10 编排，后续卡从已吸收前一张的 `main` 更新，保留各自断言和语言覆盖。实际合并须另行授权。`src/client/language-switcher.tsx`、`src/client/site-header.tsx` 由原语言 PR 处理，本卡只读取其交互约定。
- 提 PR 阶段现有的同仓单 PR 限制可能与上述顺序冲突。开发与本地复验可先完成。若提 PR 时 #29 或 #30 仍占用提交通道，按现有流程记录具体阻塞并请用户协调提 PR 顺序。

## 范围

- 在 `test/browser/` 提取共用菜单操作，优先从 `public-pages.spec.ts` 与 `i18n.spec.ts` 的现有流程归并。`openLanguageMenu` 在可见桌面页头或已展开的移动导航内，用精确可访问名定位按钮，确认菜单展开后提供菜单范围。通过菜单内精确命名的 `menuitem` 找到选项，复用该定位器检查 `href` 后点击。键盘焦点用例继续实际发送按键并显式断言焦点。
- 在主线迁移相关用例，按实际失败涉及的菜单断言更新组件测试。在 T9 和 T10 的本地复验中，显式覆盖 `Idioma：Español`、`Idioma：Português` 两个触发器，以及葡语菜单内的 `Inglês` 选项。按钮的可访问名、菜单名和选项名分别验证。
- **范围外。** 菜单产品交互、生产代码、翻译、页脚与账户菜单业务、路由、SEO 实现、依赖和发布配置。语言分支独有的非菜单故障写入 PR 并交回原卡。页脚首页链接和短触屏抽屉注册跳转属于已知复核项。

## 验收

1. 开发先复现。对主线与两个语言基线分别执行相关 Playwright 与 Vitest 组件用例，保存每个环境的 SHA、命令、结果和首个失败断言。T9 值守记录为 251 通过、7 失败（5 个触发器可访问名、2 个展开时机）。T10 值守记录为 254 通过、27 失败，按首个失败断言预分为 5 个可访问名、11 个展开时机、0 个已确认的焦点问题、11 个其余（5 个页脚、6 个短触屏抽屉）。先修阻塞后重跑，以便发现同一用例被掩盖的后续断言。按浏览器输出核对这些历史数字，保留与这次复现的差异。公开 CI 页只确认运行失败，逐例分类来自原卡值守记录。 [T9 CI](https://github.com/moutsea/wechatai/actions/runs/45012195397) · [T10 CI](https://github.com/moutsea/wechatai/actions/runs/45013841895)
2. 用例先打开菜单，再验证实际选项。保留原有 `href`、`hreflang`、候选数量、当前项及现有 SEO 断言。真实点击后验证目标 URL、页面文案和 `<html lang>`，保留原有定价查询参数、定位片段和估算器状态断言。移动端先展开导航抽屉，再展开语言菜单。未登记语言的 404 要断言没有语言触发按钮，避免只检查闭合时本就不存在的链接。保留 Enter、Space、方向键、Esc 和焦点恢复覆盖。禁止删除、跳过或弱化已有用例。
3. 主线有现成的 `pnpm test:client` 和 `pnpm test:browser`，浏览器规格位于 `test/browser/`，`public-pages.spec.ts` 使用本地构建的 `dist/client`。先跑相关文件，改完主线串行执行 `pnpm check` 和 `pnpm test:browser`。记录通过、失败和跳过数，并列出每个尚失败的用例、失败断言、判断依据和归属卡。`pnpm check` 覆盖 lint、类型检查、Vitest 与构建，浏览器结果单列。按 `package.json` 使用 Node `>=22.19.0`、pnpm `10.15.0`，依照 CI 的 Chromium 安装和本地准备步骤。全量测试、构建及不同基线的复验串行执行。开跑前检查 load、`MemAvailable` 和已有重活，有重活或可用内存低于 2 GiB 时等待并说明。
4. PR 正文记录实际 base/head SHA、T10 27 例的分类及复现情况、助手名称、实际迁移的用例数、`pnpm check` 和浏览器结果。T9/T10 专属用例要注明复验 SHA 和剩余失败归属，方便原卡保留对页面内容、页脚和触摸交互的检查。
5. 本文件留在仓库根 `internal-docs/`。文档中心使用 `src/shared/docs.ts` 等显式登记，静态源目录为 `public/`。构建后检查 `dist/client`、Worker 产物和公开文档索引没有本文文件名或标题，并用本地预览确认文档路径及 `/api/docs` 不返回本文。

本轮完成仓库与 CI 记录核对。工作区当前缺少 `node_modules`，系统 Node 为 `22.18.0`，低于仓库要求。浏览器与组件复现、全量检查及 PR 属于开发和提 PR 阶段的交付。

## 开发结果

- 分支 `feature/wechatai-i18n-t7-t9-yvs`，实际 base `b36ca2cba3e4cfbc04f99fa0e466423bda54e936`（开发起点 `9ef0eca662beee9312375acd3bd1153ab0af878c`），测试与助手提交 `266ae53be1c9824e0358bfe903a3606f019a5b01`，本记录提交紧随其后（PR head 取分支最新提交）。使用 Node `22.19.0`、pnpm `10.15.0`，先执行 `pnpm setup:local`。
- 共用助手 `test/browser/language-menu.ts`：`languageSwitcher`（可见范围）、`languageTriggerName` / `languageNavigationName`、`openLanguageMenu`、`selectLanguage`。迁移 `public-pages.spec.ts`、`i18n.spec.ts`、`i18n-t4.spec.ts` 共 10 个用例体、12 处 `openLanguageMenu`；404 改为断言语言触发器本身不存在。
- 复现：T9 `37c73142a556e0628997ef52fc6cff0fe705b945` 全量浏览器 251 通过、7 失败（5 个 `语言：Español` 触发器名 + 2 个直接查找闭合菜单链接）；T10 `1d15f858686e34f22630bff070d7b649a25e1d1b` 254 通过、27 失败（5 个 `语言：Português` 触发器名、11 个菜单未展开、11 个其余：5 页脚 + 6 短触屏抽屉）。与值守记录一致。
- 隔离目录临时迁移后：T9 公共页 232/232 通过；T10 公共页 239 通过、16 失败。16 个剩余失败为 5 个页脚首页链接、6 个短触屏抽屉、5 个平板页头 `Inglês` 菜单项视口比例 0.9756（产品布局，展开时机已修复），均交回 T9/T10 原卡。
- 主线 rebase 后：`pnpm check` 通过（lint、`tsc --noEmit`、Workers Vitest 104 文件/2302、客户端 Vitest 36 文件/410、构建与 SEO）；`pnpm test:browser` 247 通过、0 失败、0 跳过。
- 文档隔离：`dist/client`、Worker 产物、`public/`、`src/` 无本文文件名或标题；最终构建的本地 Worker 对 `/internal-docs/wechatai-i18n-language-menu-tests.md` 与 `/docs/wechatai-i18n-language-menu-tests` 返回 404；匿名 `/api/docs` 在本地返回 500 `internal_error`（不返回本文，与既有记录中的 401 不同，属本地环境差异）。

## T9/T10 迁移指引

共用助手随本卡进入 `main` 后，原语言 PR rebase 即可复用；不需要改动产品代码。

- **T9 #29（`37c73142`）`test/browser/public-pages.spec.ts`**
  - 删除本地 `languageTriggerName`，改从 `./language-menu` 引入 `languageSwitcher`、`openLanguageMenu`、`selectLanguage`。
  - `for (const group of localePageGroups)` 内的 `serves … published alternatives`：用 `openLanguageMenu(page, expected.htmlLang, expected.label)` 替换可见 `.site-language` 触发按钮点击；候选数、`aria-current`、各项 `href`/`hreflang` 全部限定在返回的 `menu` 上。该处直接覆盖 `Idioma：Español`。
  - `preserves pricing state when switching to Spanish…`：`openLanguageMenu(page, "zh-CN", "中文")` 后 `selectLanguage(menu, { name: "Español", href: \`/es/pricing${suffix}\`, hreflang: "es" })`；产品已保留 query/hash，断言不变。
  - 日文落地页切英文块：同一助手打开日文菜单，保留新增的 `Español` 选项断言，再 `selectLanguage` 点 `English`。
  - 404 用例保留页头语言链接断言 `await expect(page.locator(".site-header a[hreflang]")).toHaveCount(0)`，并新增 `await expect(languageSwitcher(page)).toHaveCount(0)`，同时检查页头残留链接和可见语言控件。
  - 组件测试已通过 `mountSwitcher(...).open()` 操作，无需改动。
- **T10 #30（`1d15f858`）`test/browser/public-pages.spec.ts`**
  - 通用语种循环同上，使用 `openLanguageMenu(page, "pt-BR", "Português")`，保留 `portugueseLanguageNames` 映射。
  - 葡语移动端（含移动估算器）先点 `Abrir menu`，用 `const mobile = page.locator(".site-mobile-menu.is-open:visible")` 定位已展开且可见的抽屉，再调用 `openLanguageMenu(mobile, "pt-BR", "Português")`。公共页在返回的菜单内断言 `role="menuitem"` 数量为 `targets.length + 1`，显式覆盖 `Inglês`，并保留 `:lang(pt-BR)`。
  - 平板页头 5 例：`Inglês` 在菜单内，先打开菜单再检查；展开问题修复后暴露产品布局问题 `toBeInViewport({ ratio: 1 })` 实测 0.9756，应留在 T10 处理。
  - 4 个片段用例、年度方案、移动端估算器：打开葡语菜单后 `selectLanguage(..., { name: "Inglês", href: "/en…" + suffix })`，保留 URL、片段和状态断言。
  - 5 个页脚首页链接 + 6 个短触屏抽屉失败与本卡无关，留在 T10。

### 独立复验：T10 剩余失败与组件用例

在 `1d15f858686e34f22630bff070d7b649a25e1d1b` 的隔离目录迁移菜单断言后，原 27 个失败用例复验为 **11 通过、16 失败、0 跳过**。下表列的是每组所有路径的首个失败断言，均交回 T10 #30；本卡不改写原分支的产品或专属用例。

| 用例组（例数） | 路由 | 首个失败断言与实际结果 |
| --- | --- | --- |
| 平板页头（5） | `/pt`、`/pt/pricing`、`/pt/wechat-ai`、`/pt/wechat-bot`、`/pt/wechat-deepseek` | 打开 `Idioma` 菜单后 `expect(english).toBeInViewport({ ratio: 1 })`；`Inglês` 已找到，但五页均只显示约 `0.9756`。保留完整视口断言。 |
| 应用接管后的页脚（5） | `/pt`、`/pt/pricing`、`/pt/wechat-ai`、`/pt/wechat-bot`、`/pt/wechat-deepseek` | `getByRole("link", { name: "Página inicial do Wechatai" })` 找不到链接，`toHaveAttribute("href", "/pt")` 失败。五页的 `.landing-footer` 实际均有可访问名 `Wechatai AI IN WECHAT Início`、`href="/pt"` 的链接；T10 可用该名称定位并保留原 `href` 断言。 |
| 360×540 触屏抽屉（6） | `/pt`、`/pt/pricing`、`/pt/wechat-ai`、`/pt/wechat-bot`、`/pt/wechat-deepseek`、`/en` | 抽屉内注册链接实际为葡语 `Comece grátis`、英语 `Get started`（均为 `/register`）。滑动后完整视口断言已通过；在当前坐标触摸后，`` expect(page).toHaveURL(`${origin}/register`) `` 失败，六例均停在来源路由。不是链接找不到；保留滑动、原位触摸和实际跳转断言，不用会自动滚动的定位器代替。 |

独立组件复验在各原始 SHA 隔离目录运行，组件测试未改：

| 基线 | 命令 | 结果 |
| --- | --- | --- |
| T9 `37c73142a556e0628997ef52fc6cff0fe705b945` | `pnpm test:client test/i18n-es.client.test.tsx test/i18n-en.client.test.tsx test/i18n-ja.client.test.tsx test/i18n.client.test.tsx` | 4 文件，48 通过、0 失败、0 跳过 |
| T10 `1d15f858686e34f22630bff070d7b649a25e1d1b` | `pnpm test:client test/i18n-pt.client.test.tsx test/i18n-en.client.test.tsx test/i18n-ja.client.test.tsx test/i18n.client.test.tsx` | 4 文件，55 通过、0 失败、0 跳过 |

### 返工验证

- 浏览器对照（原评审 HEAD `501b4f8922a2d9175a89c7ef26dd7c11dd7aa0fe`）：保持目标 URL 和文档语言正确，分别注入错语入门文档、机器人页、比较页标题，或让中文定价页按钮继续以 `Language: English` 命名。旧版四例全部漏检；返工后分别在三个目标一级标题和 `语言：中文` 按钮定位处失败。不注入错误时，同四例全部通过。
- Node `22.19.0` / pnpm `10.15.0`：串行运行 `pnpm check` 和 `pnpm test:browser`，均退出 0。前者 lint、类型检查、Workers Vitest 2,302 例、客户端 Vitest 410 例、构建和 SEO 均通过；后者 247 通过、0 失败、0 跳过。
- 最终构建中文件名和标题均未进入客户端、Worker 或公开文档索引。本地预览 `/docs` 为 200，`/docs/wechatai-i18n-language-menu-tests` 和 `/internal-docs/wechatai-i18n-language-menu-tests.md` 均为 404，匿名 `/api/docs` 为 401；四个响应都不含本文。

### 同步 main 后的二次返工

- 基线 `44c372794843fde07b6d2b81ead898986669bca3` 已发布葡语五页。在该构建上运行旧 HEAD `c95eda3` 的 `serves /pt… with pt-BR metadata and published alternatives`，五例都在查找“中文”时失败。葡语菜单按当前页语言展示 `Chinês`、`Inglês` 等名称。桌面和 390px 移动抽屉共用基线的葡语名称映射，打开菜单后按完整名称逐项核对 `href` 和 `hreflang`。
- 在同一份构建上，将日英机器人页的 `seo-landing` 脚本在临时测试副本中延迟 600 毫秒。旧用例在日文页点击后 `aria-expanded` 持续为 `false`，5 秒超时。迁移到共用菜单助手时保留两次 `appMounted`：先监听目标页面的 `get-session`，再发起日文导航或点击英语选项，接管完成后操作各自菜单。完整日英用例在相同延迟下通过，五个葡语用例也全部通过。

### 中转西、葡转英的目标页与中文定价页接管

- 在 `9403084` 的同一份构建上，把切换后的目标页设为 `lang="zh-CN"` 并替换为中文一级标题。旧用例只检查 URL、定价状态或片段，中转西 2 例和葡转英 6 例都误通过。修后通过菜单助手核对完整 `href` 和 `hreflang`，点击后核对文档语言和该页可见的一级标题。相同注入下，8 例均在文档语言断言失败。保留正确文档语言、只替换标题时，8 例均在标题断言失败。正常页面 8/8 通过，包含年度方案、片段定位及移动端估算器。
- 韩语首页用例重新导航到中文 `/pricing` 时，预渲染按钮在应用接管之前就能被点击。把该页的 `seo-landing` 脚本延迟 600 毫秒，旧用例的点击早于该页 `get-session` 请求 588 毫秒，菜单保持闭合直到断言超时。修后在导航前监听目标 URL 的 `appMounted`，待请求出现再展开菜单。在同一延迟下，点击晚于请求 67 毫秒，切换韩语定价页和日英机器人页对照均通过。
- 在 `f3727ee` 的构建上，只把客户端译文中的目标页 H1 换成中文。旧用例读到了正确的预渲染标题，中转西 2 例和葡转英 6 例都通过，随后八页都显示中文 H1。四个测试体现在点击菜单项前用 `appMounted` 监听完整目标 URL，待客户端接管再检查语言、标题和原有页面状态。同一构建和错语注入下，八例均在目标 H1 断言处失败。

### 韩语菜单选项的可访问名

在 `95505f3` 的本地构建副本中，仅将日语选项 `일본어` 错标为 `English`。五个韩语页面的旧用例均按 `hreflang` 找到正确链接而误通过。修后在展开的菜单内按精确名称定位每个目标项，中文、日语分别取 `중국어`、`일본어`，其余取目标语言标签，再核对 `href` 和 `hreflang`。同一错标下五例均检出两个同名的 `English`，正常构建五例均通过。
