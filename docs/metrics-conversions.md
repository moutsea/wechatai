# 转化漏斗事件 API

`GET /api/metrics/conversions?days=7` 使用独立 `METRICS_API_TOKEN`，从现有第一方 `funnel_events` 读取 CTA 与注册流程的已存聚合。凭据配置、轮换和限流沿用[专用只读运营 API 配置](configuration.md#只读运营-api)。

## 请求与权限

请求头为 `Authorization: Bearer <METRICS_API_TOKEN>`。请从安全的凭据存储注入请求头，日志仅记录状态和必要元数据。

| 参数或行为                | 契约                                                            |
| ------------------------- | --------------------------------------------------------------- |
| `days` 省略               | 默认 7                                                          |
| `days` 有效值             | 十进制整数字符串，数值 1–90，允许 `07`                          |
| `days` 非法值             | 空串、0、负数、91、小数、指数、十六进制、空白及其他字符返回 400 |
| 凭据缺失或错误            | 401，管理员、普通用户和 Plus Cookie 单独访问也失败              |
| 有效 Bearer 附带 Cookie   | 由 Bearer 鉴权，Cookie 不参与报表读取                           |
| 已认证请求使用非 GET 方法 | 405 和 `Allow: GET`，包含 HEAD 和 OPTIONS                       |
| 超过 IP 或有效凭据限流    | 429 和 `Retry-After: 60`                                        |
| 限流服务或数据库查询异常  | 503，固定错误体，原始异常仅在安全边界内处理                     |

成功返回 HTTP 200，完整报表的 `funnel.available` 固定为 false。全部响应设置 `Cache-Control: no-store` 和 `X-Robots-Tag: noindex, nofollow`。

## 窗口与口径

日期桶为 `Asia/Shanghai`。`window.from` 为今天往前 `days-1` 日，`window.to` 为今天，包含首尾日期。`includesToday=true` 表示包含尚未结束的今天。`asOf` 是本次读取捕获的时钟。

`funnel.observed.funnel` 按固定产品阶段顺序返回，`funnel.observed.side` 按固定辅助事件顺序返回。CTA 入口事件（`hero_cta_click`、`register_view`、`oauth_click`）位于辅助列表；辅助列表还包含失败、跳过、邀请分享和手动重发事件。两个列表都只输出已采集的计数，缺失事件按 0 返回。

| 字段                          | 含义                                                 |
| ----------------------------- | ---------------------------------------------------- |
| `stage`                       | 事件名，顺序固定                                     |
| `events`                      | 窗口内原始事件数，同一访客可重复触发                 |
| `visitorDays`                 | 每日按访客去重后的计数之和；不是区间独立人数         |
| `semantics.registrationTotal` | 注册会话总数仍以 traffic 的 `conversions.total` 为准 |

访问者哈希按天更换，不能跨日识别自然人；相邻阶段的事件也可能来自不同访客。因此本接口不返回相邻阶段相除的转化率，也不把 `visitorDays` 解释为留存或整体转化。`/demo` 与 `/demo/*` 路径的历史模拟操作排除在聚合之外，未知事件名静默忽略。

## 完整性与已采集记录

当前存储仅记录采集事件和批量预留许可，缺少历史停采、丢弃和逐日限额证据。因此完整报表固定使用 `available=false`、`data=null`，以固定原因说明限制。`observed` 提供查询成功的已采集聚合，允许其中出现真实的库内零计数，同时保留完整性未知状态。

| reason                      | 当前实现的证据范围                                                     |
| --------------------------- | ---------------------------------------------------------------------- |
| `coverage_unknown`          | 无完整覆盖证据，包括空表、稀疏窗口或历史限额未知                       |
| `collection_disabled`       | 按采集端同一规则解析当前预算，结果为 0。`basis=current_budget_config`  |
| `collection_budget_limited` | 今日已预留数量达到当前限额。`basis=current_day_permits_fully_reserved` |
| `storage_unavailable`       | `funnel_events` 或预算表缺失。`observed` 为 null                       |

`coverage.checkedDay` 指明当前配置和许可检查对应哪一天。普通数据库故障返回固定的 503 `{"error":"unavailable"}`，避免把异常掩盖成零计数。`funnel_events` 缺失不影响 [traffic 接口](metrics-traffic.md)，traffic 也不包含本报表。

## 合成响应示例

以下展示一天、两个 CTA 点击和两个注册事件；CTA 的两次点击来自同一访客，完整性仍未知。

```json
{
  "service": "wechatai",
  "documentationVersion": "1",
  "timezone": "Asia/Shanghai",
  "asOf": "2026-11-25T08:00:00.000Z",
  "window": { "from": "2026-11-25", "to": "2026-11-25", "days": 1, "includesToday": true },
  "dataSource": "first_party_site_analytics",
  "coverage": {
    "complete": false,
    "reason": "coverage_unknown",
    "basis": null,
    "checkedDay": "2026-11-25"
  },
  "semantics": {
    "observed": "stored_records_only",
    "visitorDays": "sum_of_daily_deduplicated_visitors",
    "events": "raw_event_count",
    "eventCounts": "independent_events_not_a_cohort",
    "conversionRate": null,
    "registrationTotal": "GET /api/metrics/traffic conversions.total",
    "demoPathExcluded": true
  },
  "funnel": {
    "available": false,
    "reason": "coverage_unknown",
    "data": null,
    "observed": {
      "funnel": [
        { "stage": "signup_submit", "events": 1, "visitorDays": 1 },
        { "stage": "verify_sent", "events": 1, "visitorDays": 1 },
        { "stage": "verify_done", "events": 0, "visitorDays": 0 },
        { "stage": "onboarding_done", "events": 0, "visitorDays": 0 },
        { "stage": "channel_saved", "events": 0, "visitorDays": 0 },
        { "stage": "channel_models_imported", "events": 0, "visitorDays": 0 },
        { "stage": "wechat_connected", "events": 0, "visitorDays": 0 },
        { "stage": "paywall_view", "events": 0, "visitorDays": 0 },
        { "stage": "paywall_click", "events": 0, "visitorDays": 0 },
        { "stage": "checkout_start", "events": 0, "visitorDays": 0 },
        { "stage": "checkout_success", "events": 0, "visitorDays": 0 }
      ],
      "side": [
        { "stage": "channel_test_failed", "events": 0, "visitorDays": 0 },
        { "stage": "onboarding_skip", "events": 0, "visitorDays": 0 },
        { "stage": "invite_share_click", "events": 0, "visitorDays": 0 },
        { "stage": "hero_cta_click", "events": 2, "visitorDays": 1 },
        { "stage": "register_view", "events": 0, "visitorDays": 0 },
        { "stage": "oauth_click", "events": 0, "visitorDays": 0 },
        { "stage": "verify_send", "events": 0, "visitorDays": 0 }
      ]
    }
  }
}
```

缺表的 `funnel` 块为：

```json
{ "available": false, "reason": "storage_unavailable", "data": null, "observed": null }
```

受控示例和本地验收用于说明接口契约。实际发布后，需在对应部署版本下通过专用凭据验证 HTTP 200、日期与逐块可用性，再确认无凭据请求仍返回 401。看板若要展示 wechatai 漏斗，需要看板侧接入本接口并持有现有的 `METRICS_API_TOKEN`；接口上线本身不产生看板数据。
