import { Link } from "react-router-dom";
import { SiteHeader } from "./site-header";
import { localizedHref, useLocale } from "./locale";

export function NotFound() {
  const { locale } = useLocale();
  return (
    <div className="guide-page">
      <SiteHeader />
      <main className="guide-hero">
        <div>
          <span className="eyebrow">404 · PAGE NOT FOUND</span>
          <h1>这个页面没有找到。</h1>
          <p>可以回到首页，或前往使用文档继续了解微信 AI。</p>
          <div className="hero-actions">
            <Link className="button" to={localizedHref(locale, "/")}>
              回到首页
            </Link>
            <Link className="text-link" to={localizedHref(locale, "/docs")}>
              使用文档
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
