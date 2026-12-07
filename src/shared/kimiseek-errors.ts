import { localizedPath } from "./i18n";
import { dashboardCopy as en } from "./i18n/en/copy/dashboard";
import { dashboardCopy as zh } from "./i18n/zh-CN/copy/dashboard";

export type KimiseekEmailErrorCode = "EMAIL_VERIFICATION_REQUIRED" | "EMAIL_DOMAIN_BLOCKED";

// Only recognized policy errors get recovery links; never display upstream HTML or URLs.
export function kimiseekEmailError(code: unknown, locale: "zh-CN" | "en" = "zh-CN") {
  if (code !== "EMAIL_VERIFICATION_REQUIRED" && code !== "EMAIL_DOMAIN_BLOCKED") return undefined;
  const copy = locale === "en" ? en.onboarding : zh.onboarding;
  const channelsHref = localizedPath(locale, "/app/channels") + "?new=1";
  const verify = code === "EMAIL_VERIFICATION_REQUIRED";
  return {
    code,
    message: verify ? copy.kimiseekVerify : copy.kimiseekDomain,
    label: verify ? copy.verifyEmail : copy.manualSetup,
    href: verify
      ? `/verify-email?returnTo=${encodeURIComponent(channelsHref)}`
      : localizedPath(locale, "/docs/model-providers") + "#kimiseek",
    channelsHref,
  } as const;
}
