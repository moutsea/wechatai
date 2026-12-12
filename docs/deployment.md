# 部署到 Cloudflare

> Go 后端拆分正在实施，登录、支付入口和 D1 继续保留在 Cloudflare。独立构建、发布及当前未完成范围见 [Go 后端部署](go-backend-deployment.md)。完成业务和数据迁移验收之前，本页的 DO 绑定及生产部署方式继续有效。

[返回 README](../README.md)

应用运行在 Workers，账户状态使用 SQLite Durable Objects，D1 保存认证和订单，R2 保存媒体。提醒服务单独部署，以免每次网站发布都替换它的调度代码。先在本地通过 `pnpm check`。

## 1. 建立自己的配置与资源

```sh
pnpm exec wrangler login
cp wrangler.jsonc wrangler.production.local.jsonc
cp wrangler.reminders.jsonc wrangler.reminders.local.jsonc
pnpm exec wrangler d1 create wechatai-db
pnpm exec wrangler r2 bucket create wechatai-media
```

两个 `*.local.jsonc` 文件已被 Git 忽略。公共配置不包含运营站点的 Cloudflare 账户、数据库 ID 和管理员账号。

编辑 `wrangler.production.local.jsonc` 的 `env.production`：

- 设置自己的 `account_id`（多账号时尤其需要），D1 的真实 `database_id`，以及 R2 桶名。
- 将 `routes`、`APP_URL`、`PUBLIC_SITE_URL` 改成自己的 HTTPS 域名。
- 保留账户对象的 `v1` 迁移；不要把顶层的本地 `v2-local-reminders` 迁移复制进生产环境。
- 确认 `REMINDERS.script_name` 对应提醒 Worker 名称。
- 启用生产发信时，先验证发信域名，再配置 `AUTH_EMAIL` 绑定、`AUTH_EMAIL_MODE=cloudflare` 和 `AUTH_EMAIL_FROM`。在 Cloudflare 为站点创建 Turnstile 小组件并配置密钥。[邮箱注册配置](configuration.md#邮箱注册与找回密码)

编辑 `wrangler.reminders.local.jsonc`：使用相同 Cloudflare 账户，确认 `ACCOUNTS.script_name` 是主 Worker 名称。若改名，两个配置须成对修改。通常保留 `wechatai` / `wechatai-reminders` 即可。

`pnpm build:production` 优先读取私有主配置；没有私有配置时仅用公共模板构建，不表示模板可以直接上线。`pnpm cf:production`、远程迁移和提醒部署要求私有配置存在。CI 可通过 `WECHATAI_WRANGLER_CONFIG` / `WECHATAI_REMINDERS_CONFIG` 指定其他路径。

同时按[配置文档](configuration.md#品牌与自部署域名)更新公开页面的域名、联系信息和政策。

在 Cloudflare 域名的 **SSL/TLS → Edge Certificates** 中开启 **Always Use HTTPS**，让 HTTP 请求先跳转到相同路径的 HTTPS 地址。仅将 `APP_URL` 写成 HTTPS 不会自动开启跳转，静态注册页仍可能通过 HTTP 打开，提交时会因来源不匹配报 `Invalid origin`。不要为此把 HTTP 地址加入认证白名单或关闭来源校验。如果同一域名下还有必须使用 HTTP 的其他服务，请用仅匹配本站主机名的 HTTPS 重定向规则。

## 2. 密钥和数据库

准备 `.production-secrets.local` JSON，至少包含不同的随机 `BETTER_AUTH_SECRET`、`ENCRYPTION_KEY`，每个不少于 32 字符。启用生产发信时，加入 `TURNSTILE_SECRET_KEY`。如果公开的 `TURNSTILE_SITE_KEY` 未写入生产 `vars`，也将它加入此文件。需要 OAuth 或 Stripe 时再加入对应配置，参考 `.dev.vars.example`。不要把生成的密钥粘贴到 README 或提交到 Git。

以下命令用于全新数据库；已有站点的迁移顺序见第 4 节。

```sh
chmod 600 .production-secrets.local
pnpm db:migrate:remote
```

站内通知模块包含 `0008_site_notices.sql`、`0009_notice_publication_versions.sql` 和 `0010_notice_read_state.sql`。查看通知或关闭横幅都会标为已读；修改内容不会再次提醒，管理员明确选择重新发布时才会重新出现。

**已有站点升级时按 0008、0009 → 发布本版 Worker → 0010 的顺序执行。** 本版依赖 0009 新增的字段和版本表，兼容保留旧关闭字段的结构；0010 会把旧的关闭状态合并到已读状态，再删除旧字段。旧版通知接口仍依赖该字段，先执行 0010 会导致报错；迁移后也不要直接回滚到依赖旧字段的 Worker。

全新站点可以在首次部署前执行全部迁移。0008 和 0009 保留为独立迁移，不要重写已执行的迁移。

本地数据不会自动迁移到生产。D1 迁移和账户 SQLite 升级是两套机制，均需保持兼容。

访问统计使用 `0014_page_views.sql` 与 `0015_signup_attributions.sql` 建表。没有这张表时页面照常工作（上报接口的失败不会影响页面），只是数据不会写入，`pnpm analytics` 会提示先执行迁移。迁移后可用 `pnpm analytics --days 7` 查看 PV、去重访客、会话数、来源深度和「落地页 → 注册」的转化；采集口径与隐私边界见 `design/analytics.md`。这套统计不依赖第三方脚本，也不需要额外配置项。

匿名 PV 和浏览器漏斗事件共用每天 10,000 次写入许可，北京时间零点重置。可用 Worker 变量 `ANALYTICS_DAILY_EVENT_BUDGET` 调整，设为 `0` 可停采。配额按批预留，用量紧张、请求并发或实例回收时，实际统计数可能偏低。账号验证和支付成功的服务端事件独立记录。`publish:edge` 在发布前幂等创建 `0020_analytics_budget.sql` 的预算表。

后台关键事件触达新增 `0016_funnel_events.sql`，仅创建事件表和索引，与旧版兼容。升级时先执行该迁移，再发布依赖此表的 Worker；报表展示访客日和事件次数。`/demo` 演示工作台已下线，上一版按路径过滤（`name='demo_view'` 或 `/demo` 前缀）的口径随之删除；历史 `demo_view` 行留在表里也不会进报表——`summarizeFunnel` 只按已知事件名取值，未知名字静默忽略。

Stripe 收银台语言随订单保存。升级时先应用 `0022_billing_checkout_locale.sql`，`publish:edge` 会核对字段后再部署 Worker。迁移将既有订单的语言设为 `zh`，使进行中的创建请求能按原参数重试。

邮箱验证升级包含 `0007_auth_email_limits.sql`，发布前先执行远程迁移。不要批量把已有用户的 `emailVerified` 改成已验证；原会话继续有效，未验证的邮箱账号在下次登录时完成验证。

## 3. 首次部署顺序

已有主 Worker 的站点直接进入下一节。全新 Cloudflare 账户需要先注册 `PersonalAccount` 类，才能部署引用它的独立提醒 Worker，最后部署完整网站。

可以使用临时 bootstrap 配置完成这个顺序：

1. 创建被忽略的 `bootstrap.local.mjs`，内容如下。

   ```js
   import { DurableObject } from "cloudflare:workers";
   export class PersonalAccount extends DurableObject {}
   export default { fetch: () => new Response("Setup in progress", { status: 503 }) };
   ```

2. 创建被忽略的 `wrangler.bootstrap.local.jsonc`。名称、账户 ID 必须与正式主 Worker 相同。它不绑定域名、不对外开放：

   ```json
   {
     "name": "wechatai",
     "main": "bootstrap.local.mjs",
     "account_id": "YOUR_CLOUDFLARE_ACCOUNT_ID",
     "compatibility_date": "2026-10-10",
     "workers_dev": false,
     "preview_urls": false,
     "durable_objects": { "bindings": [{ "name": "ACCOUNTS", "class_name": "PersonalAccount" }] },
     "migrations": [{ "tag": "v1", "new_sqlite_classes": ["PersonalAccount"] }]
   }
   ```

3. 依次执行：

   ```sh
   # 仅全新站点使用 bootstrap，不能覆盖已有运行中的网站。
   pnpm exec wrangler deploy --config wrangler.bootstrap.local.jsonc
   pnpm deploy:reminders
   pnpm build:production
   pnpm exec wrangler deploy --config dist/wechatai/wrangler.json --dry-run
   pnpm exec wrangler deploy --config dist/wechatai/wrangler.json --secrets-file .production-secrets.local
   ```

完整主 Worker 接替 bootstrap，使用相同类名和迁移标签。首次上线后不再使用 bootstrap 配置。

## 4. 后续发布

本次升级分为三步：

1. 确认 0008 和 0009 已执行；尚未执行时，只先应用截至 0009 的迁移。不要在这一步直接运行会应用所有待执行迁移的 `pnpm db:migrate:remote`，否则会提前执行 0010。
2. 检查并发布本版 Worker，确认新版已接管流量、旧版在途请求已结束。
3. 执行剩余的 0010 迁移，合并已读状态并删除旧字段。

完成第 1 步后：

```sh
pnpm check
pnpm deploy
pnpm db:migrate:remote
```

其他发布先查看待执行迁移的兼容要求；增加表或字段的迁移通常先执行，删除字段则需要先发布不再依赖它的代码。不要把迁移顺序固定为一律先迁移。

生产构建会在所选 Wrangler 配置的 `assets.run_worker_first` 清单中补齐 `/llms.txt` 和 `/llms-full.txt`，保留已有路由。若设为 `true`，所有请求已优先进入 Worker。GitHub Actions 和本地发布使用相同的构建逻辑，无需为这两条路由更新 `edge-production` 的 `WRANGLER_CONFIG`。

发布前可用不含密钥的私有配置副本验证，只构建、不部署：

```sh
WECHATAI_WRANGLER_CONFIG=./wrangler.actions.local.jsonc pnpm build:edge
```

将路径替换为副本路径。构建后的 SEO 校验会检查实际发布产物 `dist/wechatai/wrangler.json` 中的文档路由。

仅调度服务自身发生变化时运行 `pnpm deploy:reminders`。新增调度 RPC 时先发布调度器，再发布调用它的网站代码。普通部署保留已有 Secrets。

若要核对旧账户提醒是否登记成功：

```sh
pnpm reminders:reconcile
```

该工具需要 Cloudflare 操作权限，通过内部 service binding 逐批修复调度，不提供公开管理接口。

会员到期提醒新增独立的会员调度 RPC，应先运行 `pnpm deploy:reminders`，再构建并发布主 Worker。发布完成后运行：

```sh
pnpm memberships:reconcile
```

该命令为已有账户登记到期前 7 天、前 3 天的提醒，并核对独立调度器的闹钟；可重复执行，不会重复发送。会员提醒记录在账户 Durable Object 内自动建表，无新增 D1 迁移。登记时已进入提醒窗口的会员只补当前阶段，已到期会员不补发。后续购买、续费和管理员赠送自动更新排期。

## 5. 管理员

新安装不自动授予任何邮箱管理权限。先正常注册并核实账户身份，查询用户 ID：

```sh
pnpm cf:production d1 execute wechatai-db --remote --command 'SELECT id,email,emailVerified FROM user ORDER BY createdAt DESC LIMIT 20'
```

确认目标 ID 后，在受信任的 Cloudflare 管理环境执行以下 SQL；示例中的 ID 必须替换，不能依据普通用户提交的字段自动授权：

```sql
INSERT OR IGNORE INTO admin_user(user_id,created_at)
SELECT id,unixepoch()*1000 FROM user WHERE id='VERIFIED_USER_ID';
```

需要一年期限时，在应用 `0017_admin_expiry.sql` 并发布支持到期校验的 Worker 后，使用以下授权语句：

```sql
INSERT INTO admin_user(user_id,created_at,expires_at)
SELECT id,unixepoch()*1000,unixepoch('now','+1 year')*1000 FROM user WHERE id='VERIFIED_USER_ID'
ON CONFLICT(user_id) DO UPDATE SET expires_at=excluded.expires_at;
```

`expires_at` 使用毫秒时间戳，`NULL` 表示长期授权，已有管理员不受迁移影响。迁移只增加可空字段，应先应用迁移，再发布 Worker，确认新版接管后再设置有限期授权。每次管理请求都会校验到期时间，已登录的会话也会在到期后失去管理权限。

可通过 `pnpm cf:production d1 execute wechatai-db --remote --file path/to/private.sql` 执行，临时 SQL 不要提交。管理员入口为 `/app/admin`。撤销对应 `admin_user` 行会立即阻止后续管理请求，Plus 会员不自动拥有管理员权限。

## 6. 验证与备份

若部署常驻微信收消息服务，先应用新增表迁移 `0011_wechat_receivers.sql`，再发布主 Worker；随后按[收消息服务说明](../integrations/wechat-receiver/README.md)配置独立密钥、接管范围和服务器。该功能默认关闭，未配置时继续原来的微信轮询。独立提醒 Worker 无需重新部署。

如需把模型、搜索、生图和附件解析的耗时工作迁到常驻服务，先应用 `0012_execution_queue.sql`，按[执行器部署说明](../integrations/wechat-executor/README.md)发布网站与独立执行器；使用独立密钥及账号范围逐步启用。Cloudflare 继续负责数据和计费，收消息服务与提醒调度器保持独立。

管理后台的「服务器」页需要先应用 `0013_server_status.sql`，再按[服务器状态采集说明](../integrations/server-monitor/README.md)安装独立采集器并配置 `SERVER_MONITOR_SECRET`。采集器每 30 秒推送一次最新快照，不唤醒账户 Durable Objects；无需重启现有消息服务。未配置时显示等待接入，超过 90 秒无上报显示过期状态。

如需向外部运营工具提供只读元数据与聚合概览，使用单独生成的随机 `METRICS_API_TOKEN`（至少 32 字符），不要复用其他密钥，也不要把值写进仓库、PR 或聊天。未配置时 `GET /api/metrics/health` 返回 401。health 返回元数据，`GET /api/metrics/overview` 返回注册、活跃与平台用量聚合。以 coverage 为准，不自动在读路径写同步。字段与验证步骤见[概览接口说明](metrics-overview.md)。

- `pnpm cf:production secret put METRICS_API_TOKEN` 在当前线上版本为最新版本时会创建并立即部署新版本，须同时取得写入生产 Secret 和部署的授权。
- 仅获写入授权时，使用 `pnpm cf:production versions secret put METRICS_API_TOKEN` 创建新版本但不部署；新值只在该版本经单独授权部署并开始接收流量后生效。

每次上线后先检查 HTTP 入口是否跳转，并保留路径和查询参数：

```sh
node scripts/verify-https.mjs
```

此检查也已加入 `scripts/verify-production.mjs`，跳转缺失时会在登录和支付检查之前停止。

运行完整支付验收脚本前，先用自己持有的真实邮箱注册专用 Free 测试账号并完成验证，将 `email` 和 `password` 保存在被 Git 忽略的 `.production-smoke.local` JSON 文件中，权限设为 `600`。脚本会登录此账号，不会自动注册、发送邮件或跳过邮箱验证；不要使用管理员或已有付费权益的账号。

确认 `/api/health`、登录、模型连接测试、微信扫码和提醒交付都正常，再启用正式支付回调。支付检查脚本会查询真实 Stripe 配置，请阅读脚本和[支付说明](billing.md)后在自己的站点运行。

D1、Durable Object 数据、R2 文件和加密密钥需要分别规划备份。D1 导出不包含账户对象里的聊天或钱包。生产密钥丢失后，单独恢复数据库不能恢复加密凭据。

参考：[Wrangler 配置](https://developers.cloudflare.com/workers/wrangler/configuration/)、[Durable Object 迁移](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/)。

## 7. 搜索内容更新与重新抓取

修改插件权益或接入条件后，先发布网站，再按以下顺序检查。代码更新和 sitemap 更新不等于搜索引擎已经更新摘要。

生产部署工作流和本地 `pnpm deploy`（别名 `pnpm deploy:edge`）会在发布前抓取线上 `https://wechatai.app/sitemap.xml` 快照。Worker 发布成功后，两条入口都用 `scripts/indexnow-submit.mjs` 与本次构建的 `dist/client/sitemap.xml` 对比，向 IndexNow 提交新增 URL 和 `lastmod` 变化的 URL。IndexNow 证明文件是 `public/<key>.txt`，提交时从该文件读取 key 并在日志中脱敏。所用发布入口的 Actions 日志或终端输出会记录零变更、批次 HTTP 状态或失败原因。快照或提交失败时，Worker 发布结果照常记录。`200`/`202` 表示请求已被接受。

快照失败、手动重跑部署（此时差异为 0）或需要补交时，用以下命令兜底。`--dry-run` 只列出 URL，不发送 POST。

```sh
node scripts/indexnow-submit.mjs --dry-run
node scripts/indexnow-submit.mjs
node scripts/indexnow-submit.mjs --url https://wechatai.app/docs/ds-chat
```

IndexNow 返回 `200`/`202` 只表示请求已被接受，不代表搜索引擎已经抓取或收录；抓取和收录仍需在站长平台或实际搜索结果中单独确认。

1. 直接打开受影响的公开 URL，核对正文、description、自引用 canonical 和 sitemap 的 `lastmod`；`lastmod` 只记录该页实际内容变化，不能为了催抓取批量改成今天。
2. 本次权益更正重点核对 `https://wechatai.app/docs/ds-chat`、`https://wechatai.app/docs/notifications` 和 `https://wechatai.app/docs/getting-started`。Free 最多配置 1 个插件；模型与搜索服务商费用另计，消息提醒 Webhook 不扣平台 credits。
3. 在已验证的 Google Search Console 中对这几个 URL 使用「网址检查 → 测试实际网址」，确认已发布新内容后请求编入索引；核对已提交的 `https://wechatai.app/sitemap.xml`。如已开通 Bing Webmaster Tools，再提交相同的更新 URL。需要站长平台账号权限，仓库内的验证 meta 不代表当前操作者有权限，也不保证重新抓取或收录。
4. 更新自己控制的仓库说明、产品介绍和社区帖子中的旧权益描述。外部转载无法由本站改写，应记录 URL 并联系发布者；不要用 `noindex` 或更换 canonical 隐藏仍然有效的教程。
5. 分别记录「发布已验证」「请求已提交」「索引版本已更新」；只有在站长平台或实际搜索结果中观察到相应结果才标记完成。搜索缓存、摘要和 AI 引用可能独立滞后，不能把一次搜索抽样当成全站收录数量或排名结论。
