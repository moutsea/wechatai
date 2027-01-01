import type { z } from "zod";
import { workspaceCopy as ptCopy } from "../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../shared/i18n/es/copy/workspace";
import { workspaceCopy as enCopy } from "../shared/i18n/en/copy/workspace";
import { workspaceCopy as jaCopy } from "../shared/i18n/ja/copy/workspace";
import { IMAGE_CREDITS } from "../shared/credits";
import { japaneseProModelExpired, proCopy } from "../shared/i18n/pro";
import {
  CLOUD_AGENT_COST_NOTE,
  IMAGE_CREDIT_COST_NOTE,
  OWN_API_COST_NOTE,
} from "../shared/pricing-copy";
import { dashboardCopy, formatCopy } from "../shared/i18n/dashboard";
import type { Locale } from "../shared/i18n";
import { ledgerCopy, workspaceErrors, workspaceLabels } from "../shared/i18n/ko/copy/workspace";
import { formatCredits } from "../shared/types";

export function workspaceCredits(locale: Locale, amount: number) {
  return formatCredits(amount, locale === "es" || locale === "en" ? locale : undefined);
}

export function workspaceReceiptCredits(locale: Locale, amount: number) {
  return locale === "ja"
    ? new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 3 }).format(amount)
    : workspaceCredits(locale, amount);
}

export function workspaceCurrency(
  locale: Locale,
  amount: number,
  currency: string,
  maximumFractionDigits?: number,
) {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : locale === "es" ? "es-ES" : locale === "ko" ? "ko-KR" : locale === "ja" ? "ja-JP" : "zh-CN", {
    style: "currency",
    currency,
    useGrouping: locale === "es" ? true : undefined,
    minimumFractionDigits: maximumFractionDigits === undefined ? undefined : 0,
    maximumFractionDigits,
  }).format(amount);
}

// Apply only to product-owned labels. User names, messages and notice bodies stay verbatim.
export function workspaceLabel(locale: Locale, value: string): string {
  if (locale === "ja") {
    if (value === OWN_API_COST_NOTE)
      return "ご自身で用意したモデル、検索、画像生成 API の料金はプロバイダーに別途お支払いいただきます。Wechatai の会員料金やクレジットには含まれません。";
    if (value === CLOUD_AGENT_COST_NOTE)
      return formatCopy(
        "Xiaowei は運営者が提供を開始した後、Plus 会員が利用できます。設定済みのテキストモデルを使用し、モデル API 料金はプロバイダーに別途お支払いいただきます。プラットフォームではタスクの入力と最終回答のテキストに加え、返却画像 1 枚につき {credits} クレジットを消費します。その他のファイルは追加料金なしで、実行回数には別途上限があります。",
        { credits: IMAGE_CREDITS },
      );
    if (value === IMAGE_CREDIT_COST_NOTE)
      return formatCopy(
        "AI 生成画像と Xiaowei が返す画像は 1 枚につき {credits} クレジットです。プロンプトとテキスト回答は別途計算されます。アップロード、プレビュー、再送では返却画像の料金は発生しません。モデル API 料金はプロバイダーに別途お支払いください。",
        { credits: IMAGE_CREDITS },
      );
  }
  if (locale === "pt" || locale === "es" || locale === "en" || locale === "ja") {
    const copy = locale === "en" ? enCopy : locale === "ja" ? jaCopy : locale === "es" ? esCopy : ptCopy;
    if (value === CLOUD_AGENT_COST_NOTE)
      return formatCopy(copy["费用说明.cloud"], { credits: IMAGE_CREDITS });
    if (value === IMAGE_CREDIT_COST_NOTE)
      return formatCopy(copy["费用说明.images"], { credits: IMAGE_CREDITS });
    return Object.hasOwn(copy, value) ? copy[value] : value;
  }
  return locale === "ko"
    ? Object.hasOwn(workspaceLabels, value)
      ? workspaceLabels[value]
      : value
    : value;
}

const portugueseMessages = new Set(Object.values(ptCopy));
const spanishMessages = new Set(Object.values(esCopy));
const japaneseMessages = new Set(Object.values(jaCopy));
const englishMessages = new Set(Object.values(enCopy));

export function englishFormIssue(issue: z.core.$ZodIssue) {
  if (Object.hasOwn(enCopy, issue.message)) return enCopy[issue.message];
  const field = issue.path.join(".");
  if (issue.code === "too_small" && issue.origin === "string" && issue.minimum === 1)
    return formatCopy(enCopy["{field} 为必填项"], { field });
  return field ? `${field}: ${issue.message}` : issue.message;
}

export function workspaceError(error: unknown, locale: Locale): string {
  const detail =
    typeof error === "object" && error !== null
      ? (error as { message?: string; code?: string; status?: number })
      : { message: typeof error === "string" ? error : undefined };
  const message = detail.message ?? "";
  if (detail.code === "pro_session_expired") return proCopy[locale].expiry;
  if (locale === "ja" && detail.code === "pro_required") return japaneseProModelExpired;
  if (detail.code === "insufficient_credits")
    return dashboardCopy[locale].dashboard.insufficientCredits;
  if ((locale === "es" || locale === "en" || locale === "ja") && typeof error === "object" && error !== null &&
    ("issues" in error || ("path" in error && "code" in error)))
    return (locale === "en" ? enCopy : locale === "ja" ? jaCopy : esCopy)["请检查填写内容"];
  if (locale === "pt" || locale === "es" || locale === "en" || locale === "ja") {
    const copy = locale === "en" ? enCopy : locale === "ja" ? jaCopy : locale === "es" ? esCopy : ptCopy;
    if (Object.hasOwn(copy, message)) return copy[message];
    if ((locale === "en" ? englishMessages : locale === "ja" ? japaneseMessages : locale === "es" ? spanishMessages : portugueseMessages).has(message)) return message;
    if (detail.code && Object.hasOwn(copy, `error.${detail.code}`))
      return copy[`error.${detail.code}`];
    if (detail.status === 401) return copy["error.unauthorized"];
    if (detail.status === 403) return copy["error.forbidden"];
    if (detail.status === 404) return copy["error.not_found"];
    if (detail.status === 400 || detail.status === 422) return copy["error.invalid_input"];
    return copy["操作未完成，请重试"];
  }
  if (locale !== "ko") return message;
  if (detail.code && Object.hasOwn(workspaceErrors, detail.code))
    return workspaceErrors[detail.code];
  if (Object.hasOwn(workspaceLabels, message)) return workspaceLabels[message];
  if (/[가-힣]/.test(message) && !/\p{Script=Han}/u.test(message)) return message;
  if (detail.status === 401) return workspaceErrors.unauthorized;
  if (detail.status === 403) return workspaceErrors.forbidden;
  if (detail.status === 404) return workspaceErrors.not_found;
  if (detail.status === 400 || detail.status === 422) return workspaceErrors.invalid_input;
  return workspaceErrors.request_failed;
}

const ledgerNotes = new Set([
  "每日赠送",
  "每日赠送补足",
  "请求额度预留",
  "未完成请求，释放预留额度",
  "每日赠送额度到期",
  "会员周期额度到期",
  "Credits 充值",
  "邀请好友奖励 · 永久有效",
  "受邀注册奖励 · 永久有效",
]);

export function ledgerNote(locale: Locale, note: string): string {
  const managed = /^内置服务消耗 (\d+(?:\.\d+)?) credits$/.exec(note);
  if (managed) {
    const amount = Number(managed[1]);
    return formatCopy(proCopy[locale].usage, {
      amount: locale === "ja" ? workspaceReceiptCredits(locale, amount) : formatCredits(amount, locale, 3),
    });
  }
  const monthly = /^Pro 每月赠送(?:；抵扣欠额 (\d+(?:\.\d+)?) credits)?$/.exec(note);
  if (monthly) {
    const copy = dashboardCopy[locale].dashboard;
    const grant = "Pro · " + proCopy[locale].grant;
    return monthly[1]
      ? grant + formatCopy(copy.debtRepaid, { amount: formatCredits(Number(monthly[1]), locale, 3) })
      : grant;
  }
  const freeGrant = /^免费版一次性赠额(?:；抵扣欠额 (\d+(?:\.\d+)?) credits)?$/.exec(note);
  if (freeGrant) {
    const copy = dashboardCopy[locale].dashboard;
    if (!freeGrant[1]) return copy.freeGrantLabel;
    const amount = formatCredits(Number(freeGrant[1]), locale, 3);
    return copy.freeGrantLabel + formatCopy(copy.debtRepaid, { amount });
  }
  if (locale === "ja") {
    const debt = /^(.*)；抵扣欠额 (\d+(?:\.\d+)?) credits$/.exec(note);
    const description = debt ? debt[1] : note;
    const usage = /^(实际消耗|上下文整理) (\d+(?:\.\d+)?) credits$/.exec(description);
    const labels: Record<string, string> = {
      每日赠送: "毎日付与",
      每日赠送补足: "毎日の付与分の補填",
      请求额度预留: "リクエスト分の予約",
      "未完成请求，释放预留额度": "未完了リクエストの予約を解放",
      每日赠送额度到期: "毎日付与分の期限切れ",
      会员周期额度到期: "メンバーシップ期間のクレジット期限切れ",
      "Credits 充值": "クレジットのチャージ",
      "邀请好友奖励 · 永久有效": "招待報酬 · 有効期限なし",
      "受邀注册奖励 · 永久有效": "招待経由の登録報酬 · 有効期限なし",
    };
    const translated = usage
      ? `${usage[1] === "实际消耗" ? "実際の使用量" : "コンテキストの整理"} ${workspaceReceiptCredits(locale, Number(usage[2]))} クレジット`
      : labels[description];
    if (!translated) return note;
    return debt
      ? `${translated} · 未払い分に ${formatCredits(Number(debt[2]), locale, 3)} クレジット充当`
      : translated;
  }
  if (locale === "pt" || locale === "es" || locale === "en") {
    const copy = locale === "en" ? enCopy : locale === "es" ? esCopy : ptCopy;
    const amount = (raw: string) =>
      locale === "es" ? formatCredits(Number(raw), locale, raw.split(".")[1]?.length ?? 0) : raw;
    const debt = /^(.*)；抵扣欠额 (\d+(?:\.\d+)?) credits$/.exec(note);
    const description = debt ? debt[1] : note;
    const usage = /^(实际消耗|上下文整理) (\d+(?:\.\d+)?) credits$/.exec(description);
    const translated = usage
      ? `${copy[usage[1]]} ${amount(usage[2])} credits`
      : ledgerNotes.has(description)
        ? copy[description]
        : description;
    if (translated === description) return note;
    return debt
      ? translated + formatCopy(copy["；抵扣欠额 {amount} credits"], { amount: amount(debt[2]) })
      : translated;
  }
  if (locale !== "ko") return note;
  const repayment = /^(.*)；抵扣欠额 (\d+(?:\.\d+)?) credits$/.exec(note);
  const description = repayment ? repayment[1] : note;
  const usage = /^(实际消耗|上下文整理) (\d+(?:\.\d+)?) credits$/.exec(description);
  const labels: Record<string, string> = {
    "邀请好友奖励 · 永久有效": ledgerCopy.inviter,
    "受邀注册奖励 · 永久有效": ledgerCopy.invitee,
    "Credits 充值": ledgerCopy.purchase,
  };
  const translated = usage
    ? formatCopy(usage[1] === "实际消耗" ? ledgerCopy.usage : ledgerCopy.summary, {
        amount: usage[2],
      })
    : Object.hasOwn(labels, description)
      ? labels[description]
      : workspaceLabel(locale, description);
  if (translated === description) return note;
  return repayment
    ? translated + formatCopy(ledgerCopy.repaid, { amount: repayment[2] })
    : translated;
}
