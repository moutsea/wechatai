import { englishFormIssue, workspaceError } from "../workspace-copy";
import { useLocale } from "../locale";
import { copy as sourceCopy } from "../../shared/i18n/zh-CN/copy/personal-records-page";
import { copy as koCopy } from "../../shared/i18n/ko/copy/personal-records-page";
import { workspaceCopy as ptCopy } from "../../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../../shared/i18n/es/copy/workspace";
import { workspaceCopy as enCopy } from "../../shared/i18n/en/copy/workspace";
import { workspaceCopy as jaCopy } from "../../shared/i18n/ja/copy/workspace";
import { formatCopy } from "../../shared/i18n/dashboard";
import { pluginAvailable } from "../../shared/plugin-access";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Download,
  FileText,
  Plus,
  Search,
  Trash2,
  Pencil,
  Wallet,
  Bell,
} from "lucide-react";
import { useApp } from "../context";
import { Modal } from "../ui";
import { ApiError, json } from "../api";
import { ChatMarkdown } from "../chat-markdown";
import { DailyTasksReminder } from "./personal-daily-reminder";
import { ReminderFailureNotice, reminderStatusesFor } from "./personal-reminder-status";
import {
  beijingDate,
  beijingTime,
  personalRecordInputSchema,
  type PersonalAssistantPlugin,
  type PersonalRecord,
  type PersonalRecordInput,
  type PersonalRecords as RecordPage,
} from "../../shared/personal-assistant";
import "./personal-assistant.css";

const blank = (
  kind: PersonalRecordInput["kind"],
  currency: PersonalRecordInput["currency"],
): PersonalRecordInput => ({
  kind,
  title: "",
  content: "",
  date: beijingDate(),
  category: "",
  amount: kind === "entry" ? "" : null,
  direction: "expense",
  currency,
  completed: false,
  reminderEnabled: true,
  reminderType: "message",
  remindAt: null,
  repeat: "none",
});
const localTime = (value: string | null) =>
  value ? new Date(Date.parse(value) + 8 * 3600000).toISOString().slice(0, 16) : "";
const csvCell = (value: unknown) =>
  `"${String(value ?? "")
    .replace(/^[=+\-@\t\r]/, "'$&")
    .replace(/"/g, '""')}"`;
export function PersonalRecords({
  plugin,
  onClose,
}: {
  plugin: PersonalAssistantPlugin;
  onClose: () => void;
}) {
  const { locale } = useLocale();

  const { data, request, notify } = useApp();
  const [connectionId, setConnectionId] = useState(
    plugin.recordScope === "connection" && data?.connections.length
      ? data.selectedConnectionId
      : "",
  );
  const [savedScopes, setSavedScopes] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    void request<string[]>(`/plugins/${plugin.id}/records/scopes`)
      .then((scopes) => {
        if (!cancelled) setSavedScopes(scopes);
      })
      .catch((error) => {
        if (!cancelled) notify(workspaceError(error, locale), true);
      });
    return () => {
      cancelled = true;
    };
  }, [plugin.id, request, notify, locale]);
  return (
    <ScopedPersonalRecords
      key={`${plugin.id}:${connectionId}`}
      plugin={plugin}
      onClose={onClose}
      connectionId={connectionId}
      onConnectionChange={setConnectionId}
      savedScopes={savedScopes}
    />
  );
}

function ScopedPersonalRecords({
  plugin,
  onClose,
  connectionId,
  onConnectionChange,
  savedScopes,
}: {
  plugin: PersonalAssistantPlugin;
  onClose: () => void;
  connectionId: string;
  onConnectionChange: (id: string) => void;
  savedScopes: string[];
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

  const labels = {
    note: pageCopy["普通笔记"],
    entry: pageCopy["账目"],
    task: pageCopy["待办"],
    reminder: pageCopy["提醒"],
  };

  const { data, request, notify } = useApp();
  const statuses = reminderStatusesFor(locale);
  const [kind, setKind] = useState<PersonalRecordInput["kind"]>("note"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [offset, setOffset] = useState(0);
  const [noteKind, setNoteKind] = useState<"note" | "task">("note");
  const [todayOnly, setTodayOnly] = useState(true);
  const [today, setToday] = useState(beijingDate());
  useEffect(() => {
    const timer = window.setInterval(() => setToday(beijingDate()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (todayOnly) setOffset(0);
  }, [today, todayOnly]);
  const queryFrom = kind === "task" && todayOnly ? today : from;
  const queryTo = kind === "task" && todayOnly ? today : to;
  const [page, setPage] = useState<RecordPage>({ records: [], total: 0, totals: [] }),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [editing, setEditing] = useState<PersonalRecord | "new" | null>(null),
    [saveNotice, setSaveNotice] = useState(""),
    [form, setForm] = useState(() => blank("note", plugin.currency)),
    [deleting, setDeleting] = useState<PersonalRecord | null>(null),
    [refresh, setRefresh] = useState(0);
  const sequence = useRef(0);
  const workspace = useRef<HTMLDivElement>(null);
  useEffect(() => {
    workspace.current?.closest("dialog")?.scrollTo({ top: 0 });
  }, [editing, kind]);
  const writable =
    !!data && pluginAvailable(data.plan, data.plugins ?? [], plugin.id) && plugin.enabled;
  useEffect(() => {
    const id = ++sequence.current;
    setLoading(true);
    setError("");
    request<RecordPage>(
      `/plugins/${plugin.id}/records/query`,
      json({
        connectionId,
        kind,
        query: search,
        from: queryFrom || undefined,
        to: queryTo || undefined,
        offset,
        limit: 20,
      }),
    )
      .then((value) => {
        if (id === sequence.current) setPage(value);
      })
      .catch((e) => {
        if (id === sequence.current) setError(workspaceError(e, locale));
      })
      .finally(() => {
        if (id === sequence.current) setLoading(false);
      });
  }, [plugin.id, connectionId, kind, search, queryFrom, queryTo, offset, refresh, request, locale]);
  const update = <K extends keyof PersonalRecordInput>(key: K, value: PersonalRecordInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const open = (record: PersonalRecord | "new") => {
    setSaveNotice("");
    setEditing(record);
    setForm(
      record === "new" ? blank(kind, plugin.currency) : personalRecordInputSchema.parse(record),
    );
    setDeleting(null);
    setError("");
  };
  const writeRecord = async (path: string, options: RequestInit, successMessage?: string) => {
    setSaveNotice("");
    try {
      await request(path, options);
    } catch (e) {
      // This response confirms the write. Only the reminder schedule is still pending.
      if (locale !== "ja" || !(e instanceof ApiError) || e.code !== "reminder_sync_pending") throw e;
      setSaveNotice(workspaceError(e, locale));
      return;
    }
    if (successMessage) notify(successMessage);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const parsed = personalRecordInputSchema.safeParse(form);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        setError(locale === "en" ? englishFormIssue(issue) : workspaceError(issue.message, locale));
        return;
      }
      const record = parsed.data;
      await writeRecord(
        `/plugins/${plugin.id}/records`,
        json({
          connectionId,
          record,
          recordId: editing !== "new" ? editing?.id : undefined,
          revision: editing !== "new" ? editing?.revision : undefined,
        }),
        pageCopy["记录已保存"],
      );
      setEditing(null);
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(workspaceError(e, locale));
    } finally {
      setBusy(false);
    }
  };
  const complete = async (record: PersonalRecord) => {
    setBusy(true);
    try {
      await writeRecord(
        `/plugins/${plugin.id}/records`,
        json({
          connectionId,
          record: { completed: !record.completed },
          recordId: record.id,
          revision: record.revision,
        }),
      );
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(workspaceError(e as Error, locale));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await writeRecord(
        `/plugins/${plugin.id}/records/${deleting.id}`,
        json({ revision: deleting.revision, connectionId }, "DELETE"),
        pageCopy["记录已删除"],
      );
      setDeleting(null);
      setOffset(0);
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(workspaceError(e as Error, locale));
    } finally {
      setBusy(false);
    }
  };
  const exportRecords = async () => {
    setBusy(true);
    setError("");
    try {
      if (page.total > 1000)
        throw new Error(pageCopy["一次最多导出 1,000 条，请按日期或关键词缩小范围"]);
      const records: PersonalRecord[] = [];
      for (let at = 0; at < page.total; at += 50) {
        const result = await request<RecordPage>(
          `/plugins/${plugin.id}/records/query`,
          json({
            connectionId,
            kind,
            query: search,
            from: queryFrom || undefined,
            to: queryTo || undefined,
            offset: at,
            limit: 50,
          }),
        );
        records.push(...result.records);
      }
      const rows = [
        [
          pageCopy["类型"],
          pageCopy["标题"],
          pageCopy["内容"],
          pageCopy["日期"],
          pageCopy["分类"],
          pageCopy["收支"],
          pageCopy["币种"],
          pageCopy["金额"],
          pageCopy["完成"],
          pageCopy["提醒状态"],
          pageCopy["提醒时间（北京时间）"],
          pageCopy["重复"],
        ],
        ...records.map((r) => [
          r.reminderType === "daily_tasks" ? pageCopy["每日待办提醒"] : labels[r.kind],
          r.title,
          r.content,
          r.date,
          r.category,
          r.kind === "entry"
            ? r.direction === "income"
              ? pageCopy["收入"]
              : pageCopy["支出"]
            : "",
          r.kind === "entry" ? r.currency : "",
          r.amount ?? "",
          r.kind === "task" ? (r.completed ? pageCopy["已完成"] : pageCopy["未完成"]) : "",
          r.kind === "reminder"
            ? !r.reminderEnabled
              ? pageCopy["已取消"]
              : (statuses[r.reminderState ?? ""] ?? pageCopy["等待设置"])
            : "",
          r.remindAt ? beijingTime(Date.parse(r.remindAt), locale === "es" ? "es-ES" : locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "zh-CN") : "",
          r.repeat,
        ]),
      ];
      const url = URL.createObjectURL(
        new Blob(["\ufeff" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], {
          type: "text/csv;charset=utf-8",
        }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = formatCopy(pageCopy["个人助理-{value0}-{value1}.csv"], {
        value0: labels[kind],
        value1: beijingDate(),
      });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(workspaceError(e as Error, locale));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      wide
      title={formatCopy(pageCopy["{value0} · 我的记录"], { value0: plugin.name })}
      description={
        plugin.recordScope === "connection"
          ? pageCopy["微信按链接使用各自的记录。时间按北京时间，账目按币种分别统计。"]
          : pageCopy["微信使用共享记录。时间按北京时间，账目按币种分别统计。"]
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <div className="personal-workspace" ref={workspace}>
        <label className="personal-scope-selector">
          {pageCopy["记录范围"]}
          <select
            aria-label={pageCopy["记录范围"]}
            value={connectionId}
            disabled={busy}
            onChange={(e) => onConnectionChange(e.target.value)}
          >
            <option value="">
              {pageCopy["共享记录"]}
              {plugin.recordScope === "connection" ? pageCopy["（当前微信不使用）"] : ""}
            </option>
            {data?.connections.map((link) => (
              <option key={link.id} value={link.id}>
                {link.name}
                {pageCopy[" · 独立记录"]}
              </option>
            ))}
            {savedScopes
              .filter((id) => id && !data?.connections.some((link) => link.id === id))
              .map((id) => (
                <option key={id} value={id}>
                  {pageCopy["已删除的微信链接 · "]}
                  {id.slice(0, 8)}
                </option>
              ))}
          </select>
        </label>
        {(plugin.recordScope === "connection") !== !!connectionId && (
          <p className="personal-section-hint">
            {pageCopy["此范围的记录已保留，微信当前不会读取。已有提醒仍会按原接收链接发送。"]}
          </p>
        )}
        <nav className="personal-tabs" aria-label={pageCopy["记录类型"]}>
          {(
            [
              ["note", FileText],
              ["reminder", Bell],
              ["entry", Wallet],
            ] as const
          ).map(([value, Icon]) => (
            <button
              key={value}
              className={(kind === "task" ? "note" : kind) === value ? "active" : ""}
              onClick={() => {
                setKind(value === "note" ? noteKind : value);
                setSaveNotice("");
                setOffset(0);
                setEditing(null);
                setDeleting(null);
              }}
              disabled={busy}
            >
              <Icon size={17} />
              {value === "note"
                ? pageCopy["笔记"]
                : value === "entry"
                  ? pageCopy["账本"]
                  : pageCopy["提醒"]}
            </button>
          ))}
        </nav>
        {(kind === "note" || kind === "task") && (
          <div className="personal-note-types" role="group" aria-label={pageCopy["笔记类型"]}>
            {(
              [
                ["note", pageCopy["普通笔记"]],
                ["task", pageCopy["待办清单"]],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={kind === value}
                disabled={busy}
                onClick={() => {
                  setKind(value);
                  setNoteKind(value);
                  setOffset(0);
                  setEditing(null);
                  setDeleting(null);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <p className="personal-section-hint">
          {kind === "task"
            ? pageCopy[
                "按计划日期安排待办，完成后勾选。开启每日提醒，就能在微信收到当天未完成的清单。"
              ]
            : kind === "reminder"
              ? pageCopy["到点通过微信通知你，提醒不会加入待办清单。"]
              : kind === "note"
                ? pageCopy["随手记下想法和信息，也可以切换到待办清单。"]
                : pageCopy["按币种分别统计收入和支出。"]}
        </p>
        {kind === "task" && !editing && (
          <>
            <DailyTasksReminder
              plugin={plugin}
              connectionId={connectionId}
              writable={!!writable}
              busy={busy}
              setBusy={setBusy}
              refreshKey={refresh}
              onSaved={() => setRefresh((n) => n + 1)}
            />
            <div className="personal-task-filter" role="group" aria-label={pageCopy["待办范围"]}>
              <button
                aria-pressed={todayOnly}
                disabled={busy}
                onClick={() => {
                  setTodayOnly(true);
                  setOffset(0);
                  setDeleting(null);
                }}
              >
                {pageCopy["今日待办"]}
              </button>
              <button
                aria-pressed={!todayOnly}
                disabled={busy}
                onClick={() => {
                  setTodayOnly(false);
                  setOffset(0);
                  setDeleting(null);
                }}
              >
                {pageCopy["全部待办"]}
              </button>
              {todayOnly && (
                <span>
                  {today}
                  {pageCopy[" · 北京时间"]}
                </span>
              )}
            </div>
          </>
        )}
        {editing ? (
          <form className="personal-record-form" onSubmit={save}>
            <h3>
              {editing === "new" ? pageCopy["新增"] : pageCopy["编辑"]}
              {locale === "en" ? " " : ""}
              {labels[form.kind]}
            </h3>
            <label>
              {pageCopy["标题"]}
              <input
                required
                maxLength={160}
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
                placeholder={
                  kind === "entry"
                    ? pageCopy["例如：午饭"]
                    : kind === "task"
                      ? pageCopy["例如：寄快递"]
                      : kind === "reminder"
                        ? pageCopy["例如：喝水"]
                        : pageCopy["给这条笔记起个名字"]
                }
              />
            </label>
            <div className="form-grid">
              <label>
                {kind === "task" ? pageCopy["计划日期"] : pageCopy["日期"]}
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => update("date", e.target.value)}
                />
              </label>
              <label>
                {pageCopy["分类"]}
                <input
                  maxLength={40}
                  value={form.category}
                  onChange={(e) => update("category", e.target.value)}
                  placeholder={pageCopy["可选"]}
                />
              </label>
            </div>
            {kind === "entry" && (
              <div className="personal-money-fields">
                <label>
                  {pageCopy["收支"]}
                  <select
                    value={form.direction}
                    onChange={(e) => update("direction", e.target.value as "income" | "expense")}
                  >
                    <option value="expense">{pageCopy["支出"]}</option>
                    <option value="income">{pageCopy["收入"]}</option>
                  </select>
                </label>
                <label>
                  {pageCopy["币种"]}
                  <select
                    value={form.currency}
                    onChange={(e) =>
                      update("currency", e.target.value as PersonalRecordInput["currency"])
                    }
                  >
                    {["CNY", "USD", "HKD", "EUR", "GBP", "JPY"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {pageCopy["金额"]}
                  <input
                    required
                    inputMode="decimal"
                    value={form.amount ?? ""}
                    onChange={(e) => update("amount", e.target.value)}
                    placeholder="0.00"
                  />
                </label>
              </div>
            )}
            <label>
              {kind === "note" ? pageCopy["笔记内容"] : pageCopy["备注"]}
              <textarea
                rows={kind === "note" ? 6 : 3}
                maxLength={6000}
                value={form.content}
                onChange={(e) => update("content", e.target.value)}
              />
            </label>
            {kind === "task" && (
              <label className="personal-enabled">
                <input
                  type="checkbox"
                  checked={form.completed}
                  onChange={(e) => update("completed", e.target.checked)}
                />
                {pageCopy["已完成"]}
              </label>
            )}
            {kind === "reminder" && (
              <>
                <p className="form-note">
                  {
                    pageCopy[
                      "提醒依赖有效微信连接及最近互动后的 24 小时回复窗口。请定期向 ClawBot 发消息；单次提醒超过预定时间 24 小时停止补发，每日待办跨天不补发，重复提醒跳过错过的时间。"
                    ]
                  }
                </p>
                <div className="form-grid">
                  <label>
                    {pageCopy["提醒时间（北京时间）"]}
                    <input
                      type="datetime-local"
                      required
                      value={localTime(form.remindAt)}
                      onChange={(e) => {
                        update("remindAt", e.target.value ? e.target.value + ":00+08:00" : null);
                        if (!e.target.value && form.reminderType !== "daily_tasks")
                          update("repeat", "none");
                      }}
                    />
                  </label>
                  <label>
                    {pageCopy["重复"]}
                    <select
                      disabled={!form.remindAt || form.reminderType === "daily_tasks"}
                      value={form.repeat}
                      onChange={(e) =>
                        update("repeat", e.target.value as PersonalRecordInput["repeat"])
                      }
                    >
                      <option value="none">{pageCopy["一次性"]}</option>
                      <option value="daily">{pageCopy["每天"]}</option>
                      <option value="weekly">{pageCopy["每周"]}</option>
                    </select>
                  </label>
                </div>
                <label className="personal-enabled">
                  <input
                    type="checkbox"
                    checked={form.reminderEnabled}
                    onChange={(e) => update("reminderEnabled", e.target.checked)}
                  />
                  {pageCopy["启用提醒（取消勾选后保留记录，停止发送）"]}
                </label>
                {form.reminderType === "daily_tasks" && (
                  <p className="form-hint">
                    {
                      pageCopy[
                        "这是每日今日待办汇总，到点读取当天最新的未完成待办；标题和备注不会作为提醒正文发送。"
                      ]
                    }
                  </p>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                {pageCopy["返回列表"]}
              </button>
              <button className="button" disabled={busy || !writable}>
                {busy ? pageCopy["正在保存…"] : pageCopy["保存记录"]}
              </button>
            </div>
          </form>
        ) : (
          <>
            {saveNotice && <p role="status" className="form-note">{saveNotice}</p>}
            <div className="personal-toolbar">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(query);
                  setOffset(0);
                }}
              >
                <Search size={16} />
                <input
                  aria-label={pageCopy["搜索记录"]}
                  placeholder={pageCopy["搜索标题、内容或分类"]}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button type="submit" className="text-link">
                  {pageCopy["搜索"]}
                </button>
              </form>
              {kind === "reminder" && (
                <button
                  className="button secondary small"
                  disabled={busy || loading}
                  onClick={() => setRefresh((n) => n + 1)}
                >
                  {pageCopy["刷新状态"]}
                </button>
              )}
              <button
                className="button secondary small"
                onClick={() => void exportRecords()}
                disabled={busy || loading || !page.total}
              >
                <Download size={15} />
                {pageCopy["导出"]}
              </button>
              <button
                className="button small"
                disabled={!writable || busy}
                onClick={() => open("new")}
              >
                <Plus size={15} />
                {pageCopy["新增"]}
                {locale === "en" ? " " : ""}
                {labels[kind]}
              </button>
            </div>
            {kind === "task" && todayOnly ? (
              <p className="personal-section-hint">
                {pageCopy["共 "]}
                {page.total}
                {pageCopy[" 项今日待办（含已完成）"]}
              </p>
            ) : (
              <div className="personal-dates">
                <label>
                  {pageCopy["开始"]}
                  <input
                    aria-label={pageCopy["开始日期"]}
                    type="date"
                    value={queryFrom}
                    disabled={kind === "task" && todayOnly}
                    onChange={(e) => {
                      setFrom(e.target.value);
                      setOffset(0);
                    }}
                  />
                </label>
                <span>—</span>
                <label>
                  {pageCopy["结束"]}
                  <input
                    aria-label={pageCopy["结束日期"]}
                    type="date"
                    value={queryTo}
                    disabled={kind === "task" && todayOnly}
                    onChange={(e) => {
                      setTo(e.target.value);
                      setOffset(0);
                    }}
                  />
                </label>
                <span>
                  {page.total}
                  {pageCopy[" 条记录"]}
                </span>
              </div>
            )}
            {kind === "entry" &&
              page.totals.map((t) => (
                <div className="personal-totals" key={t.currency}>
                  <span>
                    {t.currency}
                    <small>{pageCopy["当前筛选范围"]}</small>
                  </span>
                  <span>
                    {pageCopy["收入"]}
                    <strong className="income">{t.income}</strong>
                  </span>
                  <span>
                    {pageCopy["支出"]}
                    <strong>{t.expense}</strong>
                  </span>
                  <span>
                    {pageCopy["结余"]}
                    <strong>{t.net}</strong>
                  </span>
                </div>
              ))}
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            {deleting && (
              <div className="personal-delete">
                <span>
                  {pageCopy["删除「"]}
                  {deleting.title}」？
                  {deleting.kind === "reminder"
                    ? pageCopy["此提醒将停止发送。"]
                    : pageCopy["此操作无法撤销。"]}
                </span>
                <button className="text-link" disabled={busy} onClick={() => setDeleting(null)}>
                  {pageCopy["取消"]}
                </button>
                <button
                  className="button danger small"
                  disabled={busy}
                  onClick={() => void remove()}
                >
                  {pageCopy["确认删除"]}
                </button>
              </div>
            )}
            {loading ? (
              <p className="personal-empty">{pageCopy["正在读取记录…"]}</p>
            ) : !page.records.length ? (
              <div className="personal-empty">
                <FileText size={30} />
                <h3>
                  {pageCopy["还没有"]}
                  {labels[kind]}
                </h3>
                <p>
                  {pageCopy["在微信发送"]}{" "}
                  <code>
                    @{plugin.shortcut}{" "}
                    {kind === "note"
                      ? pageCopy["记一下，下周想读一本新书"]
                      : kind === "entry"
                        ? pageCopy["今天咖啡花了 22 元"]
                        : kind === "task"
                          ? pageCopy["添加待办：整理这周的会议记录"]
                          : pageCopy["明天下午三点提醒我寄快递"]}
                  </code>
                </p>
              </div>
            ) : (
              <div className="personal-record-list">
                {page.records.map((r) => (
                  <article key={r.id} className={r.completed ? "is-complete" : ""}>
                    <div className="personal-record-heading">
                      {kind === "task" && (
                        <button
                          className={`personal-check ${r.completed ? "checked" : ""}`}
                          aria-label={r.completed ? pageCopy["标为未完成"] : pageCopy["完成待办"]}
                          disabled={!writable || busy}
                          onClick={() => void complete(r)}
                        >
                          {r.completed && <Check size={14} />}
                        </button>
                      )}
                      <h3>{r.title}</h3>
                      {kind === "entry" && (
                        <strong className={`personal-amount ${r.direction}`}>
                          {r.direction === "income" ? "+" : "−"}
                          {r.amount} <small>{r.currency}</small>
                        </strong>
                      )}
                      <div className="personal-record-actions">
                        <button
                          className="icon-button"
                          aria-label={formatCopy(pageCopy["编辑{value0}"], { value0: r.title })}
                          disabled={!writable || busy}
                          onClick={() => open(r)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={formatCopy(pageCopy["删除{value0}"], { value0: r.title })}
                          disabled={busy}
                          onClick={() => setDeleting(r)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                    <div className="personal-record-meta">
                      <span>{r.date}</span>
                      {r.category && <span>{r.category}</span>}
                      {r.kind === "task" && (
                        <span>{r.completed ? pageCopy["已完成"] : pageCopy["待完成"]}</span>
                      )}
                      {r.reminderType === "daily_tasks" && (
                        <span>{pageCopy["每日今日待办汇总"]}</span>
                      )}
                    </div>
                    {r.content && (
                      <div className="personal-record-content">
                        <ChatMarkdown content={r.content} id={`personal-${r.id}`} />
                      </div>
                    )}
                    {r.kind === "reminder" && r.remindAt && (
                      <div className="personal-reminder">
                        <Bell size={13} />
                        <span>
                          {beijingTime(r.nextReminderAt ?? Date.parse(r.remindAt), locale === "es" ? "es-ES" : locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "zh-CN")}
                          {r.repeat === "daily"
                            ? pageCopy[" · 每天"]
                            : r.repeat === "weekly"
                              ? pageCopy[" · 每周"]
                              : ""}{" "}
                          ·{" "}
                          {!r.reminderEnabled
                            ? pageCopy["已取消"]
                            : (statuses[r.reminderState ?? ""] ?? pageCopy["等待设置"])}
                        </span>
                      </div>
                    )}
                    {r.kind === "reminder" && <ReminderFailureNotice record={r} />}
                  </article>
                ))}
              </div>
            )}
            <div className="personal-pagination">
              <button
                className="button secondary small"
                disabled={loading || offset === 0 || busy}
                onClick={() => setOffset((n) => Math.max(0, n - 20))}
              >
                {pageCopy["上一页"]}
              </button>
              <span>
                {Math.floor(offset / 20) + 1} / {Math.max(1, Math.ceil(page.total / 20))}
              </span>
              <button
                className="button secondary small"
                disabled={loading || offset + 20 >= page.total || busy}
                onClick={() => setOffset((n) => n + 20)}
              >
                {pageCopy["下一页"]}
              </button>
            </div>
            {!writable && (
              <p className="form-hint">
                {
                  pageCopy[
                    "记录仍可查看、导出或删除；启用助理且配置未超出套餐上限时，可继续新增、编辑和使用提醒。"
                  ]
                }
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
