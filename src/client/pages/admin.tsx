import type { Locale } from "../../shared/i18n";
import { workspaceCurrency, workspaceError, workspaceLabel } from "../workspace-copy";
import { localizedHref } from "../locale";
import { useLocale } from "../locale";
import { copy as sourceCopy } from "../../shared/i18n/zh-CN/copy/admin-page";
import { copy as koCopy } from "../../shared/i18n/ko/copy/admin-page";
import { workspaceCopy as ptCopy } from "../../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../../shared/i18n/es/copy/workspace";
import { workspaceCopy as enCopy } from "../../shared/i18n/en/copy/workspace";
import { workspaceCopy as jaCopy } from "../../shared/i18n/ja/copy/workspace";
import { formatCopy } from "../../shared/i18n/dashboard";
import { AdminNotices } from "./admin-notices";
import { AdminServer } from "./admin-server";
import { AdminAnalytics } from "./admin-analytics";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  BarChart3,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Gift,
  LayoutDashboard,
  Link2,
  MessageCircle,
  Megaphone,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { api, ApiError, json } from "../api";
import { formatCredits } from "../../shared/types";
import { callFailureReason } from "../../shared/call-failures";
import {
  adminPluginNames,
  type AdminDay,
  type AdminOverview,
  type AdminSync,
  type AdminUsers,
  type AdminUser,
  type AdminMembership,
  type AdminGiftInput,
  type AdminGiftResult,
  adminGiftInputSchema,
} from "../../shared/admin";
import { extendMembership } from "../../shared/billing";
import { useAuth } from "../auth";
import { Modal } from "../ui";
import { pluginIconSource } from "../../shared/plugin-visuals";
import "./admin.css";

const number = (n: number) =>
  new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(n);
const compact = (n: number, locale = "zh-CN") =>
  new Intl.NumberFormat(locale === "ko" ? "ko-KR" : locale === "pt" ? "pt-BR" : locale === "es" ? "es-ES" : locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "zh-CN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
const money = (n: number, locale: Locale) =>
  locale === "ja"
    ? workspaceCurrency(locale, n, "CNY")
    : `¥${new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(n)}`;
const date = (n: number | null, time = true) =>
  n
    ? new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        ...(time ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
      }).format(n)
    : "—";

function Trends({ daily }: { daily: AdminDay[] }) {
  const { locale } = useLocale();
  const pageCopy =
    locale === "ko"
      ? koCopy
      : locale === "pt"
        ? ptCopy
        : locale === "es"
          ? esCopy
          : locale === "ja"
            ? jaCopy
            : locale === "en" ? enCopy : sourceCopy;

  const metrics = [
    { key: "requests", name: pageCopy["成功调用"], format: number },
    { key: "failedRequests", name: pageCopy["失败调用"], format: number },
    { key: "revenue", name: pageCopy["收入"], format: (value: number) => money(value, locale) },
    { key: "newUsers", name: pageCopy["新增用户"], format: number },
    { key: "credits", name: pageCopy["Credits 消耗"], format: formatCredits },
  ] as const;

  const [metricKey, setMetricKey] = useState<(typeof metrics)[number]["key"]>(metrics[0].key);
  const metric = metrics.find((item) => item.key === metricKey)!;
  const [selected, setSelected] = useState<string | null>(null);
  const current = daily.find((d) => d.day === selected) || daily.at(-1)!;
  const max = Math.max(1, ...daily.map((d) => d[metric.key]));
  return (
    <section className="admin-panel admin-trends">
      <div className="admin-panel-heading">
        <div>
          <h2>{pageCopy["近 30 天"]}</h2>
          <p>{pageCopy["调用、收入与新增用户趋势"]}</p>
        </div>
        <span className="admin-muted">{pageCopy["北京时间"]}</span>
      </div>
      <div className="admin-metric-tabs" aria-label={pageCopy["趋势指标"]}>
        {metrics.map((item) => (
          <button
            key={item.key}
            className={item.key === metric.key ? "active" : ""}
            aria-pressed={item.key === metric.key}
            onClick={() => setMetricKey(item.key)}
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className="admin-chart-value">
        <strong>{metric.format(current[metric.key])}</strong>
        <span>
          {current.day} · {metric.name}
        </span>
      </div>
      <div
        className="admin-bars"
        aria-label={formatCopy(pageCopy["{value0}每日趋势"], { value0: metric.name })}
      >
        {daily.map((d) => (
          <button
            type="button"
            key={d.day}
            className={d.day === current.day ? "selected" : ""}
            onMouseEnter={() => setSelected(d.day)}
            onFocus={() => setSelected(d.day)}
            onClick={() => setSelected(d.day)}
            aria-label={`${d.day}：${metric.format(d[metric.key])}`}
            aria-pressed={d.day === current.day}
          >
            <span style={{ height: `${Math.max(2, (d[metric.key] / max) * 100)}%` }} />
          </button>
        ))}
      </div>
      <div className="admin-chart-axis">
        <span>{daily[0].day.slice(5)}</span>
        <span>{daily[14].day.slice(5)}</span>
        <span>{daily.at(-1)!.day.slice(5)}</span>
      </div>
      <details className="admin-daily-details">
        <summary>{pageCopy["查看每日明细"]}</summary>
        <div className="admin-table-scroll">
          <table>
            <thead>
              <tr>
                <th>{pageCopy["日期"]}</th>
                <th>{pageCopy["新增用户"]}</th>
                <th>{pageCopy["活跃用户"]}</th>
                <th>{pageCopy["成功"]}</th>
                <th>{pageCopy["失败"]}</th>
                <th>Credits</th>
                <th>{pageCopy["收入"]}</th>
              </tr>
            </thead>
            <tbody>
              {[...daily].reverse().map((d) => (
                <tr key={d.day}>
                  <td>{d.day}</td>
                  <td>{number(d.newUsers)}</td>
                  <td>{number(d.activeUsers)}</td>
                  <td>{number(d.requests)}</td>
                  <td>{number(d.failedRequests)}</td>
                  <td>{formatCredits(d.credits)}</td>
                  <td>{money(d.revenue, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Overview({ data }: { data: AdminOverview }) {
  const { locale } = useLocale();
  const pageCopy =
    locale === "ko"
      ? koCopy
      : locale === "pt"
        ? ptCopy
        : locale === "es"
          ? esCopy
          : locale === "ja"
            ? jaCopy
            : locale === "en" ? enCopy : sourceCopy;

  const s = data.summary;
  const today = data.daily.at(-1)!;
  const hasStats = data.coverage.synced > 0;
  const cards = [
    {
      label: pageCopy["注册用户"],
      value: number(s.users),
      detail: formatCopy(pageCopy["今日新增 {value0} 人"], { value0: number(today.newUsers) }),
      icon: Users,
    },
    {
      label: pageCopy["有效会员"],
      value: hasStats ? number(s.plus + (s.pro ?? 0)) : "—",
      detail: hasStats
        ? `Plus ${s.plus.toLocaleString(locale)} · Pro ${(s.pro ?? 0).toLocaleString(locale)}`
        : pageCopy["待同步"],
      icon: Crown,
    },
    {
      label: pageCopy["累计收入"],
      value: money(s.revenue, locale),
      detail: formatCopy(pageCopy["{value0} 笔已付款订单"], { value0: number(s.paidOrders) }),
      icon: Wallet,
    },
    {
      label: pageCopy["成功调用"],
      value: hasStats ? compact(s.requests, locale) : "—",
      detail: formatCopy(pageCopy["累计失败 {value0} 次 · {value1} tokens 已结算"], {
        value0: number(s.failedRequests),
        value1: compact(s.tokens, locale),
      }),
      icon: MessageCircle,
    },
  ];
  return (
    <>
      <div className="admin-kpis">
        {cards.map((c) => (
          <article key={c.label}>
            <div>
              <span>{c.label}</span>
              <c.icon size={18} />
            </div>
            <strong>{c.value}</strong>
            <p>{c.detail}</p>
          </article>
        ))}
      </div>
      <section className="admin-today" aria-label={pageCopy["今日数据"]}>
        <div className="admin-today-title">
          <span className="tiny-dot" />
          <strong>{pageCopy["今天"]}</strong>
          <small>{today.day.slice(5)}</small>
        </div>
        {[
          [pageCopy["活跃用户"], number(today.activeUsers)],
          [pageCopy["成功调用"], number(today.requests)],
          [pageCopy["失败调用"], number(today.failedRequests)],
          [pageCopy["Credits 消耗"], formatCredits(today.credits)],
          [pageCopy["收入"], money(today.revenue, locale)],
        ].map(([label, val]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{hasStats || label === pageCopy["收入"] ? val : "—"}</strong>
          </div>
        ))}
      </section>
      <div className="admin-overview-grid">
        <Trends daily={data.daily} />
        <section className="admin-panel admin-plugin-ranking">
          <div className="admin-panel-heading">
            <div>
              <h2>{pageCopy["大家在用什么"]}</h2>
              <p>{pageCopy["近 30 天 · 按已结算调用排序"]}</p>
            </div>
            <Activity size={19} />
          </div>
          {data.plugins.length ? (
            <div className="admin-ranking-list">
              {data.plugins.map((p) => {
                const icon = pluginIconSource(p.pluginId);
                return (
                  <div className="admin-ranking-item" key={p.pluginId}>
                    <span className="admin-plugin-icon">
                      {icon ? <img src={icon} alt="" /> : <MessageCircle size={20} />}
                    </span>
                    <div>
                      <div className="admin-ranking-title">
                        <strong>
                          {workspaceLabel(locale, adminPluginNames[p.pluginId]) || p.pluginId}
                        </strong>
                        <b>
                          {number(p.requests)} <small>{pageCopy["次"]}</small>
                        </b>
                      </div>
                      <div className="admin-ranking-track">
                        <span
                          style={{
                            width: `${(p.requests / Math.max(1, data.plugins[0].requests)) * 100}%`,
                          }}
                        />
                      </div>
                      <p>
                        {number(p.users)}
                        {pageCopy[" 位用户"]}
                        <span>{formatCredits(p.credits)} credits</span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="admin-empty">
              <MessageCircle />
              <p>{hasStats ? pageCopy["暂无近期调用"] : pageCopy["同步后查看使用情况"]}</p>
            </div>
          )}
        </section>
      </div>
      <div className="admin-overview-grid admin-secondary-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>{pageCopy["支付与 credits"]}</h2>
              <p>{pageCopy["订单收入与平台用量分开统计"]}</p>
            </div>
            <Coins size={19} />
          </div>
          <dl className="admin-facts">
            <div>
              <dt>
                <ArrowDownLeft size={15} />
                {pageCopy["会员收入"]}
              </dt>
              <dd>{money(s.membershipRevenue, locale)}</dd>
            </div>
            <div>
              <dt>{pageCopy["Credits 购买收入"]}</dt>
              <dd>{money(s.creditsRevenue, locale)}</dd>
            </div>
            <div>
              <dt>{pageCopy["付费用户"]}</dt>
              <dd>
                {number(s.payingUsers)}
                {pageCopy[" 人"]}
              </dd>
            </div>
            <div>
              <dt>{pageCopy["平均订单金额"]}</dt>
              <dd>{money(s.paidOrders ? s.revenue / s.paidOrders : 0, locale)}</dd>
            </div>
            <div>
              <dt>
                <ArrowUpRight size={15} />
                {pageCopy["累计 credits 消耗"]}
              </dt>
              <dd>{hasStats ? formatCredits(s.credits) : "—"}</dd>
            </div>
            <div>
              <dt>{pageCopy["未使用的购买 credits"]}</dt>
              <dd>{hasStats ? formatCredits(s.purchasedCredits) : "—"}</dd>
            </div>
            <div>
              <dt>{pageCopy["待抵扣 credits"]}</dt>
              <dd>{hasStats ? formatCredits(s.debt) : "—"}</dd>
            </div>
          </dl>
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>{pageCopy["连接与配置"]}</h2>
              <p>{pageCopy["账户在微伴上的使用情况"]}</p>
            </div>
            <Link2 size={19} />
          </div>
          <div className="admin-assets">
            {[
              [pageCopy["微信链接"], s.links],
              [pageCopy["已连接且可用"], s.connected],
              [pageCopy["渠道"], s.channels],
              [pageCopy["模型配置"], s.models],
              [pageCopy["插件配置"], s.plugins],
              [pageCopy["会话"], s.sessions],
            ].map(([label, val]) => (
              <div key={label}>
                <strong>{hasStats ? number(Number(val)) : "—"}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="admin-referrals">
            <Check size={16} />
            <span>{pageCopy["已发奖邀请"]}</span>
            <strong>
              {number(s.rewardedReferrals)}
              {pageCopy[" 对"]}
            </strong>
          </div>
        </section>
      </div>
      <p className="admin-footnote">
        {
          pageCopy[
            "收入为本站当前支付环境的人民币已付款订单金额，未扣支付手续费、未计退款调整，不包含上游模型或 KimiSeek 的充值。活跃用户指当天有成功结算调用的用户；调用包含模型测试和远程插件主动推送。 失败统计记录已开始处理但未完成的调用，不扣 credits；不含指令和发送前的校验拦截。 历史失败仅补录仍保留的记录，具体原因可能缺失。 打开管理后台会自动同步账户统计，页面可见时每分钟更新一次；也可点击「同步最新数据」手动更新。"
          ]
        }
      </p>
    </>
  );
}

function GiftMembership({
  user,
  onClose,
  onGranted,
}: {
  user: AdminUser;
  onClose: () => void;
  onGranted: () => void;
}) {
  const { locale } = useLocale();
  const pageCopy =
    locale === "ko"
      ? koCopy
      : locale === "pt"
        ? ptCopy
        : locale === "es"
          ? esCopy
          : locale === "ja"
            ? jaCopy
            : locale === "en" ? enCopy : sourceCopy;

  const { data } = useAuth();
  const storageKey = `wechatai:plus-gift:${data?.user.id}:${user.id}`;
  const [pending, setPending] = useState<AdminGiftInput | null>(() => {
    try {
      const saved = adminGiftInputSchema.safeParse(
        JSON.parse(sessionStorage.getItem(storageKey) || "null"),
      );
      return saved.success ? saved.data : null;
    } catch {
      return null;
    }
  });
  const [reason, setReason] = useState(pending?.reason || "");
  const [membership, setMembership] = useState<AdminMembership | null>(null);
  const activeMembership = (membership?.planUntil ?? 0) > Date.now();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AdminGiftResult | null>(null);
  const [reload, setReload] = useState(0);
  const submitting = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    void api<AdminMembership>(`/admin/users/${encodeURIComponent(user.id)}/membership`, {
      signal: controller.signal,
    })
      .then((value) => {
        if (!controller.signal.aborted) setMembership(value);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(workspaceError(e, locale));
      });
    return () => controller.abort();
  }, [user.id, reload, locale]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting.current || !membership || result) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    const input = pending || { id: crypto.randomUUID(), reason: reason.trim() };
    try {
      // Keep the same operation through timeouts, closing the dialog and page reloads.
      sessionStorage.setItem(storageKey, JSON.stringify(input));
      setPending(input);
      const receipt = await api<AdminGiftResult>(
        `/admin/users/${encodeURIComponent(user.id)}/gift-plus`,
        {
          ...json(input),
          signal: AbortSignal.timeout(20000),
        },
      );
      setResult(receipt);
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* The successful receipt is still shown. */
      }
      onGranted();
    } catch (e) {
      setError(
        formatCopy(pageCopy["{value0}。可重试核对同一次赠送，不会重复发放。"], {
          value0: workspaceError(e as Error, locale),
        }),
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  return (
    <Modal
      title={pageCopy["赠送一个月 Plus"]}
      description={user.email}
      onClose={() => {
        if (!submitting.current) onClose();
      }}
    >
      {result ? (
        <div className="admin-gift-result" role="status">
          <span className="admin-gift-symbol">
            <Check size={28} />
          </span>
          <h3>{pageCopy["已赠送一个月 Plus 会员"]}</h3>
          <p>
            {pageCopy["本次赠送后的到期时间："]}
            {date(result.gift.planUntil)}
          </p>
          <div className="modal-actions">
            <button className="button" onClick={onClose}>
              {pageCopy["完成"]}
            </button>
          </div>
        </div>
      ) : (
        <form className="admin-gift-form" onSubmit={(e) => void submit(e)}>
          {membership ? (
            <>
              <div className="admin-gift-summary">
                <Gift size={24} />
                <div>
                  <strong>{pageCopy["Plus 会员 · 1 个月"]}</strong>
                  <p>{pageCopy["免费赠送，立即生效。已有会员从当前到期时间顺延。"]}</p>
                </div>
              </div>
              <dl className="admin-facts">
                {locale === "ja" ? (
                  <div>
                    <dt>{jaCopy["当前到期时间"]}</dt>
                    <dd>{activeMembership ? date(membership.planUntil) : jaCopy["无有效会员"]}</dd>
                  </div>
                ) : (
                  <div>
                    <dt>{pageCopy["当前会员"]}</dt>
                    <dd>
                      {activeMembership
                        ? formatCopy(pageCopy["Plus · {value0} 到期"], {
                            value0: date(membership.planUntil),
                          })
                        : "Free"}
                    </dd>
                  </div>
                )}
                {!pending && (
                  <div>
                    <dt>{pageCopy["赠送后到期"]}</dt>
                    <dd>{date(extendMembership(Math.max(Date.now(), membership.planUntil), 1))}</dd>
                  </div>
                )}
              </dl>
              {pending && (
                <p className="admin-gift-note">
                  {pageCopy["上次赠送结果尚未确认。点击重试会核对原操作，不会重复赠送。"]}
                </p>
              )}
              <label className="field">
                {pageCopy["赠送原因（选填）"]}
                <textarea
                  value={reason}
                  maxLength={200}
                  rows={2}
                  disabled={busy || Boolean(pending)}
                  placeholder={pageCopy["例如：注册问题补偿"]}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              {membership.gifts.length > 0 && (
                <details className="admin-gift-history">
                  <summary>
                    {pageCopy["最近赠送记录（"]}
                    {membership.gifts.length}）
                  </summary>
                  <ul>
                    {membership.gifts.map((gift) => (
                      <li key={gift.id}>
                        <strong>
                          {date(gift.createdAt)}
                          {pageCopy[" · 赠送 1 个月"]}
                        </strong>
                        <span>{gift.reason || pageCopy["未填写原因"]}</span>
                        <small>
                          {pageCopy["赠送后到期："]}
                          {date(gift.planUntil)}
                        </small>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          ) : (
            !error && <p role="status">{pageCopy["正在读取会员信息…"]}</p>
          )}
          {error && (
            <div className="admin-error" role="alert">
              {error}
              {!membership && (
                <button type="button" onClick={() => setReload((v) => v + 1)}>
                  {pageCopy["重新加载"]}
                </button>
              )}
            </div>
          )}
          <div className="modal-actions">
            <button type="button" className="button secondary" disabled={busy} onClick={onClose}>
              {pageCopy["取消"]}
            </button>
            <button className="button" disabled={busy || !membership}>
              <Gift size={16} />
              {busy ? pageCopy["正在处理…"] : pending ? pageCopy["重试赠送"] : pageCopy["确认赠送"]}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function Admin() {
  const { locale } = useLocale();
  const pageCopy =
    locale === "ko"
      ? koCopy
      : locale === "pt"
        ? ptCopy
        : locale === "es"
          ? esCopy
          : locale === "ja"
            ? jaCopy
            : locale === "en" ? enCopy : sourceCopy;

  const [params, setParams] = useSearchParams();
  const tab =
    params.get("tab") === "notices"
      ? "notices"
      : params.get("tab") === "users"
        ? "users"
        : params.get("tab") === "server"
          ? "server"
          : params.get("tab") === "analytics"
            ? "analytics"
            : "overview";
  const accountTab = tab === "overview" || tab === "users";
  const query = params.get("q") || "";
  const plan = params.get("plan") || "";
  const page = params.get("page") || "1";
  const [search, setSearch] = useState(query);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUsers | null>(null);
  const [error, setError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const onTabLoadError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 403) setForbidden(true);
  }, []);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState("");
  const [giftTarget, setGiftTarget] = useState<AdminUser | null>(null);
  const syncController = useRef<AbortController | null>(null);
  const loadedView = useRef("");
  useEffect(() => setSearch(query), [query]);
  useEffect(() => {
    if (tab === "notices" || tab === "server" || tab === "analytics") {
      setLoading(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    const view = JSON.stringify([tab, query, page, plan]);
    if (loadedView.current !== view) {
      setLoading(true);
      if (tab === "users") setUsers(null);
    }
    setError("");
    void Promise.all([
      api<AdminOverview>("/admin/overview", { signal: controller.signal }),
      tab === "users"
        ? api<AdminUsers>(`/admin/users?${new URLSearchParams({ q: query, page, plan })}`, {
            signal: controller.signal,
          })
        : Promise.resolve(null),
    ])
      .then(([o, u]) => {
        if (!controller.signal.aborted) {
          setOverview(o);
          setUsers(u);
          loadedView.current = view;
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(workspaceError(e, locale));
          setForbidden(e instanceof ApiError && e.status === 403);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [tab, query, page, plan, refresh, locale]);
  const changeParams = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, val] of Object.entries(patch)) {
      if (val) next.set(key, val);
      else next.delete(key);
    }
    setParams(next);
  };
  const sync = useCallback(async () => {
    if (syncController.current) return;
    const controller = new AbortController();
    syncController.current = controller;
    setSyncing(true);
    setSyncError("");
    setProgress(pageCopy["正在同步账户统计…"]);
    let processed = 0,
      failed = 0;
    let cursor: string | null = null;
    try {
      do {
        const result: AdminSync = await api("/admin/sync", {
          ...json({ cursor }),
          signal: controller.signal,
        });
        processed += result.processed;
        failed += result.failed;
        cursor = result.next;
        if (!controller.signal.aborted)
          setProgress(
            formatCopy(pageCopy["已检查 {value0} 个账户{value1}"], {
              value0: processed,
              value1: failed
                ? formatCopy(pageCopy["，{value0} 个暂未同步"], { value0: failed })
                : "",
            }),
          );
      } while (cursor && !controller.signal.aborted);
      if (!controller.signal.aborted) {
        setRefresh((v) => v + 1);
        setProgress(
          failed
            ? formatCopy(pageCopy["{value0} 个账户未同步成功，保留上次数据。可稍后重试。"], {
                value0: failed,
              })
            : pageCopy["数据已更新"],
        );
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setSyncError(
          formatCopy(pageCopy["账户统计同步失败：{value0}"], {
            value0: workspaceError(e as Error, locale),
          }),
        );
        setProgress(pageCopy["同步未完成，保留已同步的数据"]);
        // Earlier batches may already have succeeded before this request failed.
        setRefresh((v) => v + 1);
        if (e instanceof ApiError && [401, 403].includes(e.status)) setForbidden(true);
      }
    } finally {
      if (syncController.current === controller) syncController.current = null;
      if (!controller.signal.aborted) setSyncing(false);
    }
  }, [pageCopy, locale]);
  // Start only after an authorized read succeeds. Re-renders, filters and batch
  // refreshes must not restart the loop or launch concurrent synchronizations.
  const canSync = accountTab && overview !== null && !forbidden;
  useEffect(() => {
    if (!canSync) return;
    void sync();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void sync();
    }, 60000);
    return () => {
      window.clearInterval(timer);
      syncController.current?.abort();
      syncController.current = null;
    };
  }, [canSync, sync]);
  const pendingStats = syncing ? pageCopy["同步中…"] : pageCopy["待同步"];
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    changeParams({ q: search.trim(), page: "" });
  };
  if (forbidden)
    return (
      <div className="full-state">
        <ShieldCheck size={34} />
        <h1>{pageCopy["仅管理员可访问"]}</h1>
        <p role="alert">{pageCopy["当前账号没有管理权限。"]}</p>
        <Link className="button secondary" to={localizedHref(locale, "/app")}>
          {pageCopy["回到工作台"]}
        </Link>
      </div>
    );
  return (
    <div className="admin-page page-enter">
      <header className="admin-heading">
        <div>
          <div className="eyebrow">
            {locale === "ja" ? jaCopy["OPERATIONS"] : locale === "es" ? esCopy["OPERATIONS"] : locale === "pt" ? ptCopy["OPERATIONS"] : "OPERATIONS"}
          </div>
          <h1>
            {pageCopy["管理后台"]}{" "}
            <span>
              <ShieldCheck size={13} />
              {pageCopy["管理员"]}
            </span>
          </h1>
          <p>{pageCopy["查看流量、用户、收入、使用情况与服务器状态。"]}</p>
        </div>
        {accountTab && (
          <button
            className="button secondary"
            onClick={() => void sync()}
            disabled={syncing || !overview}
          >
            <RefreshCw size={16} className={syncing ? "admin-spinning" : ""} />
            {syncing ? pageCopy["正在同步…"] : pageCopy["同步最新数据"]}
          </button>
        )}
      </header>
      <nav className="admin-tabs" aria-label={pageCopy["管理后台导航"]}>
        <button
          className={tab === "overview" ? "active" : ""}
          aria-current={tab === "overview" ? "page" : undefined}
          onClick={() => changeParams({ tab: "", page: "", q: "", plan: "" })}
        >
          <LayoutDashboard size={16} />
          {pageCopy["数据概览"]}
        </button>
        <button
          className={tab === "analytics" ? "active" : ""}
          aria-current={tab === "analytics" ? "page" : undefined}
          onClick={() => changeParams({ tab: "analytics", page: "", q: "", plan: "" })}
        >
          <BarChart3 size={16} />
          {pageCopy["流量统计"]}
        </button>
        <button
          className={tab === "users" ? "active" : ""}
          aria-current={tab === "users" ? "page" : undefined}
          onClick={() => changeParams({ tab: "users" })}
        >
          <Users size={16} />
          {pageCopy["用户列表"]}
        </button>
        <button
          className={tab === "notices" ? "active" : ""}
          aria-current={tab === "notices" ? "page" : undefined}
          onClick={() => changeParams({ tab: "notices", page: "", q: "", plan: "" })}
        >
          <Megaphone size={16} />
          {pageCopy["通知管理"]}
        </button>
        <button
          className={tab === "server" ? "active" : ""}
          aria-current={tab === "server" ? "page" : undefined}
          onClick={() => changeParams({ tab: "server", page: "", q: "", plan: "" })}
        >
          <Server size={16} />
          {pageCopy["服务器"]}
        </button>
        {overview?.mode === "test" && (
          <span className="admin-test-badge">{pageCopy["测试支付环境"]}</span>
        )}
      </nav>
      {accountTab && error && (
        <div className="admin-error" role="alert">
          {error}
          <button onClick={() => setRefresh((v) => v + 1)}>{pageCopy["重新加载"]}</button>
        </div>
      )}
      {accountTab && syncError && (
        <div className="admin-error" role="alert">
          {syncError}
          <button onClick={() => void sync()} disabled={syncing}>
            {pageCopy["重试同步"]}
          </button>
        </div>
      )}
      {accountTab && overview && (
        <div
          className={`admin-sync-info ${overview.coverage.synced < overview.summary.users ? "incomplete" : ""}`}
        >
          <span>
            <span className="tiny-dot" />
            {pageCopy["账户统计已覆盖 "]}
            {overview.coverage.synced} / {overview.summary.users}
            {pageCopy[" 人 ·"]}{" "}
            {overview.coverage.oldest
              ? formatCopy(pageCopy["最早快照 {value0}"], {
                  value0: date(overview.coverage.oldest),
                })
              : pageCopy["正在准备账户统计"]}
          </span>
          <span role="status">
            {progress || pageCopy["账户统计自动更新 · 注册与订单数据实时读取"]}
          </span>
        </div>
      )}
      {tab === "analytics" ? (
        <AdminAnalytics onLoadError={onTabLoadError} />
      ) : tab === "server" ? (
        <AdminServer onLoadError={onTabLoadError} />
      ) : tab === "notices" ? (
        <AdminNotices onLoadError={onTabLoadError} />
      ) : loading ? (
        <div className="admin-loading" role="status">
          <span className="spinner" />
          {pageCopy["正在加载数据…"]}
        </div>
      ) : tab === "overview" && overview ? (
        <Overview data={overview} />
      ) : users ? (
        <section className="admin-panel admin-users-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>
                {pageCopy["用户列表 "]}
                <span className="admin-count">{users.total}</span>
              </h2>
              <p>{pageCopy["按注册时间倒序 · 每页 20 位"]}</p>
            </div>
          </div>
          <div className="admin-user-toolbar">
            <form onSubmit={onSearch}>
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={pageCopy["搜索邮箱或昵称"]}
                maxLength={100}
                aria-label={pageCopy["搜索用户"]}
              />
              <button className="button small secondary">{pageCopy["搜索"]}</button>
            </form>
            <select
              aria-label={pageCopy["会员类型"]}
              value={plan}
              onChange={(e) => changeParams({ plan: e.target.value, page: "" })}
            >
              <option value="">{pageCopy["全部会员类型"]}</option>
              <option value="plus">{pageCopy["Plus 会员"]}</option>
              <option value="pro">{pageCopy["Pro 会员"]}</option>
              <option value="free">{pageCopy["Free 用户"]}</option>
            </select>
            {(query || plan) && (
              <button
                className="text-link"
                onClick={() => changeParams({ q: "", plan: "", page: "" })}
              >
                {pageCopy["清除筛选"]}
              </button>
            )}
          </div>
          {users.items.length ? (
            <div className="admin-table-scroll">
              <table className="admin-user-table">
                <thead>
                  <tr>
                    <th>{pageCopy["用户"]}</th>
                    <th>{pageCopy["会员"]}</th>
                    <th>{pageCopy["微信链接"]}</th>
                    <th>{pageCopy["调用统计"]}</th>
                    <th>{pageCopy["最近失败"]}</th>
                    <th>{pageCopy["Credits 消耗"]}</th>
                    <th>{pageCopy["付款总额"]}</th>
                    <th>{pageCopy["最近成功"]}</th>
                    <th>{pageCopy["操作"]}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.items.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className="admin-user-identity">
                          <span className="admin-avatar">{Array.from(u.name || u.email)[0]}</span>
                          <div>
                            <strong>
                              {u.name || pageCopy["未设置昵称"]}
                              {Boolean(u.isAdmin) && (
                                <ShieldCheck size={13} aria-label={pageCopy["管理员"]} />
                              )}
                            </strong>
                            <span>{u.email}</span>
                            <small>
                              {pageCopy["注册于 "]}
                              {date(u.createdAt, false)}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {u.syncedAt ? (
                          <>
                            <span
                              className={`admin-plan ${u.planUntil! > Date.now() ? "plus" : ""}`}
                            >
                              {(u.proUntil ?? 0) > Date.now()
                                ? "Pro"
                                : u.planUntil! > Date.now()
                                  ? "Plus"
                                  : "Free"}
                            </span>
                            {Boolean(u.planUntil) && (
                              <small>
                                {date(
                                  (u.proUntil ?? 0) > Date.now() ? u.proUntil! : u.planUntil,
                                  false,
                                )}
                                {pageCopy[" 到期"]}
                              </small>
                            )}
                          </>
                        ) : (
                          <span className="admin-muted">{pendingStats}</span>
                        )}
                      </td>
                      <td>
                        {u.links === null ? (
                          pendingStats
                        ) : (
                          <>
                            {u.connected} / {u.links}
                            <small>{pageCopy["已连接 / 总数"]}</small>
                          </>
                        )}
                      </td>
                      <td>
                        {u.requests === null
                          ? pendingStats
                          : formatCopy(pageCopy["成功 {value0}"], { value0: number(u.requests) })}
                        <small className={u.failedRequests ? "admin-failure-count" : ""}>
                          {u.failedRequests == null
                            ? formatCopy(pageCopy["失败：{value0}"], { value0: pendingStats })
                            : formatCopy(pageCopy["失败 {value0}"], {
                                value0: number(u.failedRequests),
                              })}
                        </small>
                      </td>
                      <td className="admin-failure-cell">
                        {u.failedRequests == null ? (
                          pendingStats
                        ) : u.lastFailureAt ? (
                          <>
                            <span>
                              {locale === "ko"
                                ? `${workspaceError({ code: u.lastFailureCode ?? "request_failed" }, locale)}${u.lastFailureStatus ? ` (HTTP ${u.lastFailureStatus})` : ""}`
                                : callFailureReason(u.lastFailureCode, u.lastFailureStatus, (text) => workspaceLabel(locale, text))}
                            </span>
                            <small>{date(u.lastFailureAt)}</small>
                          </>
                        ) : (
                          <span className="admin-muted">{pageCopy["暂无失败记录"]}</span>
                        )}
                      </td>
                      <td>{u.credits === null ? pendingStats : formatCredits(u.credits)}</td>
                      <td>{money(u.paidAmount, locale)}</td>
                      <td>
                        {u.syncedAt
                          ? u.lastActiveAt
                            ? date(u.lastActiveAt)
                            : pageCopy["暂无成功调用"]
                          : pendingStats}
                        {u.syncedAt && (
                          <small
                            title={formatCopy(pageCopy["统计时间：{value0}"], {
                              value0: date(u.syncedAt),
                            })}
                          >
                            {pageCopy["统计于 "]}
                            {date(u.syncedAt)}
                          </small>
                        )}
                      </td>
                      <td>
                        <button className="button small secondary" onClick={() => setGiftTarget(u)}>
                          <Gift size={14} />
                          {pageCopy["赠送会员"]}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty">
              <Users />
              <h3>{pageCopy["没有找到用户"]}</h3>
              <p>{pageCopy["换个邮箱、昵称或会员类型试试。会员筛选仅包含已同步账户。"]}</p>
            </div>
          )}
          <nav className="admin-pagination" aria-label={pageCopy["用户分页"]}>
            <span>
              {pageCopy["共 "]}
              {number(users.total)}
              {pageCopy[" 位用户"]}
            </span>
            <div>
              <button
                className="icon-button"
                aria-label={pageCopy["上一页"]}
                disabled={users.page <= 1}
                onClick={() => changeParams({ page: String(users.page - 1) })}
              >
                <ChevronLeft size={18} />
              </button>
              <span>
                {users.page} / {users.totalPages}
              </span>
              <button
                className="icon-button"
                aria-label={pageCopy["下一页"]}
                disabled={users.page >= users.totalPages}
                onClick={() => changeParams({ page: String(users.page + 1) })}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </nav>
        </section>
      ) : null}
      {giftTarget && (
        <GiftMembership
          key={giftTarget.id}
          user={giftTarget}
          onClose={() => setGiftTarget(null)}
          onGranted={() => setRefresh((v) => v + 1)}
        />
      )}
    </div>
  );
}
