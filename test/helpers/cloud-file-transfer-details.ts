// These public fields are checked against cloud.task before reuse in browser tests.
const recovery = "本次未扣 credits。请重新提交文件处理任务；已发生的模型 API 费用以服务商账单为准。";
export const fileTransferDetails = {
  retrying: {
    status: "finalizing",
    canCancelFiles: true,
    delivery: "pending",
    error: "生成文件暂时无法读取，正在重试（最多 10 分钟）。可在云端任务页取消文件接收，或发送 /wx stop；取消后本次不扣 credits。",
  },
  expired: { status: "failed", error: "生成文件接收重试已超过 10 分钟，任务已结束。" + recovery },
  missing: { status: "failed", error: "云端生成文件已不存在。" + recovery },
} as const;
