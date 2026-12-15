import { expect, it } from "vitest";
import { renderPublicPage } from "../src/client/prerender";

it.each(["ja", "ko", "es", "pt"])(
  "links to ClawBot access requirements on the %s Kimi page",
  (locale) => {
    const doc = new DOMParser().parseFromString(
      renderPublicPage(`/${locale}/wechat-kimi`),
      "text/html",
    );
    expect(doc.querySelector(".seopage-faq")?.textContent).not.toContain("](/wechat-clawbot)");
    expect(doc.querySelector('.seopage-related a[href="/en/wechat-clawbot"]')).not.toBeNull();
  },
);
