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

/** The visible language switcher within the page or the open mobile drawer. */
export function languageSwitcher(scope: Page | Locator): Locator {
  return scope.locator(".site-language").filter({ visible: true });
}

/** Mobile callers pass the open navigation drawer as the scope. */
export async function openLanguageMenu(
  scope: Page | Locator,
  htmlLang: string,
  label: string,
): Promise<Locator> {
  const switcher = languageSwitcher(scope);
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
