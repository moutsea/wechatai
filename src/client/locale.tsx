import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import {
  DASHBOARD_PATH,
  DEFAULT_LOCALE,
  alternateLocales,
  hasRegisteredTranslation,
  localizedContentPath,
  localizedPath,
  normalizePath,
  splitLocalePath,
  type Locale,
} from "../shared/i18n";

export interface LocaleContextValue {
  locale: Locale;
  /** Canonical path without a locale prefix. */
  path: string;
  /** Every locale in the current page group, including the current one. */
  alternates: readonly Locale[];
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  path: "/",
  alternates: [],
});

// Keep the requested locale and path for 404 metadata, but offer alternates only
// when the current URL belongs to the published page group.
export function LocaleProvider({
  children,
  locale: fixedLocale,
  path: fixedPath,
}: {
  children: ReactNode;
  locale?: Locale;
  path?: string;
}) {
  const { pathname } = useLocation();
  const value = useMemo(() => {
    const split = splitLocalePath(pathname);
    const locale = fixedLocale ?? split?.locale ?? DEFAULT_LOCALE;
    const path =
      fixedPath ?? (split && split.locale === locale ? split.path : normalizePath(pathname));
    const alternates =
      locale === DEFAULT_LOCALE || hasRegisteredTranslation(locale, path)
        ? alternateLocales(path)
        : [];
    return { locale, path, alternates };
  }, [fixedLocale, fixedPath, pathname]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

/**
 * Keeps query strings and fragments. Workspace routes localize only when the
 * locale publishes them (en/es/pt keep their existing route families). Public
 * content prefers the current language, then the same page in English; it
 * never falls back to another locale's workspace or an invented path.
 */
export function localizedHref(locale: Locale, href: string) {
  if (locale === DEFAULT_LOCALE) return href;
  // The shared registration form takes its language from the workspace return path.
  if (href === "/register")
    return `/register?returnTo=${encodeURIComponent(localizedPath(locale, DASHBOARD_PATH))}`;
  const [, path, suffix] = /^([^?#]*)(.*)$/.exec(href)!;
  const base = path || "/";
  if (base === DASHBOARD_PATH || base.startsWith(`${DASHBOARD_PATH}/`)) {
    const localizedWorkspace = locale === "pt" || locale === "es" || locale === "en";
    if (!localizedWorkspace && !hasRegisteredTranslation(locale, base)) return href;
    return `${localizedPath(locale, base)}${suffix}`;
  }
  const target = localizedContentPath(locale, base);
  return target ? `${target}${suffix}` : href;
}

// English public pages link directly to the original workspace children.
export function localizedPublicHref(locale: Locale, href: string) {
  if (locale === "en" && normalizePath(href).startsWith("/app/")) return href;
  return localizedHref(locale, href);
}
