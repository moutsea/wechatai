import type { CloudAgentStatus } from "../../../cloud-agent";

export function cloudServiceStatusText({ usedToday, dailyLimit, active, maxActive }: CloudAgentStatus) {
  return `The cloud service is configured and activates automatically on first use. ${usedToday} of ${dailyLimit} tasks used today. ${active} of ${maxActive} running. Send a task in WeChat to verify it runs.`;
}
