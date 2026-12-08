import { authReturnPath } from "../shared/auth";
import { localizedPath, splitLocalePath } from "../shared/i18n";

const storageKey = (email: string) => `wechatai:billing-return:${email}`;

export function billingPagePosition({
  pathname,
  search,
  hash,
}: Pick<URL, "pathname" | "search" | "hash">) {
  const params = new URLSearchParams(search);
  params.delete("checkout");
  params.delete("session_id");
  const query = params.toString();
  return pathname + (query ? `?${query}` : "") + hash;
}

function localizedBillingPosition(path: string) {
  if (authReturnPath(path) !== path) return null;
  const url = new URL(path, "https://wechatai.app");
  return (url.pathname === "/es/app/billing" || url.pathname === "/ja/app/billing" || url.pathname === "/en/app/billing") ? billingPagePosition(url) : null;
}

export function rememberBillingReturn(email: string, base: string) {
  try {
    sessionStorage.setItem(storageKey(email), localizedBillingPosition(base) ?? base);
  } catch {
    // Match plugin upgrade persistence when browser storage is unavailable.
  }
}

export function billingReturnPath(email: string): string | null {
  try {
    const base = sessionStorage.getItem(storageKey(email));
    if (base === "/app") return "/app/billing";
    const position = base && localizedBillingPosition(base);
    if (position) return position;
    const locale = splitLocalePath(base ?? "")?.locale;
    // Accept only exact workspace bases that support localized billing routes.
    if ((locale === "pt" || locale === "ko" || locale === "es" || (locale === "ja" || locale === "en")) && base === localizedPath(locale, "/app"))
      return localizedPath(locale, "/app/billing");
  } catch {
    // The canonical Stripe return remains usable without saved intent.
  }
  return null;
}

export function clearBillingReturn(email: string) {
  try {
    sessionStorage.removeItem(storageKey(email));
  } catch {
    // Clearing a navigation hint must not interrupt billing.
  }
}
