# /en/wechat-gpt Meta Description 改写

## 背景
GSC 近 28 天（2026-11-10 ~ 12-07）：`/en/wechat-gpt` 108 曝光、1 点击、CTR 0.93%、均排 7.3。可见查询词 `wechatgpt`（24 曝光、0 点击、均排 6.3）、`wechat gpt`（21 曝光、1 点击、均排 5.9）。

现状问题：英文 description 首句是「Use GPT in WeChat by deploying an open-source project such as CowAgent...」，与页面 Title「Connect GPT to WeChat **Without Deploying** an Open-Source Project」自相矛盾，可能是低 CTR 的原因之一。中文页 CTR 13.1%，本卡不动。

## 范围（只做这一件事）
- 改 `src/shared/i18n/en/wechat-gpt.ts` 里 `content.description` 一个字段。
- `og:description` / `twitter:description` / JSON-LD `description` 复用同一字段（见 `src/shared/seo.ts` 的 `translatedPageSeo` 与 `seoLandingPage`），改这一处即可同步生效，不需要额外改动。

## 不做范围
- 不改 Title（`content.title` / sitemap 标题拼接）、H1、canonical、路径、hreflang。
- 不改中文页 `src/shared/seo-content/wechat-gpt.ts` 及其 description（中文 CTR 13.1%，无需求）。
- 不改其他语言（ja/ko/pt/es）的 wechat-gpt 翻译。
- 不改正文 `lede`/`answer`/`sections`/`faq`，除非为拆分共用源字段，但本页 description 已是独立字段，不需要拆。
- 不新增全站 description 长度校验机制、不改 `seo.ts` 的渲染逻辑。

## 改写要求（来自需求方）
1. 首句靠前体现 Wechatai / no deployment / "GPT in WeChat"（或 "ChatGPT-compatible API in WeChat"）。
2. 说明自备 API Key、经 ClawBot 扫码绑定。
3. CowAgent / chatgpt-on-wechat 只能作次要对比，不得出现在首句。
4. 约 150–160 拉丁字符，完整句子，不以省略号收尾；不为这一页放宽全站描述截断上限；不得宣称可用 ChatGPT 订阅额度。

## 验收标准
- `curl` 未登录访问 `/en/wechat-gpt`，响应 HTML 的 `<meta name="description">` 首句体现「免部署」「Wechatai」路径，不再以「deploying an open-source project」开头。
- Title、H1、canonical 与改前逐字一致（diff 应只命中 description 一行及其 og/twitter/JSON-LD 的派生渲染，不改源码结构）。
- `og:description`、`twitter:description`、JSON-LD `description` 与新 meta description 一致（因共用同一字段，自动满足，验收时抽查确认未被拦截/覆盖）。
- 新文案长度落在约 150–160 拉丁字符，为完整句子，不以省略号收尾。
- 不宣称可用 ChatGPT 订阅额度。
- 现有测试全绿：至少跑 `test/i18n-en-pages.test.ts`、`test/i18n-en.client.test.tsx`、`test/seo.test.ts`（均不对该字符串做字面断言，但对长度/字段存在性有要求，需确认改写后仍过）。
- 回归检查：确认没有其它测试硬编码旧描述文本（已检查 `test/`、`src/` 全仓，无命中）。

## 卡面附加约束
- 品牌口径「微伴 Wechatai」：自带 API Key 的微信 AI 接入与插件平台，不卖模型 token。不编造官方身份、封号承诺或省钱比例。不与 codebyai.net、aiinide.com、codeilab.com、kimiseek.app 串文案。
- 关键文案须 SSR 可见。meta 由 `renderSeoHead` 服务端输出，满足该要求，验收时用 curl 确认。
- 不在仓库、日志或 PR 中写入看板 API key、METRICS_API_TOKEN、D1 等密钥。
- 不改看板自动开工脚本或工作流配置。
- 上线后的 CTR 跟踪：合并部署由负责人决定，之后用 GSC 跟踪该页 1–2 周 CTR（重点看 `wechatgpt`、`wechat gpt`）。这属于生产验收，不在本 PR 内完成。

## 候选文案（实现时可再调，需满足上面全部要求）
`Use GPT in WeChat with Wechatai and no deployment: add your own API key, scan the ClawBot QR code, and start chatting. Also compares self-hosting CowAgent.`（155 字符）

## 风险级别
低。单文件单字段文案改动，无数据流、无微信投递、无状态迁移、无共用字段跨页影响（中文页 description 字段独立，未共用）。

## 依赖
无前置任务，不阻塞其他卡。

## 文件冲突面
仅涉及 `src/shared/i18n/en/wechat-gpt.ts`。仓内无其他已知进行中任务改动此文件，无需约定基线合并顺序。

## 分支策略
- Base：`main`
- 工作分支：当前卡分支 `feature/wechatai-gpt-desc-ti-x51`（已存在，直接复用，不新开）。
- 实施前先 `git fetch origin`，把分支 rebase 到最新 `origin/main`。卡面来源基线是 034a7b06，本地当前是 b205d3b。
- 拆成小 commit，每个单独 review：① 需求文档；② 英文 description 改写及对应测试断言。
- 只开一个 PR，对应本卡。不合并、不部署，因为合入 main 可能触发自动部署。PR 走正常评审流程。

## PR 负责人
当前卡执行者（本卡开发阶段的受理人）。

## 原子性判定
本卡范围单一（一个文件、一个字段、一个语言），可一次审清、可独立回滚（revert 一行字符串即可），判定为原子任务，不拆分、不建子卡。
