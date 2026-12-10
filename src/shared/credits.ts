export const TOKENS_PER_CREDIT = 5000;
export const OUTPUT_TOKEN_WEIGHT = 8;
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
