// Loaded through Vite by the build verifier and Playwright, so both see the
// same discovery modules as the application without publishing test metadata.
import "../src/shared/i18n/load";
import {
  AVAILABLE_LOCALES,
  DEFAULT_LOCALE,
  LOCALE_DEFINITIONS,
  isRetiredPublicTranslation,
  localizedPath,
  registeredTranslationsForPath,
  type Locale,
} from "../src/shared/i18n";
import { PUBLIC_PATHS, SITE_URL } from "../src/shared/seo";

function expectedPage(locale: Locale, sourcePath: string, lastmod?: string) {
  const path = localizedPath(locale, sourcePath);
  return {
    ...LOCALE_DEFINITIONS[locale],
    path,
    canonical: `${SITE_URL}${path}`,
    lastmod,
    indexable: !isRetiredPublicTranslation(locale, sourcePath),
  };
}

export const defaultLocale = LOCALE_DEFINITIONS[DEFAULT_LOCALE];
export const localePageGroups = PUBLIC_PATHS.map((path) => [
  expectedPage(DEFAULT_LOCALE, path),
  ...registeredTranslationsForPath(path).map(({ locale, updatedAt }) =>
    expectedPage(locale, path, updatedAt),
  ),
]);

/**
 * Head alternates for one page in a group. A retired page has none; surviving
 * pages only advertise the group members that are still indexable.
 */
export function alternateLinks(
  group: (typeof localePageGroups)[number],
  path = group[0].path,
) {
  const current = group.find((page) => page.path === path);
  if (!current?.indexable) return [];
  const indexable = group.filter((page) => page.indexable);
  if (indexable.length < 2) return [];
  return [
    ...indexable.map(({ htmlLang, canonical }) => [htmlLang, canonical]),
    ["x-default", indexable[0].canonical],
  ];
}

const publishedPaths = new Set(localePageGroups.flat().map(({ path }) => path));
export const locale404Probes = AVAILABLE_LOCALES.filter((locale) => locale !== DEFAULT_LOCALE)
  .flatMap((locale) => ["/", "/pricing", "/docs"].map((path) => localizedPath(locale, path)))
  .filter((path) => !publishedPaths.has(path));
