import { z } from "zod";
import { extendMembership } from "../shared/billing";
import {
  BUILTIN_CHANNEL_ID,
  BUILTIN_CHAT_RATE,
  builtinChatUnits,
  BUILTIN_CHAT_ID,
  BUILTIN_CHAT_NAME,
  BUILTIN_IMAGE_ID,
  BUILTIN_IMAGE_NAME,
} from "../shared/credits";
import type { ResolvedModel } from "./channels";
import { AppError, secret } from "./config";
import { executionId } from "./execution-context";
import type { Wallet } from "./wallet";
import { validateModelBaseUrl } from "./security";

export type ProTerm = { start: number; end: number; anchor?: number; month?: number };

// Each anniversary uses the original day, including after short months.
export function appendProTerms(terms: ProTerm[], now: number, months: 1 | 12) {
  const active = terms.filter((term) => term.end > now);
  const previous = active.at(-1);
  const from = previous?.end ?? now;
  const anchor = previous?.anchor ?? from;
  let start = from;
  for (let i = 1; i <= months; i++) {
    const month = (previous?.month ?? 0) + i;
    const end = extendMembership(anchor, month);
    active.push({ start, end, anchor, month });
    start = end;
  }
  return { terms: active, extension: start - from };
}

// Keep the platform credential pinned to CostPer1M, independent of user-owned channels.
export const managedBaseUrl = "https://api.costper1m.com/v1";
// The rolling alias can omit cache usage. This revision reports prompt_tokens_details.cached_tokens.
const managedChatModel = "deepseek-v4.1-flash-1214";

export function managedReady(env: Env, service?: "chat" | "image") {
  try {
    if (service !== "image") {
      validateModelBaseUrl(env, managedBaseUrl);
      if (!secret(env, "PRO_DEEPSEEK_API_KEY")) return false;
    }
    if (service !== "chat") {
      validateModelBaseUrl(env, secret(env, "PRO_IMAGE_BASE_URL"));
      if (!secret(env, "PRO_IMAGE_API_KEY") || !secret(env, "PRO_IMAGE_MODEL")) return false;
    }
    return true;
  } catch {
    return false;
  }
}

// Virtual account models never contain a platform key or private image settings.
export function managedModel(image = false): ResolvedModel {
  const name = image ? BUILTIN_IMAGE_NAME : BUILTIN_CHAT_NAME;
  return {
    id: image ? BUILTIN_IMAGE_ID : BUILTIN_CHAT_ID,
    channelId: BUILTIN_CHANNEL_ID,
    channelName: "微伴内置",
    kind: image ? "image" : "text",
    model: image ? name : managedChatModel,
    name,
    description: "Pro 内置，费用已含在 credits 中",
    baseUrl: image ? "" : managedBaseUrl,
    protocol: "chat-completions",
    hasKey: true,
    encryptedKey: "",
    keyContext: "",
    maxInputTokens: 128000,
    contextTokens: 1_000_000,
    maxOutputTokens: 8192,
    maxCredits: 0,
    color: "sage",
    createdAt: 0,
    shortcut: "",
    systemPrompt:
      "你是微伴的微信助手。请简洁、准确地回答。内置画图服务称为前沿顶级生图模型，不猜测具体型号。",
  };
}

export function requireManaged(env: Env, active: boolean, service: "chat" | "image" = "chat") {
  if (!active)
    throw new AppError("pro_required", "内置模型需要 Pro 会员。请续费或切换到自备模型。", 403);
  if (executionId() || !managedReady(env, service))
    throw new AppError(
      "managed_unavailable",
      "内置服务暂不可用，请稍后重试。本次未扣 credits。",
      503,
    );
}

const counter = z.number().int().min(0).max(10_000_000);
const usageSchema = z.object({
  usage: z.object({
    prompt_tokens: counter,
    completion_tokens: counter,
    prompt_cache_hit_tokens: counter.optional(),
    prompt_cache_miss_tokens: counter.optional(),
    prompt_tokens_details: z.object({ cached_tokens: counter.optional() }).optional(),
  }),
});
export const managedMeter = Symbol("managed-meter");
export type MeteredModel = { [managedMeter]?: ManagedMeter };

function insufficient(): never {
  throw new AppError(
    "insufficient_credits",
    "本次请求可用 credits 不足。请缩短对话、开启新会话或充值后重试。",
    402,
  );
}

// One meter per turn, including compaction and all native tool rounds.
// The symbol survives object spread but cannot come from a user-supplied JSON model.
export class ManagedMeter {
  inputTokens = 0;
  outputTokens = 0;
  cachedTokens = 0;
  constructor(
    private readonly wallet: Wallet,
    private readonly id: string,
    private readonly check: () => void,
  ) {}
  get units() {
    return builtinChatUnits(this.inputTokens, this.cachedTokens, this.outputTokens);
  }
  prepare(body: object, maxOutput: number) {
    this.check();
    const text = JSON.stringify(body, (key, value) =>
      key === "url" && typeof value === "string" && value.startsWith("data:image/")
        ? "[image]"
        : value,
    );
    const images = text.split('"type":"image_url"').length - 1;
    const inputUpper = new TextEncoder().encode(text).length + 128 + images * 16000;
    const { inputUnits, outputWeight } = BUILTIN_CHAT_RATE;
    const outputUnits = inputUnits * outputWeight;
    const inputCost = this.units + inputUpper * inputUnits;
    const available = this.wallet.held(this.id) + this.wallet.balance();
    const output = Math.min(maxOutput, Math.floor((available - inputCost) / outputUnits));
    if (output < 1) insufficient();
    this.wallet.holdManaged(this.id, inputCost + output * outputUnits);
    const request: Record<string, unknown> = {
      ...body,
      model: managedChatModel,
      max_tokens: output,
      thinking: { type: "disabled" },
    };
    delete request.max_completion_tokens;
    return request;
  }
  record(data: unknown) {
    const parsed = usageSchema.safeParse(data);
    if (!parsed.success)
      throw new AppError("managed_usage", "内置服务未返回有效用量，本次未扣 credits。", 502);
    const usage = parsed.data.usage;
    const hit =
      usage.prompt_cache_hit_tokens ??
      usage.prompt_tokens_details?.cached_tokens ??
      (usage.prompt_cache_miss_tokens === undefined
        ? -1
        : usage.prompt_tokens - usage.prompt_cache_miss_tokens);
    if (
      hit < 0 ||
      (usage.prompt_tokens_details?.cached_tokens ?? hit) !== hit ||
      hit > usage.prompt_tokens ||
      (usage.prompt_cache_miss_tokens ?? usage.prompt_tokens - hit) + hit !== usage.prompt_tokens ||
      !usage.completion_tokens
    )
      throw new AppError("managed_usage", "内置服务用量异常，本次未扣 credits。", 502);
    this.inputTokens += usage.prompt_tokens;
    this.outputTokens += usage.completion_tokens;
    this.cachedTokens += hit;
    if (this.units > this.wallet.held(this.id)) this.wallet.holdManaged(this.id, this.units);
  }
}
