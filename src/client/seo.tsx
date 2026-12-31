import { dashboardCopy } from "../shared/i18n/dashboard";
import { useEffect, useState } from "react";
import { reloadPage } from "./load-error-boundary";
import { useLocale } from "./locale";
import { DASHBOARD_PATH, LOCALE_DEFINITIONS, localizedPath, registeredTranslation } from "../shared/i18n";

function showPendingMetadata(pendingTitle = "页面信息暂不可用") {
  document.head.querySelectorAll("[data-seo]").forEach((node) => node.remove());
  const title = document.createElement("title");
  title.setAttribute("data-seo", "");
  title.textContent = pendingTitle;
  const robots = document.createElement("meta");
  robots.setAttribute("data-seo", "");
  robots.name = "robots";
  robots.content = "noindex, follow";
  document.head.appendChild(title);
  document.head.appendChild(robots);
}

export function PageMetadata() {
  const { locale, path } = useLocale();
  const englishWorkspace = locale === "en" && (path === DASHBOARD_PATH || path.startsWith(`${DASHBOARD_PATH}/`));
  const translatedWorkspace = englishWorkspace || (locale === "ja" && path.startsWith(`${DASHBOARD_PATH}/`) && !!registeredTranslation(locale, path));
  const [failedPath, setFailedPath] = useState<string | null>(null);
  useEffect(() => {
    setFailedPath(null);
    const canonical = document.head.querySelector<HTMLLinkElement>(
      'link[data-seo][rel="canonical"]',
    );
    if (canonical && new URL(canonical.href).pathname === localizedPath(locale, path)) return;
    let active = true;
    // Until the current route's metadata is available, never retain another page's canonical.
    if (path === DASHBOARD_PATH || translatedWorkspace) document.documentElement.lang = LOCALE_DEFINITIONS[locale].htmlLang;
    showPendingMetadata(
      path === DASHBOARD_PATH || translatedWorkspace
        ? registeredTranslation(locale, path)?.title ?? (englishWorkspace ? "Workspace | Wechatai" : "工作台 | 微伴 Wechatai")
        : undefined,
    );
    void import("../shared/seo")
      .then(({ getPageSeo, renderSeoHead }) => {
        if (!active) return;
        const seo = getPageSeo(path, locale);
        const template = document.createElement("template");
        template.innerHTML = renderSeoHead(seo);
        document.head.querySelectorAll("[data-seo]").forEach((node) => node.remove());
        document.head.appendChild(template.content);
        document.documentElement.lang = seo.htmlLang ?? "zh-CN";
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("页面元数据加载失败", error);
        setFailedPath(path);
      });
    return () => {
      active = false;
    };
  }, [path, locale, englishWorkspace, translatedWorkspace]);
  if (failedPath !== path) return null;
  return (
    <aside className="form-error" role="alert">
      {translatedWorkspace ? dashboardCopy[locale].shell.refreshFailed : "页面信息未能加载，请重新加载以恢复。"}
      <button type="button" className="button secondary small" onClick={reloadPage}>
        {translatedWorkspace ? dashboardCopy[locale].shell.reload : "重新加载页面"}
      </button>
    </aside>
  );
}
