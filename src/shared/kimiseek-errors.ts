import { localizedPath, type Locale } from "./i18n";
import { dashboardCopy as ja } from "./i18n/ja/copy/dashboard";
import { dashboardCopy as zh } from "./i18n/zh-CN/copy/dashboard";

export type KimiseekEmailErrorCode = "EMAIL_VERIFICATION_REQUIRED" | "EMAIL_DOMAIN_BLOCKED";

// Only recognized policy errors get recovery links; never display upstream HTML or URLs.
export function kimiseekEmailError(code: unknown, locale?: Locale) {
  if (code !== "EMAIL_VERIFICATION_REQUIRED" && code !== "EMAIL_DOMAIN_BLOCKED") return;
  const copy = locale === "ja" ? ja.onboarding : zh.onboarding;
  const verify = code === "EMAIL_VERIFICATION_REQUIRED";
  const channelsHref = localizedPath(locale === "ja" ? "ja" : "zh-CN", "/app/channels") + "?new=1";
  const href = verify
    ? `/verify-email?returnTo=${encodeURIComponent(channelsHref)}`
    : "/docs/model-providers#kimiseek";
  return {
    code,
    message: verify ? copy.kimiseekVerify : copy.kimiseekDomain,
    label: verify ? copy.verifyEmail : copy.manualSetup,
    href,
    channelsHref,
  } as const;
}
