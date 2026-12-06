# 微信机器人指南的站内入链

当前卡 `464a56eb-97ce-4ef6-b211-df5969654c9d`（P1-1）。读者在比较微信 AI 方案、查看首页问答或了解账号风险时，应能直接打开中文指南 `/wechat-bot`，辨别个人号协议机器人、企业微信自建应用与微信 ClawBot 三条路线。

## 现状与范围

2026-12-06 只读请求生产站的三个入口、目标页及 sitemap，均返回 HTTP 200。按返回 HTML 中实际的 `<a href>` 和所在章节核对如下。

| 中文入口 | 当前用户能看到什么 | 本卡交付 |
| --- | --- | --- |
| `/wechat-ai-options` | 「相关阅读」已有「微信机器人怎么弄：先选对路线」。四类方案表和后面的选型建议均无正文入口。 | 在 `#four` 表后的解读和 `#choose` 按需选型段，各用一句贴合上下文的短文案链接到指南。前者区分产品方案与接入路线，后者帮助读者按个人或企业场景选择。同段只链一次，沿用现有相关阅读。 |
| `/` 的 FAQ | 展开配置与入门问答可跳转到教程，首页没有指向指南的锚点。 | 在中文 `LANDING_FAQ` 增加一条「微信机器人怎么选接入路线？」问答，用现有 `guide` 字段放一个指南链接。原有入门问答继续承接配置教程。 |
| `/wechat-ai-ban-risk` | 「相关阅读」已有「微信机器人怎么弄」，目的地址正确。 | 复用此入口，纳入点击回归。 |

目标页 H1 为「微信机器人怎么弄：先选对路线」，生产 `/sitemap.xml` 中其规范 URL 出现一次。PR #11 已将两篇文章的相关阅读纳入主线（合并提交 `1e3b4a1`）。原卡的「无入链」已不符合当前页面，剩余原因是选型正文和中文首页 FAQ 的内容数据缺少对应链接。原卡记录的 30 天 20 PV 仅作背景。

## 交付、分支与风险

- **评审单元**：沿用当前顶层卡，规模小、风险低。两处内容修改服务于同一目标页，可随同一 PR 验收、回滚。范围限中文入链、对应回归及本内部记录。其他语言、目标文章改写、流量统计、微信连接器与站点发布均在范围外。
- **PR 负责人**：当前卡「开发中」执行者（Kandev 配置 `codex-review`）负责提交、验证及维护唯一 PR。沿用 `feature/wechat-bot-mow`，base 为 `main`，交付状态为 OPEN。评估开始时工作树 HEAD 为 `44c3727`，远端 `main` 为 `01f2a90`。开发先将本分支对齐当时的 `origin/main`，保留本需求文档。
- **依赖与文件冲突**：无前置卡。PR #11 已合入，直接以含该提交的主线为基线。产品改动集中在 `src/shared/seo-content/wechat-ai-options.ts` 和 `src/shared/landing-faq.ts`，评估时未发现触及这两份文件的开放 PR。首页信任信号可独立开发，本卡沿用 FAQ 数据，毋须改首页布局。若后续两卡都编辑同一份 FAQ 数据，约定本卡先入主线，信任信号卡以该主线为基线。
- **共用链路与回滚**：选型页段落经 `SeoMarkdown` 生成锚点，文章尾部经 `SeoRelated` 渲染已有链接。首页组件和 `FAQPage` JSON-LD 共用 `landingFaq(locale)`。正文链接放在预渲染的可见内容中，避免只命中页尾或 JSON-LD。可通过回退本卡单个 PR 撤销新增入口，保留 #11 的成果。

## 验收

1. 在本地预览打开 `/wechat-ai-options`，从四类方案表后的正文和「怎么选」段分别点击锚点。打开首页，展开微信机器人相关问答，点击指南。打开风险页，从相关阅读点击现有链接。各入口都到达 `/wechat-bot` 并显示上述 H1，锚文对应三条路线或其适用场景。
2. 在预渲染 HTML 的指定章节能直接读到相应的 `href="/wechat-bot"`。首页 FAQ 的可见问题、回答与同页 JSON-LD 一致。sitemap 的 `<loc>` 含 `https://wechatai.app/wechat-bot` 一次。
3. 用仓库要求的 Node ≥22.19.0 和 pnpm 10.15.0，串行运行 `pnpm build`、`pnpm test:seo`。后者统一读取 `dist/client`，一次覆盖各页。随功能补按章节定位的回归，避免页尾已有链接掩盖正文缺失。需求文件仅保存在根目录 `internal-docs/`，不注册进文档目录、构建入口或 `/api/docs`。
4. 在 PR 记录本地点击与 SEO 结果。生产验收由获授权的发布者在后续发布后复点三处并查 sitemap。本卡止于开放 PR。

**评估阶段验证**：已核对生产 HTML、目标 H1 和 sitemap。已运行 `pnpm run test:client test/compare-page.client.test.tsx test/wechat-ai-ban-risk.client.test.tsx`，两份测试共 27 项通过，覆盖现有选型页相关阅读等行为。当前 Node v22.18.0 低于仓库要求，运行时有 engine 警告。本次未改产品代码，新版预渲染、SEO 全站检查和点击验收留在开发阶段。

## 开发验收（2026-12-06）

开发基线为 `main@01f2a90`，原评估提交 `9f20f02` 重放后为 `22d2ff1`。选型表后的说明和选型建议各增加一条 Markdown 链接，中文首页新增一条带指南链接的问答。首页及选型页的内容更新日期同步到 12 月 6 日。风险页继续使用 #11 的入口。

| 本地检查（Node 22.23.5、pnpm 10.15.0） | 实际结果 |
| --- | --- |
| `pnpm lint`、`pnpm typecheck` | 均退出 0。 |
| `pnpm exec vitest run test/seo.test.ts` 和上述两份客户端测试 | SEO 单测 35/35，客户端回归 27/27。 |
| `pnpm build`、`pnpm test:seo` | 预渲染 123 个公开页面。SEO 检查输出 `SEO checks passed: rendered pages, metadata, indexing boundaries and social image.` |
| 直接解析 `dist/client` 的 HTML、JSON-LD 和 sitemap | 四个指定位置各有一个指南链接。首页 8 个可见问答逐条匹配 JSON-LD，目标 H1 正确，目标规范 URL 在 sitemap 出现一次。客户端及 Worker 构建产物中均未找到本内部文档标记。 |
| `pnpm test:browser public-pages.spec.ts --grep 'opens the WeChat bot guide'` | Chromium 4/4。浏览器载入真实构建产物，从两个选型段落、展开的首页问答及风险页相关阅读实际点击，均落到 `/wechat-bot` 并显示预期 H1。测试夹具模拟匿名会话等 API。 |

本次验收针对本地修改后的版本。生产站的新链接仍待获授权发布后复验。
