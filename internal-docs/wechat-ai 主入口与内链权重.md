# wechat-ai 主入口与内链权重

2026-12-16 需求评估 · Kandev `e977b362-2db5-43bb-a4e9-ee5032a53929`

依据原卡转交的 SEO 需求和本地 `origin/main` `7fb629d`。卡片引用的 `docs/dev-requirements/seo-review-2026-12-16.md` 在该版本缺失。线上导航和 sitemap 数量来自卡片快照，本次仅核对源码与合入记录。

## 交付与边界

单卡单 PR，规模小，风险低。目标是让中英文读者从首页和相关正文直达同语言的微信 AI 主页面。首屏与正文链接共用一份目标清单，可一次评审，整份 PR 回退即可恢复原入口。PR 负责人为本卡开发执行人，负责实现、测试、更新清单及跟进评审。沿用 `feature/wechat-ai-49c`，以 `main` 为基线并向 `main` 提 PR，无待完成前驱。

`src/client/site-header.tsx` 当前无此导航项，`src/client/public-pages.tsx` 的双语首屏专题入口仅指向 Grok Bot，`site-footer.tsx` 已有微信 AI 链接。优先在现有首屏链接处用 `localizedHref` 增加微信 AI 主推入口，保留 Grok Bot、原有行动按钮及页脚。主要风险是小屏换行和英文链接误回中文。SEO 正文复用 `seo-page.tsx` 的 `localizedPublicHref`，指南按现有语言写法处理。

文件冲突以已合入的 SEO-W3 同词合并 #93 为先，保留主页面章节与旧地址跳转。指南以 #94 为准，对比页与语言回归以 #96、#97 为准。可能重叠的文件为 `public-pages.tsx`、`src/client/pages/guide-content.ts`、`src/shared/i18n/en/data/guide-content-en.ts`、`src/shared/{seo-content,i18n/en}/wechat-deepseek.ts` 及公共页测试。仅补必要内链，不扩写英文泛词内容，不新增页面或改路由、重定向、索引策略、其他语言及 SEO 生成逻辑。合并与部署由发布方另行处理。

## 站内内链清单（评估基线）

每行分别对应中文 `/wechat-ai` 和英文 `/en/wechat-ai`，章节后缀附在各自路径上。开发交付时逐项回填实际锚文本、最终 href 和点击结果，补记其他实际改动的来源。

| 中文来源 | 英文来源 | 位置与动作 | 目标后缀 |
| --- | --- | --- | --- |
| `/` | `/en` | 首屏新增「微信 AI 接入指南」和「WeChat AI setup guide」 | 无 |
| `/wechat-deepseek` | `/en/wechat-deepseek` | 模型接入正文补微信 AI 总览链接 | 无 |
| `/docs/getting-started` | `/en/docs/getting-started` | 入门正文补微信 AI 接入方式链接 | 无 |
| `/wechat-gpt` | `/en/wechat-gpt` | 复核已有微信 AI 选型正文链接 | `#options` |
| `/wechat-ai-ban-risk` | `/en/wechat-ai-ban-risk` | 复核已有接入方案正文链接及隐私说明 | `#options`、`#privacy` |
| `/compare/wechatai-vs-wechat-official-ai` | `/en/compare/wechatai-vs-wechat-official-ai` | 复核已有微信 AI 方案对比正文链接 | `#options` |

## 验收

1. 桌面和手机从两版首页进入，首屏主推链接可见、可点击，预渲染 HTML 含真实 href。两版分别直达对应主页面，原入口可用，无遮挡或横向溢出。
2. 按清单从正文点击，四类来源中英均覆盖。锚文本自然表达微信 AI 意图，已有有效正文链接复用，页脚和相关推荐单独检查。目标返回 200、语言正确、片段存在，无旧合并路径或跨语言跳转。
3. 两版 `wechat-ai.ts` 已含 `answer` 和 `faq`。核查实际首段直接回答微信 AI 是什么，FAQ 可读且与 `src/shared/seo.ts` 输出的 FAQPage 一致。对照基线检查首页预渲染 TDK、自指 canonical、hreflang、结构化数据保持一致。排名变化不作交付门槛。
4. 随功能补针对性客户端和预渲染回归，执行相关用例与构建 SEO 校验。重活前检查 load、MemAvailable 和已有重活，已有重活或可用内存低于 2 GiB 时等待并说明，构建与全量测试串行。确认公开文档 bundle 和 `/api/docs` 无本文文件名、卡号或正文，本文仅存根目录 `internal-docs/`。
5. PR 分列本地渲染与点击结果、外部模拟和生产待验项。本次评估未执行构建或线上验证，无微信投递链路。发布后由发布方抽查线上双语首屏与正文落点。

## 内链回填（2026-12-16）

| 中文来源 | 英文来源 | 实际位置 | 中文锚文本与最终 href | 英文锚文本与最终 href | 本地点击结果 |
| --- | --- | --- | --- | --- | --- |
| `/` | `/en` | 首屏 `.hero-link` 新增微信 AI 入口，保留 Grok Bot | 「微信 AI 接入指南」→ `/wechat-ai` | "WeChat AI setup guide" → `/en/wechat-ai` | 中英桌面 1280×720 与手机 390×844 点击直达对应主页面；链接首屏可见、可点击、无重叠或横向溢出；Grok Bot 原入口仍可点击 |
| `/wechat-deepseek` | `/en/wechat-deepseek` | `#start-here` 正文补总览链接 | 「微信 AI 接入指南」→ `/wechat-ai` | "WeChat AI setup guide" → `/en/wechat-ai` | 中英点击后跳转对应主页面，重载返回 200、`lang` 正确、h1 正确 |
| `/docs/getting-started` | `/en/docs/getting-started` | `#next`「按问题继续 / Go by question」补接入方式链接 | 「微信 AI 接入指南」→ `/wechat-ai` | "WeChat AI setup guide" → `/en/wechat-ai` | 中英点击后跳转对应主页面，重载返回 200、`lang` 正确、h1 正确 |
| `/wechat-gpt` | `/en/wechat-gpt` | 复核正文已有链接，复用未改 | 「微信 AI 的几种接入方案」→ `/wechat-ai#options` | "WeChat AI connection options" → `/en/wechat-ai#options` | 中英点击落到对应 `#options`，重载 200、`lang` 正确、标题「四种接入方式与选择依据 / Four access approaches and how to choose」存在 |
| `/wechat-ai-ban-risk` | `/en/wechat-ai-ban-risk` | 复核正文已有接入方案与隐私说明链接，复用未改 | 「微信 AI 的几种接入方案对比」→ `/wechat-ai#options`；「隐私说明」→ `/wechat-ai#privacy` | "WeChat AI options compared" → `/en/wechat-ai#options`；"privacy note" → `/en/wechat-ai#privacy` | 中英两处点击分别落到 `#options` / `#privacy`，重载 200、`lang` 正确、对应标题存在 |
| `/compare/wechatai-vs-wechat-official-ai` | `/en/compare/wechatai-vs-wechat-official-ai` | 复核正文已有方案对比链接，复用未改 | 「微信 AI 的几种接入方案」→ `/wechat-ai#options` | "WeChat AI options compared" → `/en/wechat-ai#options` | 中英点击落到对应 `#options`，重载 200、`lang` 正确、对应标题存在 |

其他入口单独核对，未计入正文清单或重复新增：

- 页脚：`/` 与 `/en` 的 `.landing-footer` 已有「微信 AI 助手 / WeChat AI assistant」→ `/wechat-ai` / `/en/wechat-ai`；浏览器单独点击落到对应主页面。
- 相关推荐：`/compare/wechatai-vs-wechat-official-ai` 与英文版 `.seopage-related` 已有「微信 AI：把你的大模型接进微信 / WeChat AI: connect your model to WeChat」→ `/wechat-ai` / `/en/wechat-ai`；浏览器单独点击落到对应主页面。

## 实施记录（2026-12-16）

- 基线与分支：`origin/main` `7fb629d555f1910e0ec93e124c4907ff1edf0fa6`（含 #93、#94、#96、#97），沿用 `feature/wechat-ai-49c`；未合并、未部署，PR 提向 `main`。
- 代码改动：`public-pages.tsx` 首屏复用 `.hero-link` 增加双语微信 AI 入口并用 flex 换行承接原 Grok Bot；DeepSeek 中英模型页与 getting-started 中英指南正文补同语种总览链接；`verify-seo.mjs` 增加首屏、正文链接及 FAQ/JSON-LD 预渲染断言；补充客户端、Worker 文档隔离与 Playwright 桌面/手机点击回归。没有新增页面、路由、重定向、索引策略或语言；未改 `wechat-ai.ts`、GPT、封禁风险、对比页、页头、页脚及其他语言。
- 首段、FAQ 与 JSON-LD：两版 `wechat-ai.ts` 原有 `answer` 与 `faq` 已满足要求，未改文案。渲染核对 `.seopage-hero .seopage-answer` 直接定义微信 AI；中文与英文各 10 条可见 FAQ 与 `src/shared/seo.ts` 输出的 FAQPage `mainEntity` 逐项一致（问题、答案与顺序）。
- 首页保护项：改动前后对 `/`、`/en`、`/wechat-ai`、`/en/wechat-ai`、两版 DeepSeek 与两版 getting-started 的 `title`、`description`、自指 `canonical`、`htmlLang`、`ogLocale`、`alternates`（hreflang）与结构化数据做 JSON 快照比对，`diff` 为空；首页 TDK、canonical、hreflang、JSON-LD 与基线一致。
- 本地验证（最终改动后）：`pnpm build` 退出 0，预渲染 140 页并通过 `verify-seo.mjs`；相关 Worker Vitest 5 文件 76 项通过；`pnpm test:client` 52 文件 596 项通过；`pnpm test:browser test/browser/public-pages.spec.ts` 352 项全部通过（3.4m），其中包含新增与更新的桌面/手机首屏点击、正文 12 条中英链接、页脚与相关推荐点击；`pnpm lint` 退出 0。`pnpm typecheck` 在本地生成忽略文件 `env.d.ts` 后仅剩两项与本卡无关的既有错误（`test/auth-email.test.ts`、`test/referrals.test.ts` 的 `BETTER_AUTH_SECRET` 类型缺失），改动文件无类型错误。
- 隔离核对：公开构建产物 `dist/client` 与 `dist/wechatai` 中检索本文件名、任务 ID、卡号与本文正文片段均无命中；Worker 回归确认 `/llms.txt`、`/llms-full.txt`、`/api/docs`（401）与 `/developers/plugins.md` 不含本记录标识或正文；本文仅位于根目录 `internal-docs/`。
- 外部模拟：本次无外部服务调用，无微信投递链路；浏览器回归使用本地构建产物与仓库现有假 API/路由桩完成。
- 生产待验（未执行，发布方负责）：线上 `/`、`/en` 首屏与 DeepSeek、getting-started、GPT、封禁风险、官方内置对比页中英正文点击落点返回 200、语言与片段正确；线上首页 TDK、自指 canonical、hreflang、FAQPage JSON-LD 与基线一致；旧合并路径仍跳转到规范页且 sitemap 无旧地址；线上公开 bundle 与 `/api/docs` 仍无本文文件名、卡号或正文。
