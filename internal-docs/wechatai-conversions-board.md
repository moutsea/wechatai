# wechatai 转化数据补齐并接入看板（需求评审）

任务：`1b8882ab-816d-41d3-a9e8-ed886f621b3b`，评审会话 `3043e039-f589-49be-bc06-46b0d28ac13d`，2026-12-12。仓库 `moutsea/wechatai`，base `main`（评审时 `origin/main` = `667cabd`）。来源：卡面引用的 design-polish-2026-12-12 第 1 项。该文件不在本仓库，以卡面描述为准。

## 结论

本卡是一个原子任务，不拆卡。一个 PR 只新增只读接口 `GET /api/metrics/conversions`，对外提供已采集的 CTA 与注册漏斗聚合，并附测试和公开接口文档。风险级别为高：接口对外暴露运营数据，必须守住鉴权、脱敏和“未知不等于 0”的口径；不涉及计费、额度、写入或迁移。

看板接线（`revenue-board/pull.mjs` 新增 wechatai 连接器）由 Muse 侧维护，不在本仓库，也不在本机。用户已于 2026-12-12 确认本卡不跨仓改看板。本卡验收写明：接线是另一步，由看板侧接入。

## 运营快照现状核实（只读，未访问生产）

- **数据在哪。** 快照存放在 D1 的 `admin_account_stats` 表。唯一的写入路径是管理员打开 `/app/admin` 的「数据概览」或「用户列表」，页面调用 `POST /api/admin/sync`（`src/server/admin.ts:99` `syncAdminStats`）分页采样。`src/server/index.ts:1238` 的 `scheduled` 每分钟运行，但不调用同步，因此没有无人值守的刷新。
- **上一张卡。** 卡 `1450f15d`（恢复运营快照同步）在 2026-12-07 16:46 通过了生产验收：覆盖 230/230，最新采样相差约 1 小时 10 分，激活和留存都有数值。这次恢复依靠管理员手动整轮刷新。该卡的分支 `feature/1450f15d-53dc-47a0-8-k35` 只有测试和内部文档提交，未开 PR，也未进入 main；卡在 REVIEW 状态。
- **当前新鲜度未知。** 本环境没有生产凭据，无法读取当前的 `newestSyncedAt`。如果 12-07 以后没人整轮刷新，`/api/metrics/overview` 会通过 `coverage` 如实报告过期。用户已确认本卡不改同步机制；如需定时同步，另拆卡并经用户确认。
- **看板缺数据的原因。** 已上线的只读接口有 health、traffic、overview、activation、retention、revenue。traffic 已经包含 PV、访客日、会话和注册会话数（`conversions.total`）。CTA 和注册漏斗事件已写入 `funnel_events`（`hero_cta_click`、`register_view`、`signup_submit`、`verify_sent`、`verify_done`、`checkout_start`、`checkout_success` 等），但只有后台 Cookie 接口 `getAdminAnalytics` 能读到。`docs/metrics-traffic.md` 写明“首版省略可选漏斗”。此外，看板侧尚未接入 wechatai 连接器。

## 范围

1. 新增 `GET /api/metrics/conversions?days=N`。在 `src/server/metrics.ts` 的路径白名单与分发中注册，沿用现有 Bearer（`METRICS_API_TOKEN`）、IP 和凭据限流、审计、`no-store`、405/404/503 约定。`days` 复用 `analyticsDays`：默认 7，有效范围 1–90，非法值返回 400 `invalid_query`。
2. 数据复用 `src/server/analytics.ts` 的 `getFunnelSummary`（上海日、排除 `/demo`），不新写 SQL 口径。输出按 `FUNNEL_STEPS` 和 `FUNNEL_SIDE_EVENTS` 的顺序给出 `funnel[]`，每项为 `{ stage, events, visitorDays }`。CTA 入口事件（`hero_cta_click`、`register_view`、`oauth_click`）放在辅助列表，不能和主漏斗相除得出转化率。字段名对齐 codebyai growth 段的 conversions 契约：顶层有 `funnel`，阶段有事件数和去重人数；wechatai 的去重人数只有“访客日”，字段名保持 `visitorDays`，不伪装成 codebyai 的 `actors`。
3. 覆盖与可用性对齐 traffic：复用 `metrics-traffic.ts` 的预算覆盖判定（可抽成共享函数）。完整报表固定为 `available=false` 并给出原因，`observed` 放已采集的聚合。`funnel_events` 或预算表缺失时返回 `storage_unavailable`，`observed=null`。数据库异常返回 503，不返回全零。
4. 响应包含 `service`、`documentationVersion`、`timezone: Asia/Shanghai`、`asOf`、`window`（from/to/days/includesToday）、`semantics`（visitorDays 为每日去重之和，不能跨日去重成自然人；事件可能来自不同访客，不能相邻相除）。注册会话总数仍以 traffic 的 `conversions.total` 为准，本接口在 semantics 中给出指向。
5. 新增公开文档 `docs/metrics-conversions.md`，并在 `docs/configuration.md` 的只读运营 API 一节加一行链接；`docs/metrics-traffic.md` 中“首版省略可选漏斗”改为指向新接口。这几处文案改动并入本卡。

## 不做

- 不改计费、额度、结账、付费墙和任何写入路径；不改埋点事件、采集预算和保留期。
- 不改快照同步机制，不加定时同步；不改 overview、traffic 等已有接口的字段。
- 不加 `/api/external/metrics/*` 别名，不新增 token、配置、迁移、索引或依赖。
- 不接 GSC，不在本卡跨仓改看板 `pull.mjs`。
- 响应不返回 `visitor_hash`、`session_id`、`props`、路径明细、国家或设备拆分。

## 验收

1. 夹具覆盖：窗口内外的事件、`/demo` 路径、同一访客同日重复事件、跨日事件和未知事件名。断言 `events` 和 `visitorDays` 与 `getFunnelSummary` 一致，阶段顺序固定，缺失阶段按已采集的 0 返回（位于 `observed` 内，整体仍为 `available=false`）。
2. 鉴权：无凭据、错误凭据、仅管理员 Cookie、普通及 Plus Session 均返回 401；正确 Bearer 不带 Session 可读；超限返回 429；非 GET 返回 405；`days=0/91/1.5/空` 返回 400。复用 `test/metrics.test.ts` 的写法。
3. 表缺失返回 `storage_unavailable`；D1 抛错返回 503 `{"error":"unavailable"}`，日志中没有错误文本或 token。
4. 响应字段白名单检查：没有哈希、会话 ID、props 或 PII。
5. 回归：`test/metrics*.test.ts`、`test/analytics.test.ts` 和后台分析相关测试通过，再串行执行 `pnpm check`。确认本文件不在构建产物、公开文档索引和 `/api/docs` 中。
6. 交付说明写清：看板能否看到 wechatai 漏斗取决于看板侧接入 `GET /api/metrics/conversions`，并需要看板持有现有的 `METRICS_API_TOKEN`。在 OPEN PR 合并部署之前，不声称“看板已有数据”。快照新鲜度以 overview 的 `coverage` 为准。

验证分层：本地 D1 持久化验证在本卡完成；生产读数和看板展示属于部署后验收，本卡不执行。

## 分支、负责人与冲突面

- 分支：当前卡分支 `feature/wechatai-ady`，开工前刷新 `origin/main` 并记录 base/head SHA。一个 PR，base `main`，保持 OPEN，不合并、不部署。
- PR 负责人：本卡「开发中」的开发会话，对分支、提交、测试和 PR 内容负责。每个原子提交在信息中写 `1b8882ab`。
- 依赖：无前置卡，不设 `blocked_by`。
- 文件冲突面：`src/server/metrics.ts`、`src/server/metrics-traffic.ts`、`docs/configuration.md`、`docs/metrics-traffic.md`、`test/metrics.test.ts`。看板上没有其他改这些文件的 wechatai 卡；如开发前 main 已变动，以 main 为基线。
- 回滚：撤回本 PR 即可，没有数据或 schema 变化。

本文件只放在仓库根的 `internal-docs/`，不复制到 `docs/` 或 `public/`，不进文档 bundle 或 `/api/docs`。
