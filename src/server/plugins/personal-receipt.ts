import { beijingTime, type PersonalRecord } from "../../shared/personal-assistant";
import {
  personalPreviewChange,
  personalPreviewCancelled,
  personalPreviewFailure,
} from "../../shared/i18n/en/copy/personal-preview";
import type { PersonalDraft } from "../personal-records";

// Operation confirmations are application output, not a model's interpretation of
// history. Only this turn's validated changes may appear in the receipt.
const plain = (text: string) =>
  text.replace(/[\r\n\t]+/g, " ").replace(/([\\`*_{}[\]<>])/g, "\\$1");
const kindName = { note: "笔记", entry: "账目", task: "待办", reminder: "提醒" };
function recordDetails(
  record: PersonalRecord,
  delivery: ReturnType<PersonalDraft["reminderStatus"]>,
) {
  const lines = [`- ${kindName[record.kind]}：${plain(record.title)}`];
  if (record.kind === "entry") {
    lines.push(
      `- ${record.direction === "income" ? "收入" : "支出"}：${record.amount} ${record.currency}`,
    );
    lines.push(`- 日期：${record.date}`);
  } else if (record.kind === "task") {
    lines.push(`- 状态：${record.completed ? "已完成" : "待完成"}`);
    lines.push("- 已保存到笔记 · 待办清单");
  } else if (record.kind === "reminder") {
    if (record.reminderType === "daily_tasks")
      lines.push("- 内容：当天最新的未完成待办；没有待办时不发送");
    if (!record.reminderEnabled) lines.push("- 提醒：已取消");
    else if (record.remindAt) {
      const state = delivery.state;
      if (state === "sent") lines.push("- 提醒：已发送");
      else if (state === "expired") lines.push("- 提醒：已过期，未再补发");
      else {
        const next = delivery.nextAt ?? Date.parse(record.remindAt);
        lines.push(`- 提醒时间：${beijingTime(next)}（北京时间）`);
        lines.push(
          `- ${record.repeat === "daily" ? "每天重复" : record.repeat === "weekly" ? "每周重复" : "一次性提醒"}`,
        );
        if (["blocked", "paused", "waiting_context", "retry"].includes(state ?? ""))
          lines.push("- 发送状态：等待微信连接恢复或重试，请在网页检查连接");
      }
    }
  }
  return lines;
}

export function personalReceipt(
  draft: PersonalDraft,
  failures: string[] = [],
  previewLocale?: "en",
) {
  if (!draft.changes.size && !failures.length) return undefined;
  const sections: string[] = [];
  let cancelled = 0;
  for (const { before, after } of draft.changes.values()) {
    if (!after) {
      if (before)
        sections.push(
          previewLocale === "en"
            ? personalPreviewChange(before, plain(before.title), "delete")
            : `已删除${kindName[before.kind]}\n\n- ${plain(before.title)}${before.kind === "reminder" ? "\n- 对应提醒已取消" : ""}`,
        );
      else cancelled++;
      continue;
    }
    if (previewLocale === "en") {
      sections.push(personalPreviewChange(after, plain(after.title), before ? "update" : "create"));
      continue;
    }
    const delivery = draft.reminderStatus(after);
    const heading =
      after.kind === "task" && after.completed
        ? "待办已完成"
        : after.kind === "reminder" && !after.reminderEnabled
          ? "提醒已取消"
          : delivery.rescheduled
            ? before
              ? "提醒已更新"
              : "提醒已设置"
            : `${before ? "已更新" : "已保存"}${kindName[after.kind]}`;
    sections.push(`${heading}\n\n${recordDetails(after, delivery).join("\n")}`);
  }
  if (cancelled)
    sections.push(
      previewLocale === "en"
        ? personalPreviewCancelled(cancelled)
        : `本轮有 ${cancelled} 条新建记录已取消，未保留。`,
    );
  if (failures.length)
    sections.push(
      previewLocale === "en"
        ? personalPreviewFailure(failures.length)
        : `${draft.changes.size ? "另有操作未完成" : "本轮操作未完成、未保存记录"}，请补充说明后重试：\n${[...new Set(failures)].map((e) => `- ${plain(e).slice(0, 200)}`).join("\n")}`,
    );
  return sections.join("\n\n");
}

// Describe staged operations using the draft, without treating a test as a completed write.
export function japanesePersonalPreview(draft: PersonalDraft, failureCount: number) {
  const kinds = { note: "メモ", entry: "収支記録", task: "やること", reminder: "リマインダー" };
  const sections: string[] = [];
  for (const { before, after } of draft.changes.values()) {
    const record = after ?? before;
    if (!record) {
      sections.push("新規記録の追加を取り消す");
      continue;
    }
    const action = before ? (after ? "更新" : "削除") : "追加";
    const lines = [`${kinds[record.kind]}の${action}：${plain(record.title)}`];
    if (after?.kind === "entry")
      lines.push(`${after.direction === "income" ? "収入" : "支出"}：${after.amount} ${after.currency}（${after.date}）`);
    if (after?.kind === "task") lines.push(`状態：${after.completed ? "完了" : "未完了"}`);
    if (after?.kind === "reminder") {
      if (!after.reminderEnabled) lines.push("通知を無効にする");
      else if (after.remindAt) {
        const next = draft.reminderStatus(after).nextAt ?? Date.parse(after.remindAt);
        const repeat = { daily: "毎日", weekly: "毎週", none: "1回のみ" };
        lines.push(`通知予定：${beijingTime(next, "ja-JP")}（北京時間）、${repeat[after.repeat]}`);
      }
    }
    sections.push(lines.join("\n\n"));
  }
  if (failureCount) sections.push(`${failureCount}件の操作を実行できませんでした。入力内容を確認してください。`);
  return sections.length ? sections.join("\n\n") : undefined;
}
