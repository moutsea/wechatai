# 配置说明

[返回 README](../README.md)

## 服务端密钥

本地变量见 [`.dev.vars.example`](../.dev.vars.example)，真实值放 `.dev.vars`；生产使用 Cloudflare Secrets。不要给密钥加 `VITE_` 前缀，前端构建变量会公开。

| 配置                                        | 用途                                                |
| ------------------------------------------- | --------------------------------------------------- |
| `BETTER_AUTH_SECRET`                        | 登录会话与 OAuth 凭据加密                           |
| `ENCRYPTION_KEY`                            | 渠道密钥、连接凭据等加密；必须与登录密钥不同        |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | 可选 Google OAuth                                   |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | 可选 GitHub OAuth                                   |
| `PRO_DEEPSEEK_API_KEY`、`PRO_IMAGE_API_KEY`、`PRO_IMAGE_BASE_URL`、`PRO_IMAGE_MODEL` | 可选 Pro 内置服务，仅在账户 Worker 配置，见[支付文档](billing.md) |
| `STRIPE_*`                                  | 可选会员和 credits 支付，详见[支付文档](billing.md) |
| `TURNSTILE_SECRET_KEY`                      | 邮件注册、重发与密码找回的人机验证密钥              |
| `KIMISEEK_CONNECT_SECRET`                   | 可选 KimiSeek 关联，须与对端共享配置一致            |
| `BILLING_NOTIFY_TOKEN`                      | 可选管理员付款通知；来自消息提醒插件                |
| `BILLING_NOTIFY_SCOPE`                      | `all`（默认）或 `first_payment`                     |
| `METRICS_API_TOKEN`                         | 可选只读运营 API；独立随机值，至少 32 字符          |

不要直接更换已有生产环境的加密密钥，否则旧凭据可能无法解密。迁移时同时保留数据库、文件和对应密钥备份。

### 只读运营 API

`METRICS_API_TOKEN` 是可选的独立 Workers Secret。启用时使用单独生成的随机值（至少 32 字符），不得复用 `SERVER_MONITOR_SECRET`、`EXECUTOR_SECRET`、`WECHAT_RECEIVER_SECRET`、`BILLING_NOTIFY_TOKEN`、`BETTER_AUTH_SECRET` 或 `ENCRYPTION_KEY`；未配置、空白或过短时入口关闭。只接受 `Authorization: Bearer <METRICS_API_TOKEN>`，Cookie、登录 Session 和查询参数都不能代替它。

`GET /api/metrics/retention` 提供前向 D1/D7 聚合，窗口、覆盖和不可用原因见[留存接口说明](metrics-retention.md)。

`GET /api/metrics/health` 成功返回固定元数据：

```json
{
  "service": "wechatai",
  "documentationVersion": "1",
  "timezone": "Asia/Shanghai",
  "authenticated": true,
  "billingMode": { "available": true, "mode": "test" }
}
```

已支付毛额聚合通过 `GET /api/metrics/revenue` 提供，复用本节的专用 Bearer、限流与审计。字段、累计与每日窗口、退款未知及历史订阅覆盖限制见[已支付毛额 API](metrics-revenue.md)。

- `GET /api/metrics/health` 只返回元数据，`authenticated` 表示专用凭据通过鉴权。
- `GET /api/metrics/overview` 提供用户、活跃与平台用量快照聚合，字段、窗口与未知值语义见[概览接口说明](metrics-overview.md)。以 coverage 为准，不自动在读路径写同步。
- `GET /api/metrics/conversions` 提供已采集的 CTA 与注册漏斗事件聚合，固定顺序、每日去重访客日和不可用原因见[转化漏斗接口说明](metrics-conversions.md)。注册会话总数仍以 traffic 的 `conversions.total` 为准。
- `billingMode` 仅在支付密钥可可靠识别时返回 `available: true` 与 `mode: test|live`；未配置返回 `billing_not_configured`，无法识别返回 `billing_mode_unknown`。不会调用 Stripe，也不返回密钥或账号信息。
- 认证失败返回 401；已知路径的非 GET 方法返回 405（`Allow: GET`）；未知路径返回 404；限流返回 429（`Retry-After: 60`）；限流绑定不可用返回 503。所有响应带 `Cache-Control: no-store` 与 `X-Robots-Tag: noindex, nofollow`。
- 限流复用 `API_LIMIT`，在每个 Cloudflare 节点内分别按 IP 和有效凭据计 120 次/60 秒；这不是全球严格配额。无效凭据不消耗有效凭据额度。
- 审计日志只记录时间、固定路由模板、方法、状态、是否限流和固定原因；不记录原始 URL、query、IP、Authorization、Cookie、请求/响应正文或用户标识。
- 轮换时直接替换 Secret；新版本接管全部流量后，旧值失效、新值生效，不提供双 token 过渡。

  验证时，在仓库外用权限 `0600` 的本地文件保存请求头（单行 `Authorization: Bearer <对应值>`）。替换下方占位路径，目标仅用本地服务或已获授权的 HTTPS 地址。命令关闭 shell tracing、忽略 curl 默认配置，且只输出 HTTP 状态码：

  ```sh
  set +x
  curl -q --silent --output /dev/null --write-out '%{http_code}\n' \
    --header '@/path/to/metrics-new.headers' 'http://127.0.0.1:5173/api/metrics/health'
  ```

  轮换生效且未限流时，新值应返回 `200`；换成保存旧值的请求头文件，或省略 `--header` 参数，均应返回 `401`。

- `pnpm cf:production secret put METRICS_API_TOKEN` 在当前线上版本为最新版本时会创建并立即部署新版本，须同时取得写入生产 Secret 和部署的授权。
- 仅获写入授权时，使用 `pnpm cf:production versions secret put METRICS_API_TOKEN` 创建新版本但不部署；新值只在该版本经单独授权部署并开始接收流量后生效。未获部署授权并完成对应版本验证前，不得声称该接口已上线或 token 已能读取运营数。

`GET /api/metrics/activation` 返回按上海注册日分组的激活队列，使用固定 7 天窗口，并显式报告快照或观察窗不完整的日桶。请求参数与口径见[激活队列接口](metrics-activation.md)。

## 公共运行参数

Wrangler 的 `vars` 管理非敏感参数：

| 配置                                        | 默认含义                                                  |
| ------------------------------------------- | --------------------------------------------------------- |
| `APP_URL`                                   | 当前站点源地址，用于登录、OAuth、支付和连接器             |
| `PUBLIC_SITE_URL`                           | 微信教程等公开链接的源地址；自部署改成自己的域名          |
| `FREE_TOTAL_CREDITS` / `PLUS_DAILY_CREDITS` | Free 一次 500 / Plus 每日 1,000 credits。Free 配置留空时使用默认值，显式填 `0` 时发放 0。 |
| `FREE_ASSISTANTS` / `PLUS_ASSISTANTS`       | 历史命名，实际为渠道上限 3 / 20                           |
| `FREE_SESSIONS` / `PLUS_SESSIONS`           | 会话上限 10 / 200                                         |
| `LLM_ALLOWED_HOSTS`                         | 可选上游域名限制，不能放 API Key                          |
| `KIMISEEK_URL` / `KIMISEEK_API_URL`         | 可选关联服务的网页与 API 地址                             |
| `AUTH_EMAIL_MODE`                           | 本地 `preview`，生产 `cloudflare`；生产不允许使用预览模式 |
| `AUTH_EMAIL_FROM`                           | 已启用 Cloudflare Email Sending 域名下的发件地址          |

Free 默认一条微信链接，Plus 和 Pro 最多十条。Free 最多配置 1 个插件，Plus 和 Pro 插件配置数量不限。会员到期保留最早创建的 1 个插件可用，其余配置保留但暂停；停用配置仍占名额。已绑定且凭据有效的超额微信链接继续收消息，只回复暂停原因与续费入口，不调用模型或 Agent、不扣 credits；收消息服务和云端回退采用相同规则。续费或删除旧链接释放名额后可恢复聊天，主动断开或凭据真正失效则停止接收。暂停配置仍可停用或修改别名，其余设置和调用受套餐限制。网页历史和附件处理等有 Plus 权益限制；具体规则由 `src/server` 校验，套餐文案和价格在 `src/shared/billing.ts`。自部署可以修改这些规则，不依赖微伴官方站点授权。改变套餐须同时更新服务端、网页、文档和测试；不要仅隐藏前端限制。

## 小薇云端助手（AGT，可选）

小薇的任务受理、微信入口、网页会话与任务管理已接通。默认 `CLOUD_AGENT_ENABLED=false`，配置完整并开启后才向 Plus 和 Pro 用户开放。用户需先配置可用的文本模型；云端插件未单独指定时跟随对应微信选中的普通模型，进入插件后沿用上一次普通模型，也可在插件中指定固定模型。API 费用另付服务商，平台按任务输入与最终输出计 credits，并限制每日受理次数。

环境变量、服务端密钥、账号隔离、profile 与回调密钥轮换、停用恢复及上线验收统一见[小薇部署说明](cloud-agent.md)。本地配置显示就绪不代表上游可用，生产开放前需完成真实 AGT 与微信联调。

## OAuth

创建自己的 Google Web OAuth 客户端、GitHub OAuth App。回调地址分别为：

```text
https://你的域名/api/auth/callback/google
https://你的域名/api/auth/callback/github
```

本地用 `http://localhost:5173` 替换源地址。Google 的 Authorized JavaScript origins 填源地址。没有完整配置的平台保持不可用。同邮箱账户关联保留 Better Auth 的邮箱验证检查，不根据未经验证的邮箱自动合并身份。

## 邮箱注册与找回密码

邮箱注册要求 10–128 个字符的密码，网页再次输入确认。注册后发送验证邮件，未验证不能使用邮箱密码登录；验证链接 1 小时内有效，首次成功验证后建立登录会话。Google / GitHub 保留各自返回的邮箱验证状态，不把普通注册账号自动标为已验证。

已有未验证账号重复注册或重发验证邮件时，改为发送「确认邮箱并设置密码」邮件，由邮箱主人重新设置密码。此时原验证链接不能再激活原密码，注册请求本身也不会覆盖密码。已验证账号重复注册会收到登录指引，密码不变；接口仍返回通用结果。

登录页提供「忘记密码」。重置链接 30 分钟内有效，成功使用后失效；重置密码同时验证邮箱归属、撤销该账号的旧登录会话和所有未使用的重置链接。这些变更在同一个 D1 事务中完成，并发提交不同重置链接也只有一次成功。已经登录的旧账号不会因本次升级被强制退出；未验证的旧账号下次使用邮箱密码登录时，需要先完成验证。

发信使用 Workers 的 `AUTH_EMAIL` 原生绑定，无需在应用中配置邮件 API Token。生产须在 `env.production` 中配置：

```jsonc
"send_email": [{ "name": "AUTH_EMAIL", "allowed_sender_addresses": ["noreply@mail.example.com"] }],
"vars": {
  "AUTH_EMAIL_MODE": "cloudflare",
  "AUTH_EMAIL_FROM": "noreply@mail.example.com",
  "TURNSTILE_SITE_KEY": "你的 Turnstile 公开站点密钥"
}
```

先在 Cloudflare Email Service 开通自己的发信域名并确认 SPF、DKIM、DMARC 已生效，再启用邮箱注册。只创建绑定或填写发件地址不能完成域名验证。缺少发信配置时，注册和发送邮件接口返回 503，不会跳过验证。

在 Cloudflare Turnstile 创建 Managed 小组件，允许域名填 `APP_URL` 的主机名。将同一小组件的 Secret Key 存入生产 Worker 的 `TURNSTILE_SECRET_KEY`。Site Key 可以写入生产 `vars.TURNSTILE_SITE_KEY`（GitHub Actions 使用 `edge-production` 的 `WRANGLER_CONFIG`），也可以作为同名 Worker Secret 保存。首次更新前先配置这两个值，生产发布会检查所需 Secret 是否存在。密钥管理可用 `pnpm cf:production secret put <名称>`。使用真实发信配置时，缺少密钥或验证服务不可用会暂停发信。

注册、重发验证邮件和申请密码重置各自使用独立的人机验证动作。网页通过验证码后随请求发送一次性凭证，Worker 向 Siteverify 验证凭证、站点域名和动作，验证通过才会使用邮箱配额并交给认证服务。普通登录和打开邮件中的链接无需再次完成人机验证。第三方登录返回未验证的邮箱时，用户可在 `/verify-email` 主动申请邮件。

本地默认 `preview`：不向真实邮箱发送邮件，服务终端输出 `auth.email.preview`，其中 `url` 是可在本地打开的验证或重置链接。只有 `APP_URL` 为回环地址才允许此模式；不要将本地开发端口公开到互联网。测试捕获邮件内容而不实际发信。

注册、重发验证邮件和找回密码共用服务端限额：同一邮箱每 60 秒一次、每小时 5 次、每天 20 次，另有按 IP 的认证请求限制。D1 保存邮箱哈希和计数，后台清理两天前的限额记录。邮件发送通过 `waitUntil` 完成，失败记录为 `auth.email.delivery_failed`，日志不包含地址、密码或链接；用户可稍后重发。未知邮箱和已有邮箱返回通用提示，避免暴露账号是否存在。

这三个发信接口仅接受 `Content-Type: application/json`（可带 charset 参数）；表单或其他格式返回 415，避免不同解析方式绕过邮箱限额。此限制不适用于第三方登录回调。

## 模型与搜索

模型 API Key 由用户在网页配置，不是全站环境变量。普通 LLM 支持三种协议；输入根地址后自动补全相应接口路径。渠道与模型分层，模型维护独立提示词、上下文窗口及输入输出上限。

添加渠道时可直接选择 DeepSeek、Kimi、智谱、通义千问（百炼）、火山方舟、MiniMax、硅基流动、OpenAI、Claude、Gemini、OpenRouter 或 xAI，再填写自己的 API Key。协议、服务地址和渠道名称由预设填入；名称与备注可在「更多设置」中修改。「自定义」保留三种协议和 Base URL 的完整配置能力，KimiSeek 一键关联入口也继续保留。

智谱、百炼和火山方舟的 Coding Plan 使用独立预设，失败时不会切换到按量付费接口。套餐可能限定接入工具和使用场景，选用前请查看服务商说明；预设地址不代表套餐授权微伴接入。百炼默认北京地域，其他地域或专属空间地址使用自定义配置。预设及官方说明链接集中维护在 `src/shared/channel-providers.ts`。

新建预设渠道后会自动获取可用模型，并按文本、生图与其他模型归类；审核、实时音频、转写等非聊天模型不会成为默认聊天模型。获取失败不影响渠道保存，可稍后重试或手动填写模型 ID。新导入文本模型的输出上限取平台默认值、上游声明的输出上限与上下文窗口一半中的最小值；重复导入不覆盖用户已保存的模型设置。

xAI 的 Grok Imagine 和 Gemini Flash / Pro Image 生图系列归入生图分类，兼容 `models/` 和服务商前缀。对于已确认的官方协议限制，导入时会跳过不兼容模型并显示数量：例如 OpenAI 官方的 `gpt-audio` / `gpt-4o-audio-preview` 系列只能在 Chat Completions 渠道中使用，不能在 Responses 渠道激活；官方明确标为 Responses 专用的模型（如 `o3-pro`）在切换到 Chat Completions 后也不能激活。已确认的 Responses 专属模型维护在 `src/shared/model-compatibility.ts`，不通过笼统的 `pro` / `codex` 名称猜测协议。已有配置和记录保留，页面显示切换协议的提示；新会话、插件选模、微信连接校验和实际请求都会检查兼容性。此限制按官方域名匹配，不根据相同模型名称限制第三方渠道；未知模型仍以实际服务商能力为准。

编辑已有渠道不会自动导入模型或改写原地址。同一 API 根路径下切换协议可复用已保存的 Key；更换域名、网关前缀或 Coding Plan 入口时，要求重新填写 Key，避免把旧密钥带到另一家服务商或套餐。

渠道编辑器会实时显示所选协议的**实际请求地址**，可在保存前与服务商文档核对。地址拼接遵循以下规则：

- 保留 `/v1`、`/v4`、`/v1beta` 等已有版本前缀。例如智谱 Coding Plan 的 `https://open.bigmodel.cn/api/coding/paas/v4` 使用 **OpenAI Chat Completions** 协议，最终请求 `/api/coding/paas/v4/chat/completions`。[智谱文档](https://docs.bigmodel.cn/cn/coding-plan/quick-start)
- [Gemini OpenAI 兼容接口](https://ai.google.dev/gemini-api/docs/openai)的 `/v1beta/openai` 和 [Cloudflare OpenAI 网关](https://developers.cloudflare.com/ai-gateway/usage/providers/openai/)的 `/v1/{account_id}/{gateway_id}/openai` 直接补全 `/chat/completions` 等资源路径，不额外添加 `/v1`。Cloudflare 的 Anthropic 网关仍补全 `/v1/messages`。
- 粘贴以 `/chat/completions`、`/responses`、`/messages`、`/models` 或 `/images/generations` 结尾的完整地址时，保留其根路径；切换协议时只更换接口后缀。未知服务商也可通过这种方式明确指定路径。
- 其他未包含版本的根地址仍默认补全 `/v1`，保留原有网关前缀。不会自动换域名、切换计费入口或尝试其他地址。

不同协议可能使用不同的 Base URL；预览只展示请求路径，不代表上游支持对应协议或模型。服务商未开放模型列表接口时，可手动添加模型 ID。

DS Chat 需要用户自行提供搜索 API；AI 生图也使用用户自己的上游。OpenClaw / Hermes 在用户自己的设备或服务器运行，微伴只承担消息传输和结果交付。

## 品牌与自部署域名

当前公开页面保留微伴品牌。换域名部署时，除 Wrangler 参数外，还需调整：

- `src/shared/seo.ts`：`SITE_URL`、站点名称和分享图。
- `src/shared/site-info.ts`：联系邮箱、政策更新时间；同步检查条款与隐私正文。
- `scripts/verify-seo.mjs` 与相关测试：校验目标域名和联系信息。
- `public/robots.txt`、`scripts/prerender.mjs` 生成的 sitemap 以及文档中的绝对链接。

公开页面在构建时预渲染，修改后重新执行 `pnpm build`。第三方图标只用于识别服务，不代表官方合作；更换产品品牌时请一并检查素材说明。

## KimiSeek（可选）

基础模型渠道无需 KimiSeek。一键关联需要同时控制 KimiSeek 服务端，部署其配套签名接口并配置相同的共享密钥。没有这一条件时不要开启；只填公开的 KimiSeek API Key 不能启用账户一键关联。跨服务凭据不接受浏览器提供的用户身份作为可信依据。
