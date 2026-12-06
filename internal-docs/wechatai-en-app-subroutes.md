# wechatai 英语工作台子路由本地化需求评估

评估日期为 2026-11-27。当前卡为 `b834d2fa-8196-4154-8a1e-18d6e56722bb`，标题为「wechatai 工作台英语子路由本地化（/en/app/*）」。仓库为 `moutsea/wechatai`，PR 基线为 `main`。

## 评估结论与交付责任

本卡可作为一个原子任务，交付一个 PR。唯一目标是使英语工作台的现有页面可直接访问、导航保持英语、产品界面使用英语。路由登记、静态壳、导航链接、文案和回跳共同构成这一用户流程，允许在同一个 PR 中一次评审和整体回滚。

预估规模为大，需覆盖 12 个静态入口、一个动态详情路由及其现有弹窗和管理页签。按代码调用链分批串行评审，最终对同一 base/head 做整卡验收。文件数和行数不作为拆卡标准。

风险级别为中。若需要调整 `authReturnPath`，该小段按安全敏感项审查。账单和管理页仅接入本地化展示，评审须核对金额、权限判断和操作请求。

PR 负责人为本卡「开发中」承接人 Codex，agent profile 为 `92d67037-1df0-4f19-bf5e-8cb0c4965f2b`。该负责人负责一个分支、一个 PR、测试证据和返工。工作流的独立评审负责最终 HEAD 的整卡审查，「开 PR」阶段负责推送或复用本卡 PR，并核对 OPEN 状态。用户要求禁止合并和部署，该限制随本卡全流程有效。

用户已于 2026-11-27 选择「沿用权限行为并补回跳」，需求与验收现已明确。卡面于 2026-11-27 23:55 解除了日语依赖，2026-11-30 工具读回依赖为空。本卡以独立 main 分支推进。下方按时间倒序记录返工、首轮交付及早期阻塞。

## PR #62 独立评审返工（基线 10fd3a4，AC3、AC7）

每日待办提醒的标题可在 **My records → Reminders** 中编辑。此前，从 **Notes → To-do list** 单独修改提醒时间时，表单会把创建时的默认标题一并提交，覆盖用户命名。现在只在创建时提交默认标题和日期；更新已有记录时沿用原 ID 与修订号，只提交启用状态和新的提醒时间。

390px 回归把标题改为「交接班清单」，再将 09:30 改为 10:30。修前刷新后读到 `Today's to-dos`，修后重新打开记录可看到原名和新时间。将浏览器的三次写入字段交给本地账户服务，SQLite 读回同一条记录，修订 2、3 均保留自定义标题。[刷新后的提醒记录](evidence/en-workspace/daily-reminder-title.png)

## PR #62 独立评审返工（基线 fe716ef，AC3）

免费账户已用满三个渠道时，从英语渠道页点击 **Add channel → Import from KimiSeek**，账户服务返回 HTTP 403 和 `channel_limit`。弹窗与 toast 现在复用现有英语限额提示，指引用户删除闲置渠道或查看套餐。390px 回归从导入按钮发起请求，核对两个位置的完整提示。[390px 满额导入提示](evidence/en-workspace/kimiseek-channel-limit.png)

## PR #62 独立评审返工（基线 111fc31）

个人助理和 DS Chat 使用原始回执结算，英语预演沿用同一输出上限。模型、输入及工具结果相同时，两种语言的测试账户余额扣减相等。对应回归覆盖笔记草稿和搜索成功但读取来源失败的部分回答。

渠道页 Test model 将请求语言传到测试回复组装处。HTTP 回归同时覆盖短回复、超过 64 token 的回复以及无 locale 的原有调用。

KimiSeek 回调的流程 Cookie 丢失或过期时，仅从当前账户读取对应流程的语言来生成重试提示。HTTP 回归核验 400、未访问上游、流程仍待认领，以及成功回调后重复打开时的提示。

删除当前 OpenClaw 配置后，微信详情根据快照中的插件 ID 与配置列表显示 Deleted plugin。服务端用例从 /use claw 进入并删除配置，浏览器回归核对刷新后的标签，以及与系统标签同名的真实配置。

英语生图预演把页面语言传至账户服务，由生成图片 Markdown 的位置输出 AI-generated image。账户用例核对中英文替代文本、资源 ID 与资源可读性；浏览器从配置弹窗发起请求，按可访问名称定位结果图片。

英语公开页的条款、价格、账户菜单和使用指南沿用原有 /app/* 深链，Open workspace 仍到 /en/app。工作台继续使用现有 localizedHref 和本地化 base。公开页相关断言核对预渲染 HTML 与登录菜单的实际 href。

## 2026-12-06 第二十次独立评审返工（AC3）

英语个人助理的 **Test configuration** 从本次已校验的草稿生成预演回执。例如新建笔记显示 **Would create note: Friday groceries**，下方说明测试不会保存记录或发送提醒。模型无记录操作时保留原回复。账户回归核对完整回执、实际扣费、记录数与修订号。[390px 笔记预演回执](evidence/en-workspace/personal-preview-note.png)

英语 **DS Chat → Test configuration** 将页面语言传到来源清单和输出上限提示。来源标题与地址来自检索结果，用户可看到模型回复和本次实际结算。账户回归核对完整来源清单、64 token 截断结果及前后余额差。[390px 来源清单](evidence/en-workspace/ds-preview-sources.png) · [390px 截断提示](evidence/en-workspace/ds-preview-limit.png)

## 2026-12-06 第十九次独立评审返工（AC3）

英语插件页的个人助理 **Test configuration** 将本页语言交给测试接口。账户服务在模型试运行完成后附上英语说明，告知笔记、账目及提醒不会保存，也不会发送提醒。回归覆盖原始模型文字、实际计费和试运行后为空的记录库。[390px 试运行结果](evidence/en-workspace/personal-preview-en.png)

英语渠道页点击 **Test model** 时，服务端向上游请求回复 **Connection successful**。同一路径的无请求体调用沿用中文测试指令。模型返回值与实际扣费由界面直接展示。[390px 模型测试结果](evidence/en-workspace/test-model-success-en.png)

英语微信页点击 **Get QR code** 后立即点击 **Generate new QR code**，接口返回 429 和 `qr_cooldown`。页面提示从上次申请起等待 30 秒再生成新码。[390px 二维码冷却提示](evidence/en-workspace/qr-cooldown-en.png)

## 2026-12-06 第十八次独立评审返工（AC3）

已关联 KimiSeek 的用户在英语渠道卡点击 **Top-up** 时，充值流程记录英语。上游 503 后，微伴回调和原渠道页都指引用户回到 **Channels and models** 再点 **Top-up**。HTTP 回归在已关联的本地账户验证回调正文、失败状态和重新发起充值；390px 浏览器回归核对两次按钮请求以及原页可见提示。[充值失败后的重试提示](evidence/en-workspace/kimiseek-top-up-failure.png)

小薇会话使用微信默认文本模型时，删除唯一模型后，账户快照的当前会话会返回空的渠道 ID 和系统标签「执行模型不可用」。英语微信页的 **Current entry point** 此时显示 **Task model unavailable**。390px 回归同时验证了恢复同名真实渠道后显示用户保存的中文名称。本地账户回归从微信切换到小薇后删除模型，确认快照状态，并验证后续任务请求未创建任务或扣费。[缺少模型时的微信入口](evidence/en-workspace/wechat-task-model-unavailable.png)

## 2026-12-06 第十七次独立评审返工（AC3）

在英语渠道页首次一键导入 KimiSeek 后，渠道卡显示 **Chinese AI models · KimiSeek**。账户服务按发起导入时保存的语言写入这条默认备注。刷新页面可从账户接口读回同一备注。重新关联已有渠道时保留用户填写的备注。[英语导入后的渠道卡](evidence/en-workspace/kimiseek-import-note.png)

当 KimiSeek 在一键导入时返回 503，微伴回调窗口用发起流程的语言说明连接暂不可用。英语用户可关闭窗口，回到 **Channels and models** 再次导入。HTTP 回归检查了英语和默认语言的回调正文，并验证失败后能重新发起导入。英语回调复用已有错误页面，390px 弹窗完整显示重试指引。[英语回调重试提示](evidence/en-workspace/kimiseek-unavailable-callback.png)

## 2026-12-06 第十六次独立评审返工（AC2、AC3）

从英语渠道页一键导入 KimiSeek，邮箱需验证或域名不受支持时，回调窗口按发起流程保存的语言显示原因和下一步。验证链接保留 `/en/app/channels?new=1`，手动接入链接打开英语指南，两种回调均可返回英语添加渠道弹窗。HTTP 回归覆盖两种错误的中英文回调以及重试。390px Chromium 使用本地 Worker 实际返回的 HTML 核验返回入口。[邮箱验证](evidence/en-workspace/kimiseek-callback-verify.png) · [手动接入](evidence/en-workspace/kimiseek-callback-domain.png)

英语插件页点击 **Check service status** 时，请求携带当前语言。账户服务用本次检查取得的已用次数、每日上限、执行数和并发上限生成英语提示，随后指引用户在微信发送任务验证。服务端用例核对 `cost=0`、用量账本、任务列表和上游调用次数。390px 浏览器另用与旧快照不同的计数，核验结果在当前配置弹窗内清晰可见。[云端助手服务状态](evidence/en-workspace/cloud-service-status-en.png)

在微信通过 `/use claw` 切换到 OpenClaw 后，账户快照中的空渠道 ID 和系统入口名标识远程入口。英语微信连接页以 **Remote agent** 显示该入口。390px 回归同时核验插件的自定义名称，以及切换到同名模型渠道并刷新时保留的中文渠道名。[微信当前入口](evidence/en-workspace/wechat-remote-entry-en.png)

## 2026-12-05 第十五次独立评审返工（AC3）

英语渠道页保存后自动导入或点击 **Fetch available models** 时，新模型与手动添加共用英语默认系统提示词。KimiSeek 一键关联在本地关联流程保存所选语言，并在首次导入时使用同一默认值。重复获取目录保留已有提示词。服务端回归读取本地模型上游收到的 system 消息，手机浏览器对照手动添加及导入后的编辑框。[导入模型的系统提示词](evidence/en-workspace/imported-model-prompt.png)

首次导入模型会在尚未绑定微信的账户创建会话，关联 ID 为 `default`。如果当前链接列表找不到会话的链接，英语列表与详情统一显示 **No linked WeChat connection**。390px 回归核对列表、打开详情及刷新后的结果。[未关联微信的会话](evidence/en-workspace/session-default-title-en.png)

英语空账户点击 **Get QR code** 时，首次自动创建的微信链接以 **My WeChat** 入库。选择器和刷新后的标题显示该名称。HTTP 回归验证改名为「我的微信」后再请求绑定仍保留手填名称，并复用有效二维码。[首次绑定链接](evidence/en-workspace/first-wechat-link-en.png)

## 2026-12-05 第十四次独立评审返工（AC3）

Plus 用户在英语会话页新建会话并留空名称时，列表、详情和搜索使用 `New conversation`。概览的最近会话和微信页的当前会话沿用同一显示规则。手工命名为「新的对话」时保留原文，未命名会话收到第一条消息后继续按原逻辑自动命名。[默认会话标题](evidence/en-workspace/session-default-title-en.png)

OpenClaw 返回原生 `/new` 或 `/reset` 命令后，英语会话页会显示对应命令和平台保留历史的英语分隔线。服务端回归通过连接器处理命令并回读持久化历史，390px 浏览器检查了刷新后的分隔线，以及与系统提示同文的用户和模型消息。[原生命令分隔线](evidence/en-workspace/session-native-command-en.png)

## 2026-12-05 第十三次独立评审返工（AC3）

英语会话页点击 **Conversation actions → Reset context → Confirm** 后，服务端保存一条重置上下文的系统消息。会话页在操作完成及刷新后都从历史接口读取这条记录，现在用英语显示分隔线，说明之前的消息不会再发送给模型。用户消息和模型回复按原文展示。390px 浏览器回归使用带四条中文消息的 Plus 会话，核对重置后和刷新后的分隔线与四条消息正文。[会话重置分隔线](evidence/en-workspace/session-reset-en.png)

## 2026-12-05 第十二次独立评审返工（AC3）

**删除回答模型或渠道。** 英语确认框说明哪些模型、会话消息和关联插件配置会永久删除。个人助理配置及其记录保留，重新选择回答模型后即可继续调用。两种删除操作都经过浏览器确认框验证和服务端持久化测试，删除后原笔记仍能读取，也能新增记录。[删除模型](evidence/en-workspace/delete-model-en.png) · [删除渠道](evidence/en-workspace/delete-channel-en.png)

**普通模型服务商余额不足。** 在英语渠道页点击 **Test model**，普通服务商返回 402 时，页面提示去所选服务商核对余额与计费状态，说明模型 API 费用由服务商单独结算，本次未扣 Wechatai credits。浏览器回归使用服务端生成的 `upstream_payment_required` 响应。[服务商计费提示](evidence/en-workspace/test-model-provider-402.png)

**模型测试限流。** 测试刚失败时再次点击 **Test model**，英语弹条提示等待该渠道的冷却期；过去一小时的额度已用完时，弹条提示等到先前的测试移出一小时窗口。两种 429 都按既有错误码翻译。[失败后冷却](evidence/en-workspace/model_test_cooldown.png) · [每小时额度](evidence/en-workspace/model_test_limit.png)

## 2026-12-05 第十一次独立评审返工（AC3）

在英语渠道页点击 **Test model**，服务商返回 401 时，弹条提示核对 API Key、模型名和服务商余额；404 时提示按服务商文档核对 Base URL、协议和模型 ID。两条响应沿用同一个 API 错误码，英语词典按服务端固定消息区分。KimiSeek 402 沿用专用错误码，提示本次未扣微伴 credits，已关联的渠道可从卡片上的 **Top-up** 充值后重试。三个浏览器用例在旧构建 `c733663` 上分别只收到通用错误或余额不足，修后均通过。[401 提示](evidence/en-workspace/test-model-401.png) · [404 提示](evidence/en-workspace/test-model-404.png) · [KimiSeek 充值提示](evidence/en-workspace/test-model-kimiseek.png)

云端返回五份各 1 KiB 的文本文件时，服务端将任务标为失败，计量结果为 `null`。英语任务详情现在提示减少文件数或调整要求后重试，并说明本次未扣微伴 credits，模型 API 费用以服务商账单为准。浏览器回归使用真实 `parseJob` 和 `prepareCloudAgentResult`，同一组文件先验证前四份通过解析，再验证五份触发的失败终态、英语指引和页脚扣费记录。修前详情只显示通用重试提示。[文件超限提示](evidence/en-workspace/task-output-files.png)

## 2026-12-05 第十次独立评审返工（AC3）

已保存的渠道获取模型时，服务端将上游跳转和目录格式不兼容分别报告为 `models_redirect` 和 `models_format`。英语渠道卡现在按这两条固定消息给出对应指引：编辑渠道并填写服务商最终 API 地址，或点击 Add model 手动填写模型 ID。回归覆盖上游 301、HTTP 200 返回非标准目录、修改地址后重新获取以及打开手动添加表单。[跳转提示](evidence/en-workspace/catalog-redirect-en.png) · [目录格式提示](evidence/en-workspace/model-list-format.png)

云任务收到模型拒答时，英语详情提示修改请求后重试，并保留模型的拒答原文。内容过滤导致任务中断时，详情提示缩小任务范围或修改请求。两种提示都说明本次未扣 Wechatai credits。浏览器回归使用服务端 `prepareCloudAgentResult` 生成结果，核对拒答原文、中断草稿未展示、未扣费和恢复指引。[拒答提示](evidence/en-workspace/task-refusal.png) · [内容过滤提示](evidence/en-workspace/task-content_filter.png)

## 2026-12-05 第九次独立评审返工（AC3）

云任务需要补充信息时，英语详情提示补全后重新发送；仅部分完成时，详情保留原始结果并标明只完成了部分工作。两种终态都说明未扣 Wechatai credits。浏览器回归使用服务端 `prepareCloudAgentResult` 生成终态，分别核对原因、请求原文、已有结果和扣费状态。[补充信息](evidence/en-workspace/task-clarification_required.png) · [部分完成](evidence/en-workspace/task-partial.png)

在已保存的渠道点击 `Fetch available models` 时，上游目录返回 404 或 405 会产生 `models_unsupported`。英语渠道卡片提示服务商不提供模型列表，并指向已有的 `Add model`。服务端回归核对 502、错误码和固定消息；浏览器使用相同的 API 响应，等待卡片显示最终提示后打开表单，确认模型 ID 可填写。[渠道提示](evidence/en-workspace/model-list-unsupported.png)

## 2026-12-05 第八次独立评审返工（AC3）

用户在英语账单页点击 `Renew Plus` 时，如果上一笔支付仍在确认，checkout 返回 HTTP 409 和 `payment_processing`。工作台按错误码复用英语价格页的提示，告诉用户稍后刷新。浏览器回归通过真实按钮触发请求，使用本地 checkout 响应验证完整提示。[续费确认提示](evidence/en-workspace/payment-processing-en.png)

英语任务详情按服务端结算结果区分已扣费和未扣费。当输出被截取时，页面保留结果，说明按输入和截取后的输出计费。浏览器测试经服务端实际计量得到 1 个输入 token、64 个输出 token 和 0.103 credits。模型因输出长度限制未完成时，页面提示减少输出或拆分任务，仅在模型上限还可提高时显示设置入口的指引，并保留服务商费用说明。输入或返回图片超过单次 credits 上限时，页面说明未扣费，并提示减少输入、减少返回图片或提高上限后重发。[截取结果的结算提示](evidence/en-workspace/task-settlement-en.png)

## 2026-12-05 第七次独立评审返工（AC3）

云端任务的停止接口返回 HTTP 200 后，会将受理状态记录在任务的 `error` 字段里。英语任务卡按服务端两种受理消息显示等待云端确认或正在取消文件接收，与按钮状态一致。模型鉴权失败时，卡片从同一字段还原更新 API Key 的指引、本次未扣平台 credits 及服务商费用说明；任务用过附件时还会提示重新发送。[模型鉴权失败提示](evidence/en-workspace/cloud-auth-en.png)

在英语渠道页添加 Qwen 并清空可选名称时，保存请求使用输入框显示的默认名 `Qwen (Alibaba Cloud Bailian)`。手填的 `我的 Qwen` 保留原文。浏览器在真实构建上对两次 POST 的 `name` 和保存后的卡片标题逐一断言。[默认名和自定义名](evidence/en-workspace/channel-names-en.png)

## 2026-12-05 第六次独立评审返工（AC3）

英语渠道页保存配置后自动获取模型，以及从渠道卡片手动获取模型，都使用服务端的模型列表鉴权提示。服务商拒绝密钥或读取权限时，两处均提示检查 API Key 和列出模型的权限。浏览器回归先验证连续两次失败，再编辑同一渠道的密钥并成功获取模型。[渠道鉴权提示](evidence/en-workspace/channel-key-en.png)

OpenAI 渠道从 Chat Completions 切换到 Responses 后，原有音频模型保留在列表中。模型行复用工作台已有译文，并让整段指引换行显示协议要求及调整入口。浏览器回归核对英语指引、原始模型名和仍可用的编辑入口。[模型协议提示](evidence/en-workspace/channel-protocol-en.png)

在同一渠道用新显示名添加已有模型 ID 时，英语表单按服务端 `model_exists` 提示选择或编辑已有模型。浏览器回归在提示后打开原模型的编辑器，核对模型 ID 和原显示名。[重复模型 ID 提示](evidence/en-workspace/model-exists-en.png)

## 2026-12-05 第五次独立评审返工（AC2、AC3）

英语渠道页的 KimiSeek 导入遇到邮箱验证要求时，共用验证入口现将本地化后的 `/en/app/channels?new=1` 编入 `returnTo`。修前点「进入工作台」会打开中文渠道页，修后回到英语渠道页并重新打开 Add channel 弹窗。浏览器使用本地 KimiSeek 响应和邮箱成功回调。[验证后的英语渠道弹窗](evidence/en-workspace/kimiseek-return-en.png)

新角色的微信快捷名与已有模型重复时，服务端返回 HTTP 400 和 `shortcut_exists`。英语词典现用该错误码提示快捷名已被模型或插件使用，并请用户另取一个。修前只提示检查表单。回归用例仅将快捷名从 `model0` 改为 `river`，随后保存成功。[快捷名冲突提示](evidence/en-workspace/shortcut-en.png)

V2 角色卡校验失败时，解析器随原错误保留 schema 的字段和原因。英语导入弹窗复用角色表单的字段提示。修前导入 47 字符的角色名只提示重试，修后指出 name 的上限为 40 个字符。在同一弹窗仅缩短名称后，导入成功并清除了错误。中文对照也保留字段及上限。

## 2026-12-05 第四次独立评审返工（AC3）

从英语工作台的 Roleplay 弹窗导入普通 PNG 或语法错误的 JSON 时，解析器能识别具体原因，但英语词典缺少对应消息，使弹窗只提示重试。本轮在原词典补齐同一解析器缺少的 9 条固定错误译文，覆盖 PNG 元数据、编码、文件大小、JSON 语法和世界书条数。

两项浏览器回归分别选择无 `chara` 元数据的 PNG 和截断的 JSON，在旧构建 `106c556` 上都收到 “Could not complete the operation. Try again”。修后两项均通过。前者提示选择带 `chara` 元数据的 PNG 或 V2 JSON，后者指出应修正 JSON 语法。两次在原弹窗改选有效 V2 文件，都成功读入 River 并清除了错误。[PNG 导入提示截图](evidence/en-workspace/card-png-en.png)

## 2026-12-05 第三次独立评审返工（AC2、AC3）

**连接设置的隐私链接（AC2）。** 微信连接页与新增渠道弹窗共用 `ConnectionPrivacy`。修前从两处点击 “Privacy and deletion scope” 都打开中文 `/privacy`。共用链接改用 `localizedHref` 查找当前语言的隐私政策。两项浏览器回归实际点击链接，检查 `/en/privacy`、标题 “Privacy Policy” 和 `lang=en`。[英语隐私政策](evidence/en-workspace/privacy-en.png)

**角色卡版本提示（AC3）。** 导入 V3 JSON 时，解析器已指出需要导出为 V2；英语词典缺少这条消息，界面只提示重试。补入译文后，同一个弹窗会提示 “Export your card as V2, then import it again.”。浏览器用例随后导入相同角色的 V2 文件，核对角色名 River 和错误提示已消失。[英语版本提示](evidence/en-workspace/card-version-en.png)

新增的三项浏览器断言修前三项失败，修后三项通过。全站浏览器 447/447（8.9 分钟），含英语工作台 56 项。首轮 `pnpm check` 在微信回复窗口用例捕获一条预期之外的推送；相同源码单文件复跑 11/11，全量复跑通过 lint、类型检查、2,602 项服务端测试、529 项客户端测试、构建及静态 SEO。OpenClaw 27/27，本地 HTTP SEO 通过，277 个构建文本文件中内部文档标记为零。浏览器使用实际构建及模拟 API。

## 2026-12-05 第二次独立评审返工（AC3）

个人助理和角色编辑页现直接读取本地 schema 返回的字段和原因，显示英语纠正提示。两项浏览器回归在返工前均收到通用的重试提示，修复后两项均通过。账目金额 `12.345` 显示最多两位小数，改为 `12.34` 后列表出现新账目；自建角色漏填设定时指出 description 必填，补上设定后角色保存成功。测试分别断言无效输入发出零次写请求，纠正后仅提交一次，且金额和设定与输入一致。服务端错误继续由原有错误映射处理。

Roleplay 导入 V2 卡时，解析器优先读取卡片扩展中给定的玩家名，缺省时沿用新建角色的当前语言称呼。导入无扩展的 River 卡，修前浏览器期望 `You`、实际为“你”；修后编辑器和保存请求均为 `You`。对照用例给卡片显式填写“你”，界面与保存请求都保留原名。两个用例也校验请求中的原始问候语 `Hello, {{user}}!`，修前一败一过，修后两项均通过。

本轮 `pnpm check` 通过 lint、类型检查、服务端 2,602 项、客户端 529 项、构建和静态 SEO。四个新增用例均使用实际构建资产和模拟 API，分别检查编辑器反馈和写入请求。全站复跑和 CI 回执记录在 [PR #62](https://github.com/moutsea/wechatai/pull/62)。

## 2026-12-05 首次独立评审返工

**管理页签的拒绝访问（AC4）。** 普通账户从书签打开通知、统计或服务器页签时，子页收到 HTTP 403，外层仍显示管理员身份，通知页还提供新建入口。三个子页现在将当前请求的错误告知管理页，英语管理页收到明确的 403 后使用已有的拒绝界面。浏览器回归分别从管理首页和三个页签直达，检查提示与操作，再点 “Back to workspace” 回到 `/en/app`。[390px 通知管理拒绝页](evidence/en-workspace/admin-denied-390.png)

**公开帮助入口（范围第 3 条）。** 微信已连接时的命令速查和 OpenClaw、Hermes、Muse 配置弹窗曾直接打开中文路径。四个入口现通过 `localizedHref` 查找已登记译本。修前四项浏览器断言均拿到中文路径，修后点击同一入口，分别到达 `/en/docs/commands` 和三个 `/en/developers/…` 教程，页面语言均为英语。[从配置打开的 OpenClaw 教程](evidence/en-workspace/openclaw-guide-1280.png)

**登录回跳边界（AC5）。** 原校验先规范化 URL，再按目标白名单判断，因而把 `/en/app/../pricing` 接受为 `/en/pricing`。现在从英语工作台发起的返回路径，在规范化后仍须位于 `/en/app` 内，否则回到 `/app`。直接传入的 `/en/pricing?interval=year#plans` 保留完整目的地。相同回归断言在修前返回 `/en/pricing`，修后返回 `/app`。

本轮全量复跑通过。`pnpm check` 完成 lint、类型检查、服务端 2,602 项、客户端 529 项及构建。全站浏览器 440 项通过（8.7 分钟），含英语专项 49 项。OpenClaw 27 项通过。浏览器使用实际构建页面，微信、支付等外部 API 使用模拟响应。

## 2026-12-04 实现与验证

本次实现始于 2026-12-04，最终验收延续至 2026-12-05（Asia/Singapore）。

当前任务依赖为空，`blocked_by=[]`、`blockers=[]`。日语依赖清理已生效。先前冲突的西语 PR #60 已于 2026-11-30 合入，merge commit 为 `b1e2f0f759651c9838eda2d9dab382f07dbd7106`。韩语回跳修复 PR #61 同日合入，merge commit 为 `44c372794843fde07b6d2b81ead898986669bca3`。开工与交付前查询 OPEN PR 均返回 `[]`。

本卡在独立分支 `feature/b834d2fa-en-app-subroutes` 上实现，实际 base 为 `44c372794843fde07b6d2b81ead898986669bca3`。本地分支已取得该 main 提交中的共用实现。最终 head 和本卡唯一 PR 地址记录在 PR 正文及任务计划中。

### 实际改动

- 将英语接入现有工作台路由、AppProvider base、导航、任务详情登记、静态壳及私有 SEO。覆盖 12 个静态入口、assistants 别名、动态任务详情与未知路径回退。
- 新增英语工作台与内置角色 copy，复用现有取词和错误映射。覆盖页面、10 类插件配置入口、角色编辑、个人记录、提醒、管理页签和共享反馈。检查 1,811 个页面文案引用，缺键为 0。
- 复用安全回跳校验支持英语子页、query 和 hash，复用浏览器账户隔离的账单返回记录保留英语支付返回位置。覆盖普通支付、管理订阅、插件升级及延迟恢复会话。
- 工作台帮助链接指向已登记的英语教程，补齐英语金额与时间展示，并复用现有窄屏换行规则解决余额行间距问题。
- 内置角色的产品文案采用英语表达，其中苏晚晴开场的错字笑话使用英语拼写笑话传达原意。用户自定义名称、模型名、通知正文及任务内容保留原文。

### 验证记录

最终源码的 `pnpm check` 已通过，退出码为 0。lint 与 typecheck 通过，服务端为 `116 passed / 2602 passed`，客户端为 `46 passed / 529 passed`。构建输出 `Prerendered 123 public pages, private route shells and a 404 page.`，SEO 输出 `SEO checks passed: rendered pages, metadata, indexing boundaries and social image.`。

首轮英语浏览器测试发现窄屏间距、角色头像漏译和测试预期问题，已修正并复测。首轮全站测试为 432 通过、1 失败，唯一失败断言仍要求英语账户菜单退回 `/app/billing`。更新为已登记的 `/en/app/billing` 后重跑，最终 `pnpm test:browser` 输出 `433 passed (8.6m)`，退出码为 0，其中英语专项 42 项全部通过。

`pnpm test:openclaw` 输出 `tests 27 / pass 27 / fail 0`，退出码为 0。修改最后一条浏览器预期后，另行复跑 lint 与 typecheck，均退出 0。

`pnpm test:seo http://127.0.0.1:5174` 通过。使用文档规定的 Vite preview 验证实际构建的中英文静态壳、动态详情、HTTP 200、lang 与 noindex，公开页面规范化重定向和 404 边界通过。

额外 HTTP 隔离检查中，`/llms.txt`、`/llms-full.txt`、`/docs`、`/en/docs` 均为 200 且无内部文档。内部需求文档 URL 为 404。源码未注册 `/api/docs`，匿名请求先经过既有 API 鉴权并返回 401，响应无内部文档。构建清理开发凭据后，首次该 API 探测因本地认证配置缺失返回 500。补入仅用于预览的随机测试密钥后完成上述验证，预览进程已停止，临时密钥文件已删除。

构建隔离已扫描 264 个文本产物，内部需求文档标题、卡号及正文标记匹配为 0。仅构建工具配置 `dist/wechatai/wrangler.json` 的 `configPath`、`userConfigPath` 含本机 worktree 路径，扫描时按字段剔除这两个非公开路径。公开资源、客户端与服务端 bundle、文档和索引内容均纳入检查。

运行环境为 Node `22.23.5`、pnpm `10.15.0`。检查期间保留了仓库已有的 Wrangler `redact_query_string` 配置提示和构建 chunk 大小提示。上述命令均按真实退出码与断言结果记录。测试和构建串行执行，各次启动前核对 load、可用内存和主机重活进程，可用内存始终高于 2 GiB。

`git diff --check` 与暂存区差异检查通过。暂存区 `pnpm check:public` 输出 `Public-source check passed for 1235 indexed files (no secret values printed).`，退出码为 0。

### 截图证据

以下截图来自最终构建与测试夹具。

- [桌面账单页](evidence/en-workspace/billing-1280.png)
- [390px 账单页](evidence/en-workspace/billing-390.png)
- [桌面管理统计](evidence/en-workspace/admin-traffic-1280.png)
- [390px 管理统计](evidence/en-workspace/admin-traffic-390.png)

### 验证边界与工作区

浏览器使用实际构建资产和仓库 fake API，覆盖桌面 1280px 与窄屏 390px。支付、微信及模型服务使用模拟边界。本卡交付至独立评审，合并与部署由后续「部署与验收」处理。

Kandev 仓库接管工具在最终复核时仍报告仓库未关联。按工具建议改用 GitHub URL 后返回环境 `5e044df6-e016-48ee-8f0c-13ebbed7e5b9` 未 provisioned，随后接管读回仍失败。本卡使用任务目录中的现有独立 linked worktree 完成实现与验证，GitHub PR 由该分支交付。接管问题需要编排在会话空闲时恢复，具体目录与 repository ID 保留在下方历史记录中。

## 2026-11-30 开发入口复核（历史）

当前远端 main 和本卡 HEAD 均为 `f8c64081fecd9091a39164b9760597226688342e`。本卡分支仍为 `feature/b834d2fa-en-app-subroutes`，已从原评估基线执行 fast-forward，同步 main 已合入的韩语、葡语共用本地化实现。本卡新增提交数为 0。

本轮读取卡面后确认日语依赖已被清理，实际 `blocked_by` 与 `blockers` 均为空。历史计划中的日语 PASS 与合入要求已被这次依赖清理取代。当前 main 包含可复用的 `workspaceLabel`、`workspaceError`、页面 copy 接缝及本地化工作台壳，英语登记仍仅有 `/app`，相关分支仍只支持 ko 与 pt。恢复实现时按当前代码补英语。

GitHub 只读查询返回唯一 OPEN PR #60「wechatai 工作台西班牙语子路由本地化（/es/app/*）」，head 为 `556c16bf7ca1aa83046ed95e8c32f89c4d12f553`，base 为 main。其文件列表与本卡必改接缝直接重叠，包括 `src/client/main.tsx`、`src/client/context.tsx`、`src/client/locale.tsx`、`src/client/workspace.tsx`、`src/client/workspace-copy.ts`、`src/shared/auth.ts`、`src/shared/i18n/index.ts`、`src/shared/seo.ts`、`public/_redirects`、`public/_headers` 及多个工作台页面。该 PR 的 check、secrets、Go backend 检查为 SUCCESS，两个部署检查为 SKIPPED。PR 正文要求保持 OPEN。按卡面同仓串行与文件重叠等待约束，本卡功能写入暂停，恢复需要上述冲突解除或用户明确调整串行约束。

工作树接管再次返回 `VALIDATION_ERROR`，原因是业务仓库未关联到本卡。关联已核实 repository ID 再次返回 `CONFLICT`，原因是当前会话有 active turn。该步骤仍需在本会话空闲后由编排关联仓库，再接管现有 worktree。

本轮 load 快照为 `1.16 / 1.36 / 1.64`，MemAvailable 显示约 23 GiB。沙箱外读取了主机进程摘要。本轮只执行前置核对、独立分支 fast-forward 和需求文档更新。业务源码尚无本卡改动，测试、类型检查、lint、构建和浏览器验收均待实施阶段执行。

同步后的仓库根已有 `AGENTS.md`，已读取其问题复现、复用共用逻辑、回归检查和真实验证记录要求。

## 首次评估时的基线事实

- GitHub `main` 在首次评估的只读查询时为 `3f329352ac0d73da0ee1611ce4169bbfd7fe1443`，本任务 worktree HEAD 相同。
- PR #47「Localize the dashboard and onboarding」已 MERGED，merge commit 为 `f78d953e94fa33dbe19071514d519f0b0eeb9c1d`。
- `gh pr list -R moutsea/wechatai --state open` 在首次评估时返回空列表。这仅表示查询时的状态，开发及开 PR 时仍需重新核对。
- 仓库未发现适用的 `AGENTS.md`。已读 `README.md`、`CONTRIBUTING.md`、`docs/development.md`、包脚本和相关路由、文案、测试。
- `src/client/main.tsx` 的 `appRouteTarget` 只把拆分后路径等于 `/app` 的本地化请求送入 Workspace。`src/shared/i18n/en/dashboard.ts` 也只登记了 `/app`。
- `src/client/workspace.tsx` 已有全部页面组件和 `tasks/:id?`，可以复用。`assistants` 是 Channels 的现有别名，未知子路由当前回到 `/app`。
- `src/client/context.tsx` 提供的 `base` 固定为 `/app`。侧栏、通知铃铛、账单、任务等大量链接通过这个 base 生成，需从这里沿调用链处理。仍有少量硬编码链接，例如 admin 返回按钮与 `src/client/plugin-upgrade.ts` 的返回路径。
- `src/shared/seo.ts` 的 `localizedDashboardPaths()` 仅枚举各语言 `/app`。`scripts/prerender.mjs` 据此生成私有页面壳，`public/_redirects` 的任务详情 rewrite 目前仅覆盖 `/app/tasks/*`。只修客户端路由无法满足生产式直接访问和刷新验收。
- `src/shared/auth.ts` 允许 `/en/app`，当前拒绝 `/en/app/channels` 等子页，并回退 `/app`。`test/auth.test.ts` 对这个回退有明确断言。
- `src/client/pages/admin.tsx` 对已登录但无权限用户显示禁止访问提示。未登录及会话失效的现有入口是 `/login?returnTo=...`。
- 英语 dashboard copy 当前只有 dashboard、onboarding、shell、membership、notices 五组。Channels、Plugins、CloudTasks、Wechat、Sessions、Billing、Credits、Invite、Admin 及部分嵌套组件仍含硬编码中文，需逐项补齐实际界面文案。
- 英语公开教程已由 `src/shared/i18n/en/docs.ts` 登记。工作台帮助链接可复用 `localizedHref` 指向对应 `/en/docs/...`，并保留 query/hash。

## 范围

1. 按既有页面路由补齐英语入口，复用 Workspace 和各页面组件。覆盖如下路径。

   - `/en/app`
   - `/en/app/channels`
   - `/en/app/assistants`
   - `/en/app/plugins`
   - `/en/app/tasks`
   - `/en/app/tasks/:id`
   - `/en/app/wechat`
   - `/en/app/sessions`
   - `/en/app/billing`
   - `/en/app/credits`
   - `/en/app/invite`
   - `/en/app/notices`
   - `/en/app/admin`

2. 工作台内部跳转统一保持 `/en/`，包括侧栏、面包屑对应页面状态、概览卡片、通知入口、插件升级返回、任务详情与返回列表、管理页返回入口和未知子路由回退。复用 `localizedPath`、`splitLocalePath`、`localizedHref` 及现有 base，检查二次加前缀和 query/hash 丢失问题。
3. 工作台发出的公开帮助与定价链接使用已注册的英语目标。API 请求和资源下载仍使用现有 `/api/...` 契约，外部服务地址按原用途保留。
4. 页面文案覆盖标题、说明、按钮、标签、表头、表单、可访问名称、加载、空态、失败提示、校验、确认弹窗及现有管理页签。Plugin 页面包含现有编辑器和记录弹窗，Admin 包含 overview、analytics、users、notices、server 各页签。
5. 优先复用当前 main 已交付的取词接缝和现有 i18n copy。新增英语键放在 `src/shared/i18n/en/copy/` 的现有合适文件或该语言的必要分组中。新增键要适配当前类型约束，避免因 `typeof zh` 的结构要求而复制或改写其他语言文案。
6. 产品提供的状态标签和错误提示使用英语。用户输入、通知正文、聊天记录、模型名及服务端返回的业务数据保持原始内容。错误码已可识别时复用现有映射，原始中文错误消息不得成为英语产品提示的默认回退。
7. 补齐构建生成的静态私有壳、任务详情 rewrite、英文 head 和 noindex。继续沿用现有公开路径白名单，保证工作台私有路由与内部需求文档留在公开索引之外。
8. 按用户已确认的边界补齐英语子页回跳。未登录进入现有 `/login`，returnTo 保留 `/en/app/*`、query 和 hash。已登录无权限显示英语拒绝提示及返回 `/en/app` 的入口。仅小幅扩展安全回跳校验，复用当前 main 的实现。

## 不做范围

- 本卡只交付英语工作台。中文原有体验、英语公开页行为及其他语言的业务功能属于回归边界。
- 计费公式、货币金额、套餐与额度数值、扣费、退款、Stripe 回调业务逻辑、权限规则、身份认证协议、数据库 schema 和迁移均在本卡范围外。
- 公开教程新增翻译、语言平台重构、新路由语义、新功能、依赖升级、队列、重试系统、生产配置和部署脚本均在范围外。
- 通知正文或用户数据的自动翻译在范围外。
- PR 保持 OPEN，合并及部署由用户另行决定。

## 最小实现顺序

1. 同仓文件冲突解除后同步最新 `main`，重新核对本节提到的缺口。main 已经修复的共用能力直接复用，英语卡只补剩余部分。
2. 在现有本地化登记与私有路由机制内加入英语子页，并让客户端路由、SEO 和静态壳使用一致的页面清单。动态任务详情使用现有 rewrite 方式。
3. 沿 AppProvider base 到 Shell、页面、通知和返回路径修正链接，保留 query/hash。
4. 串行完成普通工作台页面、插件编辑与详情、管理页签的英语文案接入。每批提交信息含 `b834d2fa`，最终为同一个 PR。
5. 对必要的回跳校验调整补回归测试。运行已有检查并覆盖直接打开、导航、刷新、未登录与权限不足场景。

## 验收标准

- AC1 路由完整。登录用户直接打开并刷新上列 12 个静态入口和一条测试夹具对应的动态任务详情，HTTP 壳返回 200，客户端渲染目标页面。`assistants` 沿用渠道页语义。未知子路径沿用工作台兜底语义并保持英语。
- AC2 导航完整。桌面与 390px 窄屏侧栏逐项点击保持 `/en/app...`，激活项与面包屑正确。概览、通知铃铛、credits 与 billing 互链、invite、插件升级返回、任务详情与分页返回、admin 返回均验证一次。query/hash 在已有保留语义的跳转中完整保留。
- AC3 英语可见。覆盖加载、空列表、有数据、失败、表单校验、确认弹窗和管理页签，固定产品界面文案均为英语。带中文的用户内容夹具仍原样显示，防止以全页面禁止汉字的测试误伤用户数据。
- AC4 登录与权限。未登录和会话过期进入现有登录页，returnTo 包含完整 `/en/app/...`、query、hash，登录后回到同一目标。已登录但权限不足的用户看到英语拒绝访问提示，返回入口指向 `/en/app`。管理员页接口的既有权限校验有效。
- AC5 回跳安全。允许合法英语工作台路径，继续拒绝外部 origin、协议相对地址、反斜线地址和规范化后越出工作台的穿越路径。中文 `/app/*`、公开 pricing 回跳及 main 已经支持的路径继续通过原有测试。
- AC6 静态与 SEO。对实际 `pnpm build` 产物及生产式静态路由验证直接打开和任务详情刷新。英语工作台 head 的 lang 为 en，robots 为 noindex，私有页保持既有 canonical/hreflang 规则。sitemap、llms 文档和公开文档索引均不收录私有工作台路径。
- AC7 数字与行为回归。相同 fixture 下对比中文和英语账单、credits、管理金额与数量，数值及计算一致。金额的单位、人民币币种、计费时区与套餐来源按既有规则表达，禁止因翻译产生价格口径变化。请求路径和操作负载保持原契约。
- AC8 既有站点回归。`/app` 及全部现有 `/app/*`、英语公开页和 main 已交付的其他本地化路径继续可用。语言切换只展示实际已注册的目标。
- AC9 文档隔离。本文件仅位于仓库根 `internal-docs/`。对构建静态资源、客户端/服务端文档 bundle、公开 docs 与 llms 内容及 `/api/docs`（若存在）验证不存在本文件标题、卡号和正文。
- AC10 交付完整。仓库要求的检查通过，PR 正文提供最终 base/head SHA、测试命令与真实结果、桌面和窄屏截图、冲突检查结论、权限验收结果。一个 PR，base 为 main，状态保持 OPEN。

## 验证计划与资源

现有测试入口包括 `test/browser/dashboard-i18n.spec.ts`、`test/dashboard.client.test.tsx`、`test/auth.test.ts`、`test/auth-expiry.client.test.tsx` 和各页面的现有测试。开发时先枚举真实测试路径，再扩展相关用例。浏览器测试沿用仓库的独立 Chromium headless shell 与 fake API。

增加能捕捉本次具体回归的断言，覆盖每个英语入口和链接、动态详情直接加载、回跳 query/hash、普通用户拒绝访问、管理员页签和英语错误提示。现有 dashboard 浏览器测试只覆盖首页，无法代替这些子页验收。它对 KimiSeek 手工配置链接仍断言 `/docs/model-providers#kimiseek`，若该链接按需求本地化，需同步到已注册的英语目标并验证可达。

`CONTRIBUTING.md` 要求提交前执行 `pnpm check`、`pnpm test:openclaw`、`pnpm check:public`。`pnpm check` 已包含 lint、typecheck、服务端/客户端测试、build 和 SEO。此外运行 `pnpm test:browser` 完成真实构建产物的界面回归。命令及参数来自仓库脚本与文档，必要安装命令先核对现有环境。

所有全量测试、构建和浏览器测试串行。启动重活前读取 load、MemAvailable 和正在执行的进程，已有重活或 MemAvailable 小于 2 GiB 时等待并说明。全局会话上限为 4，本卡由一个 agent 执行。需求评估阶段仅做源码和 GitHub 只读检查，功能测试及构建尚未执行。

## 依赖、分支与冲突

卡面于 2026-11-27 23:55 解除了日语卡 `9268595d-45ed-42ff-9795-03a094dae572` 的依赖。2026-11-30 工具读回当前依赖为空，开发遵循该更新。该次复核的 PR #60 冲突已于本次开发前解除，当前以 2026-12-04 的 OPEN PR 核对结果为准。

当前独立分支为 `feature/b834d2fa-en-app-subroutes`。需求文档与后续实现共用此分支。实际 base 为 `44c372794843fde07b6d2b81ead898986669bca3`，开 PR 前再次核对远端 main 和在途文件。回滚方式为整体回退本卡 PR，恢复到最终记录的 main 基线，无数据迁移回滚步骤。

共享文件以当前 main 已合入实现为基线，主要冲突面如下。

- 路由与壳，包括 `src/client/main.tsx`、`src/client/workspace.tsx`、`src/client/context.tsx`、`src/client/shell.tsx`、`src/client/locale.tsx`、`src/client/prerender.tsx`、`src/shared/seo.ts`、`scripts/prerender.mjs`、`scripts/verify-seo.mjs`、`public/_redirects`、`public/_headers`。
- 现有工作台页面及嵌套组件，包括 `src/client/pages/` 中本卡覆盖的页面、插件编辑器、个人记录弹窗、管理页签，以及 notifications、plugin-upgrade 和共享 UI 的本地化接缝。
- 回跳与测试，包括 `src/shared/auth.ts`、`test/auth.test.ts`、`test/auth-expiry.client.test.tsx`、`test/browser/dashboard-i18n.spec.ts` 及相关页面测试。
- 词典方面，本卡负责 `src/shared/i18n/en/dashboard.ts` 与 `src/shared/i18n/en/copy/`。如需改共用 `src/shared/i18n/dashboard.ts` 或文案类型，应复用 main 已有结构，避免同时编辑其他语种 copy。

同仓 OPEN PR 重新查询后逐张读取 `files`，对照实际改动文件。文件有重叠时按卡面约束等待前序合入，再更新基线。当前各语言任务以卡面实际依赖为准。本卡保留单卡单 PR 的交付方式。

## 文档发布隔离

公开教程内容由 `src/shared/docs.ts`、`src/client/pages/docs-content.ts` 及 `src/shared/i18n/en/docs.ts` 等显式来源提供。翻译发现 glob 为 `src/shared/i18n/load.ts` 中的 `./*/*.ts`，本文件位于其扫描树外。预渲染仅处理现有公开/私有路由清单，静态资产目录为 `public`，本文件放在仓库根 `internal-docs/`。

源码检查未发现将 `internal-docs` 导入文档 bundle 的引用，也未发现本仓库注册 `/api/docs`。开发交付仍须检查最终构建产物，以验证 AC9。

## 用户确认与环境恢复

### 已确认的权限和回跳验收

2026-11-27 用户对「英语工作台采用哪种权限与登录回跳行为？」选择第一项「沿用权限行为并补回跳（建议）」。这一确认澄清了卡面中权限描述与代码现状的差异，并确定以下最终验收。

- 未登录及会话过期进入现有 `/login`，returnTo 保留 `/en/app/*`、query 和 hash，登录后返回原目标。
- 已登录但无权限显示英语拒绝访问提示，提供返回 `/en/app` 的入口。
- 允许小幅扩展 `authReturnPath` 对英语现有工作台子路径的允许范围，保留外部 origin、协议相对地址、反斜线与路径穿越校验，优先复用当前 main 的实现。

### 工作树接管

原任务目录是无 remote 的占位仓库。本轮已从已核实的本机 wechatai 仓库创建独立 linked worktree，位置为任务目录下的 `wechatai/`，本文件写在该业务仓库根目录的 `internal-docs/`。

2026-11-27 用户回复后再次尝试接管，工具仍返回仓库尚未关联到本卡。已观察到的工具结果如下。

- 自动 materialize 返回任务环境尚未 provisioned。
- 采用现有 worktree 返回该仓库尚未关联到任务。
- 使用已核实 repository ID `e0c89250-2aa4-4e83-9d39-54668652d13f` 调用 `add_workspace_sources_kandev` 返回当前任务有 active turn，要求空闲状态。

在会话空闲后先关联上述 repository ID，基线为 main，再使用 `add_branch_to_task_kandev` 的 `worktree_path` 接管当前任务目录下的 `wechatai/`，checkout_branch 为 `feature/b834d2fa-en-app-subroutes`。采用 worktree_path 时省略 repository_id、repository_url 和 local_path。保留已写入的文档与该分支。

权限口径与验收已确认，按用户要求申请移动到「开发中」`ce7108c3-7888-4c98-9347-512e71ef0989`。本次已按 2026-12-04 记录继续开发，交付与流转结果同步记入任务计划。
