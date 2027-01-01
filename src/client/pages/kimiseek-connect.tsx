import { workspaceCopy as ptCopy } from "../../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../../shared/i18n/es/copy/workspace";
import { workspaceCopy as jaCopy } from "../../shared/i18n/ja/copy/workspace";
import { kimiseekTopUpFailed } from "../../shared/i18n/en/copy/dashboard";
import { kimiseekTopUpFailed as jaTopUpFailed } from "../../shared/i18n/ja/copy/dashboard";
import { workspaceCopy as enCopy } from "../../shared/i18n/en/copy/workspace";
import { balanceCopy as koBalanceCopy } from "../../shared/i18n/ko/copy/workspace";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, LoaderCircle, RefreshCw } from "lucide-react";
import { useApp } from "../context";
import { ApiError, json } from "../api";
import { trackChannelModelImport, trackFunnel } from "../analytics-client";
import type { ModelImportResult } from "../../shared/types";
import { kimiseekEmailError } from "../../shared/kimiseek-errors";
import { dashboardCopy, formatCopy } from "../../shared/i18n/dashboard";
import { useLocale } from "../locale";
import { workspaceCurrency } from "../workspace-copy";

type Operation = "connect" | "recharge";
type ConnectError = { operation: Operation; message: string; code?: string; timedOut?: boolean };
type ConnectResult = { message?: string; modelImport?: ModelImportResult };

export function useKimiseekConnect(onComplete: () => void) {
  const { request, refresh, notify } = useApp();
  const { locale } = useLocale();
  const copy = dashboardCopy[locale].onboarding;
  const [pending, setPending] = useState<{
    id: string;
    url: string;
    expires: number;
    operation: Operation;
  } | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<ConnectError | null>(null);
  const showResult = useRef<{
    success: (operation: Operation, result: ConnectResult) => void;
    failure: (failure: ConnectError) => void;
  }>({ success: () => {}, failure: () => {} });
  showResult.current = {
    success: (operation, { message, modelImport }) => {
      if (locale === "zh-CN" && message) return notify(message);
      if (operation === "recharge") return notify(copy.kimiseekRecharged);
      const details = [copy.kimiseekLinked];
      if (modelImport) {
        details.push(formatCopy(copy.kimiseekImported, { count: modelImport.imported }));
        if (modelImport.existing)
          details.push(formatCopy(copy.kimiseekExisting, { count: modelImport.existing }));
        if (modelImport.limited)
          details.push(formatCopy(copy.kimiseekLimited, { count: modelImport.limited }));
      }
      notify(details.join(" · "));
    },
    failure: (failure) => notify(connectErrorMessage(failure, locale), true),
  };
  const complete = useRef(onComplete);
  complete.current = onComplete;
  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const fail = (detail: Omit<ConnectError, "operation">) => {
      const failure = { ...detail, operation: pending.operation };
      setPending(null);
      setError(failure);
      showResult.current.failure(failure);
    };
    const poll = async () => {
      try {
        const result = await request<{
          status: string;
          message?: string;
          errorCode?: string;
          modelImport?: ModelImportResult;
        }>(`/kimiseek/status/${pending.id}`);
        if (stopped) return;
        if (result.status === "complete") {
          if (pending.operation === "connect") {
            trackFunnel("channel_saved", { provider: "kimiseek" });
            trackChannelModelImport("kimiseek", result.modelImport);
          }
          setPending(null);
          complete.current();
          await refresh();
          showResult.current.success(pending.operation, result);
          window.dispatchEvent(new Event("kimiseek-balance-refresh"));
          return;
        }
        if (result.status === "failed") {
          fail({
            message: result.message ?? dashboardCopy["zh-CN"].onboarding.kimiseekFailed,
            code: result.errorCode,
          });
          return;
        }
        if (Date.now() > pending.expires) {
          fail({ message: dashboardCopy["zh-CN"].onboarding.kimiseekTimeout, timedOut: true });
          return;
        }
        timer = setTimeout(() => void poll(), 1500);
      } catch (e) {
        if (!stopped)
          fail({ message: (e as Error).message, code: e instanceof ApiError ? e.code : undefined });
      }
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pending, request, refresh]);
  const start = async (operation: Operation) => {
    if (pending || starting) return;
    setError(null);
    const popup = window.open("about:blank", "_blank");
    if (popup) {
      popup.opener = null;
      popup.document.title = copy.kimiseekPopupTitle;
      popup.document.body.textContent = copy.kimiseekPopupBody;
    }
    setStarting(true);
    try {
      const result = await request<{ flowId: string; url: string }>(
        "/kimiseek/start",
        json({ operation, locale: (locale === "ja" || locale === "en") ? locale : undefined }),
      );
      setPending({ id: result.flowId, url: result.url, expires: Date.now() + 300000, operation });
      if (popup) popup.location.replace(result.url);
    } catch (e) {
      popup?.close();
      const failure = {
        operation,
        message: (e as Error).message,
        code: e instanceof ApiError ? e.code : undefined,
      };
      setError(failure);
      showResult.current.failure(failure);
    } finally {
      setStarting(false);
    }
  };
  return {
    busy: starting || Boolean(pending),
    start,
    pendingUrl: pending?.url,
    error: error ? connectErrorMessage(error, locale) : "",
    errorCode: error?.code,
  };
}

function connectErrorMessage(error: ConnectError, locale: keyof typeof dashboardCopy) {
  if (locale === "zh-CN") return error.message;
  const copy = dashboardCopy[locale].onboarding;
  if (error.code === "EMAIL_VERIFICATION_REQUIRED") return copy.kimiseekVerify;
  if (error.code === "EMAIL_DOMAIN_BLOCKED") return copy.kimiseekDomain;
  if (error.code === "channel_limit" && (locale === "ja" || locale === "en"))
    return (locale === "ja" ? jaCopy : enCopy)["error.channel_limit"];
  if (error.operation === "recharge") {
    if (locale === "ja") return jaTopUpFailed;
    if (locale === "en") return kimiseekTopUpFailed;
  }
  return error.timedOut ? copy.kimiseekTimeout : copy.kimiseekFailed;
}

export function KimiseekConnectError({ message, code }: { message: string; code?: string }) {
  const { locale } = useLocale();
  const copy = dashboardCopy[locale].onboarding;
  const policy = kimiseekEmailError(code, locale);
  return (
    <span className="form-error" role="alert">
      {message}
      {policy && (
        <>
          {" "}
          <a className="text-link" href={policy.href} target="_blank" rel="noopener noreferrer">
            {policy.code === "EMAIL_VERIFICATION_REQUIRED" ? copy.verifyEmail : copy.manualSetup}
          </a>
        </>
      )}
    </span>
  );
}

export function KimiseekBalance({
  onRecharge,
  disabled,
}: {
  onRecharge: () => void;
  disabled: boolean;
}) {
  const { locale } = useLocale();
  const localizedCopy = locale === "en" ? enCopy : locale === "ja" ? jaCopy : locale === "es" ? esCopy : ptCopy;
  const balanceCopy =
    locale === "ko"
      ? koBalanceCopy
      : locale === "pt" || locale === "es" || locale === "en" || locale === "ja" ? {
          unavailable: localizedCopy["余额暂不可用"],
          title: localizedCopy["KimiSeek 余额"],
          loading: localizedCopy["读取中…"],
          refresh: localizedCopy["刷新 KimiSeek 余额"],
          updated: localizedCopy["最近更新 {time}"],
          recharge: localizedCopy["充值"],
        } : {
          unavailable: "余额暂不可用",
          title: "KimiSeek 余额",
          loading: "读取中…",
          refresh: "刷新 KimiSeek 余额",
          updated: "最近更新 {time}",
          recharge: "充值",
        };
  const { request } = useApp();
  const [balance, setBalance] = useState<{ amount: number; currency: "CNY"; checkedAt: number } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);
  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      setBalance(await request("/kimiseek/balance"));
      setError("");
    } catch {
      setError(balanceCopy.unavailable);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [request, balanceCopy.unavailable]);
  useEffect(() => {
    void refresh();
    const update = () => {
      if (!document.hidden) void refresh();
    };
    window.addEventListener("focus", update);
    window.addEventListener("kimiseek-balance-refresh", update);
    const timer = setInterval(update, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("kimiseek-balance-refresh", update);
    };
  }, [refresh]);
  const formattedBalance = balance && (
    locale === "ja"
      ? workspaceCurrency(locale, balance.amount, balance.currency)
      : `¥${balance.amount.toFixed(2)}`
  );
  return (
    <div className="kimiseek-balance">
      <div>
        <span>{balanceCopy.title}</span>
        <strong>{error || formattedBalance || balanceCopy.loading}</strong>
      </div>
      <button
        className="icon-button"
        aria-label={balanceCopy.refresh}
        title={
          balance
            ? formatCopy(balanceCopy.updated, {
                time: new Date(balance.checkedAt).toLocaleTimeString(
                  locale === "ko" ? "ko-KR" : locale === "pt" ? "pt-BR" : locale === "es" ? "es-ES" : locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : undefined,
                ),
              })
            : (locale === "ko" || locale === "pt" || locale === "es" || locale === "ja" || locale === "en")
              ? balanceCopy.refresh
              : "刷新余额"
        }
        disabled={loading}
        onClick={() => void refresh()}
      >
        {loading ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />}
      </button>
      <button className="text-button" disabled={disabled} onClick={onRecharge}>
        {balanceCopy.recharge} <ExternalLink size={13} />
      </button>
    </div>
  );
}
