# Wechatai 日语工作台子路由本地化

## 本次评估与开发交接（2026-12-31）

本卡只解决用户从日语工作台进入子页、完成操作并返回时丢失页面或语言的问题。路由、私有静态壳、页面文案和回跳必须同时可用，按下文九项标准在一个 PR 验收。回滚只撤销该 PR 的增量，保留主线已有的日语页面和计费行为，无数据迁移。风险中等，主要是共享入口回归、回跳越界及不同账户串用返回位置。

### 开发起点与依赖

- 已核对远端 `main` 与本地 `origin/main` 为 `6e4903e16f193668bc9b99437b50ba03f1b1c047`。主线 `src/shared/i18n/ja/dashboard.ts` 已登记首页、账单和额度，`src/client/main.tsx` 只为后两项放行日语子页。还需覆盖 channels、assistants、plugins、tasks、wechat、sessions、invite、notices、admin 和 `/ja/app/tasks/:id`。原有三页仍须参加全流程验收。
- 沿用 `feature/9268595d-ja-app-subroutes`，本地 HEAD `41652e4103b5fc22933c07e2668d5392cf18da8a` 已含第三十一轮返工和回归用例。它与主线的共同祖先是 `433848112da6352fe232ebf0d3ca14098b642258`。保留本文件和现有实现，开发时按最新 `main` 更新分支并记录实际 BASE_SHA，避免从原 PR 的旧提交重新开始。
- 当前卡无前驱或子卡。韩语 #56、葡语 #57、西语 #60 和英语 #62 已在主线，按已合入顺序复用。核对时仓库没有 OPEN PR，无需新增依赖。交付前复查在途 PR 文件清单，如有重叠的非草稿 PR，以对方先合入后的 `main` 为基线，再验证和复审。

### 共享文件与验收重点

共同祖先以来两侧都修改了 41 个文件。以下按同一用户流程核对，文件重叠本身不能判定存在内容冲突。

1. `main.tsx`、`context.tsx`、`locale.tsx`、`shell.tsx`、日语路由表、SEO、`public/_redirects` 与 `scripts/verify-seo.mjs` 以主线已有语言为基础。核对侧栏别名、详情刷新和私有页响应头，回归完整中、英、韩、西、葡工作台。
2. `workspace-copy.ts`、`pages/billing.tsx`、`pages/credits.tsx` 复用主线已有的日语分页面文案和 Pro 展示，保留最新价格、额度、支付状态及业务规则。服务端回执仅保留原验收所需的日语呈现与语言传递，不改结算、投递或权限。
3. `src/shared/auth.ts` 与 `src/client/billing-return.ts` 保留主线的目标校验、按账户恢复和支付参数清理。验证合法的 query/hash、账号切换、会话过期、拒绝越界回跳和管理页权限。
4. 旧测试记录仅适用于当时的提交。新基线按下文测试安排串行验证，同一最终 HEAD 提供真实资产 HTTP、浏览器截图、回归结果与独立评审结论。内部文档及截图只留在根 `internal-docs/`，检查客户端、Worker、公开文档、`/api/docs`、llms 输出和直接访问均不泄露本文件。

### 唯一 PR

[PR #72](https://github.com/moutsea/wechatai/pull/72) 已自动关闭，未合并。关闭说明确认保留原分支，远端 PR 头仍为 `1eee17c8c6dd168a562fbca182df99fcad7f61bd`。最终 HEAD 独立评审通过后，在开 PR 阶段更新原分支并重开 #72，核对 OPEN、base `main`、分支与提交一致。禁止另开 PR、合并、自动合并或部署。下方按日期记录的基线、等待条件和流转结果均为历史快照。

## 开发状态归档（2026-12-07）

当前卡已进入开发阶段，关系读回为 `IN_PROGRESS`，`blocked_by=[]`、`blockers=[]`、`children=[]`、`siblings=[]`。以下 11 月流转失败记录作为历史留存。本轮使用原业务工作树和 `feature/9268595d-ja-app-subroutes` 分支，开发前快进到远端 main，实际 BASE_SHA 为 `f06f0b86b1b6a3adb5a877ee24bf5d5a4de7e0f8`。12 月 7 日再次读取远端 main，仍为该提交。

西语 PR #60 已于 11 月 30 日合并，合并提交 `b1e2f0f759651c9838eda2d9dab382f07dbd7106` 已包含在本次基线。日语直接扩展已合入的韩语、葡语、西语实现。当前工具没有本卡的前驱验收项，所需共享实现均在基线可读。

实现已覆盖 12 个固定路由和任务详情模式、日语工作台 base、侧栏别名、私有 SEO、静态重写、日语界面及现有弹窗。新增 1,899 项日语工作台文案和六个原创角色模板，沿用既有 copy 和模板结构。账单返回使用现有账户隔离存储，保留查询参数与片段并清理旧支付状态。认证只扩展日语安全目标路径。

定向 client 检查已通过 30 项。最终代码的完整 `pnpm check` 已通过，包含 lint、类型检查、116 个 Workers 测试文件共 2605 项、46 个 client 文件共 528 项，以及构建、125 个公开页与私有壳预渲染、SEO 检查。首次类型检查发现本地缺少生成类型，按仓库脚本创建独立本地开发配置并运行 `cf-typegen` 后通过。主机曾有其他项目重测试，本卡完整检查已中止并在确认资源释放后重新串行启动。浏览器回归 133/133 通过，包含新增日语 40 项。OpenClaw 27/27 通过。详细输出与截图索引见下方验收证据。

### 2026-12-07 共享文件冲突面

12 月 7 日 OPEN PR 读回中，英语 #62 与本卡重叠 39 个已修改文件，涉及路由、workspace copy、页面、账单返回和静态规则。沿用用户确认的日语先交付安排，英语应以包含日语的 main 更新这些共享文件。其它在途改动中，#70 涉及 `main.tsx` 和账单页，#69 涉及 `verify-seo.mjs`，#67 涉及该脚本与 SEO，#65 涉及该脚本、入口与 SEO，#64 涉及 SEO。开发交付后先进入独立评审。按工作流 12 月 1 日的开 PR 规则，开 PR 阶段对重叠且非 draft 的 PR 等待合入，随后更新本卡基线、重新验证最终 HEAD 并重新独立评审。此处记录在途修改，当前任务关系没有新增前驱。11 月关于 #60 尚未合入的等待条件已解除。

## 2026-11-30 交接状态归档

本轮继续按当前卡一个原子 PR 交付。路由范围为 12 个固定路径与 `/ja/app/tasks/:id`，验收、风险及负责人见下文。需求评估已经完成，本轮更新了已合入代码的复用安排与在途 PR 冲突面，随后申请进入开发中。

GitHub 实时读回 `main` 为 `f8c64081fecd9091a39164b9760597226688342e`，与本地 `origin/main` 相同。任务分支 `feature/9268595d-ja-app-subroutes` 仍在 `3f329352ac0d73da0ee1611ce4169bbfd7fe1443`，相对该基线 ahead 0、behind 15，只有本需求文件未提交。开发开工先保留本文件并将任务分支更新到最新 `main`，记录实际 BASE_SHA。本文后半部分 11 月 27 日的源码缺口和流转失败记录作为历史证据。

韩语 PR #56 和葡语 PR #57 的合并提交已在上述 `main` 中。共享页面已有 copy 接入、导航和账单返回实现，日语登记仍仅 `/app`。本卡应复用这些已合入实现完成日语接入。当前唯一 OPEN PR 为西语 #60，非 draft，HEAD 为 `556c16bf7ca1aa83046ed95e8c32f89c4d12f553`，与本卡共享路由、导航、copy、auth 与测试文件。开 PR 的冲突安排见下文。

当前关系接口返回 `blocked_by=[]`、`blockers=[]`、`children=[]`、`siblings=[]`。启动时卡片执行状态为 `IN_PROGRESS`，流转失败后于 2026-11-30 08:12（UTC+8）登记为 `BLOCKED`。11 月 27 日关于英语受阻后继的读数只代表当时状态。现有关系结果没有提供后继自动启动参数，本轮无法核验 `start_when_unblocked`。

现有工作树接管本轮仍返回 `VALIDATION_ERROR`，原因是 `wechatai` 仓库尚未关联当前卡。开发应使用文末给出的现有业务工作树路径。

本轮带交接说明和仅指定目标列的两次 `move_task_kandev` 请求均返回 `CONFLICT` 与 `the task has an active session`。本轮没有 applied 或 deferred 回执。随后 `update_task_kandev(state=BLOCKED)` 成功，回执确认卡片仍在需求评审 `ab6e0f2f-41c2-4655-a2d8-e797050e233b`。当前会话为 `96a49353-fd5a-475b-935f-82ef03ab3942`，RUNNING、非主会话；原主会话仍为 CANCELLED。需求评审未配置完成信号推进，当前工具未提供修复主会话关联的操作。恢复需要平台修复活动会话流转，或在会话空闲后完成业务仓库关联、原工作树接管与已授权移卡。

## 需求评估

本卡统一修复日语工作台的可达性与语言保持，沿用现有工作台组件、locale 工具和权限流程。路由登记、静态壳、内部导航、日语界面与登录回跳共同完成一个用户流程，适合一个 PR 独立验收与回滚。

- 当前卡为 `9268595d-45ed-42ff-9795-03a094dae572`，标题为「wechatai 工作台日语子路由本地化（/ja/app/*）」。
- 仓库为 `moutsea/wechatai`，仓库根是当前任务目录下的 `wechatai/`。
- PR 负责人沿用本卡指派的 `codex-review`（`92d67037-1df0-4f19-bf5e-8cb0c4965f2b`）。当前工作流由 `omp` 执行开发和开 PR 步骤，按同一最终提交交接验证证据。
- 风险为中等。共享路由与导航会影响中文及已有语言入口，`authReturnPath` 涉及安全回跳校验，必须重点复核。
- 规模为中到大，包含 12 个固定工作台路径、一个动态详情模式及其现有交互组件。评审按同一最终 HEAD 分段检查入口、导航、文案与回跳，最后覆盖完整用户流程。
- 本卡交付一个以 `main` 为 base 的 OPEN PR。用户明确禁止合并与部署。

## 用户确认的验收口径

2026-11-27，用户已选择以下三项。

1. 未登录进入现有登录页，`returnTo` 保留 `/ja/app/*`、查询参数与片段。已登录无权限时显示日语权限提示。仅为本需求扩展安全回跳路径校验。
2. 工作台内部导航保留 `/ja/`。公开文档链接使用已经注册的有效译页，缺少日语译页时使用现有有效地址。
3. 日语先于英语，后续按 `ja → en → ko → es → pt` 顺序交付。英语共享文件修改以本卡合并后的 `main` 为基线。

## 2026-11-30 基线与实现复用归档

- `src/client/pages/*` 已有中文源 copy、韩语逐页 copy 和葡语工作台 copy。为日语补齐对应键并接入现有选择分支，先复用现有插值、格式化及状态呈现。
- `src/client/workspace-copy.ts` 已集中处理产品标签、错误与额度流水说明。本卡加入日语所需覆盖，并保留用户内容、通知正文和业务数值的原语义。
- `src/client/main.tsx`、`context.tsx`、`workspace.tsx`、`locale.tsx`、`src/shared/i18n/index.ts` 和 `src/shared/seo.ts` 已支持韩语、葡语子路由。为日语补齐同一入口、任务详情登记、base 和 SEO 分支，避免重复建设路由体系。
- `localizedDashboardPaths()` 已从私有页面清单展开各已登记译页，预渲染仍复用此清单。日语需补译页登记、`public/_headers`、`public/_redirects` 与 `scripts/verify-seo.mjs` 对应覆盖。
- `src/shared/auth.ts` 已放行韩语、葡语子页，仍未放行日语子页。日语扩展须保留已存在的拒绝校验，并覆盖编码分隔符及穿越输入。
- `src/client/billing-return.ts` 已按账户保存返回意图，当前本地化范围为 ko/pt。日语应复用该机制验证账单与插件升级返回，包含会话延迟解析、query/hash 和切换账户场景。服务端计费与支付协议属于范围外。
- 当前 `main` 新增的根 `AGENTS.md` 要求从正常入口追踪共享链路并记录实际验证及限制。开发更新分支后继续按该要求执行。

## 2026-11-27 基线与缺口归档

评估日为 2026-11-27。现有任务分支 `feature/9268595d-ja-app-subroutes` 的 HEAD 与当次 `git ls-remote origin refs/heads/main` 返回值均为 `3f329352ac0d73da0ee1611ce4169bbfd7fe1443`。开始评估时该工作树无未提交改动。PR #47 已于 2026-11-25 合并，合并提交为 `f78d953e94fa33dbe19071514d519f0b0eeb9c1d`。当次 `gh pr list -R moutsea/wechatai --state open` 为空。

共享仓库本地 `main` 指向 `11ef4b3089cca06d319c02057a19d3aa47ad07bf`，与上述远端结果不同。开发开始前重新核对远端，记录实际 BASE_SHA，按本卡分支工作。

- `src/client/workspace.tsx` 已有各子页及 `tasks/:id?`，可以复用现有组件。
- `src/shared/i18n/ja/dashboard.ts` 仅登记 `/app`。`src/client/main.tsx` 先检查精确译文登记，工作台分支判断也仅接受 `/app`，日语子页因此进入 404。
- `src/shared/seo.ts` 的 `localizedDashboardPaths()` 与私有日语元数据处理仅覆盖首页。`scripts/prerender.mjs` 依赖该清单生成静态壳。`public/_redirects` 当前只有中文 `/app/tasks/*` 的详情重写。
- `src/client/context.tsx` 将工作台 `base` 固定为 `/app`。`shell.tsx` 的子导航、面包屑匹配及多处页面链接使用该值，另有用户菜单、额度提示和返回按钮直接写 `/app/*`。
- `src/shared/i18n/ja/copy/dashboard.ts` 已有首页、引导、外壳、会员提醒和通知组件文案。子页面和相关弹窗仍有中文硬编码，需补齐日语文案并接入组件。
- `src/shared/auth.ts` 接受 `/ja/app`，当前拒绝 `/ja/app/channels` 等子页。`test/auth.test.ts` 也明确断言了该旧行为，实施时需要同步调整日语用例。
- `src/client/pages/admin.tsx` 根据接口 403 显示权限提示；管理页标签还会加载 `admin-notices.tsx`、`admin-server.tsx`、`admin-analytics.tsx`。
- `src/client/locale.tsx` 的 `localizedHref()` 已按译文登记保留 query/hash，并对缺失译页使用原有效地址。`localizedPath()` 自身会规范化路径，调用时须妥善处理 query/hash。

## 实现范围

### 路由清单

以下均是现有工作台页面的日语入口。`assistants` 沿用渠道页别名，任务详情沿用已有 ID 语义。

| 日语路径 | 现有组件或含义 |
| --- | --- |
| `/ja/app` | Dashboard |
| `/ja/app/channels` | Channels |
| `/ja/app/assistants` | Channels 别名 |
| `/ja/app/plugins` | Plugins |
| `/ja/app/tasks` | CloudTasks 列表 |
| `/ja/app/tasks/:id` | CloudTasks 详情，复用列表壳与现有 API |
| `/ja/app/wechat` | Wechat |
| `/ja/app/sessions` | Sessions，包含现有查询参数选中会话的方式 |
| `/ja/app/billing` | Billing |
| `/ja/app/credits` | Credits |
| `/ja/app/invite` | Invite |
| `/ja/app/notices` | Notices |
| `/ja/app/admin` | Admin 及现有 query 标签 |

### 最小改动路径

开发在最新主线与现有任务分支上逐项核对以下行为，只补缺口。

1. 在既有登记与路由体系中支持上述日语路径，复用 `splitLocalePath`、`localizedPath`、`localizedHref` 和现有工作台组件。动态任务详情按现有列表壳方式处理。
2. 同步私有页面 SEO、预渲染清单和必要的任务详情资产重写，使冷启动、刷新及浏览器内部导航都可用。只开放本卡完成翻译的日语页面。
3. 工作台上下文向日语页面提供正确 base，检查侧栏活动项、面包屑、首页快捷入口、顶部通知与连接入口、用户菜单、额度提示、页内返回链接、插件升级返回链接及弹窗链接。重复本地化应避免产生 `/ja/ja/`。
4. 将子页和其可见交互所需日语文案补在现有 `ja/copy` 文件或同目录的相应命名空间。使用既有 `useLocale`、copy 与格式化方式。若需补中文源文案或类型，沿用当前中文文本和数值。无需提前翻译其他语言的工作台子页。
5. 覆盖页面标题、字段标签、空态、加载态、按钮、确认框、通知、应用自身错误提示及管理页现有标签。渠道与模型编辑、插件库和已提供的编辑弹窗、云任务状态、微信连接及会话操作均在相应页面验收中点名覆盖。
6. 为支持的日语工作台回跳补足 `authReturnPath` 校验，并通过现有未登录和会话过期流程验证。沿用当前 API 权限检查及管理员 403 行为。

### 不做范围

- 新业务功能、公开日语文档翻译、其他语种子路由本地化、登录页翻译或新的登录 URL。
- 计费计算、价格与额度数值、支付服务端流程、会员权益、权限规则或通知投递语义变更。
- 数据库迁移、Go 后端功能、队列、重试机制、依赖升级、部署与生产配置变更。
- 对用户内容、聊天记录、管理员发布的通知正文、第三方返回的原始内容进行自动翻译。界面提供的操作文字和提示仍须日语化。

## 验收标准

1. **页面可达。** 路由清单中的每个固定路径均有可用静态壳，实际资产预览的 HTTP 返回 200。使用存在的测试任务 ID 直接访问和刷新详情页，路由可达且详情 API 按现有权限返回结果。登录用户能看到对应子页，未登录用户按现有流程转登录。浏览器模拟响应和 Vite 开发模式 SPA 回退不能单独证明生产资产状态。
2. **导航保持语言。** 桌面与手机侧栏逐项点击，URL 保持 `/ja/`，当前项与面包屑对应当前页面。页内互链、通知跳转、额度入口、插件升级返回、任务列表与详情往返、管理员返回工作台均保持前缀。查询参数与片段按原功能保留，例如 `?new=1`、任务筛选、管理标签及插件恢复参数。
3. **日语界面完整。** 所有范围内子页及其现有弹窗显示日语应用文案。至少覆盖空数据、有数据、加载、普通失败、权限不足及操作确认状态。管理页覆盖 overview、users、server、analytics、notices 标签。文本测试使用具体中文残留与日语预期，避免以汉字检测规则误判日语。
4. **权限与回跳。** 分别验证未登录直达、会话过期、重新登录回到原日语子页，query/hash 保留。普通用户直达管理页及子标签仍受到原有服务端鉴权约束，显示日语无权限提示，返回入口为 `/ja/app`。管理员按原权限访问各标签。
5. **回跳安全。** 保留现有外部 URL、协议相对 URL、反斜杠、路径穿越及 `/api/auth/sign-out` 等目标的拒绝测试。新增合法日语子页与任务详情回跳用例，安全校验不得因放行日语路径而失效。
6. **元数据与公开链接。** 日语工作台静态壳及客户端导航后 `html lang` 为 `ja-JP`，沿用私有页 `noindex` 与相应响应头，不进入 sitemap、公开 hreflang 或公开页面清单。公开文档链接落到已存在的地址，不能仅加 `/ja/` 后产生 404。
7. **兼容与数据。** `/app/*` 对应页面仍可访问，中文文案与行为回归通过。英语、韩语、葡语和西语工作台子页通过原有用例。对相同测试数据核对价格、额度、余额、订单状态、权限与 API 请求参数，翻译不能改变业务值、资源 ID 或用户数据。
8. **文档隔离。** 本需求文档只存于仓库根 `internal-docs/wechatai-ja-app-subroutes.md`。源码导入、公开文档登记与构建复制均不引用它。最终客户端与 Worker bundle、静态资源、文档响应、`/api/docs` 和 llms 输出均不含文件名或本文件独有文本。直连本文件路径不能返回其内容。
9. **交付证据。** 同一最终 HEAD 提供完整 diff、BASE_SHA、HEAD_SHA、测试输出、页面状态与导航截图。完成独立评审后只创建或复用本卡一个 OPEN PR，base 为 `main`，等待人工合并。

## 测试与验证安排

优先扩展现有测试入口，具体命令参数先核对当前脚本或工具帮助。

- 路由与元数据覆盖 `test/i18n.test.ts`、`test/seo.test.ts`、`test/seo-metadata.client.test.tsx` 以及日语相关用例。
- 登录回跳覆盖 `test/auth.test.ts`、`test/auth-expiry.client.test.tsx`、`test/browser/auth-expiry.spec.ts`。账单返回复用 `test/billing-return.client.test.tsx`，验证日语 base、会话延迟、query/hash 与账户隔离。使用测试账户和替身验证。
- 导航与界面复用 `test/browser/ja-workspace.spec.ts`、`test/browser/dashboard-i18n.spec.ts` 及相关页面的 client 测试。通过现有 fake API 提供空态、管理员、普通用户和错误状态。
- 复用通知、插件升级、账单、额度与管理员相关测试验证功能兼容。外部 API 使用替身。
- 按 `CONTRIBUTING.md` 提交前执行 `pnpm check`、`pnpm test:openclaw`，暂存本卡文件后执行 `pnpm check:public`。构建后通过现有 `pnpm test:browser` 与 `scripts/verify-seo.mjs` 的实际资产 HTTP 检查验证上述路径。远端运行仓库既有适用 CI。
- 全量测试与构建串行。执行前查看 load、MemAvailable 和已有重任务进程，已有重任务或可用内存低于 2 GiB 时等待并说明。全局会话上限为 4，本卡由当前 agent 串行执行。

本轮为需求评估，已核对源码、脚本、现有测试和远端基线。功能实现与上述执行结果由开发阶段补充。

## 2026-11-30 依赖、分支与冲突面归档

2026-11-30 本卡当前没有工具可见前驱、父卡或子卡。当前 main 已包含韩语 #56、葡语 #57，开发直接复用其已合入代码。此前 ja → en → ko → es → pt 是用户确认的计划顺序，实际合入进度已经变化，以下历史依赖说明须结合本节当前证据使用。

西语 PR #60 当前为 OPEN、非 draft，base 为 main，HEAD 为 `556c16bf7ca1aa83046ed95e8c32f89c4d12f553`。已读取完整文件清单，确认重叠包含 `src/client/main.tsx`、`context.tsx`、`workspace.tsx`、`workspace-copy.ts`、`locale.tsx`、`shell.tsx`、`billing-return.ts`、工作台页面和弹窗、`src/shared/auth.ts`、`src/shared/i18n/index.ts`、`src/shared/seo.ts`、`public/_headers`、`public/_redirects`、`scripts/verify-seo.mjs` 及 auth/billing-return 测试。日语开发可在独立工作树内推进；按现行同仓 PR 规则，开 PR 前以 #60 先合入后的 main 为这些共享文件的基线，保留双方语言分支并重跑回归。若 #60 仍开放，按既有流程等待和登记冲突。#60 自身明确要求保持 OPEN，何时合入取决于用户后续授权，本卡交接不包含合并该 PR 的授权。

开发复用分支 `feature/9268595d-ja-app-subroutes`。当前 HEAD 到 `origin/main` 为纯落后 15 个提交，先更新到实时核对的 main 后实施，最终 PR base 仍为 main。开 PR 前再次读取所有 OPEN PR 的状态、HEAD 与文件清单，避免使用本次快照代替交付时的核验。

### 2026-11-27 依赖与冲突安排归档

本卡没有前驱。2026-11-27 的依赖接口返回 `depends_on=[]`、`blocked=false`，关联列表中的 `blockers` 为空，英语卡为受本卡阻塞的后继。此前将关联列表反向字段读为本卡前驱的判断已纠正。

直接后继为「wechatai 工作台英语子路由本地化（/en/app/*）」，ID 为 `b834d2fa-8196-4154-8a1e-18d6e56722bb`。英语以本卡正式验收且合并后的 `main` 为共享代码基线。现有后继的自动启动参数未由本次工具返回，不能把这一记录当作 `start_when_unblocked=true` 已核验的证据。当前工具仅允许修改当前卡依赖，本轮未改变英语卡的调度配置。

后续已存在韩语、西语、葡语卡，分别为 `f78c690a-39b8-44ab-b1f6-8392d286fd07`、`beb5e395-6e5a-4a39-8574-73054fae8982`、`93062de0-c720-4a8a-b099-01f968b9f511`。它们沿用各自独立 PR 与前述线性顺序。本卡的原子评估无需新增任务或父子关系。

共同冲突文件包括 `src/client/main.tsx`、`context.tsx`、`shell.tsx`、`workspace.tsx`、`locale.tsx`、`user-menu.tsx`、`limit-hint.tsx`、相关工作台页面与弹窗、`src/shared/auth.ts`、`src/shared/seo.ts`、`src/shared/i18n/dashboard.ts`、可能涉及的中文 copy 类型、`scripts/prerender.mjs`、`scripts/verify-seo.mjs`、`public/_redirects` 及共用测试。日语先合并，英语在包含日语提交的 `main` 上继续；后续语言每张以紧邻前驱合并后的 `main` 为基线。

本卡复用现有分支 `feature/9268595d-ja-app-subroutes`，每个实现提交信息含卡号。开 PR 前再次执行 `gh pr list -R moutsea/wechatai --state open`，读取在途 PR 文件清单并核对冲突。有重叠且对方为非 draft 时按既有流程等待，其他情况正常推进。评估时的空列表仅代表当时状态。

## 回滚与执行交接

本卡交付包含路由、静态壳、导航、日语 copy、回跳校验和测试的完整 PR。回滚时回退该 PR 并按原流水线重新构建即可恢复原有访问行为，无持久数据迁移。若后续语言已经依赖本卡共享代码，回滚前需要核对后继依赖。合并与部署继续受本卡禁止指令约束。

现有工作树绝对路径为 `/var/lib/kandev/tasks/794cc727-04b7-4ae4-94fd-7f8f3173fa43/9268595d-45ed-42ff-9795-03a094dae572/wechatai`。外层任务目录是另一份仅含初始提交的仓库，Git 操作须在该 `wechatai/` 目录内执行。

2026-11-27 重新调用 Kandev 登记工具时，返回 `worktree is not adoptable`，原因是仓库尚未附加到当前卡。工具也拒绝将 `worktree_path` 与 `repository_url` 同传。工作树文件与独立分支可用，开发交接应明确使用上述目录；Kandev Changes 面板的仓库绑定尚待解决。


## 2026-11-27 本轮交接复核

本轮沿用既有需求评估。仓库 HEAD、远端 main 均为 `3f329352ac0d73da0ee1611ce4169bbfd7fe1443`，当前 OPEN PR 列表为空。工作树仅有本需求文档未提交，功能实现仍待开发阶段完成。

再次对照 `workspace.tsx`、`main.tsx`、日语路由登记、`context.tsx`、`locale.tsx`、`auth.ts`、SEO 与预渲染脚本，确认上述 12 个固定路径和任务详情模式覆盖现有工作台。文档所列缺口与当前源码一致，继续按本卡一个 PR 交付。

源码、public、构建脚本及 Vite/Worker 配置搜索均未发现 `internal-docs`、本文件名或标题的引用。当前改动通过 Git 空白检查。构建产物、实际资产 HTTP、浏览器和功能测试仍由开发阶段随实现验证。

本轮启动时 load 为 2.70 / 2.01 / 1.72，MemAvailable 为 22536 MiB。沙箱进程视图仅覆盖当前命令，开发阶段执行重活前仍需检查主机可见的重任务。

本轮再次登记原有 worktree，Kandev 仍返回 `worktree is not adoptable`，明确原因是该仓库未关联当前卡。开发应使用本文给出的现有目录与分支；Changes 面板绑定需在任务可修改 workspace sources 时完成。英语后继的自动解阻启动配置仍待平台能力核验。


本轮调用 `move_task_kandev` 进入开发中，后端再次返回 `CONFLICT`，原因为 `the task has an active session`。当前运行会话为 `10e267a9-3f09-463c-83bb-307f2463acce`，主会话仍指向已取消的 `e70346bc-72ee-421e-8ed0-da6fb54a6bd5`。前一会话的完成信号回执为 `accepted=true`、`advances=false`、`step_not_signal_gated`，且当前需求评审步骤的 `on_turn_complete` 未配置流转，因此重复完成信号无法代替移卡。

诊断包中截至 2026-11-27 16:53（UTC+8）的记录还显示，本卡自动启动曾受四会话上限拦截，并出现 `ceiling_defer_write_failed`。这些历史记录用于平台排查；本轮移卡失败的直接证据仍是上述活动会话冲突。现有工具未提供切换主会话或修复该调度记录的操作。后续需在会话空闲时通过看板完成仓库关联及移卡，或由平台修复会话与流转关联后重试已授权的开发交接。诊断包保存在任务外层 `.kandev/diagnostics/`，与业务仓库交付分离。

## 2026-11-27 会话 fdd130bb 交接复核

当前会话 ID 为 `fdd130bb-c991-4224-80f0-e34d1028ba1d`。本轮重新核对业务仓库，分支仍为 `feature/9268595d-ja-app-subroutes`，HEAD 与远端 main 均为 `3f329352ac0d73da0ee1611ce4169bbfd7fe1443`，OPEN PR 列表为空。工作树仅有本需求文档未提交，路由登记、客户端匹配、静态壳与安全回跳的既有缺口均与上述评估一致。验收范围、风险级别和 PR 负责人沿用本文件。

静态检查确认源码、公开资源、构建脚本及 Vite/Worker 配置未引用内部文档目录、文件名或标题。功能测试与构建产物验证随实现交付。启动时 load 为 2.64 / 2.07 / 1.83，MemAvailable 为 20643108 KiB，进程可见范围受沙箱限制。

本轮工作树登记再次返回 `VALIDATION_ERROR`，原因为仓库未关联当前卡。已按用户授权调用 `move_task_kandev` 移入开发中 `ce7108c3-7888-4c98-9347-512e71ef0989`，实际返回 `CONFLICT` 与 `the task has an active session`，未获得移卡成功或延迟移卡回执。会话列表显示本会话为 RUNNING、非主会话，原主会话仍为 CANCELLED。需求评审步骤仍未配置完成信号推进。

评估已完成，开发流转因平台状态冲突受阻。用户要求继续后，于 2026-11-27 18:01（UTC+8）开始重新核对会话、卡面、计划和工作树，再次调用移卡工具，仍返回 `CONFLICT: the task has an active session`。本会话仍为 RUNNING、非主会话，原主会话为 CANCELLED。工作树仍仅本需求文档未提交。

本次取得后端诊断包 `.kandev/diagnostics/91d133703d372912aa21359ea0c7903e.zip`，保存在任务外层。该包快照时间为 2026-11-27 17:50:47（UTC+8），早于此次续办，其日志确认 17:40:46 时卡片仍在需求评审步骤 `ab6e0f2f-41c2-4655-a2d8-e797050e233b`。此次续办失败以移卡工具的直接回执为证据。

恢复需要在当前会话结束后关联现有业务仓库和工作树，并将本卡移入开发中，或由平台修复活动会话下的移卡能力。当前工具只允许给空闲任务附加 workspace sources，未提供修复主会话记录的操作。英语后继的 `start_when_unblocked` 仍缺少可核验读回。

## 2026-11-27 交接状态归档

2026-11-27 18:23（UTC+8），用户要求继续后已重新读取卡面、计划、会话和工作树。需求评估已完成，继续按一个原子 PR 交付，范围、验收、风险与负责人见下文。当前分支为 `feature/9268595d-ja-app-subroutes`，HEAD 为 `3f329352ac0d73da0ee1611ce4169bbfd7fe1443`，工作树仅本文件未提交。上一轮同日远端核对与本 HEAD 一致，OPEN PR 为空。

本次实际调用 `move_task_kandev` 进入开发中 `ce7108c3-7888-4c98-9347-512e71ef0989`，再次返回 `CONFLICT`，原因为 `the task has an active session`。当前会话 `0f043374-a6fa-48de-bc43-0708335536f8` 为 RUNNING、非主会话，原主会话 `e70346bc-72ee-421e-8ed0-da6fb54a6bd5` 为 CANCELLED。本次没有成功或延迟移卡回执。现有工作树接管的上一轮回执为仓库尚未关联当前卡。

源码、公开资源、构建脚本和实际存在的 Vite/Worker 配置的静态隔离检查已通过。功能实现、构建产物与浏览器验证待开发阶段完成。本轮未执行重活。

2026-11-27 18:40（UTC+8）续办时，移卡再次返回相同活动会话冲突。已将本卡执行状态登记为 `BLOCKED`，工具回执确认仍在需求评审步骤。本轮结论为需求评估完成、开发交接受阻。恢复需要在会话空闲后关联业务仓库并接管原工作树、完成已授权的移卡，或修复平台活动会话流转。现有工具要求任务空闲后才能附加 workspace sources，当前可调用工具未提供主会话修复操作。英语后继的 `start_when_unblocked` 仍缺少可核验读回。下方各会话记录保留历史证据。

## 2026-11-30 评估验证

当前任务分支及最新 main 的源码、public、scripts 与实际 Vite/Worker 配置均未引用 `internal-docs`、本需求文件名或本文件标题。需求文件位于业务仓库根 `internal-docs/`。构建产物、实际资产 HTTP 和 `/api/docs` 内容仍需开发随功能验证。

本轮只更新需求评估。启动时 load 为 1.26 / 1.44 / 1.60，MemAvailable 为 24252532 KiB。当前沙箱进程视图有限，执行重测试或构建前须重新检查实际可见重任务，并按用户要求串行执行。

## 2026-12-07 开发验收证据

### 验证环境与执行

使用任务专用工作树和既有依赖锁定文件。执行工具的 Node 为 22.19.0，pnpm 为 10.15.0。每轮重任务前查询主机 load、MemAvailable 和可见测试/构建进程。全量检查串行，浏览器为 Playwright 自带隔离 Chromium、单 worker。

完整检查命令为 `PATH=/tmp/d51f7cf2-tools/node-v22.19.0-linux-x64/bin:$PATH pnpm check`。最终运行退出码 0，实际输出摘要如下。

```text
Test Files  116 passed (116)
Tests       2605 passed (2605)
Duration    283.34s

Test Files  46 passed (46)
Tests       528 passed (528)
Duration    44.86s

Prerendered 125 public pages, private route shells and a 404 page.
SEO checks passed: rendered pages, metadata, indexing boundaries and social image.
```

首轮 Workers 全量出现一次 `wechat-reply-window.test.ts` 的 `ignores pushes a disabled or over-plan plugin would not send` 失败，发送列表多出一条窗口提醒。该文件单独复测 11/11 通过，第二轮完整检查 2605/2605 通过。该失败来自既有微信回复窗口用例，保留首次失败和后续复测回执供评审核对。首轮 client 的韩语用例仍期待旧语言清单，已同步日语新增后的登记预期，最终 528/528 通过。

构建保留既有的 Vite chunk 大小告警、Wrangler 配置兼容提示和依赖 sourcemap 提示。测试过程中的模拟断开、Durable Object 重启日志与最终测试结果分开记录。

### 实际资产 HTTP 与文档隔离

构建配置为 `not_found_handling=404-page`。使用构建后的 Worker 和 `dist/client` 实测，原始路由记录在 `internal-docs/ja-workspace-evidence/http.json`。全部 12 个固定日语路径、任务详情以及带查询参数的任务详情返回 200，HTML 为 `ja-JP`，HTML 与响应头均包含 noindex。入口引用的实际 JS/CSS 资产也逐项读取 200 并记录 MIME、大小与 SHA-256。

运行 `node scripts/verify-seo.mjs http://127.0.0.1:4196`，退出码 0，输出 `SEO checks passed: rendered pages, metadata, indexing boundaries and social image.`。此检查覆盖公开链接、既有语言、私有索引边界和任务详情重写。

内部需求文件与截图路径直连返回 404。`/api/docs` 通过现有鉴权返回 401，`/llms.txt`、`/llms-full.txt`、`/developers/plugins.md` 和 `/api/plugins/notifications` 返回 200，响应中均不存在本需求文件名与独有正文。源码、公开资源、构建脚本、Vite/Worker 配置以及客户端和 Worker 构建产物静态搜索也没有引用内部需求文档。

第一次 Vite 产物预览的 `/api/docs` 返回 500。构建清理开发变量文件后，预览缺少认证所需的本地运行时变量。使用明确的测试值经 Wrangler `--var` 注入本地已构建 Worker 后，该路径返回预期 401。测试值仅用于本地预览，内部文档隔离以完成初始化后的响应和最终构建扫描为证据。

### 浏览器覆盖

新增日语用例验证固定页面直达/刷新、桌面和手机侧栏及面包屑、任务详情与原始用户内容、管理员公告原文、未登录回跳、无权限提示、普通失败重试、渠道弹窗、管理员各标签、全部 10 个插件入口及角色模板/自定义设定、连接状态、数值与 CNY 价格、别名活动项、支付成功/取消/订阅管理返回、query/hash、插件恢复、延迟会话、加载与删除确认框。支付、模型与微信接口使用测试替身，账户与数据均为测试数据。

首轮 40 项中 39 项通过。390px 账单说明与金额间距为 0，已复用已有西语布局规则给日语加入 gap 与 min-width。重建后的完整浏览器回归退出码 0，实际输出如下。

```text
pnpm test:browser test/browser/ja-workspace.spec.ts test/browser/ko-workspace.spec.ts test/browser/pt-workspace.spec.ts test/browser/es-workspace.spec.ts test/browser/dashboard-i18n.spec.ts test/browser/auth-expiry.spec.ts
Running 133 tests using 1 worker
133 passed (7.4m)

pnpm test:openclaw
# tests 27
# pass 27
# fail 0
# cancelled 0
# skipped 0
```

截图均来自上述最终构建，测试账号与内容为 fixture。

| 证据文件 | 验收内容 |
| --- | --- |
| `ja-workspace-evidence/billing-1280.png` | 桌面账单、金额与日语界面 |
| `ja-workspace-evidence/billing-390.png` | 手机账单、说明与金额间距、页面宽度 |
| `ja-workspace-evidence/admin-traffic-1280.png` | 桌面管理标签和流量来源 |
| `ja-workspace-evidence/admin-traffic-390.png` | 手机管理报表和用户原始 UTM 标签 |
| `ja-workspace-evidence/remote-status-desktop.png` | 远端插件状态和原始配置名称 |
| `ja-workspace-evidence/grok-status-mobile.png` | 手机 Grok 编辑器连接状态 |
| `ja-workspace-evidence/http.json` | 21 个路由/文档响应和 11 个实际 JS/CSS 资产 |

实际 Worker/静态资产 HTTP 与浏览器替身用例分别完成验收。微信、支付和模型外部服务由测试替身提供响应，线上验收交后续发布流程执行。

### 工作树与后继交接

本轮再次调用原工作树登记，平台仍返回 `worktree is not adoptable`，原因为业务仓库尚未关联当前卡。评审需进入本文件所列 `wechatai/` 目录，以 Git 基线到最终 HEAD 的完整 diff 为准。代码与提交均保存在该独立分支，内部需求文件和截图随同一个原子交付提交保存。

### 提交与独立评审

BASE_SHA 为 `f06f0b86b1b6a3adb5a877ee24bf5d5a4de7e0f8`，交付分支为 `feature/9268595d-ja-app-subroutes`。最终 HEAD 在提交完成后登记到本卡计划与开发交接消息，避免在提交内记录自身哈希。独立评审需覆盖该基线至最终 HEAD 的全部文件，按路由/SEO/认证返回、共享界面接入、日语文案和角色模板、客户端与浏览器验证四条链路串行审阅，并核对跨链路的语言保持与数据语义。

暂存后的 `pnpm check:public` 已通过，实际输出为 `Public-source check passed for 1242 indexed files (no secret values printed).`。`git diff --check` 与暂存差异空白检查通过。开 PR 阶段沿用本卡唯一分支和 base main，按当时 OPEN PR 的文件冲突面更新基线与评审结论。

## 独立评审返工（2026-12-07）

### Plus 报价和年付优惠

Free 用户从日语插件页打开 Xiaowei 升级弹窗时，月付和年付原来均用裸 `¥` 显示。年付按钮还把翻译后的前缀与数字拼成了 `年払い · ¥割引30.8`。升级弹窗现在按报价币种显示人民币；账单页把格式化后的金额代入已有的完整日语优惠模板。限额升级提示也使用相同的人民币格式。

回归用例 `Japanese Plus upgrade and annual savings identify CNY` 从公开价格页核对共享报价，再检查升级弹窗与账单页。月价为 9.90 元，年价为 88.00 元，年付节省 30.8 元，折合月均约 7.3 元。`test/limit-hint.test.tsx` 单独覆盖达到套餐限额后显示的月价。

### 官方 OpenAI 渠道的协议修复提示

在日语渠道页查看使用 Chat Completions 的官方 OpenAI 渠道时，`o3-pro` 的模型行原样显示中文修复说明。模型行现在将兼容性检查给出的产品提示交给已有工作台字典，日语说明指出应切换至 Responses，并给出编辑当前渠道或新建渠道的操作。浏览器用例 `Japanese channel shows how to fix a model protocol mismatch` 在同一模型行上验证了修前的中文与修后的完整日语指引。

### 已配置 Xiaowei 的服务状态

Plus 用户从日语插件页检查服务状态时，原实现直接显示服务端拼好的中文句子。`plugin.test` 通过现有账户、插件和模型检查后，从当前账户实时状态返回 `usage` 的四个计数，原响应的 `text` 与 `cost` 字段继续提供。日语通知将四个计数代入对应模板。服务端测试核对用量、零费用与零上游调用；浏览器测试让状态响应与页面快照取值不同，确认通知显示本次响应的 7 / 30 次、1 / 2 件。

### 返工验证记录

| 检查 | 本轮实测 |
| --- | --- |
| 修前复现 | 旧构建上的三个新增浏览器用例均失败，分别读到裸 ¥ 报价和错误优惠语序、中文协议修复指引、中文服务状态。限额报价和 Worker 响应用量的两个定向测试也按预期失败。 |
| 全量检查 | 最终代码的 `pnpm check` 退出 0。lint、类型检查、116 个 Workers 文件 2606/2606、46 个 client 文件 528/528、构建、125 个公开页和私有壳预渲染、SEO 均通过。 |
| 浏览器与连接器 | 同一构建、单 worker，四语工作台与既有首页和认证用例合计 136/136（其中日语工作台 43 项）。三个新增回归都通过。`pnpm test:openclaw` 为 27/27。 |
| HTTP 与隔离 | 实测 21 个响应、11 个页面引用的 JS/CSS 资产，并扫描 386 个构建文件。日语壳返回 200、ja-JP 和 noindex，内部需求与截图路径为 404，未登录的 /api/docs 为 401。最新资产路径与 SHA-256 位于 `ja-workspace-evidence/http.json`。 |
| 中间失败与复测 | 首轮 `wechat-links.test.ts:1434` 预期发送 2 次、实际 3 次。该文件单独复测 48/48，后续两轮完整 Workers 均通过。日语字典测试曾发现新源键缺少四个占位符；换成带占位符的完整源模板后，定向 10/10 与最终全量通过。 |

桌面和手机账单截图均已从本次构建重新生成。浏览器使用本地替身 API，HTTP 验证使用本地构建的 Worker 与静态资产。完整复审范围仍从 `f06f0b86b1b6a3adb5a877ee24bf5d5a4de7e0f8` 起，包含最初的日语工作台功能与本轮三个返工提交。

## 第二轮独立评审返工（2026-12-07）

### 管理员查看付款总额

管理员直达 `/ja/app/admin?tab=users` 时，订单查询只汇总已付人民币订单，并以元返回 `paidAmount`。旧的管理页格式器给 9.90 元加上裸 `¥`。日语管理页现复用账单的 CNY 格式器，用户列表、收入概览及趋势均保留两位小数。浏览器用例 `admin user payment totals identify CNY in Japanese` 使用同一笔 9.90 元的测试数据，修前找不到人民币金额单元格，修后找到了。见[日语付款总额](ja-workspace-evidence/admin-payment.png)。

### 小薇任务的模型服务失败提示

Worker 将模型服务诊断、平台扣费说明及适用的附件重发指引组合后存入任务的 `error` 字段。日语任务列表和详情现在按这些组成部分翻译，已保存的错误记录也可直接显示。浏览器用例 `failed Japanese task retains the model payment remedy and fee notice` 使用 Worker 生成的 `model_payment` 错误。修前仅显示通用重试提示，修后可看到供应商余额、套餐与额度的检查方法、平台未扣 credits、供应商账单说明及附件重发步骤。见[日语失败任务详情](ja-workspace-evidence/task-payment-failure.png)。

### 普通用户直达管理子标签

公告、服务器和流量统计各自加载数据，以前会在子标签内处理 403，外层管理界面仍可操作。三个标签现在把 403 交给已有的无权限页面处理；公告列表首次加载期间也会禁用创建按钮。三个直达浏览器用例在修前均找不到返回链接，修后均显示日语拒绝提示、撤下管理操作，并能点击返回 `/ja/app`。见[日语无权限页面](ja-workspace-evidence/admin-denied.png)。

### 本轮验证记录

- 对返工前的构建运行 `pnpm test:browser test/browser/ja-workspace.spec.ts -g 'admin user payment totals|failed Japanese task retains|forbidden Japanese admin tab'`，五项均在原问题处失败。使用新构建和同一组断言，五项全部通过。
- `pnpm check` 退出 0，包含 lint、类型检查、Workers 116 个文件 2606 项、客户端 46 个文件 528 项、构建、125 个公开页面及私有壳的预渲染和 SEO 检查。`pnpm test:openclaw` 27/27 通过。
- 以单个浏览器工作进程运行本文件列出的日语、韩语、葡语、西语、工作台首页和认证六个浏览器测试文件，141/141 通过，其中日语 48/48。浏览器使用本地 API 替身。
- 本地构建 Worker 返回 24 个预期 HTTP 响应，11 个 JS/CSS 文件与磁盘 SHA-256 一致，386 个构建文件通过文档隔离扫描。12 个固定日语页与任务详情返回 200、ja-JP、noindex，需求文档及新增截图返回 404，匿名访问 /api/docs 返回 401。见[HTTP 记录](ja-workspace-evidence/http.json)。

## 第三轮独立评审返工（2026-12-07）

### 已结算的小薇截断任务

小薇达到输出或 credits 上限时，Worker 将截断后的结果、计量和截断说明一起保存。日语任务卡按原文查词，旧词表漏掉了这条说明，导致已结算的任务提示用户重试。补齐日语词条后，列表和详情共用的任务卡能说明截断原因，以及按本次输入和截断后输出计费的规则。已保存的任务使用同一条译文。

浏览器用例 `completed Japanese task explains the charge for truncated output` 打开已结算 0.005 credits 的任务详情，核对完成状态、保留的结果、金额和截断说明。修前在截断说明处收到「操作を完了できませんでした。再試行してください」。见[日语截断任务详情](ja-workspace-evidence/task-truncated.png)。

### 已关联 KimiSeek 的渠道余额

余额接口和账号缓存返回金额、币种 CNY 和查询时间。日语渠道卡片拼接了裸 `¥`，丢失了人民币标识。余额组件现保留响应中的币种，日语页面用已有的账单金额格式器显示余额。浏览器用例 `Japanese linked KimiSeek balance identifies CNY on the channel card` 用同一笔 9.90 CNY 验证，修前是 `¥9.90`，修后是 `元 9.90`。见[日语渠道余额](ja-workspace-evidence/kimiseek-balance.png)。

### 本轮验证

- 在原提交 `ba5ae3fd29bb9a36f3501a2b13d67ed772d75ad5` 的构建上运行两个新增浏览器用例，均在上述文案或币种断言处失败。修复后以相同入口和断言复跑，2/2 通过。
- `pnpm check` 通过，含 lint、类型检查、Workers 2606/2606、客户端 528/528、构建、预渲染与 SEO。`pnpm test:openclaw` 27/27 通过。
- 日语、韩语、葡语、西语工作台及多语言首页和认证六个浏览器测试文件以单 worker 运行，143/143 通过，其中日语 50 项。支付、微信及供应商接口使用本地替身。
- 对已构建的本地 Worker 验证了 26 个 HTTP 响应、11 个 JS/CSS 资产及 386 个构建文件。12 个日语固定页和两个任务详情探针均为 200、`ja-JP`、`noindex`。内部文档及新增截图返回 404，匿名访问 `/api/docs` 返回 401。见[本轮 HTTP 记录](ja-workspace-evidence/http.json)。

## 第四轮独立评审返工（2026-12-07）

### 微信窗口提醒的测试时序

在 `fd62cc4540ad2d009dc2a4f5c54e9685d194fb12` 上，两次完整 `pnpm check` 都在 `ignores pushes a disabled or over-plan plugin would not send` 收到 1 条提醒，预期为 0。评审对照发现，准备测试数据时插件仍启用，真实闹钟已可发出提醒。用例在禁用或降级后断言整个发送列表为空，因而把准备期间的合法发送也算了进去。

现在两个测试账户均在建立微信连接前启用现有的 `useManualAlarms`。用例先核对提醒具备发送条件，再禁用插件或降级账户，最后分别手动触发提醒，断言两个账户共发送 0 条。修后该文件 11/11 通过。

### 日语小薇任务的取消结果与恢复指引

Worker 在确认停止、取消文件接收、需要补充信息或输出超限时分别生成原因和下一步操作，计量均为 `null`。结算流程将 `error` 与原始 `result` 分开保存，详情 API 分别返回这两个字段。旧任务卡只在特定供应商费用说明出现时按段翻译。停止原因和未扣费说明合并查词后落入通用重试提示，文件取消原因和另两种失败说明也缺少日语词条。

列表与详情共用的任务卡现在逐段翻译产品说明。停止确认和文件接收取消会说明操作结果与本次未消耗的 credits；需补充信息时保留原始问题并说明如何补发；输出超限时依照已保存的模型限制，展示可用的设置调整或分批处理指引，以及供应商费用说明。见[已确认停止的日语任务](ja-workspace-evidence/task-stopped.png)。

五个 `Japanese task history preserves` 浏览器用例使用已保存的 Worker 文案，覆盖上述四种终态，其中输出超限分为可调高上限和需缩短或分批输出两种。修前同一份构建的五项断言都读到了通用重试提示。

### 本轮验证

- `pnpm check` 退出 0。lint、类型检查、Workers 2606/2606、客户端 528/528、构建、125 个公开页及私有壳预渲染、SEO 检查全部通过。OpenClaw 为 27/27。
- 四语工作台、工作台首页与登录回跳六组浏览器回归共 148/148，其中日语 55/55、新增断言 5/5。首次合跑在第 102 项通过后收到终止信号，随后按文件串行重跑，每组均正常退出。
- 单独调用 Worker 的停止请求与终态结果函数生成真实待确认提示和终态数据，再通过本地 API 替身交给构建后的页面。点击停止或取消文件接收后能看到日语等待提示，刷新后能看到确认结果。两种输出超限及补充信息场景也保留了对应指引。五个浏览器探针均通过，五个 Worker 结果的计量均为 `null`。
- 本地构建 Worker 的 27 个 HTTP 响应、11 个 JS/CSS 资产及 386 个构建文件通过验证。12 个固定日语页与任务详情均为 200、ja-JP、noindex；内部需求与截图直连为 404，匿名访问 /api/docs 为 401。支付、微信和模型供应商由本地替身提供响应。见[实际 HTTP 记录](ja-workspace-evidence/http.json)。

## 第五轮独立评审返工（2026-12-07）

### 小薇未扣费任务的日语说明

任务详情从历史记录分别读取 Worker 保存的错误说明和结果正文。日语词表缺少拒答、部分完成和平台输入超限的说明，刷新后这三种情况都只提示重试。现按已保存的原因说明本次未扣工作台 credits。拒答时提示调整请求，部分完成时保留模型给出的原文，输入超限时提示缩短后再发。提交前就达到同一输入上限时，详情还会显示任务未提交。[输入超限的日语任务详情](ja-workspace-evidence/task-input-limit.png)

同一份浏览器用例在旧构建上四项失败，在新构建上四项通过。另用 Worker 结果处理函数生成拒答、部分完成及输入超限三个终态，确认计量均为 `null`，详情页显示对应原因。

### KimiSeek 渠道余额不足

在渠道页测试模型时，KimiSeek 返回 402，工作台 API 将其转换为错误码 `kimiseek_insufficient_balance`。日语提示现在说明本次未扣 Wechatai credits、KimiSeek 的模型余额独立计算、赠送 credits 不能抵扣模型费用，并指向当前页面 KimiSeek 渠道卡的「チャージ」按钮。[日语渠道页充值指引](ja-workspace-evidence/kimiseek-payment.png)

浏览器从 KimiSeek 渠道卡点击模型测试，使用服务端从供应商 402 生成的响应。旧构建仅显示余额不足，新构建显示未扣费说明和充值指引，页面上有对应按钮。

### 日语 V2 角色卡导入称呼

角色卡解析器优先读取卡片的 `extensions.wechatai.userName`，缺省时使用编辑器提供的称呼。日语编辑器传入与新建角色一致的「あなた」。导入同一句开场白 `こんにちは、{{user}}さん。` 后，缺省称呼会在表单、保存请求及开场白中使用「あなた」，显式填写「你」的卡则在三处都保留「你」。[角色卡导入后的称呼](ja-workspace-evidence/role-import.png)

两个浏览器用例从文件导入走到保存请求，并用实际的开场白展开函数核对结果。旧构建的缺省称呼用例在三处失败，显式称呼对照通过。新构建两项均通过。

### 第五轮验证

- 修复前的 `b884d54` 构建上，七个新增浏览器用例中六个在评审指出的断言处失败，显式称呼对照通过。修复后的同组用例 7/7 通过。使用评审探针从 Worker 函数生成结果并检查页面和保存请求，5/5 通过。
- `pnpm check` 全部通过，含 lint、类型检查、Workers 2606/2606、客户端 528/528、构建及 SEO。OpenClaw 27/27 通过。
- 浏览器六组以单 worker 串行运行，日语 62、韩语 16、葡语 24、西语 40、多语言首页 7、认证 6，共 155/155 通过。支付、微信和模型供应商均由本地替身提供响应。
- 实际本地构建 Worker 通过 30 个 HTTP 响应和 11 个 JS/CSS 资产的检查，资产内容与磁盘 SHA-256 一致。12 个日语固定页与任务详情均为 200、`ja-JP`、`noindex`，内部需求与三张新增截图直连为 404，匿名请求 `/api/docs` 返回 401。扫描了 386 个构建文件。[本轮 HTTP 记录](ja-workspace-evidence/http.json)

## 第六轮返工（2026-12-07）

### 图片计费说明

在 `/ja/app/credits` 展开「クレジットの計算方法」，旧译文把每张图片都写成收费项，并只提到说明文的输入费用。日语说明现与 `IMAGE_CREDIT_COST_NOTE` 一致，AI 生图或 Xiaowei 返回的结果图每张收 5 credits，提示词和回复文字另计。上传、预览和重复投递免收结果图费，服务商另收模型 API 费用。积分页和账单页共用的小薇说明也明确只计返回的图片。[日语图片计费说明](ja-workspace-evidence/image-billing-rules.png)

以 2 个输入 token、3 个输出 token 通过实际插件网关计量，输入含一张上传图时为 0.006 credits，同一张结果图返回两次后为 5.006 credits。新增浏览器用例从积分页展开规则，检查结果图、回复文字及免收图片费的三种操作。

### KimiSeek 邮箱验证回到日语渠道编辑器

在日语渠道编辑器选择「KimiSeekから簡単インポート」，服务商要求验证邮箱时，编辑器和服务端回调窗口原本都把验证完成后的目的地写成 `/app/channels?new=1`。日语入口现在将语言随本次关联流程保存。两处恢复链接使用同一条固定站内路径 `/ja/app/channels?new=1`，缺少语言的旧流程继续使用中文渠道页。

浏览器用例读取验证链接、提交验证邮件表单，再访问发信请求里的完成地址。点击「进入工作台」后，浏览器显示 `ja-JP` 渠道页并自动打开「チャンネルを追加」。Worker 用例还检查回调窗口的验证链接和直接返回渠道链接，以及邮箱域名不受支持时的手动接入文档入口。[验证完成后的日语编辑器](ja-workspace-evidence/kimiseek-verified-return.png)

### 第六轮验证

- 在 `11a187e` 的旧构建上，两项新增浏览器用例都在评审指出的断言处失败。旧 Worker 的两项日语回调链接断言也失败，两个缺省语言对照通过。修复后浏览器两项、原独立评审探针两项和 KimiSeek 测试文件全部 14 项均通过。
- 完整 `pnpm check` 通过，包括 lint、类型检查、Workers 2608/2608、客户端 528/528、构建及 SEO。OpenClaw 通过 27/27。六组浏览器回归通过 157/157，含日语 64、韩语 16、葡语 24、西语 40、多语言首页 7、认证 6。浏览器使用本地接口替身，包括 KimiSeek 邮箱验证响应与发信请求。
- 本地构建 Worker 核验了 32 个 HTTP 响应和 11 个 JS/CSS 资产，扫描了 386 个构建文件。12 个日语固定页及任务详情均为 200、`ja-JP`、`noindex`；内部需求和新增截图返回 404，匿名访问 `/api/docs` 返回 401。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第七轮返工（2026-12-07）

### 小薇结果图超过单次上限

小薇返回结果图时，超过单次积分上限或图片张数上限都会结束任务。Worker 的任务详情保留了具体原因和补救办法，使用流水为 0 条。旧日语详情遇到这两条已保存的说明时只显示「操作を完了できませんでした。再試行してください」。

日语词表现区分两种原因。积分上限提示明确本次未扣费，可减少输入、减少返回图片或提高上限后重发；张数上限提示本次未扣费，应减少返回图片后重发。Worker 用例从 `cloud.task` 读取实际详情，浏览器用同一组状态和说明验证日语详情刷新后的错误正文与扣费记录。[单次积分上限的日语任务详情](ja-workspace-evidence/task-image-credit-limit.png)

### KimiSeek 邮箱受限时的回调弹窗

从 `/ja/app/channels?new=1` 导入时，回调 Worker 已能从流程读到日语。旧弹窗在邮箱需验证和域名受限时都返回了正确的恢复链接，但标题、说明、按钮和 HTML 语言仍是中文。现在回调根据本次流程的语言渲染页面，并与渠道编辑器共用邮箱说明和操作译文。需验证时显示「メールアドレスを確認」，域名受限时显示「手動設定の手順を見る」，两种情况下都可以直接返回日语渠道页。缺省语言流程仍显示中文。[390px 邮箱验证弹窗](ja-workspace-evidence/kimiseek-email-popup.png)

在旧提交 `1cebd66` 上，两条超限详情浏览器断言失败，两条日语回调 Worker 断言失败，缺省语言的两条对照通过。修复后，浏览器用本地 Worker 实际返回的两笔任务详情和两个 403 回调 HTML 走通这四个场景。超限任务均无使用流水。日语回调的标题、正文、操作和 `ja-JP` 标记与相应邮箱错误一致。

### 第七轮验证

- `pnpm check` 通过，覆盖 lint、类型检查、2608 项 Workers 测试、528 项客户端测试、构建和 SEO。OpenClaw 的 27 项测试通过。
- 浏览器回归 160 项通过，含日语 66、韩语 16、葡语 24、西语 40、多语言首页 7、认证与邮件链接 7。日语首次运行在第 38 项通过后收到终止信号，按 Playwright 清单续跑余下 28 项，并按用例名称核对了完整覆盖。支付、微信、模型、KimiSeek 和邮件使用本地替身。
- 本地构建 Worker 验证了 34 个 HTTP 响应及 11 个 JS/CSS 资产，扫描 386 个构建文件。12 个固定页及任务详情均返回 200、`ja-JP`、`noindex`。内部需求和两张新增截图直连为 404，匿名 `/api/docs` 返回 401。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第八轮返工（2026-12-07）

### 生成文件接收的进度、终态与费用

从日语任务详情直达并刷新。文件服务返回 503 时，Worker 继续自动重试最多 10 分钟，可在页面取消或向 WeChat 发送 `/wx stop`。重试到期或文件返回 404 时，Worker 结束任务，记录重新提交指引和两种费用的归属。旧日语详情将三份已保存的说明都显示为「操作を完了できませんでした。再試行してください」。

日语详情现在按 Worker 写入的诊断和共用的文件接收费用说明分别翻译，保留历史记录的原始格式。定向浏览器用例修前 3 项失败，修后 3 项通过。另从本地 Durable Object 的 `cloud.task` 取得这三个状态的实际响应，用 Chromium 直接打开各任务并刷新，均显示对应指引，三次查询的使用流水均为 0。截图见 [日语文件接收重试状态](ja-workspace-evidence/task-file-retrying.png)。

### 首次导入 KimiSeek 的默认渠道说明

日语渠道编辑器一键导入成功后，创建渠道的 Worker 根据已保存的 `flow.locale` 选用已有首页词表中的「中国のAIモデル · KimiSeek」。缺省语言创建的渠道仍使用中文默认说明。重新关联同一渠道时优先保留已保存的描述，包括用户自行填写的内容。

初次导入的日语断言在旧 Worker 上读到「国产大模型 · KimiSeek」而失败。新 Worker 的日语和缺省语言用例均通过，重连后同一渠道 ID 和自定义描述均保留。另走已登录的启动、回调和工作台读取流程，将返回的渠道、模型和余额送入 Chromium，刷新日语渠道页核对持久化结果。截图见 [首次导入后的渠道卡片](ja-workspace-evidence/kimiseek-channel-created.png)。

### KimiSeek 普通失败回调

此前只有两个邮箱策略错误会在日语回调窗口显示恢复指引。现在一键导入取得日语流程后，普通失败窗口也用日语显示本地诊断和返回 Wechatai 的操作。已识别的服务不可用、连接超时或尚未关联等原因有各自的说明；其他原因使用通用日语提示。回调仍返回 HTTP 400 纯文本，原有状态 API 仍返回已记录的消息。缺省语言和既有的两个邮箱策略回调保留原行为。

修前，提供商返回 503 或 404 的两个日语回调用例均收到中文。修后，两项断言与默认语言的 503 对照均通过。另从日语渠道页点击一键导入，在 Chromium 新窗口核对本地 Worker 的实际 503 错误回调响应。截图见 [手机宽度的服务中断回调窗口](ja-workspace-evidence/kimiseek-service-unavailable.png)。

### 本轮验收证据

三项修复各自包含回归用例。本地替身提供微信、模型、支付、KimiSeek 和邮件服务。Worker 用例核对持久化的任务状态、使用流水及渠道数据；浏览器使用实际构建资产，另有五项检查直接消费本轮 Worker 产出的数据或回调正文。构建后的本地 Worker 实测 37 个 HTTP 响应和 11 个客户端资产，扫描 386 个构建文件。日语子页和详情壳返回 200、`ja-JP` 和 `noindex`；新增三张内部截图直连均返回 404，匿名访问 `/api/docs` 返回 401。记录见 [HTTP 响应与资产哈希](ja-workspace-evidence/http.json)。

## 第九轮返工（2026-12-07）

日语渠道页一键导入 KimiSeek，或保存普通渠道并获取模型时，目录导入会为新建文本模型写入与手动添加相同的日语系统提示。普通渠道首次导入及随后点击「利用可能なモデルを取得」均在 `POST /api/channels/:id/models/import` 的可选 JSON 请求体中传入 `{"locale":"ja"}`。KimiSeek 通过已保存的 `flow.locale` 选用同一提示。无请求体时继续使用原默认值，重复导入保留已有模型的自定义提示。

修前，两条日语 Worker 用例都读到「请用清晰简洁的中文回答」，浏览器捕获到空的目录导入请求体。修后，本地 Worker 保存的 KimiSeek `qwen3.8-max` 和 OpenAI `gpt-4o` 均使用日语指令。在 Chromium 刷新工作台并打开这两个模型，编辑框内容逐字等于各自 Chat Completions 请求的 `system` 消息或 Responses 请求的 `instructions`。模型目录和外部服务使用本地替身。[模型编辑框截图](ja-workspace-evidence/imported-model-prompt.png)

## 第十轮返工（2026-12-07）

日语渠道导入曾只给文本模型写入日语提示词。通过 KimiSeek 导入图片模型 `qwen-image-3.0` 后，刷新工作台并编辑模型，用户会看到系统预填的「请用清晰简洁的中文回答」。目录导入现在按请求语言为新建模型选用手动添加时的默认提示词。重复导入按原模型 ID 跳过，用户保存的自定义提示词得以保留。

修前，本地 Worker 的 KimiSeek 和普通渠道日语图片导入用例均失败，缺省语言对照均通过。修后四项均通过，覆盖自定义图片提示词的重连保存。使用本地 KimiSeek 替身完成已登录用户的回调后，从 `/api/dashboard` 读回同次导入的文本和图片模型，在 Chromium 中刷新并打开两个编辑框，均显示日语提示词。图片模型的值与手动添加时的默认值逐字相同。[图片模型编辑框](ja-workspace-evidence/imported-image-model-prompt.png)

## 第十一轮返工（2026-12-08）

日语微信页首次点击「QRコードを取得」时，`POST /api/wechat/bind` 在可选请求体中传入 `{"locale":"ja"}`。Worker 首次创建链接时保存「マイWeChat」，刷新后的链接选择器和标题读取同一名称。空请求体继续使用「我的微信」。已有链接改名后重复绑定，保留原 ID 和用户保存的名称。[首次获取二维码](ja-workspace-evidence/first-wechat-qr.png)

修前，在已登录的本地 Worker 上提交日语首次绑定，读取 dashboard 得到「我的微信」，缺省语言对照通过。修后两组均通过，覆盖刷新读取与改名后重复绑定。Chromium 也从日语页实际点击按钮，验证请求语言、选择器和标题。微信二维码接口使用本地替身。

Plus 用户在日语会话页留空名称创建会话，Worker 会保存原始默认标题和 `autoTitle: true`。此前列表与详情直接显示原始标题。现在会话页、微信页的当前会话与首页的最近会话均使用同一默认标题判定；日语页面显示「新しい会話」。搜索与重命名框使用页面所见的名称。用户命名或首条消息生成标题后，`autoTitle` 为假，即使原文恰好为「新的对话」也会照原文显示。旧记录沿用既有的默认标题判定，无需迁移。[刷新后的会话标题](ja-workspace-evidence/default-session-title.png)

修前，在 Chromium 中创建未命名会话，预期「新しい会話」，详情实际显示「新的对话」。修后，同一页面的列表、详情、搜索和重命名框均通过回归。另在已登录的本地 Worker 上通过 HTTP 绑定微信、保存模型并创建两条会话，一条留空，一条手填「新的对话」。将该账户实际的连接、会话列表和当前会话读回 Chromium，刷新后分别显示「マイWeChat」「新しい会話」和用户所填的「新的对话」。

本轮完整 `pnpm check` 通过，包含 lint、类型检查、Worker 2,616 项、客户端 528 项、构建与 SEO；OpenClaw 27 项通过。首次全量检查发现新建二维码的测试定时器仍在轮询，采用现有的手动定时器测试辅助函数后，整个认证文件 30 项和全量 Worker 均通过。浏览器全组运行在 58 项通过后收到终止信号，随后按原清单分三组完成余下 40、40、29 项，逐名核对共 167 项。实际构建读取 41 个 HTTP 响应，核对 11 个资产哈希并扫描 386 个构建文件。[HTTP 记录](ja-workspace-evidence/http.json)

## 第十二轮返工（2026-12-08）

### 微信当前入口

启用 OpenClaw 后，Worker 快照的 `channelId` 为空，`channelName` 为系统占位「远程 Agent」。日语微信页曾直接展示这个值。微信页与首页现在复用同一判定，按渠道 ID 区分用户命名和系统占位。打开或刷新日语微信页看到「リモートエージェント」；切换到用户命名为「远程 Agent」的渠道，两页都保留原名。[日语微信当前入口](ja-workspace-evidence/wechat-remote-entry.png)

Chromium 回归在修前读到中文，修后通过。另在本地 Worker 启用 OpenClaw、创建并切换到同名渠道，分别取回账户快照，用实际构建验证两种显示。

### 会话重置分隔条

在日语会话详情确认重置上下文后，Worker 会写入一条系统消息，旧记录也使用同一句中文标记。写入与读取共用该标记；日语界面仅在角色为 `system` 且正文匹配时显示「コンテキストをリセットしました。これ以前のメッセージはモデルに送信されません。」。刷新后仍从历史记录得出同一结果。[日语会话重置分隔条](ja-workspace-evidence/session-reset-divider.png)

同一条 Chromium 用例在修前显示中文，在修后通过。另在本地 Worker 预置与重置标记同文的用户和模型消息，以及一条不同的系统消息。执行重置并读回历史后，Chromium 只把新增的重置分隔条显示为日语，三条对照记录都保留原文。

本轮完整 `pnpm check` 通过，含 lint、类型检查、Worker 2,616 项、客户端 528 项、构建与 SEO。OpenClaw 27 项通过；Chromium 清单与通过记录逐名相符，共 169 项（日语 75、韩语 16、葡语 24、西语 40、首页与认证 14）。本地构建 Worker 验证了 43 个 HTTP 响应与 11 个资产哈希，扫描了 386 个构建文件，两张新增内部截图直连均返回 404。外部服务使用本地替身。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第十三轮返工（2026-12-08）

### 首页的当前模型名称

在日语渠道页将普通模型命名为「小薇」并启用后，账户快照和微信页都显示原名，旧首页却显示「Xiaowei」。首页现在依据快照里的渠道 ID 和插件实例 ID 判断名称来源。当前模型及已保存插件使用它们的名称，已删除插件等系统占位仍使用界面译文。[日语首页的当前模型](ja-workspace-evidence/current-model-name.png)

### 留空时保存的渠道名称

日语渠道编辑器选择 SiliconFlow 后，清空可选的渠道名称，输入框会显示「SiliconFlow」。保存时现在复用同一个服务商译名。旧构建提交「硅基流动」；修后回归同时核对提交的名称和刷新后的渠道卡。[刷新后的渠道卡](ja-workspace-evidence/provider-default-name.png)

### KimiSeek 关联过期后的恢复提示

从日语渠道页发起关联后，五分钟的浏览器 Cookie 和服务端关联请求都可能在返回前过期。Worker 使用已登录账户的同一条关联记录读取发起语言，返回 HTTP 400 和日语的过期及重试指引。缺省语言仍显示中文。定向回归覆盖 Cookie 已失效、浏览器仍携带 Cookie 但服务端记录已过期两种日语情况，并核对外部服务调用次数为零。

在本地已登录 Worker 上按流程 Cookie 的 300 秒有效期模拟第 301 秒回调，实际正文为「連携リクエストの有効期限が切れました。このページを閉じ、Wechataiに戻ってもう一度操作してください。」。另将 Chromium 保存渠道时提交的公开字段交给 Worker，用测试密钥创建 SiliconFlow 渠道，再创建并启用普通模型「小薇」。从账户快照读回的渠道名和模型名在 Chromium 刷新后的渠道卡、微信页及首页均显示原值。

本轮 `pnpm check` 通过，含 lint、类型检查、2,618 项 Worker、528 项客户端、构建和 SEO；OpenClaw 27 项通过。Chromium 首批运行在 97 项通过后收到了终止信号，按具名清单跑完其余 74 项，核对共 171 项（日语 77、韩语 16、葡语 24、西语 40、首页与认证 14）。实际资产预览核对 45 个 HTTP 响应、11 个资产哈希以及 386 个构建文件，两张本轮内部截图的公开路径均返回 404。外部服务使用本地替身。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第十四轮返工（2026-12-08）

### 提醒已保存，调度仍在同步

在日语个人助理的「我的记录」里新增提醒，Worker 会先写入记录，再同步配信时间。同步暂未完成时，接口返回 HTTP 503 和 `reminder_sync_pending`。原表单提示重试，并会把第二次保存作为新记录提交。日语表单现在识别该错误码，关闭编辑器、重新查询当前列表，并在列表中提示「変更を保存しました。リマインダーの配信予定を再同期しています。」。用户可以在此查看记录和状态。其他保存错误保留输入以便修正。[日语提醒保存后的列表](ja-workspace-evidence/reminder-saved-pending.png)

将 Chromium 表单生成的保存请求提交给本地账户 Worker，并模拟调度暂未确认。Worker 返回 503，数据库与记录查询均只有一条提醒。把实际响应与列表读回 Chromium，页面只发送一次保存请求，显示已保存提示和这条提醒。另以普通 503 对照，确认原输入和保存按钮仍可用。

### 已删除的当前插件

启用 OpenClaw 后删除当前配置，账户快照仍保留会话的插件实例 ID。现在日语微信页与首页复用同一名称判定。配置存在时，两页显示用户保存的名字，即便恰好叫「已删除插件」。删除后刷新，两页都显示系统占位的日语译文「削除済みのプラグイン」。[刷新后的微信当前服务](ja-workspace-evidence/wechat-deleted-plugin.png)

另在本地 Worker 建立名为「已删除插件」的配置并启用，随后删除该配置。用删除前后的账户快照分别打开首页、刷新微信页，实测两个页面在两个状态下显示一致。

两个 Chromium 回归用例在修前均失败，修后通过。全量 `pnpm check` 通过，含 lint、类型检查、Worker 2,618 项、客户端 528 项、构建及 SEO。OpenClaw 27 项、日语工作台 Chromium 78 项通过。本地构建的 Worker 实测 47 个 HTTP 响应，核对 11 个资产哈希，扫描 386 个构建文件；两张新增内部截图经公开路径访问均返回 404。外部服务使用本地替身。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第十五轮返工（2026-12-08）

### 每日待办提醒的关闭与回查

在日语个人助理的待办清单里首次启用每日提醒时，Worker 先保存记录，再确认调度同步。返回 `503 reminder_sync_pending` 时，表单曾保留空记录。用户随即取消勾选并保存，页面提示提醒未启用，实际只发出第一次写请求。现在该响应会显示已保存、正在同步的提示，并触发设置已有的回查。取得记录 ID 和版本后，取消操作更新同一条提醒。

在修前构建上，Chromium 预期两次写请求，实际只有一次。修后将同一页面产生的启用请求提交本地 Worker，模拟调度确认失败，查询得到已启用的版本 1。浏览器使用该 ID 和版本提交关闭请求；Worker 读回同一条记录的版本 2，`reminderEnabled=false`。用该查询结果重新打开日语设置，复选框保持未勾选。[关闭后的每日提醒设置](ja-workspace-evidence/daily-reminder-disabled.png)

### 个人助理测试回执

在日语插件页选择「設定をテスト」并要求记笔记时，原来会看到平台生成的中文「已保存笔记」，随后才是中文的未保存提示。日语个人助理测试现在把页面语言传给 Worker。Worker 从本次演练的草稿生成日语操作摘要，保留用户标题，并注明记录未保存、不会发送提醒。只有模型自由回答时，保留模型原文。计量仍使用同一次插件调用的原始结果。

修前 Worker 返回「已保存笔记」，且浏览器测试请求缺少日语标记。修后将 Chromium 生成的请求交给本地 Worker，使用模型替身请求创建「摄影展」，实际返回「メモの追加：摄影展」和日语预览提示，查询笔记为 0 条。相同输入及模型响应的日语和默认语言用量均为 0.236 credits。另一条没有写操作的模型原文「模型原文。」逐字保留。实际响应回填日语弹窗后，核对了标题、提示和用量。[日语测试回执](ja-workspace-evidence/personal-test-preview.png)

本轮完整 `pnpm check` 通过，包括 lint、类型检查、2,619 项 Worker 测试、528 项客户端测试、构建与 SEO。OpenClaw 27/27。Chromium 逐项核对 174/174，其中日语 80 项，韩语 16 项，葡语 24 项，西语 40 项，首页与认证 14 项。实际资产预览核对 49 个 HTTP 响应及 11 个 JS/CSS 资产哈希，扫描 386 个构建文件。两张新增内部截图的公开路径均返回 404。[实际 HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第十六轮返工（2026-12-08）

在日语个人助理记录列表删除笔记或勾选待办时，Worker 先提交记录，再确认提醒调度。调度待同步时返回 `503 reminder_sync_pending`，原先列表会继续显示已删除的笔记和删除确认按钮，或将已完成的待办显示为「未完了」。现在两项操作和表单保存共用同一处响应处理，显示日语同步提示，并按当前记录范围重新查询列表。删除确认随已提交的删除关闭，下一次勾选使用回查得到的记录版本。普通写入失败仍显示错误，用户可以重试。

两个 Chromium 用例在修前分别停在仍可点击的删除确认按钮和缺失的「完了」状态，修后均通过。用本地已登录账户经实际 HTTP 接口删除笔记、勾选待办，仅模拟调度同步失败。浏览器回放这些响应时逐项核对请求方法、路径、记录 ID 和版本。删除后的查询为 0 条。勾选后的记录为版本 2、已完成，随即使用版本 2 撤销成功，刷新后为版本 3、未完成。同状态码的普通失败对照仍显示可重试的日语错误。[删除后列表](ja-workspace-evidence/record-delete-pending.png) · [勾选后列表](ja-workspace-evidence/record-complete-pending.png)

本轮 `pnpm check` 通过，含 lint、类型检查、2,619 项 Worker 测试、528 项客户端测试、构建及 SEO。OpenClaw 27 项通过。Chromium 逐项核对 176 项通过，含日语 82 项、韩语 16 项、葡语 24 项、西语 40 项、首页与认证 14 项。实际资产预览核对 51 个 HTTP 响应和 11 个 JS/CSS 资产哈希，扫描了 386 个构建文件，两张新增截图的公开路径均返回 404。[实际 HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第十七轮返工（2026-12-08）

在日语插件页打开 DS Chat 的「設定をテスト」，原先即使模型用日语回答，引用前仍显示「来源：」。部分网页读取失败和输出截断时，Worker 也会追加中文提示。现在配置测试将页面语言传给账户 Worker。DS Chat 在网关按原始结果完成计量后，保留已计量的模型正文，在剩余输出额度内显示日语提示、「出典：」及完整的来源链接。达到上限时，账户 Worker 复用已有的日语截断提示。[读取部分网页失败时的回执](ja-workspace-evidence/ds-chat-preview.png)

修前，成功、部分读取失败、64-token 上限三种场景的 Worker 断言均读到中文，三次 Chromium 请求都缺少日语标记。修后，把 Chromium 实际提交的请求送入本地已登录账户的测试接口，再把同一批 HTTP 回执交回弹窗。模型、网页和搜索服务使用替身。成功和部分失败均保留模型原文和「公式資料」的原链接。三组日语和默认语言对照的计量记录逐字段相同，用量分别为 0.053、0.096、0.106 credits。另复跑评审使用的 64-token 样本，得到日语截断提示和原来的 0.104 credits。

本轮 `pnpm check` 通过，含 lint、类型检查、2,622 项 Worker 测试、528 项客户端测试、构建和 SEO。OpenClaw 27 项通过。Chromium 首次运行在第 93 项后中断，按用例名称续跑剩余 86 项，七套共 179 项全部通过（日语 85、韩语 16、葡语 24、西语 40、首页及认证 14）。本地构建核对了 52 个 HTTP 响应、11 个 JS/CSS 资产哈希及 386 个构建文件，新增内部截图的公开路径返回 404。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第十八轮返工（2026-12-08）

### 角色扮演的截断提示

从日语插件页打开角色扮演的「設定をテスト」，模型回复超过 64 个平台输出 token 时，原先截取的日语正文后会出现中文提示。页面与账户 Worker 现在为模型插件的配置测试传递预览语言，角色扮演复用已有日语截断提示。修前浏览器提交的请求缺少 `locale`，直接向 Worker 指定 `ja` 也得到中文。相同角色与模型回复的日语和默认语言回执保留同一段正文，费用均为 0.132 credits。[角色测试弹窗](ja-workspace-evidence/roleplay-preview.png)

### AI 生图的无障碍名称

日语「設定をテスト」生成图片后，Worker 原先在回执的 Markdown 中固定写入中文替代文本。现在生成回执时按预览语言写入替代文本，页面继续使用原有图片组件。修前 Worker 测试读到「AI 生成图片」，浏览器请求也缺少日语标记。[生图测试弹窗](ja-workspace-evidence/image-preview.png)

使用已登录的本地 Worker 账户和模型替身重跑评审的两个样本，将实际响应交回 Chromium，并核对弹窗发出的请求。输入「森を案内して」时，角色回复保留 64 个输出 token，随后显示日语截断提示。输入「猫を描いて」时，无障碍树中图片的名称为「AIが生成した画像」，原图链接和图片地址指向响应中的同一资源 ID，登录态读取返回 HTTP 200，PNG 字节与上游响应相同。两条路径在日语和默认语言下的持久化计量逐字段一致，生图费用为 5.002 credits。测试前已有的一对用户与图片回复，在测试后从会话接口逐条回读一致。

本轮 `pnpm check` 通过，含 lint、类型检查、2,624 项 Worker、528 项客户端测试、构建与 SEO。OpenClaw 27 项通过。七套 Chromium 共 181 项，按名称核对全部通过（日语 87、韩语 16、葡语 24、西语 40、首页及认证 14）。本地资产预览核对 54 个 HTTP 响应和 11 个 JS/CSS 资产哈希，扫描 386 个构建文件。两张新增内部截图的公开路径均返回 404。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第十九轮返工（2026-12-08）

### 渠道页的模型连接测试

在日语渠道页点击文本模型的测试按钮时，旧页面发送空请求体，正常确认语和超出 64 个平台输出 token 的提示都以中文显示。现在日语请求携带 `locale: "ja"`，Worker 在生成回执时将模型按要求返回的固定确认语显示为「接続に成功しました」，并复用插件预览已有的日语截断说明。模型仍收到同一个用于计量的探测问题。自由回复中出现「连接成功」时按原文显示。

使用已登录的本地 Worker 账户和模型替身核对评审样本，再将实际响应交回 Chromium。正常确认消耗 0.014 credits，截断样本消耗 0.113 credits。两组日语与旧客户端空请求体的持久化计量逐字段相同，截断前保留的模型正文也相同。[正常确认](ja-workspace-evidence/channel-test-confirmation.png) · [截断提示](ja-workspace-evidence/channel-test-limit.png)

### 个人助理与角色扮演的测试提示

个人助理弹窗原先建议查询 DeepSeek 并列出来源；提交后，个人助理和角色扮演都提示正在搜索。共享弹窗现在按插件能力选文案。个人助理复用笔记示例，两个插件等待模型回执时均显示「処理中…」。DS Chat 继续显示正在搜索与整理，生图继续显示正在生成图片。[个人助理示例](ja-workspace-evidence/personal-test-example.png) · [个人助理处理中](ja-workspace-evidence/personal-test-pending.png) · [角色扮演处理中](ja-workspace-evidence/roleplay-test-pending.png)

本地 Worker 使用模型替身实测笔记示例，回执显示「メモの追加：読書」，随后查询笔记为 0 条。角色测试仅调用模型。Chromium 逐项核对按键发出的请求和实际回执，并在请求进行中验证四类插件的状态文字。

修前固定确认和截断两项 Worker 断言以及四项浏览器用例失败；含确认字样的自由回复保持原文。修后 `pnpm check` 通过，含 lint、类型检查、2,627 项 Worker 测试、528 项客户端测试、构建和 SEO。OpenClaw 27 项、七套 Chromium 183 项均通过。实际资产预览核对 59 个 HTTP 响应、11 个 JS/CSS 哈希，扫描了 386 个构建文件。[实际 HTTP 与资产记录](ja-workspace-evidence/http.json)

## 与英语工作台整合后的复测（2026-12-08）

PR #72 创建后，GitHub 报告任务分支与 `main` 存在冲突。任务分支纳入 `main` 的 `433848112da6352fe232ebf0d3ca14098b642258`，在共享路由、页面、登录与账单回跳、模型和插件预览中保留两种语言。浏览器复测发现英语添加模型时默认提示词显示为中文，日语管理员也找不到创建通知的按钮。渠道页现使用当前页面语言的默认提示词，管理页的通知、分析和服务器标签均能选择日语文案。

在独立副本运行 `pnpm check` 通过，包含 lint、类型检查、2,657 项 Worker 测试、562 项客户端测试、构建和 SEO 检查。OpenClaw 27 项通过。八套 Chromium 串行运行，289 项全部通过，其中日语 89 项、英语 105 项、韩语 17 项、西语 40 项、葡语 24 项、首页及认证 14 项。

另以登录态本地 Worker 运行 4 项模型与插件测试，并用 Chromium 回放实际请求及回执，6 项通过。外部模型使用替身。渠道测试的正常确认与截断各消耗 0.014 和 0.113 credits，日语与默认语言的持久化计量逐字段相同。对本地 Worker 的构建产物实测 59 个 HTTP 响应和 11 个 JS/CSS 哈希，在 419 个构建文件中检查了内部文档隔离。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第二十轮返工（英语工作台整合后）

### KimiSeek 充值失败与过期

已关联的渠道启动充值时，请求携带 `operation=recharge`。日语工作台和回调窗口现在都按这个操作提示充值手续未完成，并指向「チャンネルとモデル」的「チャージ」。本地 Worker 在上游 503 和回调 Cookie 过期时均显示该提示。浏览器在轮询收到服务不可用或流程过期的状态后，再点「チャージ」仍发起日语充值请求。[手机充值重试提示](ja-workspace-evidence/recharge-retry.png)

### KimiSeek 导入时的渠道数上限

免费账户已使用 3 个渠道时，新增渠道弹窗的一键导入会收到 `403 channel_limit`。弹窗和通知均显示日语渠道上限提示，说明可删除不用的渠道或调整方案。[渠道满额提示](ja-workspace-evidence/import-channel-limit.png)

### 原生命令的会话分隔行

微信端 OpenClaw 执行 `/new` 或 `/reset` 后，平台会在原会话写入一条系统分隔行。日语会话页在打开和刷新时都用日语显示命令与保留历史记录的说明。相同字面的用户消息和助手回复仍按原文显示。[手机会话记录](ja-workspace-evidence/native-command-history.png)

### 本轮验证

在整合提交 `d928a1ee` 的独立副本运行新增断言，日语充值回调的 Worker 用例和 4 项浏览器用例均复现评审问题。修后这 5 项通过。完整 `pnpm check` 通过，含 lint、类型检查、2,658 项 Worker 测试、562 项客户端测试、构建及 SEO。OpenClaw 27 项通过，八套 Chromium 共 293 项通过，其中日语 93 项、英语 105 项。

另用本地 Worker 实测 8 项并在 Chromium 回放 10 项，包含认证后的充值失败、过期、渠道满额，以及已持久化的命令分隔行。充值失败和过期前后，同一账户的渠道、模型、方案、钱包和账本逐字段一致。外部模型和 KimiSeek 使用本地替身。实际构建核验了 62 个 HTTP 响应、11 个 JS/CSS 哈希和 419 个构建文件。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第二十一轮返工（支付状态、删除说明与首次会话）

### 续费支付仍在确认

在日语账单页点击「Plusを更新」时，如果上一笔结账已完成、付款结果仍待确认，Worker 会返回 `409 payment_processing`。工作台现复用日语价格页对此状态的提示，请用户稍后刷新。旧页面会提示重试。[支付确认中](ja-workspace-evidence/payment-processing.png)

### 删除模型或整个渠道

两个确认框均说明哪些数据会被永久删除。使用受影响模型的个人助理配置和记录会保留，继续生成回答前需要重选回答模型。其他依赖被删模型的插件配置及相关会话消息会被清除。只删除模型时，渠道和其他模型会保留。[删除模型](ja-workspace-evidence/delete-model.png) · [删除渠道](ja-workspace-evidence/delete-channel.png)

### 首次模型会话的微信连接

Plus 账户保存首个文本模型时，即使尚未绑定微信也会自动创建会话。对找不到关联连接的会话，日语列表与详情现在显示「未連携（WeChat）」。已关联时仍显示用户保存的连接名称。[手机刷新后的会话详情](ja-workspace-evidence/first-session-connection.png)

### 本轮验证

在上一轮提交 `6ead707b` 的构建上，四个新增 Chromium 用例分别复现了续费提示、模型与渠道的两个删除确认框，以及首次会话的连接状态问题。修后四项通过。390px 下，刷新详情后可直接读到「未連携」，连接有名称时列表和详情均显示原名。

完整 `pnpm check` 通过，含 lint、类型检查、2,658 项 Worker 测试、562 项客户端测试、构建与 SEO。OpenClaw 27 项、八套 Chromium 的 297 项具名用例均通过，其中日语 97 项、英语 105 项。构建后的本地 Worker 实测 66 个 HTTP 响应、11 个 JS/CSS 资源哈希，419 个构建文件通过内部文档隔离检查。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第二十二轮返工（模型获取、单渠道上限与会话切换）

### 渠道密钥或模型读取权限异常

供应商拒绝获取模型列表时，Worker 用 `502 models_unauthorized` 告知客户端。首次保存渠道后的自动导入现在保留这个错误码，和渠道卡片上的手动重试使用同一条日语提示。提示请用户确认该渠道的 API 密钥有效且有模型列表读取权限。保存成功的渠道可直接编辑后重试。[获取模型的错误提示](ja-workspace-evidence/catalog-key.png)

### 渠道已达模型数上限

已有 50 个模型的渠道再手动添加模型时，Worker 返回 `403 model_limit`。日语表单说明已达该渠道可登记的模型数上限，建议查看已登记模型或使用其他渠道。[添加模型时的上限提示](ja-workspace-evidence/model-limit.png)

### 未关联微信的会话

Plus 用户保存首个文本模型后，账户已有当前会话，微信链接数仍为零。日语会话详情显示「未連携（WeChat）」。详情使用该会话所属的微信链接判断是否可切换。创建首个链接后，原会话会显示为微信当前会话；从另一会话切回时才提供切换按钮。已归档会话保留恢复操作。[390px 会话详情](ja-workspace-evidence/first-session-connection.png)

### 本轮验证

在上一轮提交 `ccf36aeb` 的构建上，三个 Chromium 用例分别复现了渠道拒绝读取时仅提示重试、模型数达到上限时误报无权限、未关联微信时可点切换。三个用例修后均通过。登录态本地 Worker 也验证了供应商拒绝读取、同一渠道导入 50 个模型后再新增、创建首个微信链接与切换会话。模型目录的外部响应使用替身。模型满额时原模型、钱包及账本一致；建链前后的首个会话 ID 相同。两个浏览器回放使用本轮 Worker 的结果。

完整 `pnpm check` 通过，含 lint、类型、2,658 项 Worker、562 项客户端、构建与 SEO；OpenClaw 27 项通过。八套 Chromium 按最终用例清单核对 299 项，其中日语 99 项、英语 105 项。首次浏览器进程中断后保留了五套已完成的具名结果，另外三套按套件重跑。实际 HTTP 检查覆盖 68 个响应、11 个 JS/CSS 资源哈希和 419 个构建文件，新增的两张内部截图直连均返回 404。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第二十三轮返工（日语渠道错误提示）

### 测试已保存的模型

在日语渠道页测试模型，若供应商返回 HTTP 401，通知会提示核对该渠道的 API 密钥、模型名和供应商余额。用户立即再次测试时，Worker 会返回 `429 model_test_cooldown`，日语通知提示等待后再试。两条提示都使用现有的 `workspaceError` 映射。[401 提示](ja-workspace-evidence/model-test-401.png) · [冷却提示](ja-workspace-evidence/model-test-cooldown.png)

### 手动添加模型

从渠道卡片获取模型列表时，若供应商不提供目录（HTTP 404 或 405），Worker 返回 `502 models_unsupported`。卡片现在说明原因，并指向已有的「モデルを追加」按钮，点击即可填写模型 ID。[手动添加提示](ja-workspace-evidence/catalog-manual-entry.png)

### 本轮验证

在旧提交 `3ec49cf` 的构建上，两条新增 Chromium 用例均失败：401 丢失了密钥排查提示，429 冷却和缺少目录的结果均提示重试。修后两条通过，目录用例还从原渠道卡打开了手动添加表单。登录态本地 Worker 使用供应商替身重现 401 后的冷却，以及目录 404、405；把实际响应交给 Chromium 回放，两项通过，模型测试前后钱包数值一致。

`pnpm check` 通过 lint、类型检查、2,658 项 Worker、562 项客户端测试、构建和 SEO，OpenClaw 27 项通过。本地资产预览检查了 71 个 HTTP 响应、11 个资源哈希和 419 个构建文件，三张新增截图的公开路径均返回 404。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第二十四轮返工（日语模型测试与小薇状态）

### 普通模型供应商要求付费

在日语渠道页点击模型测试，普通供应商返回 HTTP 402 时，通知会请用户前往该供应商核对余额和账单，并说明模型服务单独计费、本次未消耗 Wechatai credits。日语词典按 Worker 的 `upstream_payment_required` 错误码提供说明。[模型测试扣费提示](ja-workspace-evidence/model-test-provider-402.png)

### 小薇配置弹窗中的服务状态

在 390 像素宽的配置弹窗点击「サービス状態を確認」，当日用量和运行数显示在当前配置的状态栏。日语分支复用弹窗已有的 `showStatus` 回调，使用 Worker 回执中的四个数值。手机用例在打开的弹窗内核对 7 / 30 和 1 / 2，并检查该结果能接收点击。[手机配置弹窗](ja-workspace-evidence/cloud-service-status-390.png)

### 手填模型 ID 后的 404

在日语渠道页测试模型时，若模型接口返回 HTTP 404，通知会提示对照供应商文档核查渠道的 Base URL、API 协议和模型 ID。这条翻译按 Worker 的 404 诊断精确匹配，和模型目录导入的错误提示各自对应原有操作。[模型接口 404 提示](ja-workspace-evidence/model-test-404.png)

### 本轮验证

三条交付断言在旧提交 `1e32699` 的构建上全部失败，修后全部通过。使用已登录的本地 Worker 和模型供应商替身复测，402 与 404 前后的钱包、流水均一致。同一渠道添加正确的模型 ID 并等待冷却结束后，测试返回 HTTP 200。另一次小薇状态检查的真实回执为当日 1 / 30、运行中 0 / 1、费用 0；Chromium 在手机弹窗内读到了相同数值。

`pnpm check` 通过 lint、类型检查、2,658 项 Worker 测试、562 项客户端测试、构建与 SEO。OpenClaw 27 项、八套 Chromium 303 项全部通过，其中日语 103 项、英语 105 项。本地资产预览验证了 74 个 HTTP 响应、11 个资源哈希和 419 个构建文件；三张新截图的公开路径均返回 404。已存任务的详情 URL 直达和刷新均返回 200，详情 API 对本人、其他账号和匿名请求分别返回 200、404 和 401。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第二十五轮返工（日语任务、模型与二维码错误提示）

### 小薇返回的生成文件超限

小薇一次最多接收 4 个生成文件。云端返回 5 个文件时，Worker 将任务记为失败，平台不扣本次 credits。日语任务详情现在会说明文件信息无效或超出限制，请减少文件数量或调整要求再试；已产生的模型 API 费用以供应商账单为准。页面按已保存的 Worker 消息查词典，历史任务刷新后也能看到这条说明。[任务详情提示](ja-workspace-evidence/task-file-limit.png)

### 同一渠道中已登记的模型 ID

在渠道页用不同显示名添加相同模型 ID 时，Worker 返回 HTTP 400 和 `model_exists`。日语表单会指出该 ID 已在本渠道登记，可直接选择或编辑已有模型。浏览器用例从提示返回渠道卡，打开已有模型并核对其 ID。[模型 ID 冲突提示](ja-workspace-evidence/duplicate-model.png)

### 微信二维码再次生成的等待时间

首次取码后立即点击「QRコードを再生成」，Worker 返回 HTTP 429 和 `qr_cooldown`。日语提示会明确等待时间从上次申请起算，满 30 秒可再次生成。[二维码等待提示](ja-workspace-evidence/qr-cooldown.png)

### 验证记录

在上一提交 `ac44949` 的客户端产物上运行本轮三条 Chromium 用例，均捕获到通用重试或重新保存提示。补齐日语词典后，同一组用例 3/3 通过，覆盖任务详情刷新、从重复 ID 提示回到原模型，以及首次取码后重新生成。

`pnpm check` 通过 lint、类型检查、2,658 项 Worker 测试、562 项客户端测试、构建和 SEO；OpenClaw 27 项通过。本地 Worker 资产预览核对 77 个 HTTP 响应、11 个资源哈希及 419 个构建文件，三个新增截图路径均返回 404。[资产核验记录](ja-workspace-evidence/http.json)

## 第二十六轮返工

### 小薇首次提交被拒

Worker 已将首次提交的两种失败原因分别保存。日语任务详情按原消息显示对应指引。云端限流时说明服务繁忙、任务未受理，可稍后重试。云端拒绝时说明稍后可重试，持续失败可联系运营方。两种提示均说明本次未消耗平台 credits。[提交被拒的任务详情](ja-workspace-evidence/task-submit-refused.png)

本地 Worker 使用上游替身返回 403 和 429，两笔任务均为未结算、费用 0，钱包和流水前后一致。本人两次读取详情均成功，其他账号得到 404，匿名访问得到 401。将两笔实际回执交给 390px Chromium，直达及刷新都显示对应日语指引。

### 自定义角色的必填提示

日语角色编辑器保存时按第一个校验错误显示对应字段的日语名称。在 390px 的新建窗口，空表单先提示「キャラクター名は必須項目です。」。填入名称再次保存，提示「キャラクター設定は必須項目です。」。两次均未发送创建请求。补齐角色设定后仅发送一次创建请求，保留已填名称和设定。[角色设定必填提示](ja-workspace-evidence/role-required-field.png)

### 验证记录

在返工起点 `456fa79` 的构建上，两条云任务用例和一条角色创建用例均捕获通用重试提示。修复后相同三条用例全部通过。登录态本地 Worker 还验证了补齐设定后角色创建成功，回读的名称、设定和模型 ID 与提交一致。

`pnpm check` 通过 lint、类型检查、2,658 项 Worker 测试、562 项客户端测试、构建与 SEO。OpenClaw 27 项和 Chromium 636 项全部通过，其中日语工作台 108 项。实际资产预览核对了 79 个 HTTP 响应、11 个资源哈希和 419 个构建文件，两张新增截图的公开路径均返回 404。[HTTP 与资产记录](ja-workspace-evidence/http.json)

## 第二十七轮返工：云任务提交结果待确认

从微信提交小薇任务时，如果上游的提交响应超时，Worker 会持久化原任务并继续恢复。任务详情接口返回 `status=submitting`、`unconfirmed=true` 和「提交结果尚未确认，正在恢复原任务。」。日语词典此前缺少这条回执，详情页显示了通用重试提示。现已补上对应译文，提醒用户等待原任务恢复、无需重发。[390px 任务详情](ja-workspace-evidence/task-submission-recovery.png)

同一条浏览器回归用例在修前的直达和刷新两次都读到「再試行してください」。修后两次均保留原任务 URL 和「送信中」状态，并显示「元のタスクを復旧しています。再送せずにお待ちください。」。实际资产预览检查了 80 个 HTTP 响应、11 个资源哈希和 419 个构建文件，新增截图的公开路径返回 404。[资产核验记录](ja-workspace-evidence/http.json)

## 第二十八轮返工

上游首次提交返回 409 时，Worker 保留原任务并核对云端记录。日语详情提示「元のタスクを確認しています。再送せずにお待ちください。」。后续核对仍未找到原任务时，Worker 会改用较短的冲突原因，页面也保留勿重发的指引。[390px 提交冲突回执](ja-workspace-evidence/task-submit-conflict.png)

用户在首次向上游提交前停止任务，详情显示「停止済み」，并说明任务未提交且未消耗 credits。回归测试覆盖手机直达与刷新。[390px 提交前停止回执](ja-workspace-evidence/task-stop-before-submit.png)

## 第二十九轮返工

上游首次提交返回 HTTP 400 后，原任务可能已被接收。后台用 GET 核对原任务，尚未确认时会把详情原因更新为「云端提交响应异常。」。日语详情现在提示等待原任务状态确定、请勿重发。手机回归覆盖核对后直达详情和刷新。[390px 提交核对回执](ja-workspace-evidence/task-submit-http400.png)

首次开通云端账户遇到 HTTP 429 时，Worker 只尝试开户，任务未提交，钱包余额和流水均未变。日语详情说明开户暂不可用、未提交、未消耗 credits，并提示稍后重试，持续失败时联系运营方。手机回归覆盖同一回执的直达和刷新。[390px 开户失败回执](ja-workspace-evidence/task-account-not-provisioned.png)

## 第三十轮返工

日语任务详情按 Worker 保存的失败原因显示对应说明。三条手机回归均覆盖直接打开原任务和刷新页面。

- 模型因内容过滤而提前结束时，详情说明结果不完整、本次未扣 credits，并提示缩小任务范围或调整请求。[结果不完整](ja-workspace-evidence/task-incomplete-result.png)
- 模型只返回空白时，详情说明没有可用结果、本次未扣 credits。[空结果](ja-workspace-evidence/task-empty-result.png)
- 自带模型首次注册渠道收到 HTTP 403 时，详情说明任务未提交、本次未扣 credits，并提示检查渠道配置。若持续失败，可联系运营方核对渠道权限与容量。[渠道注册被拒](ja-workspace-evidence/task-model-channel-refused.png)

## 第三十一轮返工

云任务达到执行时限，或 Xiaowei 遇到不支持的工具审批时，Worker 会请求停止原任务。日语详情在等待确认时说明原因，提示用户等待原任务状态确定、勿重发。超时的短回执在两个阶段相同，详情通过任务 API 的 `stopping` 字段区分。云端确认停止后，详情显示停止原因和本次未扣 credits 的回执。[超时后等待确认](ja-workspace-evidence/task-auto-timeout-pending.png) · [工具审批触发停止后的终态](ja-workspace-evidence/task-auto-approval-confirmed.png)

## 第三十二轮：同步主线 6e4903e

任务分支 `feature/9268595d-ja-app-subroutes` 以远端 `main`（`6e4903e16f193668bc9b99437b50ba03f1b1c047`）为基线合并。解决 15 个共享文件冲突时保留主线英语、韩语、葡语和西语工作台、主线日语首页、账单、额度页及 Plus/Pro 会员逻辑；扩展日语入口到 12 个固定工作台路径及 `/ja/app/tasks/:id`，复用主线分页面日语文案与 Pro 展示，不修改结算、投递和权限规则。

- 路由、上下文、壳层、SEO、静态重写与登录回跳以主线实现为基础接入日语登记。`locale.tsx` 保持主线按登记本地化的规则；日语任务详情注册后使用 `/ja/` 前缀。`auth.ts` 与 `billing-return.ts` 保留主线目标校验、账户隔离和支付参数清理，并覆盖日语子页及 `/ja/app` 账单返回。
- `billing.tsx`、`credits.tsx` 直接使用主线日语分页面文案和 Pro 方案；`workspace-copy.ts` 合并主线 Pro 账本/错误规则与日语词典查找。补齐主线新增的「有効会員」「Pro会員」、购买方案加载/失败提示与套餐赠额账本说明。
- 管理菜单恢复日语管理条目。同步更新主线的日语限制断言：`i18n-links.test.ts` 覆盖已登记任务详情本地化；`es-workspace.spec.ts` 与 `public-pages.spec.ts` 覆盖日语子页可访问、导航前缀和管理员入口；`ja-workspace.spec.ts` 按主线 Pro 套餐、账单和额度页文案核对同一批金额、账本、回跳与截图。

### 验证记录

- `pnpm check`：lint、类型检查、120 个 Worker 文件 2,754 项、55 个客户端文件 658 项、构建、140 个公开页与私有壳预渲染及 SEO 全部通过。
- OpenClaw 连接器：系统 Node 22.18.0 下 `pnpm test:openclaw` 为 22/27，5 项升级用例被连接器内 Node ≥22.19 运行环境检查阻断；同一构建用 Node 26.12.1 运行升级用例 5/5 通过，系统 Node 下 22 项传输用例 22/22 通过。
- `pnpm test:browser`：13 个 Chromium 套件 721/721 通过，日语工作台 122/122；截图更新至 `internal-docs/ja-workspace-evidence/`。
- `pnpm check:public`：1,467 个索引文件通过。
- 本地构建 Worker 与静态资产实测：94 个 HTTP 响应、11 个入口引用 JS/CSS 资产哈希与磁盘一致；12 个固定日语路径及任务详情直达/刷新均为 200、`ja-JP`、`noindex`；`/api/docs` 返回 401，内部需求文档与 74 张截图直连 404；`/llms.txt`、`/llms-full.txt`、`/developers/plugins.md`、`/api/plugins/notifications` 均不含内部文档文本。扫描 383 个构建文件（客户端 367、Worker 16）未发现本需求文件名或独有标题。记录见 [HTTP 与资产记录](ja-workspace-evidence/http.json)。

## 第三十三轮返工

### 插件页生图计费

插件卡和 Worker 已使用同一个内置生图费率。日语页尾曾把每张 5 credits 写成通用生图规则，与同页 Pro 卡和日语价格页冲突。页尾现在用共享常量分别列出 Pro 内置生图每张 200 credits（含提示词）、自备图片 API 生图每张 5 credits（提示词单独计量），以及其他插件回复附图的费用。上轮本地 Worker 用替身生成一张内置图片，余额从 50,480 降到 50,280。本轮在 390px 和 1280px 以 Pro、无自备渠道的测试数据打开同一构建入口，核对卡片和页尾。旧构建两条断言失败，修后两条通过。[390px 插件页](ja-workspace-evidence/pro-image-prices-390.png) · [1280px 插件页](ja-workspace-evidence/pro-image-prices-1280.png)

### 赠送会员弹窗

管理列表根据同步得到的 `proUntil` 判断 Pro。弹窗从用户会员接口读取 `planUntil` 和赠送记录，两种账户后端都只返回总有效期。日语弹窗现在把该值直接显示为「現在の有効期限」，没有有效期限时显示「有効なメンバーシップなし」。赠送后的日期仍从当前总有效期顺延。390px 和 1280px 的回归都使用列表显示为 Pro、接口返回总有效期的同一用户，并核对当前日期和赠送后的日期。旧构建两条断言失败，修后两条通过。[390px 弹窗](ja-workspace-evidence/pro-gift-expiry-390.png) · [1280px 弹窗](ja-workspace-evidence/pro-gift-expiry-1280.png)

本轮 `pnpm check` 通过 lint、类型检查、2,754 项 Worker 测试、658 项客户端测试、构建与 SEO。OpenClaw 27 项通过。用本地构建 Worker 检查了 98 个 HTTP 响应及 11 个入口资产哈希，并扫描 383 个构建文件。14 次日语私有壳请求均返回 200、`ja-JP` 和 `noindex`。四张新增内部截图直连返回 404，匿名 `/api/docs` 返回 401，公开文档和构建资产未包含内部文档内容。[HTTP 与资产记录](ja-workspace-evidence/http.json)

完整 Chromium 回归 13 套共 725 项通过，其中日语工作台 126 项。内部证据只收录本轮两项各自的手机和桌面截图。

## 第三十四轮返工

### 日语 DS Chat 内置模型计费说明

内置 DeepSeek Flash 使用提供元报告的用量。DS Chat 的搜索规划和最终回复各调用一次模型，Worker 汇总用量后统一结算。日语插件页尾和内置 DS Chat 测试弹窗共用 Pro 计费说明，明确用量包含摘要和工具调用，合计后向上取整到 0.001 credits。自备模型的测试弹窗沿用输入和最终回复计量说明。

390px 和 1280px 的回归均核对页尾及内置模型弹窗，修前两条失败、修后两条通过。三种自备模型预览和两种视口的生图计费回归也通过。[390px 页尾](ja-workspace-evidence/pro-ds-chat-billing-390.png) · [1280px 页尾](ja-workspace-evidence/pro-ds-chat-billing-1280.png) · [390px 弹窗](ja-workspace-evidence/pro-ds-chat-test-billing-390.png) · [1280px 弹窗](ja-workspace-evidence/pro-ds-chat-test-billing-1280.png)

### 日语 DS Chat 低余额回执

预览 API 将 `locale` 传到 Worker。Worker 在结算后按已有阈值判断是否附加余额提示，日语预览现在在生成系统提示时选用日语。回执保留模型回复、来源、`/wx balance` 和会员页补充说明。默认微信回复仍使用原有中文。

本地 Worker 使用模型与搜索替身复现了两次模型调用和一次搜索。两次输入 1,000 和 1,200 tokens，两次输出 50 和 20 tokens，缓存命中为 0。共扣 9.92 credits，钱包与流水一致，余额从 10,005 降至 9,995.08，跨过 20% 阈值。同一条回归在旧 Worker 只因中文尾注失败，新 Worker 通过。390px 和 1280px 的最终构建回放了经过 Worker 用例断言的同一回执，并验证请求发送 `locale: ja`。[390px 回执](ja-workspace-evidence/pro-ds-chat-low-balance-390.png) · [1280px 回执](ja-workspace-evidence/pro-ds-chat-low-balance-1280.png)

### 本轮验证

- `pnpm check` 通过 lint、类型检查、2,755 项 Worker 测试、658 项客户端测试、构建和 SEO。OpenClaw 27 项通过。Chromium 单 worker 跑完 13 套共 727 项，含 128 项日语工作台用例。
- 用本地构建 Worker 核对 106 个 HTTP 响应、11 个资产哈希和 383 个构建文件。固定日语入口及测试任务详情直达、刷新返回 200，带 `ja-JP` 和 `noindex`；六张新增截图的公开直连均返回 404，匿名 `/api/docs` 返回 401，构建资产和公开文档未含内部需求文档。
- 复审范围以 `6e4903e16f193668bc9b99437b50ba03f1b1c047` 为基线，覆盖该基线到交付 HEAD 的全部文件和原九项验收。日志、实际 HTTP 记录及完整差异索引位于 `/tmp/ja-rework34-9268595d/`。

## 第三十五轮返工

### 日语会话中的 Pro 内置生图记录

普通聊天后的单次 `@画图` 调用仍把回复归入原会话。Worker 保存的回复行带内置生图模型标识、单张平台图片和 200 credits 费用。会话原先把当前聊天模型名称用作每条回复的显示名。日语会话现在仅在回复行的模型和平台生图 Markdown 格式都吻合时显示「内蔵画像生成」和「AIが生成した画像」。原始消息、复制内容、会话名称、图片链接及费用保持原值。

390px 与 1280px 回归以评审 Worker 实测回执的格式构造历史，覆盖直达和刷新。旧构建显示 DeepSeek Flash 和中文提示，修后两条通过。测试也验证普通回复与相同 Markdown 的聊天回复保留原文，外部模型和图片服务在评审复现中使用本地替身。[390px 生图记录](ja-workspace-evidence/session-built-in-image-390.png) · [1280px 生图记录](ja-workspace-evidence/session-built-in-image-1280.png)

### 免费会话页的升级提示

日语会话页的付费功能标签、说明和账单入口现在都明确列出 Plus 和 Pro。与账单和价格页的权益一致。评审在本地 Worker 验证了 Free 请求会话列表返回 403，Plus 与 Pro 均可打开。390px 与 1280px 回归修前两条失败、修后两条通过，并确认升级链接进入日语账单，免费微信会话指令说明仍可见。[390px 免费会话页](ja-workspace-evidence/session-free-gate-390.png) · [1280px 免费会话页](ja-workspace-evidence/session-free-gate-1280.png)

### 本轮验证

- `pnpm check` 通过 lint、类型检查、2,755 项 Worker 测试、658 项客户端测试、构建和 SEO。OpenClaw 27 项通过，Chromium 13 套共 731 项通过，含 132 项日语工作台用例。
- 本地构建实际检查 110 个 HTTP 响应、11 个资产哈希和 383 个构建文件。固定日语入口和测试任务详情直达、刷新带 `ja-JP` 与 `noindex`。新增四张截图公开直连返回 404，匿名 `/api/docs` 返回 401，公开文档和构建产物未包含内部需求文档。
- 完整复审基线为 `6e4903e16f193668bc9b99437b50ba03f1b1c047`，覆盖全部差异和原九项验收。日志、HTTP 记录和完整差异位于 `/tmp/ja-rework35-9268595d/`。

## 第三十六轮返工

### 新建会话与地址

创建接口返回新 ID 后，日语会话页用该 ID 更新地址和当前选中项。保留其他查询参数、同名多值参数以及片段。390px 从列表新建、1280px 从旧详情新建，修前刷新分别退回列表及旧会话，修后都回到新详情。[390px](ja-workspace-evidence/session-created-390.png) · [1280px](ja-workspace-evidence/session-created-1280.png)

### 小薇会话的默认模型

小薇沿用默认模型时，Worker 会话保留空的模型字段，快照另提供所选微信链接的默认模型。日语详情复用小薇现有的模型解析；只在会话属于该微信链接时使用快照的默认值。远程文案只给可识别的远程插件。390px、1280px 的直达和刷新回归均从失败转为通过，匹配配置的模型名和 ID。[390px](ja-workspace-evidence/session-cloud-model-390.png) · [1280px](ja-workspace-evidence/session-cloud-model-1280.png)

### Pro 到期后的内置模型

Pro 到期、剩余 Plus 生效时，Worker 从可用模型中移除内置模型，但保留旧会话和 DS Chat 的配置 ID。日语界面按内置 ID 和已有会员状态识别到期。旧会话复用续费提示，插件详情及测试的 403 `pro_required` 使用同一恢复说明。真正删除的自备模型仍显示「モデル削除済み」。390px、1280px 两条回归从失败转为通过，覆盖旧会话直达和刷新、详情及测试回执。手机恢复说明的高度断言也在截断版本失败、最终版本通过。[390px 会话](ja-workspace-evidence/session-expired-pro-390.png) · [1280px 会话](ja-workspace-evidence/session-expired-pro-1280.png) · [390px 插件回执](ja-workspace-evidence/plugin-expired-pro-390.png) · [1280px 插件回执](ja-workspace-evidence/plugin-expired-pro-1280.png)

### 本轮验证

- `pnpm check` 通过 lint、类型检查、2,755 项 Worker 测试、658 项客户端测试、构建和 SEO。OpenClaw 27 项通过。Chromium 13 套共 737 项，含日语工作台 138 项。浏览器使用基于评审本地 Worker 回执的测试数据，评审中的外部服务使用替身。
- 本地构建检查 119 个 HTTP 响应、11 个资产哈希和 383 个构建文件。17 次日语私有壳返回 200、`ja-JP` 和 `noindex`，其中包括带新会话参数的地址。八张新增内部截图公开直连返回 404，匿名 `/api/docs` 返回 401。
- 完整复审基线为 `6e4903e16f193668bc9b99437b50ba03f1b1c047`，覆盖全部差异及原九项验收。日志、HTTP 记录和完整差异位于 `/tmp/ja-rework36-9268595d/`。

## 第三十七轮返工

### 删除会话后的地址

Worker 删除会话后，旧地址仍指向已删 ID，但新列表已选中剩余会话。日语页面用同一个选中结果更新详情与地址。返回列表或删除最后一条时只移除 `id`，其余参数和片段保留。390px 和 1280px 的回归覆盖从新建后的详情删除、刷新剩余会话及删除最后一条。手机版另核对返回列表，随后重新打开会话仍保留原参数。两个视口修前失败、修后通过。[390px 删除后](ja-workspace-evidence/session-after-delete-390.png) · [1280px 删除后](ja-workspace-evidence/session-after-delete-1280.png)

### 跨微信链接查看小薇会话

小薇沿用默认模型的会话只记录所属微信链接。快照提供当前管理链接的默认模型 ID。管理微信 B 时打开微信 A 的会话，详情显示「このWeChatリンクの標準モデルを使用」。切回 A 后，详情恢复显示 A 的模型。390px 和 1280px 的用例分别核对直达、刷新和切回 A，修前均误报模型不可用，修后均通过。[390px 会话](ja-workspace-evidence/session-other-link-default-390.png) · [1280px 会话](ja-workspace-evidence/session-other-link-default-1280.png)

### 本轮验证

- 两项阻塞共四条浏览器回归，旧构建四条失败，修后四条通过。重点回归 10 项通过，含既有的新建会话、单连接默认模型和 Pro 到期场景。回归使用评审本地 Worker 回执构造的浏览器数据。
- `pnpm check` 通过 lint、类型检查、2,755 项 Worker 测试、658 项客户端测试、构建及 SEO。OpenClaw 27 项通过。Chromium 13 套共 741 项通过，含 142 项日语工作台用例，上一轮 737 项具名用例均保留。
- 本地 Worker 检查 123 个页面和接口响应、11 个资产哈希及 383 个构建文件。17 次日语私有壳返回 200、`ja-JP` 和 `noindex`，四张本轮新增内部截图公开直连返回 404。
- 完整复审基线为 `6e4903e16f193668bc9b99437b50ba03f1b1c047`，覆盖全部差异和原九项验收。日志及范围清单位于 `/tmp/ja-rework37-9268595d/`。

## 第三十八轮返工

### 单笔 credits 金额

评审的本地 Worker 使用内置 Flash，计量记录为 23,765 输入、0 缓存和 355 输出，共 100,740 个计量单位。会话和角色测试返回 100.74 credits，流水为 −100.74。日语会话、插件回执和额度明细现在共用单笔金额格式，最多显示三位小数并省略尾随的零。内置用量及上下文整理说明使用同一格式。账单统计卡仍按原规则显示 101。390px 和 1280px 的浏览器回归在旧构建均失败，修后均通过，覆盖直达、刷新、三位小数、整数及统计卡。

[390px 会话](ja-workspace-evidence/pro-receipt-session-390.png) · [390px 流水](ja-workspace-evidence/pro-receipt-ledger-390.png) · [390px 角色测试](ja-workspace-evidence/pro-receipt-roleplay-390.png) · [1280px 会话](ja-workspace-evidence/pro-receipt-session-1280.png) · [1280px 流水](ja-workspace-evidence/pro-receipt-ledger-1280.png) · [1280px 角色测试](ja-workspace-evidence/pro-receipt-roleplay-1280.png)

### 内置 Flash 角色测试的失败提示

评审模拟内置 Flash 上游返回 402，本地 Worker 返回 502 和 `model_http_error`，并确认钱包余额不变。日语词典按 Worker 的完整消息翻译内置聊天暂不可用、稍后重试和本次未扣费。390px 和 1280px 的直达和刷新后重试回归均由失败转为通过，自备渠道的同码错误仍显示原通用提示。

[390px 失败回执](ja-workspace-evidence/builtin-roleplay-unavailable-390.png) · [1280px 失败回执](ja-workspace-evidence/builtin-roleplay-unavailable-1280.png)

### 本轮验证

- 四条新增浏览器回归修前均失败、修后均通过。浏览器使用评审本地 Worker 的回执格式，评审中的外部模型服务使用替身。
- `pnpm check` 通过 lint、类型检查、2,755 项 Worker 测试、658 项客户端测试、构建及 SEO。OpenClaw 27 项通过。Chromium 13 套共 745 项通过，含日语工作台 146 项，保留上一轮全部 741 项具名用例。
- 本地 Worker 核验 134 个 HTTP 响应、11 个资产哈希及 383 个构建文件。日语私有页和任务详情带 `ja-JP` 与 `noindex`，本轮八张内部截图公开直连均返回 404。
- 完整复审使用基线 `6e4903e16f193668bc9b99437b50ba03f1b1c047`，覆盖原九项验收。日志及完整差异位于 `/tmp/ja-rework38-9268595d/`。

## 第三十九轮返工

### 自备生图模型的会话记录

Plus 账户在使用「回答模型」的普通微信会话发送 `@画图 猫を描いて`。本地 Worker 保存自备模型 `qwen-image-3.0`、原始平台图片 Markdown 和 5.002 credits。日语会话读取用同一会话已完成的生图回执识别原始助手消息，直接显示记录中的模型 ID，并为图片提供「AIが生成した画像」。再次引用同一 Markdown 的普通回答保留会话显示名和原有替代文字。复制仍使用原始 Markdown，原图链接、费用、权限和存储结构保持原样。Worker 回归覆盖历史分页及资产过期后的来源识别。外部服务使用测试替身。

[390px 生图回复](ja-workspace-evidence/session-self-supplied-image-390.png) · [1280px 生图回复](ja-workspace-evidence/session-self-supplied-image-1280.png)

### 本轮验证

- Worker 新用例修前缺少来源标记，修后生图套件 31 项通过。两条 Chromium 回归在旧构建的直达及刷新均复现模型名和替代文字错误，修后两条通过。
- `pnpm check` 通过 lint、类型、2,756 项 Worker 测试、658 项客户端测试、构建和 SEO。OpenClaw 27 项通过。Chromium 747 项通过，含日语 148 项，上一轮 745 个具名用例均保留。
- 本地 Wrangler 验证 136 个 HTTP 响应、11 个资产哈希及 383 个构建文件。日语私有壳返回 200、`ja-JP` 和 `noindex`，内部文档和截图直连返回 404。
- 独立复审覆盖 `6e4903e16f193668bc9b99437b50ba03f1b1c047` 到最终 HEAD 的完整差异与原九项验收。证据位于 `/tmp/ja-rework39-9268595d/`。

## 第四十轮返工

### 普通会话逐条显示实际模型

Plus 账户使用「回答模型」时，评审通过本地 Worker 发送普通提问、`@alt 次の質問` 和普通提问。外部模型使用测试替身。三次实际请求与 `session.messages` 返回的模型依次为 `chat-model`、`alternate-model`、`chat-model`，费用分别为 0.017、0.019、0.022 credits。旧页面把默认显示名传给三条回复，中间一条只有悬浮提示使用实际模型 ID。

日语普通会话现在逐条比较记录中的模型 ID 与默认模型。匹配时保留用户命名，切换模型的回复直接显示记录中的 ID。缺少模型 ID 的旧记录保留原有回退。插件名称、生图来源、用户内容、费用、存储和结算均沿用原逻辑。

390px 和 1280px 的回归重放上述 Worker 回执，分别核对直达和刷新。旧构建四次均复现中间回复误标，原文、模型 ID 提示和费用断言均通过。
修复构建的相同四次回放均通过，三条标签依次显示「回答模型」、`alternate-model`、「回答模型」。

[390px 会话记录](ja-workspace-evidence/session-model-switch-390.png) · [1280px 会话记录](ja-workspace-evidence/session-model-switch-1280.png)

### 本轮验证

- `pnpm check` 通过 lint、类型检查、2,756 项 Worker 测试、658 项客户端测试、构建及 SEO。OpenClaw 27 项通过。
- Chromium 13 套 749 项通过，含日语工作台 150 项。与上一轮 747 个具名用例逐一比对，全部保留。
- 本地 Worker 核对 138 个 HTTP 响应、11 个资产哈希及 383 个构建文件。日语私有页和任务详情返回 200，并保留 `ja-JP` 和 `noindex`。内部文档与截图直连返回 404。`pnpm check:public` 通过。
- 独立复审使用基线 `6e4903e16f193668bc9b99437b50ba03f1b1c047`，覆盖最终 HEAD 的完整差异、二进制截图和原九项验收。修前、修后与完整差异证据位于 `/tmp/ja-rework40-9268595d/`。

## 第四十一轮返工

Plus 账户在微信用 `/use tabi` 进入角色「旅人」，发送普通提问、`@alt 次の質問` 和普通提问。本地 Worker 使用模拟模型服务，请求与会话记录均为 `chat-model → alternate-model → chat-model`，计量依次归属角色插件、普通聊天、角色插件。旧页面把角色名及头像传给了所有回复，中间一条只有悬浮提示显示真实模型。

日语会话按角色绑定的模型与消息所存的模型 ID 判断署名。两者明确不同时显示记录里的实际模型 ID，并使用默认消息头像。正常角色回复、开场白和信息不足的历史记录沿用原署名，生图继续使用原有来源识别。消息原文、费用、权限和服务端存储未改动。

[390px 角色会话记录](ja-workspace-evidence/role-model-switch-390.png) · [1280px 角色会话记录](ja-workspace-evidence/role-model-switch-1280.png)

### 本轮验证

- 同一组 Chromium 断言在旧构建 2/2 失败、新构建 2/2 通过，分别覆盖手机和桌面直达及刷新。角色开场白、用户内容、模型 ID 提示及三笔费用 0.039、0.019、0.044 credits 均保持。评审的本地 Worker 用例复跑通过，验证实际模型、角色提示、有无角色计量归属及费用。
- `pnpm check` 通过 lint、类型检查、2,756 项 Worker 测试、658 项客户端测试、构建及 SEO。OpenClaw 27 项通过。Chromium 751 项通过，含日语工作台 152 项，既有 749 个具名用例全部保留。
- 本地 Worker 验证 140 个 HTTP 响应、11 个资产哈希和 383 个构建文件。日语私有页保留 `ja-JP` 与 `noindex`，内部文档和截图直连均返回 404。
- 证据位于 `/tmp/ja-rework41-9268595d/`。复审从 `6e4903e16f193668bc9b99437b50ba03f1b1c047` 到最终 HEAD，覆盖完整差异、二进制截图和原九项验收。

## 第四十二轮返工

修改角色绑定的模型会同步更新会话当前模型。旧页面用当前模型解释历史回复，换绑后会错标过去的作者和头像。Worker 现在在写入角色会话的模型回复时，将消息 ID 和本次是否调用该角色一并保存到已有的运行回执。会话 API 按消息 ID 读取归属，因此相同的回复正文也不会串用署名。日语会话优先使用这份归属。开场白、生图、原文、费用和权限维持原有行为。

修复前创建的历史回复缺少消息与调用的直接关联，继续使用原有回退。没有改写旧记录，也没有增加数据库迁移。

[390px 换绑前](ja-workspace-evidence/role-rebind-before-390.png) · [390px 换绑后](ja-workspace-evidence/role-rebind-after-390.png) · [1280px 换绑前](ja-workspace-evidence/role-rebind-before-1280.png) · [1280px 换绑后](ja-workspace-evidence/role-rebind-after-1280.png)

- 修前 Worker 缺少三条回复的归属，390px 和 1280px 的 Chromium 用例在换绑后均复现错误。修后 Worker 核实三条同文回复的角色归属、分页、旧回执兼容及不变的扣费记录。两条浏览器回归分别覆盖换绑前后的直达和刷新，保留开场白、原文、模型提示和三笔费用。
- `pnpm check` 通过 lint、类型检查、2,757 项 Worker 测试、658 项客户端测试、构建和 SEO。OpenClaw 27 项、Chromium 753 项通过，包含日语工作台 154 项及全部 751 项既有用例。上游模型使用测试替身。
- 本地 Worker 核验 144 个页面和接口响应、11 个资产哈希及 383 个构建文件。私有壳保留 `ja-JP` 与 `noindex`，内部文档与截图直接请求均返回 404。
- 证据在 `/tmp/ja-rework42-9268595d/`。独立复审覆盖基线 `6e4903e16f193668bc9b99437b50ba03f1b1c047` 到最终 HEAD 的完整差异、截图与原九项验收。

## 第四十三轮返工

角色删除会保留会话和历史消息。读取旧回执时，Worker 通过会话及消息 ID 恢复已经记录的归属，无需查询已删除的角色。DS Chat 会话通过 @ 快捷名调用普通模型时，Worker 在同一事务中把实际调用与回复消息 ID 写入现有运行回执。日语会话根据这条记录显示实际模型 ID 和默认头像。正常插件回合、角色开场白、生图来源以及缺少消息关联的历史回退保持原样。旧回执继续可读，无需迁移或补写。消息内容、权限和扣费不变。

[删除角色后 390px](ja-workspace-evidence/role-deleted-390.png) · [删除角色后 1280px](ja-workspace-evidence/role-deleted-1280.png) · [DS Chat 390px](ja-workspace-evidence/ds-chat-one-off-390.png) · [DS Chat 1280px](ja-workspace-evidence/ds-chat-one-off-1280.png)

- 本地 Worker 两条回归修前均失败，修后均通过。实测覆盖角色删除前后同一消息的归属与分页、旧回执兼容，以及 DS Chat 中普通模型的请求参数、计量归属和消息费用。上游使用测试替身。
- Chromium 四条定向回归修前均失败，修后均通过。覆盖两种视口的直达和刷新，验证署名、头像、原文和费用。
- `pnpm check` 通过 lint、类型检查、2,758 项 Worker 测试、658 项客户端测试、构建及 SEO。OpenClaw 27 项通过。Chromium 757 项通过，含日语工作台 158 项，上一轮 753 项全部保留。
- 本地 Worker 核验 148 个页面和接口响应、11 个资产哈希及 383 个构建文件。私有页面保留 `ja-JP` 与 `noindex`，内部文档和截图的直连均返回 404。
- 证据在 `/tmp/ja-rework43-9268595d/`。独立复审从 `6e4903e16f193668bc9b99437b50ba03f1b1c047` 覆盖至最终 HEAD，包含完整差异和原九项验收。

## 第四十四轮返工

微信通过 @ 快捷名发起单次调用时，Worker 在保存回复的事务中比较实际调用与会话插件的实例 ID。实例不同或实际调用为普通模型时，把回复的消息 ID 和 `pluginReply: false` 写入现有运行回执。日语会话继续用该标记显示实际模型 ID 和默认头像。角色本人回合仍记录角色归属，同一非角色插件的回合和无关联旧回执继续沿用原有显示。

[个人助理 390px](ja-workspace-evidence/one-off-personal-assistant-390.png) · [个人助理 1280px](ja-workspace-evidence/one-off-personal-assistant-1280.png) · [DS Chat 390px](ja-workspace-evidence/one-off-web-research-390.png) · [DS Chat 1280px](ja-workspace-evidence/one-off-web-research-1280.png)

- 本地 Worker 测试修前 2 项均缺少归属标记，修后通过。个人助理会话以无工具的普通模型调用回复，费用为 0.016 credits。DS Chat 会话的 A、B 共用同一个模型，单次调用按实例 B 计量，费用为 0.051 credits。原会话、消息、费用和链接保持不变。上游模型和搜索使用测试替身。
- 用两次 Worker 运行的接口回执回放 Chromium。四项用例修前均失败，修后均通过。两种视口各核对直达和刷新，合计八次，覆盖实际模型 ID、默认头像、原文、来源链接和费用。
- `pnpm check` 通过 lint、类型检查、2,760 项 Worker 测试、658 项客户端测试、构建和 SEO。OpenClaw 27 项通过。Chromium 761 项通过，含日语工作台 162 项，上一轮 757 项全部保留。
- 本地 Worker 核验 152 个 HTTP 响应、11 个资产的哈希和 383 个构建文件。日语私有壳仍为 `ja-JP` 和 `noindex`，内部说明和截图直接访问均返回 404。
- 独立复审从 `6e4903e16f193668bc9b99437b50ba03f1b1c047` 覆盖至最终 HEAD，包含完整差异和原九项验收。证据目录为 `/tmp/ja-rework44-9268595d/`。

## 第四十五轮返工

在个人助理会话里用「@云」发起单次云任务时，任务完成后会把回复保留在原会话。旧结算回执只保存正文和费用，日语会话因此沿用了个人助理的署名和头像。

云任务结算在原有事务中比较实际调用实例与会话插件实例。实例不同时，将可见回复的消息 ID 和归属标记写入现有运行回执，日语会话继续用已有规则显示实际来源和默认头像。原文、费用、权限、同实例回执以及旧记录的回退行为保持不变，无需迁移或补写历史。

[390px 云任务回复](ja-workspace-evidence/one-off-cloud-agent-390.png) · [1280px 云任务回复](ja-workspace-evidence/one-off-cloud-agent-1280.png)

- 本地 Worker 从「/use helper」和「@云」复现。修前会话 API 缺少归属标记，修后可按消息 ID 关联实际调用。「云端 Agent」的计量仍为 16 units，消息仍为 0.016 credits。云任务入口和结算的 134 项定向测试通过。上游结果使用测试替身。
- 相同的浏览器断言覆盖 390px 和 1280px 的直达和刷新。修前两项均显示个人助理署名和头像，修后核对实际来源、默认头像、原文和费用。
- 全量检查通过 lint、类型检查、2,761 项 Worker 测试、658 项客户端测试、构建及 SEO。OpenClaw 27 项、Chromium 763 项通过，包含日语 164 项，原有 761 项全部保留。
- 本地 Worker 核验 154 个页面和接口响应、11 个资产哈希及 383 个构建文件。日语私有壳仍为 ja-JP 和 noindex，内部文档与截图直连均返回 404。
- 完整复审从基线 6e4903e16f193668bc9b99437b50ba03f1b1c047 到最终 HEAD，覆盖全部差异及原九项验收。证据位于 /tmp/ja-rework45-9268595d/。

## 第四十六轮返工

在个人助理会话通过「@claw」发起单次 OpenClaw 调用，回复仍保存在原会话。远程回复现在在原事务内比较实际调用实例和会话插件实例。不同实例的可见任务回复会在现有运行回执保存消息 ID 和 `pluginReply: false`。日语会话沿用此标记显示 OpenClaw 署名和默认头像。消息原文、同实例回复、主动推送、旧回执、费用及权限保持原有行为。

[390px OpenClaw 回复](ja-workspace-evidence/one-off-openclaw-390.png) · [1280px OpenClaw 回复](ja-workspace-evidence/one-off-openclaw-1280.png)

- 本地 Worker 从「/use helper」和「@claw」走到领取任务、收取结果和重复上报。修前仅缺少归属，修后会话 API 可按消息 ID 关联。原会话与内容保留，仍为 0.016 credits，重复事件返回原回执且余额只扣一次。远程结果使用测试替身。
- 两条 Chromium 回放在修前均复现了个人助理的署名和头像。修后同样的断言核对两种视口的直达与刷新，四次均显示 OpenClaw、默认头像及原文和费用。
- `pnpm check` 通过 lint、类型检查、2,762 项 Worker 测试、658 项客户端测试、构建与 SEO。OpenClaw 连接器 27 项、Chromium 765 项通过，含 166 项日语工作台测试，已有 763 项全部保留。
- 本地 Worker 核验 158 个 HTTP 响应、11 个资产哈希和 383 个构建文件。日语私有壳保留 ja-JP 和 noindex，内部文档与截图直连均为 404。
- 完整复审从基线 `6e4903e16f193668bc9b99437b50ba03f1b1c047` 覆盖至本轮最终 HEAD，包含原九项验收。证据位于 `/tmp/ja-rework46-9268595d/`。
