export const PRO_MONTHLY_CREDITS = 50_000;
export const BUILTIN_IMAGE_CREDITS = 200;
export const BUILTIN_CHAT_NAME = "DeepSeek Flash";
export const BUILTIN_CHAT_ID = "builtin-flash";
export const BUILTIN_IMAGE_ID = "builtin-image";
export const BUILTIN_CHANNEL_ID = "builtin";
export const BUILTIN_IMAGE_NAME = "前沿顶级生图模型";
// Integer wallet units (1/1000 credit) keep cache discounts exact until settlement.
// The UI derives the displayed weights and examples from the same tariff.
export const BUILTIN_CHAT_RATE = {
  inputUnits: 4,
  outputWeight: 4,
  cacheDivisor: 50,
} as const;

export function builtinChatUnits(input: number, cached: number, output: number) {
  const { inputUnits, outputWeight, cacheDivisor } = BUILTIN_CHAT_RATE;
  return (
    (input - cached + output * outputWeight) * inputUnits +
    Math.ceil((cached * inputUnits) / cacheDivisor)
  );
}

export const TOKENS_PER_CREDIT = 5000;
export const OUTPUT_TOKEN_WEIGHT = 8;
export const creditUnits = (input: number, output: number) =>
  Math.ceil(((input + output * OUTPUT_TOKEN_WEIGHT) * 1000) / TOKENS_PER_CREDIT);
export const IMAGE_CREDITS = 5;
export const TOPUP_PATH = "/billing?offer=credits_5000";

export function lowDailyAllowance(remaining: number, grant: number) {
  return grant > 0 && remaining * 5 <= grant;
}
/**
 * Free 一次性总额和 Plus 每日额度。服务端可用 FREE_TOTAL_CREDITS / PLUS_DAILY_CREDITS 覆盖，
 * 这里同时作为「公开价格页」的展示来源，避免文案和实际发放额度各写一份而漂移。
 */
export const PLAN_CREDIT_DEFAULTS = { free: 500, plus: 1000 } as const;
