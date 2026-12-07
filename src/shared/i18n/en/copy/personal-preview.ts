import { beijingTime, type PersonalRecord } from "../../../personal-assistant";

const kindNames = { note: "note", task: "to-do", entry: "transaction", reminder: "reminder" };

export function personalPreviewChange(
  record: PersonalRecord,
  title: string,
  action: "create" | "update" | "delete",
) {
  const lines = [`Would ${action} ${kindNames[record.kind]}: ${title}`];
  if (action === "delete") return lines[0];
  if (record.kind === "entry") {
    lines.push(
      `- ${record.direction === "income" ? "Income" : "Expense"}: ${record.amount} ${record.currency}`,
      `- Date: ${record.date}`,
    );
  } else if (record.kind === "task") {
    lines.push(`- Status: ${record.completed ? "Complete" : "Incomplete"}`);
  } else if (record.kind === "reminder") {
    if (record.reminderType === "daily_tasks")
      lines.push("- Summary of that day's unfinished to-dos");
    if (!record.reminderEnabled) lines.push("- Reminder disabled");
    else if (record.remindAt) {
      lines.push(`- Time: ${beijingTime(Date.parse(record.remindAt), "en")} (Beijing time)`);
      lines.push(`- Repeat: ${record.repeat === "none" ? "once" : record.repeat}`);
    }
  }
  return lines.join("\n");
}

export const personalPreviewCancelled = (count: number) =>
  `New records discarded during this preview: ${count}.`;
export const personalPreviewFailure = (count: number) =>
  `Operations that could not be previewed: ${count}. Check the record details and try again.`;
