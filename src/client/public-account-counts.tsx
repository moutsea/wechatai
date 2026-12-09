import { useEffect, useState } from "react";
import { useLocale } from "./locale";
import "./public-account-counts.css";

interface AccountCounts {
  users: number;
  plus?: number | null;
}

function isAccountCounts(value: unknown): value is AccountCounts {
  if (!value || typeof value !== "object") return false;
  const counts = value as Record<string, unknown>;
  return (
    Number.isSafeInteger(counts.users) &&
    (counts.users as number) >= 0 &&
    (counts.plus === undefined ||
      counts.plus === null ||
      (typeof counts.plus === "number" &&
        Number.isSafeInteger(counts.plus) &&
        counts.plus >= 0))
  );
}

export function PublicAccountCounts({ reserveSpace = false }: { reserveSpace?: boolean } = {}) {
  const { locale } = useLocale();
  const [counts, setCounts] = useState<AccountCounts | null>(null);
  const isEnglish = locale === "en";

  useEffect(() => {
    if (locale !== "zh-CN" && !isEnglish) return;

    const controller = new AbortController();
    void fetch("/api/public/account-counts", {
      credentials: "omit",
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        const value: unknown = await response.json();
        return isAccountCounts(value) ? value : null;
      })
      .then((value) => {
        if (!controller.signal.aborted && value) {
          setCounts(value);
        }
      })
      .catch(() => null);

    return () => controller.abort();
  }, [isEnglish, locale]);

  if (locale !== "zh-CN" && !isEnglish) return null;
  if (!counts) {
    return reserveSpace ? <div className="public-account-counts" aria-hidden="true" /> : null;
  }

  const numberLocale = isEnglish ? "en-US" : "zh-CN";
  const number = new Intl.NumberFormat(numberLocale);

  return (
    <section
      className="public-account-counts"
      aria-label={isEnglish ? "Wechatai community" : "微伴社区数据"}
    >
      <dl>
        <div>
          <dt>{isEnglish ? "Registered users" : "注册用户"}</dt>
          <dd>{number.format(counts.users)}</dd>
        </div>
        {counts.plus !== null && counts.plus !== undefined && (
          <div>
            <dt>{isEnglish ? "Active Plus members" : "Plus 在会人数"}</dt>
            <dd>{number.format(counts.plus)}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
