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
