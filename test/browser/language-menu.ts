import { expect, type Locator, type Page } from "@playwright/test";

/** Accessible name of the language navigation for each published document language. */
const LANGUAGE_NAVIGATION: Record<string, string> = {
  "zh-CN": "语言",
  en: "Language",
  "ja-JP": "言語",
  "ko-KR": "언어",
  es: "Idioma",
  "pt-BR": "Idioma",
};

export function languageNavigationName(htmlLang: string): string {
  return LANGUAGE_NAVIGATION[htmlLang] ?? LANGUAGE_NAVIGATION["zh-CN"];
}

export function languageTriggerName(htmlLang: string, label: string): string {
  return `${languageNavigationName(htmlLang)}${htmlLang === "en" ? ": " : "："}${label}`;
}

/**
 * The switcher the reader can currently see: the desktop header, or the one in
 * an already expanded mobile drawer. Both instances exist in the markup, so
 * every locator below is scoped to the visible one.
 */
export function languageSwitcher(page: Page): Locator {
  return page.locator(".site-language").filter({ visible: true });
}

/**
 * Opens the visible language menu and returns its menu region.
 *
 * Mobile callers must expand the navigation drawer first; the drawer's hidden
 * copy of the switcher is never selected.
 */
export async function openLanguageMenu(
  page: Page,
  htmlLang: string,
  label: string,
): Promise<Locator> {
  const switcher = languageSwitcher(page);
  await expect(switcher).toHaveCount(1);
  const trigger = switcher.getByRole("button", {
    name: languageTriggerName(htmlLang, label),
    exact: true,
  });
  await expect(trigger).toContainText(label);
  await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  // A closed menu has no links at all, so neither Tab nor a locator can reach them.
  await expect(switcher.locator("a")).toHaveCount(0);

  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const menu = switcher.getByRole("menu", {
    name: languageNavigationName(htmlLang),
    exact: true,
  });
  await expect(menu).toBeVisible();
  return menu;
}

/**
 * Verifies the published target of one menu item, then clicks that same item so
 * callers can assert the real navigation result.
 */
export async function selectLanguage(
  menu: Locator,
  option: { name: string; href?: string; hreflang?: string },
): Promise<Locator> {
  const item = menu.getByRole("menuitem", { name: option.name, exact: true });
  await expect(item).toBeVisible();
  if (option.href !== undefined) await expect(item).toHaveAttribute("href", option.href);
  if (option.hreflang !== undefined)
    await expect(item).toHaveAttribute("hreflang", option.hreflang);
  await item.click();
  return item;
}
