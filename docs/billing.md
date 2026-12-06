# 支付、credits 与管理员通知

[返回 README](../README.md)

## 计费边界

微伴 credits 是平台服务额度。使用自备模型、搜索或生图服务时，API 费用另付供应商；可选 Plus 云端助手小薇同样使用用户配置的文本模型，API 费用另付服务商。默认规则：

```text
credits = (平台输入 tokens + 平台最终输出 tokens × 8) / 5000
          + 已验证结果图片数 × 5
```

使用固定的 `cl100k_base` tokenizer，在网关边界计量，不采用上游报告的 `usage`，也不统计远程 Agent 内部模型调用。内部按 0.001 credit 单位记账。系统命令不扣 credits，消息提醒插件不额外扣费（Free 最多配置 1 个插件，Plus 插件配置数量不限）。

请求不预扣；开始前余额须大于 0。成功后按实际结果结算，可能形成负余额，之后的套餐赠额、邀请奖励或充值会先偿还欠额。失败且无可用结果不扣费。Free 一次获赠 500 credits，跨日保留。Plus 每日获赠 1000 credits，按北京时间刷新，不累计；购买和邀请奖励的永久额度不随每日刷新清空。

默认会员为月付 ¥9.90、年付 ¥88，均为单次购买，到期手动续费。历史银行卡订阅仍支持续费与取消。商品与规则见 `src/shared/billing.ts`；自部署修改价格时须同步 Stripe 价格，不能只改前端金额。

## Grok Bot

Grok 领取任务时，微伴逐条统计本条用户消息和实际随任务发送的历史文字。被截去的历史、任务状态和平台提示不计入输入。成功时按上述输入和保留的最终回复结算一次。首次领取时，以入队和领取时配置的较小值确定本次回复的输出上限。之后修改配置，已领取任务仍按领取时的上限结算。失败、取消或超时不扣平台 credits。

## 小薇

需要 Plus 且部署方已开放云端服务；单独购买 credits 不会解锁。使用用户配置的文本模型，API 费用另付服务商，包括 Agent 内部多次模型调用。平台按任务输入和保留的最终回复文字计 credits；返回图片每张另计 5 credits，按实际内容识别，以文件附件发送或改名也适用。PDF、文本等非图片文件不另收费，内部模型与工具用量不重复计收 credits。受理时原子校验余额、并发和每日次数，但不预扣 credits；新建会话本身不产生任务或费用。

接收提示不计费；空结果、部分结果、澄清、失败或已确认取消不收成功账单。请求停止不等于任务已取消，若有效结果先完成，仍按最终结果结算。停止接口本身不收费。清空或删除本地记录不会撤销已结算费用。

用户操作见[小薇指南](https://wechatai.app/docs/cloud-agent)，运营配置见[部署说明](cloud-agent.md)。

## 会员到期提醒

Plus 到期前 7 天和前 3 天，分别通过已绑定且可用的微信发送一次提醒，附上到期时间和续费入口。同一账号每个时间点只发一条，不因绑定多个微信而重复发送；提醒不调用模型、不扣 credits，也不需要配置消息提醒插件。网页从到期前 7 天开始显示提示。

付款续费、历史订阅到账和管理员赠送会员后，按新的到期时间重新安排提醒，旧期限下尚未发送的提醒失效。发送结果暂时无法确认时，重试沿用同一条消息的标识、内容和微信绑定；不会改发其他微信以免重复。

没有可用微信连接或缺少会话上下文时，保留提醒，收到新的微信消息后再尝试。延迟到只剩 3 天时跳过旧的 7 天提醒；到期后不补发到期前提醒。发布时运行 `pnpm memberships:reconcile` 为已有账户登记，已进入提醒窗口的会员只补当前阶段，不连发两条。

## 管理后台调用统计

管理后台分别统计成功和失败调用。成功调用以已结算的 `usage` 记录为准，失败调用独立保存，不扣 credits；两者都不会因清空聊天记录而消失。失败统计包含已开始处理的模型、插件调用及远程 Agent 返回的失败，不包含系统命令、发送前校验拦截或尚未结束的请求。

用户列表显示最近失败时间、固定原因分类与上游 HTTP 状态，不保存原始报错、聊天内容或密钥。升级时自动补录仍保留的历史失败；无法确认原因的显示「历史失败（未记录具体原因）」，其时间使用原请求创建时间。后台打开后自动同步，页面可见时每分钟更新一次。

## 管理员赠送会员

管理员可在「管理后台 → 用户列表」搜索用户，点击「赠送会员」，确认邮箱并填写选填的赠送原因。每次赠送一个自然月 Plus：Free 或已到期用户从当前时间开始，已有会员从当前到期时间顺延；月末按北京时间计算，不存在的日期取目标月份最后一天。

赠送后立即开放 Plus 权益，并按现有规则补足当天的每日 credits，已使用额度不会重置。赠送不生成付款订单、不计入收入，也不会扣款或开启自动续费。

同一赠送请求可安全重试；网页会保存未确认的操作，刷新后再次点击会核对原操作。到期时间变更、操作人、原因和时间在用户的账户对象内一起保存，管理弹窗可查看最近 20 条赠送记录。只有 `admin_user` 表中已有的管理员能调用此功能，Plus 会员没有管理权限。

## Stripe 配置

不配置 Stripe 可以运行基础应用；支付购买不可用。使用自己的 Stripe 账户和 API Key，测试与正式环境分别配置。

`.dev.vars.example` 列出了密钥、价格 ID 和旧订阅门户配置。Webhook 路径为 `/api/billing/webhook`，订阅以下事件：

```text
checkout.session.completed
checkout.session.async_payment_succeeded
checkout.session.async_payment_failed
checkout.session.expired
invoice.paid
customer.subscription.updated
customer.subscription.deleted
```

先验签、环境和 `metadata.service=wechatai`，再检查订单归属、金额、币种、价格、数量和到账状态。共用 Stripe 账户时，其他业务事件会被忽略。确认页查询可补偿回调延迟，但不会相信浏览器提交的“支付成功”。权益发放按 Checkout / Invoice ID 去重。

新 Checkout 使用单次付款模式，配置银行卡、支付宝和微信支付。实际可用性还取决于 Stripe 账户所在地区、币种和账户启用情况。退款、争议及历史订阅的特殊账单仍需人工审核，系统不会自动扣回已消耗额度。

## 工作台支付返回

`POST /api/billing/checkout` 接受 `offerId`、可选 `locale` 和 `returnPath`，`POST /api/billing/portal` 接受可选 `returnPath`。服务端只允许 `/app/billing` 与 `/ko/app/billing`，省略或其他值均回到 `/app/billing`，门户仍接受空请求体。返回地址的站点由 `APP_URL` 决定。`locale` 沿用收银台语言约定，仅 `es` 使用西语，其他值使用默认中文。收银台语言与工作台返回路径分别随订单保存，重试取订单原值。

韩语工作台在创建支付和打开订阅门户时传递 `/ko/app/billing`，成功、取消及门户返回后继续使用韩语。订单保存返回路径，Stripe 创建重试沿用该订单的原始参数与幂等键。切换返回语言时先恢复并确认已有会话，关闭仍开放的旧会话后创建新订单。

此变更涉及支付和数据库迁移，合并与发布需取得用户逐次授权。获准发布后，先按部署说明执行 `pnpm db:migrate:remote`，确认 main 已有的 `0022_billing_checkout_locale.sql` 与 `0023_billing_return_path.sql` 已依次应用，再发布 Worker。迁移为 `billing_order` 增加 `return_path`，旧订单默认 `/app/billing`。回滚应用代码时可保留此兼容字段。

## 配置脚本

`scripts/setup-stripe.mjs` 从被忽略的 `.stripe.local` 读取 `{ "test": "…", "live": "…" }`。默认只设置测试产品，正式产品需明确选择环境：

```sh
pnpm stripe:setup
WECHATAI_SITE_URL=https://your-domain.example pnpm stripe:setup --mode live
```

脚本仅创建或复用 `wechatai` 业务的产品、价格和门户，配置写到权限为 600 的 `.stripe-test.local` / `.stripe-live.local`，不会发起扣款。多个微伴独立部署共用同一个 Stripe 账户时，需要先设计不同的业务标识，不能依赖域名自动隔离商品。

本地安装 Stripe CLI 后，运行 `pnpm stripe:listen`，它只接受测试 Key，并将本地 Webhook secret 写入 `.dev.vars`。保持监听进程运行，再用测试卡联调。

正式 Webhook 可在 Stripe Dashboard 创建；也可在配置好私有生产配置后运行 `node scripts/setup-stripe-webhook.mjs`，该脚本先创建禁用的专属端点，站点验证后用 `--enable` 启用。不要反复生成新端点或覆盖其他业务配置。

`node scripts/verify-production.mjs` 检查正式目录、回调隔离和测试账户，不会付款；`--checkout` 会创建并关闭未付款 Checkout，只用于操作人员主动验证。

## 管理员微信付款通知

管理员先绑定微信并配置「消息提醒」插件，将其 Token 存为生产 Secret `BILLING_NOTIFY_TOKEN`。默认 `BILLING_NOTIFY_SCOPE=all`，覆盖会员购买、续费及 credits 购买；设为 `first_payment` 时只通知每位用户的首次成功付款。

通知只在 HTTPS、Stripe live 环境和 Token 配置完整时开启。消息包括购买用户、项目、实付金额、首次付款标记及订单号。测试模式、未到账订单和其他业务回调不排队。

核验付款并发放权益后，通知与订单 paid 状态在同一个 D1 事务中保存。后台立即尝试投递，生产每分钟 Cron 恢复未完成任务，最多重试 24 小时。每笔付款的幂等键固定，不复用示例里的订单号。

站内付款通知直接调用消息提醒的请求处理流程，不通过公网域名回调本站；仍执行相同的 Token 校验、频率限制、插件权限和微信连接检查。投递失败日志记录阶段、异常类型与耗时，不记录 Token、通知内容或上游响应正文。

`billing_notification.state=accepted` 表示消息提醒插件已接收，不代表微信已经收到。用 `delivery_id` 查询 `/api/notify/{id}` 的最终回执。发送失败不会撤销已到账的权益。成功接收或重试到期后清除通知中的买家信息，保留去重和诊断字段。更换插件 Token 后须同步更新 Secret。
