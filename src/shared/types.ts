import type { PlatformMeter } from "./plugins";
import type { UserPlugin } from "./image-generation";
import type { ModelKind } from "./model-kind";
import type { CloudAgentStatus } from "./cloud-agent";
export type Protocol = "chat-completions" | "responses" | "anthropic";
export type Channel = {
  integration?: "kimiseek";
  id: string;
  name: string;
  description: string;
  protocol: Protocol;
  baseUrl: string;
  color: string;
  createdAt: number;
  hasKey: boolean;
};
export type ChannelInput = Omit<Channel, "id" | "createdAt" | "hasKey" | "integration"> & {
  apiKey?: string;
};
export type ModelImportResult = {
  total: number;
  imported: number;
  existing: number;
  invalid: number;
  limited: number;
  incompatible?: number;
};
export type Assistant = {
  kind?: ModelKind;
  id: string;
  channelId: string;
  channelName: string;
  name: string;
  description: string;
  protocol: Protocol;
  baseUrl: string;
  model: string;
  systemPrompt: string;
  shortcut: string;
  maxInputTokens: number;
  maxOutputTokens: number;
  contextTokens: number;
  maxCredits: number;
  color: string;
  createdAt: number;
  hasKey: boolean;
};
// Retained for older clients. New clients configure channels and models separately.
export type AssistantInput = Omit<
  Assistant,
  "id" | "createdAt" | "hasKey" | "channelId" | "channelName"
> & { apiKey?: string };
export type ModelInput = Omit<AssistantInput, "protocol" | "baseUrl" | "apiKey"> & {
  channelId: string;
};
export type ChatSession = {
  pluginInstanceId?: string;
  pluginName?: string;
  id: string;
  connectionId?: string;
  assistantId: string | null;
  title: string;
  /** True until the user names the conversation or its first message supplies a title. */
  autoTitle?: boolean;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
  resetAt: number;
  messageCount: number;
};
// Existing session histories persist this exact text in system rows.
export const SESSION_CONTEXT_RESET_MESSAGE = "上下文已重置，之前的消息不会再发送给模型。";
export type ChatMessage = {
  id: number;
  sessionId: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: number;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  estimated: boolean;
  model: string;
  generatedImage?: true;
  /** True for a saved invocation of the session's role, false for a one-off invocation. */
  roleplayReply?: boolean;
};
export type LedgerEntry = {
  meter?:
    | PlatformMeter
    | (Omit<PlatformMeter, "policyVersion" | "tokenizerVersion"> &
        (
          | {
              policyVersion: "builtin-flash-v1";
              tokenizerVersion: "deepseek-usage";
              cachedTokens: number;
            }
          | { policyVersion: "builtin-image-v1"; tokenizerVersion: string }
        ));
  id: string;
  kind: string;
  amount: number;
  note: string;
  createdAt: number;
};
export type Connection = {
  status: "disconnected" | "waiting" | "scanned" | "connected" | "expired" | "error";
  botId?: string;
  /** Whether this binding has received the context required for WeChat replies. */
  hasReplyContext?: boolean;
  lastSeen?: number;
  error?: string;
  qrUrl?: string;
  qrExpires?: number;
  /** WeChat asked for the digits shown on the phone before confirming the bind. */
  verifyState?: "required" | "checking" | "rejected";
  /**
   * Present when this link has scheduled reminders or notifications. WeChat
   * delivers pushes only until `until`, 24 hours after the user's latest message.
   */
  pushWindow?: { until: number; blockedAt?: number };
};
export type WechatLink = Connection & {
  id: string;
  name: string;
  createdAt: number;
  paused: boolean;
  currentSessionId: string;
};
export type ActivationMilestones = {
  firstModelTestAt: number | null;
  firstWechatConnectedAt: number | null;
  firstWechatReplyAt: number | null;
};
export type Snapshot = {
  activation?: ActivationMilestones;
  firstReplyNoticePending?: boolean;
  onboardingDismissedAt?: number;
  plugins?: UserPlugin[];
  grokBotReady?: boolean;
  grokBotVisible?: boolean;
  cloudAgent: CloudAgentStatus;
  plan: "free" | "plus" | "pro";
  /** Includes any remaining Plus time after Pro. */
  accessUntil?: number;
  expiredPro?: boolean;
  imageShortcut?: string;
  planUntil: number;
  assistants: Assistant[];
  /** Ordinary model selected for selectedConnectionId, retained while a plugin is active. */
  defaultModelId: string | null;
  channels: Channel[];
  currentSession: {
    pluginInstanceId?: string;
    pluginName?: string;
    id: string;
    title: string;
    autoTitle?: boolean;
    assistantId: string | null;
    assistantName: string;
    channelId: string;
    channelName: string;
    model: string;
  } | null;
  connection: Connection;
  connections: WechatLink[];
  selectedConnectionId: string;
  wallet: {
    balance: number;
    debt: number;
    daily: number;
    purchased: number;
    referral: number;
    subscription: number;
    freeRemaining: number;
    freeTotal: number;
    dailyGrant: number;
    dailyGrants: { free: number; plus: number };
    resetsAt: number | null;
    spentToday: number;
  };
  stats: { sessions: number; messages: number; tokens: number };
  limits: {
    assistants: number;
    channels: number;
    modelsPerChannel: number;
    sessions: number;
    connections: number;
  };
  ledger: LedgerEntry[];
  activity: { day: string; credits: number }[];
};
export const protocolLabels: Record<Protocol, string> = {
  "chat-completions": "OpenAI Chat Completions",
  responses: "OpenAI Responses",
  anthropic: "Anthropic Messages",
};
export const formatCredits = (value: number, locale = "zh-CN", fractionDigits?: number) =>
  // 大额取整、小额保留三位小数：避免统计卡里出现「1,996.272」这种千分位逗号与小数点
  // 混排、在大字号下被读成「199 万」的歧义。
  new Intl.NumberFormat(locale, {
    useGrouping: locale === "es" || locale === "es-ES" ? true : undefined,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits ?? (Math.abs(value) >= 100 ? 0 : 3),
  }).format(value);
