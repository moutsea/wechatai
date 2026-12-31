import { workspaceError } from "../workspace-copy";
import { useLocale } from "../locale";
import { copy as sourceCopy } from "../../shared/i18n/zh-CN/copy/sessions-page";
import { copy as koCopy } from "../../shared/i18n/ko/copy/sessions-page";
import { workspaceCopy as ptCopy } from "../../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../../shared/i18n/es/copy/workspace";
import { workspaceCopy as jaCopy } from "../../shared/i18n/ja/copy/workspace";
import { workspaceCopy as enCopy } from "../../shared/i18n/en/copy/workspace";
import { dashboardCopy, formatCopy, localizedSessionTitle } from "../../shared/i18n/dashboard";
import { isChatModel } from "../../shared/model-compatibility";
import { expiredProSession, readyCloudAgents } from "../../shared/wechat-readiness";
import { isCloudAgent, resolveCloudAgentModel } from "../../shared/cloud-agent";
import { proCopy } from "../../shared/i18n/pro";
import { isRemoteAgent } from "../../shared/remote-agent";
import { RoleSummary } from "./role-summary";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Archive,
  BookOpen,
  ArrowRight,
  Check,
  History,
  LockKeyhole,
  MessagesSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  ArchiveRestore,
  ChevronLeft,
  MessageCircle,
} from "lucide-react";
import { useApp } from "../context";
import { Empty, Modal, PageHead, relativeTime } from "../ui";
import { json } from "../api";
import { type ChatMessage, type ChatSession } from "../../shared/types";
import { ChatMessageBubble, ModelAvatar } from "../chat-message";
import { pluginIconSource, roleAvatarSource } from "../../shared/plugin-visuals";
export function Sessions() {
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

  const { data, base, request, refresh, notify } = useApp();
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [selected, setSelected] = useState(params.get("id") || "");
  const [mobileDetail, setMobileDetail] = useState(Boolean(params.get("id")));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tab, setTab] = useState("active");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [summaryId, setSummaryId] = useState("");
  const [operation, setOperation] = useState("");
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [version, setVersion] = useState(0);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const selectedRef = useRef(selected);
  const messageRequest = useRef(0);
  const messageViewport = useRef<HTMLDivElement>(null);
  const scrollIntent = useRef<"latest" | { height: number; top: number } | null>(null);
  const pageController = useRef<AbortController | null>(null);
  selectedRef.current = selected;
  useEffect(() => {
    const controller = new AbortController();
    pageController.current = controller;
    // History deletion remounts this page; old queries must not restore content or notify.
    return () => controller.abort();
  }, []);
  const load = useCallback(async (reconcileSelection = true) => {
    const signal = pageController.current?.signal;
    if (!signal || signal.aborted) return;
    if (!data || data.plan === "free") {
      setLoading(false);
      return;
    }
    try {
      const rows = await request<ChatSession[]>("/sessions", { signal });
      if (signal.aborted) return;
      setSessions(rows);
      if (reconcileSelection)
        setSelected((prev) => (rows.some((s) => s.id === prev) ? prev : rows[0]?.id || ""));
      return rows;
    } catch (e) {
      if (!signal.aborted) notify(workspaceError(e as Error, locale), true);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [request, data?.plan, notify, locale]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    messageRequest.current++;
    scrollIntent.current = null;
    setMessageError("");
    setMessages([]);
    if (!selected || !data || data.plan === "free") {
      return;
    }
    const controller = new AbortController();
    setLoadingMessages(true);
    setHasOlder(false);
    setLoadingOlder(false);
    void request<ChatMessage[]>(`/sessions/${selected}/messages`, { signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted) {
          scrollIntent.current = "latest";
          setMessages(rows);
          setHasOlder(rows.length === 100);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setMessageError(workspaceError(e, locale) || pageCopy["暂时无法读取消息"]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingMessages(false);
      });
    return () => controller.abort();
  }, [selected, request, data?.plan, version, notify, pageCopy, locale]);
  useLayoutEffect(() => {
    const viewport = messageViewport.current;
    const intent = scrollIntent.current;
    if (!viewport || !viewport.clientHeight || loadingMessages || !intent) return;
    viewport.scrollTop =
      intent === "latest"
        ? viewport.scrollHeight
        : intent.top + viewport.scrollHeight - intent.height;
    scrollIntent.current = null;
  }, [messages, loadingMessages, mobileDetail]);
  const loadOlder = async () => {
    const signal = pageController.current?.signal;
    if (!signal || signal.aborted) return;
    if (!messages[0] || loadingOlder) return;
    const sessionId = selected;
    const requestVersion = messageRequest.current;
    setLoadingOlder(true);
    try {
      const older = await request<ChatMessage[]>(
        `/sessions/${sessionId}/messages?before=${messages[0].id}`,
        { signal },
      );
      if (
        !signal.aborted &&
        selectedRef.current === sessionId &&
        messageRequest.current === requestVersion
      ) {
        const viewport = messageViewport.current;
        if (viewport)
          scrollIntent.current = { height: viewport.scrollHeight, top: viewport.scrollTop };
        setMessages((m) => [...older, ...m]);
        setHasOlder(older.length === 100);
      }
    } catch (error) {
      if (
        !signal.aborted &&
        selectedRef.current === sessionId &&
        messageRequest.current === requestVersion
      )
        notify(workspaceError(error as Error, locale), true);
    } finally {
      if (
        !signal.aborted &&
        selectedRef.current === sessionId &&
        messageRequest.current === requestVersion
      )
        setLoadingOlder(false);
    }
  };
  if (!data) return null;
  const textModels = data.assistants.filter(isChatModel);
  const creationTargets = [
    ...textModels.map((model) => ({
      value: `model:${model.id}`,
      label: `${model.channelName} / ${model.name} · ${model.model}`,
      assistantId: model.id,
      pluginInstanceId: undefined,
    })),
    ...readyCloudAgents(data).map((plugin) => ({
      value: `plugin:${plugin.id}`,
      label: formatCopy(pageCopy["{value0} · 云端助手"], { value0: plugin.name }),
      assistantId: undefined,
      pluginInstanceId: plugin.id,
    })),
  ];
  const selectedTarget = creationTargets.find((item) => item.value === target);
  const pluginName = (s: ChatSession) =>
    data.plugins?.find((p) => p.id === s.pluginInstanceId)?.name || s.pluginName;
  const sessionAvatar = (s: ChatSession) => {
    const plugin = data.plugins?.find((p) => p.id === s.pluginInstanceId);
    if (!plugin) return undefined;
    return (
      (plugin.pluginId === "wechatai/roleplay" && roleAvatarSource(plugin.avatar)) ||
      pluginIconSource(plugin.pluginId)
    );
  };
  const session = sessions.find((s) => s.id === selected);
  const sessionConnection = data.connections.find((link) => link.id === (session?.connectionId ?? "default"));
  const sessionPlugin = data.plugins?.find((p) => p.id === session?.pluginInstanceId);
  const role = sessionPlugin?.pluginId === "wechatai/roleplay" ? sessionPlugin : undefined;
  const cloudSession = isCloudAgent(sessionPlugin);
  const sameConnection = (session?.connectionId ?? "default") === data.selectedConnectionId;
  const expiredSession = locale === "ja" && expiredProSession(data.plan, session);
  const assistant = locale === "ja" && cloudSession
    ? resolveCloudAgentModel(
        sessionPlugin,
        data.assistants,
        sameConnection ? data.defaultModelId : null,
      )
    : data.assistants.find((a) => a.id === session?.assistantId);
  const roleModel = locale === "ja" && role
    ? data.assistants.find((a) => a.id === role.modelId)?.model
    : undefined;
  const displayTitle = (s: ChatSession) => locale === "en" || locale === "ja" ? localizedSessionTitle(locale, s) : s.title;
  const visible = sessions.filter(
    (s) =>
      s.archived === (tab === "archived") && displayTitle(s).toLowerCase().includes(query.toLowerCase()),
  );
  const replaceSessionAddress = (id?: string) => {
    if (locale !== "ja") {
      setParams(id ? { id } : {}, { replace: true });
      return;
    }
    const search = new URLSearchParams(params);
    if (id) search.set("id", id);
    else search.delete("id");
    navigate({ search: search.toString(), hash }, { replace: true });
  };
  const act = async (action: string) => {
    const signal = pageController.current?.signal;
    if (!signal || signal.aborted) return;
    if (!session && action !== "new") return;
    setBusy(true);
    try {
      if (action === "new" || action === "new-story") {
        if (action === "new" && !selectedTarget) {
          notify(pageCopy["请选择可用的模型或小薇。"], true);
          return;
        }
        const created = await request<ChatSession>("/sessions", {
          ...json({
            ...(action === "new-story"
              ? { pluginInstanceId: role?.id }
              : {
                  assistantId: selectedTarget!.assistantId,
                  pluginInstanceId: selectedTarget!.pluginInstanceId,
                }),
            title: action === "new-story" ? "" : title,
            connectionId:
              action === "new-story"
                ? (session?.connectionId ?? "default")
                : data.selectedConnectionId,
          }),
          signal,
        });
        if (signal.aborted) return;
        if (locale === "ja") replaceSessionAddress(created.id);
        setSelected(created.id);
        setTab("active");
        setMobileDetail(true);
      } else {
        await request(`/sessions/${selected}`, { ...json({ action, title }), signal });
      }
      if (signal.aborted) return;
      await refresh();
      if (signal.aborted) return;
      const syncDeletedSession = locale === "ja" && action === "delete";
      const rows = await load(!syncDeletedSession);
      if (signal.aborted) return;
      if (syncDeletedSession) {
        const remaining = rows ?? sessions.filter((row) => row.id !== selected);
        const next = remaining.find((row) => row.id === selectedRef.current) ?? remaining[0];
        if (!rows) setSessions(remaining);
        setSelected(next?.id ?? "");
        if (!next) setMobileDetail(false);
        replaceSessionAddress(mobileDetail ? next?.id : undefined);
      }
      setVersion((v) => v + 1);
      setOperation("");
      setMore(false);
      notify(
        (
          {
            switch: pageCopy["已切换微信当前会话"],
            rename: pageCopy["会话已重命名"],
            reset: pageCopy["上下文已重置，原记录保留"],
            archive: pageCopy["会话已归档"],
            restore: pageCopy["会话已恢复"],
            clear: pageCopy["当前会话记录已清空"],
            delete: pageCopy["会话已删除，已释放一个会话名额"],
            new: pageCopy["新会话已创建，并设为微信当前会话"],
            "new-story": pageCopy["新故事已创建，原会话已保留"],
          } as Record<string, string>
        )[action] || pageCopy["操作完成"],
      );
    } catch (e) {
      if (!signal.aborted) notify(workspaceError(e as Error, locale), true);
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  };
  if (data.plan === "free")
    return (
      <div className="page-enter">
        <PageHead
          eyebrow="EVERY CONVERSATION MATTERS"
          title={pageCopy["会话记录"]}
          description={pageCopy["把聊过的灵感，留在触手可及的地方。"]}
        />
        <div className="premium-gate panel">
          <span className="premium-gate-icon">
            <LockKeyhole size={34} />
          </span>
          <span className="tag green">{pageCopy["PLUS 专属"]}</span>
          <h2>{pageCopy["不止聊过，还可以回看。"]}</h2>
          <p>
            {pageCopy["升级 Plus，在网页查看微信聊天记录，"]}
            <br />
            {pageCopy["整理话题、切换会话，让每一个想法都有自己的位置。"]}
          </p>
          <div className="gate-features">
            <span>
              <Check size={16} />
              {pageCopy["完整会话记录"]}
            </span>
            <span>
              <Check size={16} />
              {pageCopy["归档与恢复"]}
            </span>
            <span>
              <Check size={16} />
              {pageCopy["网页切换会话"]}
            </span>
          </div>
          <Link className="button" to={`${base}/billing`}>
            {locale === "ja" ? jaCopy["了解 Plus 和 Pro"] : pageCopy["了解 Plus"]}
            <ArrowRight size={17} />
          </Link>
          <small>{pageCopy["Free 仍可在微信使用 /new、/sessions、/switch 等会话指令。"]}</small>
        </div>
      </div>
    );
  return (
    <div className="sessions-page page-enter">
      {summaryId && (
        <RoleSummary key={summaryId} sessionId={summaryId} onClose={() => setSummaryId("")} />
      )}
      <PageHead
        eyebrow="EVERY CONVERSATION MATTERS"
        title={pageCopy["会话记录"]}
        description={pageCopy["一个话题，一个空间。随时回来，继续未完的对话。"]}
        action={
          <button
            className="button"
            disabled={!creationTargets.length}
            onClick={() => {
              const current = data.currentSession;
              const preferred = current?.pluginInstanceId
                ? `plugin:${current.pluginInstanceId}`
                : `model:${current?.assistantId}`;
              setTarget(
                creationTargets.find((item) => item.value === preferred)?.value ??
                  creationTargets[0]?.value ??
                  "",
              );
              setTitle("");
              setOperation("new");
            }}
          >
            <Plus size={17} />
            {pageCopy["新建会话"]}
          </button>
        }
      />
      {!creationTargets.length && (
        <p className="form-note">
          {pageCopy["当前没有可用的文本模型或小薇。请检查"]}
          <Link className="text-link" to={`${base}/channels`}>
            {pageCopy["渠道与模型"]}
          </Link>
          {pageCopy["或"]}
          <Link className="text-link" to={`${base}/plugins`}>
            {pageCopy["插件状态"]}
          </Link>
          。
        </p>
      )}
      <div className={`sessions-workspace panel ${mobileDetail ? "is-detail" : ""}`}>
        <aside className="session-sidebar">
          <div className="session-tabs">
            <button
              className={tab === "active" ? "active" : ""}
              aria-pressed={tab === "active"}
              onClick={() => setTab("active")}
            >
              {pageCopy["全部会话"]}
              <span>{sessions.filter((s) => !s.archived).length}</span>
            </button>
            <button
              className={tab === "archived" ? "active" : ""}
              aria-pressed={tab === "archived"}
              onClick={() => setTab("archived")}
            >
              <Archive size={14} />
              {pageCopy["已归档"]}
            </button>
          </div>
          <div className="session-search">
            <Search size={16} />
            <input
              aria-label={pageCopy["搜索会话名称"]}
              placeholder={pageCopy["搜索会话名称…"]}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="session-list">
            {loading ? (
              <div className="list-loading">{pageCopy["正在加载会话…"]}</div>
            ) : visible.length ? (
              visible.map((s) => {
                const a = data.assistants.find((a) => a.id === s.assistantId);
                return (
                  <button
                    key={s.id}
                    className={`session-item ${s.id === selected ? "selected" : ""}`}
                    aria-current={s.id === selected ? "true" : undefined}
                    onClick={() => {
                      setSelected(s.id);
                      replaceSessionAddress(s.id);
                      setMore(false);
                      setMobileDetail(true);
                    }}
                  >
                    <ModelAvatar src={sessionAvatar(s)} />
                    <div className="session-item-copy">
                      <div className="session-item-title">
                        <strong>{displayTitle(s)}</strong>
                        <time>{relativeTime(s.updatedAt, locale)}</time>
                      </div>
                      <p>
                        <span>
                          {data.connections.find((l) => l.id === (s.connectionId ?? "default"))
                            ?.name ?? pageCopy["已删除链接"]}{" "}
                          · {pluginName(s) || a?.name || pageCopy["模型"]}
                        </span>
                        {data.connections.some((l) => l.currentSessionId === s.id) && (
                          <span
                            className="session-current-dot"
                            title={pageCopy["微信当前会话"]}
                            aria-label={pageCopy["微信当前会话"]}
                          />
                        )}
                      </p>
                    </div>
                  </button>
                );
              })
            ) : (
              <Empty
                title={
                  query
                    ? pageCopy["没有匹配的会话"]
                    : tab === "archived"
                      ? pageCopy["还没有归档会话"]
                      : pageCopy["还没有会话"]
                }
                description={
                  query ? pageCopy["试试其他名称。"] : pageCopy["在微信开始聊天，或新建一个会话。"]
                }
              />
            )}
          </div>
          <div className="session-sidebar-foot">
            <History size={14} />
            {sessions.length} / {data.limits.sessions}
            {pageCopy[" 个会话"]}
          </div>
        </aside>
        <section className="session-detail">
          {session ? (
            <>
              <div className="session-detail-head">
                <button
                  type="button"
                  className="icon-button session-back"
                  aria-label={pageCopy["返回会话列表"]}
                  onClick={() => {
                    setMobileDetail(false);
                    setMore(false);
                    replaceSessionAddress();
                  }}
                >
                  <ChevronLeft size={21} />
                </button>
                <div className="session-heading">
                  <h2>
                    {displayTitle(session)}
                    {session.archived && <span className="tag">{pageCopy["已归档"]}</span>}
                  </h2>
                  <p className={expiredSession ? "session-expiry" : undefined}>
                    {sessionConnection?.name ?? pageCopy["已删除链接"]}{" "}
                    · {pluginName(session) ? `${pluginName(session)} · ` : ""}
                    {assistant ? (
                      <>
                        {assistant.channelName} / {assistant.name}
                        <span>·</span>
                        {assistant.model}
                      </>
                    ) : expiredSession ? (
                      proCopy[locale].expiry
                    ) : locale === "ja" && cloudSession ? (
                      !sameConnection && !sessionPlugin.modelId
                        ? jaCopy["沿用此微信链接的默认模型"]
                        : dashboardCopy[locale].dashboard.executionModelUnavailable
                    ) : locale !== "ja" || isRemoteAgent(sessionPlugin) ? (
                      pageCopy["远端 Agent 会话"]
                    ) : (
                      jaCopy["原模型不可用，请重新选择"]
                    )}
                  </p>
                </div>
                <div className="session-head-actions">
                  {sessionConnection?.currentSessionId === session.id ? (
                    <span className="tag green">
                      <span className="tiny-dot" />
                      {pageCopy["微信当前会话"]}
                    </span>
                  ) : (session.archived || sessionConnection) && (
                    <button
                      className="button secondary small"
                      disabled={busy}
                      onClick={() => void act(session.archived ? "restore" : "switch")}
                    >
                      {session.archived ? pageCopy["恢复会话"] : pageCopy["切换到微信"]}
                      <ArrowRight size={14} />
                    </button>
                  )}
                  <div className="dropdown-anchor">
                    <button
                      className="icon-button"
                      aria-label={pageCopy["会话操作"]}
                      aria-expanded={more}
                      onClick={() => setMore(!more)}
                    >
                      <MoreHorizontal size={20} />
                    </button>
                    {more && (
                      <div className="dropdown-menu">
                        {role && (
                          <>
                            <button
                              onClick={() => {
                                setSummaryId(session.id);
                                setMore(false);
                              }}
                            >
                              <BookOpen size={15} />
                              {pageCopy["剧情摘要"]}
                            </button>
                            <button
                              disabled={busy || !role.enabled}
                              onClick={() => {
                                setMore(false);
                                void act("new-story");
                              }}
                            >
                              <Plus size={15} />
                              {pageCopy["开始新故事"]}
                            </button>
                          </>
                        )}
                        {[
                          ["rename", pageCopy["重命名"], Pencil],
                          ["reset", pageCopy["重置上下文"], RotateCcw],
                          [
                            session.archived ? "restore" : "archive",
                            session.archived ? pageCopy["恢复会话"] : pageCopy["归档会话"],
                            session.archived ? ArchiveRestore : Archive,
                          ],
                          ["clear", pageCopy["清空消息"], History],
                          ["delete", pageCopy["删除会话"], Trash2],
                        ].map(([action, label, Icon]) => {
                          const I = Icon as typeof Pencil;
                          return (
                            <button
                              key={String(action)}
                              className={
                                action === "delete" || action === "clear" ? "danger-text" : ""
                              }
                              onClick={() => {
                                setTitle(action === "rename" ? displayTitle(session) : session.title);
                                setOperation(String(action));
                                setMore(false);
                              }}
                            >
                              <I size={15} />
                              {String(label)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div
                className="session-messages"
                ref={messageViewport}
                role="region"
                tabIndex={0}
                aria-label={pageCopy["聊天记录"]}
                aria-busy={loadingMessages}
              >
                {loadingMessages ? (
                  <div className="list-loading">{pageCopy["正在读取消息…"]}</div>
                ) : messageError ? (
                  <div className="session-message-error" role="alert">
                    <p>{messageError}</p>
                    <button
                      className="button secondary small"
                      onClick={() => setVersion((v) => v + 1)}
                    >
                      {pageCopy["重新加载"]}
                    </button>
                  </div>
                ) : (
                  <>
                    {hasOlder && (
                      <button
                        className="load-older"
                        disabled={loadingOlder}
                        onClick={() => void loadOlder()}
                      >
                        {loadingOlder ? pageCopy["正在加载…"] : pageCopy["加载更早的消息"]}
                      </button>
                    )}
                    {messages.length ? (
                      messages.map((m, index) => {
                        // Older replies lack attribution, and the greeting has a marker instead of a model ID.
                        const outsideRole = locale === "ja" && role && (m.roleplayReply === false ||
                          (m.roleplayReply === undefined && roleModel && m.model &&
                            m.model !== roleModel && m.model !== "角色开场白"));
                        return (
                          <Fragment key={m.id}>
                            {(index === 0 ||
                              new Date(m.createdAt).toDateString() !==
                                new Date(messages[index - 1].createdAt).toDateString()) && (
                              <div className="message-day">
                                <time dateTime={new Date(m.createdAt).toISOString()}>
                                  {new Date(m.createdAt).toLocaleDateString(
                                    locale === "ko" ? "ko-KR" : locale === "pt" ? "pt-BR" : locale === "es" ? "es-ES" : locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "zh-CN",
                                    {
                                      year: "numeric",
                                      month: "long",
                                      day: "numeric",
                                    },
                                  )}
                                </time>
                              </div>
                            )}
                            <ChatMessageBubble
                              message={m}
                              modelName={
                                outsideRole
                                  ? undefined
                                  : pluginName(session) ||
                                    (locale !== "ja" || session.pluginInstanceId || !m.model ||
                                    m.model === assistant?.model
                                      ? assistant?.name
                                      : undefined)
                              }
                              avatar={outsideRole ? undefined : sessionAvatar(session)}
                            />
                          </Fragment>
                        );
                      })
                    ) : (
                      <Empty
                        icon={<MessagesSquare size={26} />}
                        title={pageCopy["为新的想法，留一页空白"]}
                        description={pageCopy["在微信发送消息，就可以从这里回看对话。"]}
                      />
                    )}
                  </>
                )}
              </div>
              <div className="session-readonly">
                <MessageCircle size={17} />
                <div>
                  <strong>{pageCopy["在微信继续对话"]}</strong>
                  <p>{pageCopy["这里用于回看与整理，查看记录不会切换当前会话。"]}</p>
                </div>
                <span>{pageCopy["仅查看"]}</span>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                className="icon-button session-back"
                aria-label={pageCopy["返回会话列表"]}
                onClick={() => {
                  setMobileDetail(false);
                  replaceSessionAddress();
                }}
              >
                <ChevronLeft size={21} />
              </button>
              <Empty
                icon={<MessagesSquare size={30} />}
                title={pageCopy["每一段对话，都有自己的位置"]}
                description={pageCopy["从左侧选择一个会话，或创建新的话题。"]}
              />
            </>
          )}
        </section>
      </div>
      {operation && (
        <Modal
          title={
            (
              {
                new: pageCopy["开启一段新对话"],
                rename: pageCopy["给会话起个名字"],
                reset: cloudSession ? pageCopy["重置云端对话？"] : pageCopy["重置模型上下文？"],
                archive: pageCopy["归档这段对话？"],
                restore: pageCopy["恢复这段对话？"],
                clear: pageCopy["清空会话消息？"],
                delete: pageCopy["永久删除这个会话？"],
              } as Record<string, string>
            )[operation]
          }
          description={
            (
              {
                new: formatCopy(pageCopy["将为「{value0}」创建并切换到新会话。{value1}"], {
                  value0:
                    data.connections.find((l) => l.id === data.selectedConnectionId)?.name ??
                    pageCopy["我的微信"],
                  value1: selectedTarget?.pluginInstanceId
                    ? pageCopy[
                        "创建会话不会提交任务或消耗执行次数。已有任务继续执行，结果可在云端任务页查看。"
                      ]
                    : "",
                }),
                rename: pageCopy["用一个容易找到的名字，记住这个话题。"],
                reset: cloudSession
                  ? pageCopy[
                      "后续任务将使用新的云端对话，历史记录及已保存的云端记忆仍保留。未结束的任务会请求停止。"
                    ]
                  : pageCopy["历史消息仍然保留，后续请求不再把它们发送给模型。"],
                archive:
                  pageCopy[
                    "记录会移入归档，不会释放会话名额。如这是当前会话，仅在微信链接和模型或插件可用时自动新建，否则退出当前会话。未结束的云端任务会请求停止。"
                  ],
                restore: pageCopy["会话将回到常用列表，恢复后可以手动切换继续聊。"],
                clear:
                  pageCopy[
                    "平台上的消息记录、模型上下文和对应云端任务内容都会删除，无法恢复。未结束的云端任务会请求停止，不再投递结果；已发生的外部操作无法撤销。微信记录及云端服务中的历史与记忆不会同步删除。"
                  ],
                delete:
                  pageCopy[
                    "会话、消息和对应云端任务内容会从平台删除，无法恢复，并释放一个会话名额。未结束的云端任务会请求停止，不再投递结果；已发生的外部操作无法撤销。删除当前会话后不会自动新建。微信记录及云端服务中的历史与记忆不会同步删除。"
                  ],
              } as Record<string, string>
            )[operation]
          }
          onClose={() => {
            if (!busy) setOperation("");
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(operation);
            }}
          >
            {["new", "rename"].includes(operation) && (
              <div className="form-body">
                {operation === "new" && data.connections.length > 1 && (
                  <label>
                    {pageCopy["微信链接"]}
                    <select
                      value={data.selectedConnectionId}
                      disabled={busy}
                      onChange={async (e) => {
                        setBusy(true);
                        try {
                          await request(`/wechat/links/${e.target.value}/select`, {
                            method: "POST",
                          });
                          await refresh();
                        } catch (error) {
                          notify(workspaceError(error as Error, locale), true);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {data.connections
                        .filter((l) => !l.paused)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  {pageCopy["会话名称"]}
                  <input
                    autoFocus
                    required={operation === "rename"}
                    maxLength={80}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={pageCopy["例如：新项目的灵感"]}
                  />
                </label>
                {operation === "new" && (
                  <label>
                    {pageCopy["使用哪个模型或小薇"]}
                    <select required value={target} onChange={(e) => setTarget(e.target.value)}>
                      {!selectedTarget && (
                        <option value="">{pageCopy["请选择可用的模型或小薇"]}</option>
                      )}
                      {creationTargets.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setOperation("")}
                disabled={busy}
              >
                {pageCopy["取消"]}
              </button>
              <button
                className={`button ${["clear", "delete"].includes(operation) ? "danger" : ""}`}
                disabled={busy || (operation === "new" && !selectedTarget)}
              >
                {busy ? pageCopy["正在处理…"] : pageCopy["确认"]}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
