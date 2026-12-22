import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import { ApiError, api, json } from "../api";
import { useAuth } from "../auth";
import { trackFunnel } from "../analytics-client";
import { BILLING_OFFERS, BILLING_PRICE_CHECKED_AT } from "../../shared/billing-offers";
import { pricingCopyFor } from "../../shared/i18n/copy";
import { rememberBillingReturn } from "../billing-return";
import { localizedPublicHref, localizedHref, useLocale } from "../locale";
import { MembershipPlans, plansCopy, pricingHref, type MembershipOffer } from "./membership-plans";

export function PricingPlans() {
  const { data: session, isPending, requireSignIn } = useAuth();
  const { locale } = useLocale();
  const copy = plansCopy(locale);
  const errorCopy = pricingCopyFor(locale)?.plans;
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const requestedOffer = BILLING_OFFERS.find((offer) => offer.id === params.get("offer"));
  const initialInterval =
    requestedOffer?.interval ??
    (params.get("interval") === "month" || hash === "#plan-month" ? "month" : "year");
  const [busyOffer, setBusyOffer] = useState<string | null>(null);
  const [error, setError] = useState<{
    offerId: string;
    message: string;
    loginRequired: boolean;
  } | null>(null);

  async function startCheckout(offer: MembershipOffer) {
    setError(null);
    setBusyOffer(offer.id);
    trackFunnel("checkout_start", { offer: offer.id, from: "pricing" });
    try {
      const result = await api<{ url: string }>(
        "/billing/checkout",
        json({ offerId: offer.id, locale: locale === "es" ? locale : undefined }),
      );
      if ((locale === "es" || locale === "ja") && session)
        rememberBillingReturn(session.user.email, localizedPublicHref(locale, "/app/billing"));
      window.location.assign(result.url);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      const loginRequired = errorCopy !== undefined && code === "unauthorized";
      if (loginRequired) requireSignIn();
      setError({
        offerId: offer.id,
        message: errorCopy
          ? code && Object.hasOwn(errorCopy.checkoutErrors, code)
            ? errorCopy.checkoutErrors[code as keyof typeof errorCopy.checkoutErrors]
            : errorCopy.checkoutFailed
          : (e as Error).message,
        loginRequired,
      });
    } finally {
      setBusyOffer(null);
    }
  }

  return (
    <section aria-labelledby="plans-title">
      <h2 id="plans-title" className="visually-hidden">
        {copy.title}
      </h2>
      <MembershipPlans
        key={initialInterval}
        locale={locale}
        initialInterval={initialInterval}
        requestedId={hash.slice(1)}
        disabled={busyOffer !== null}
        freeAction={
          isPending ? null : (
            <Link
              className="button secondary plan-cta"
              to={session ? localizedHref(locale, "/app") : localizedHref(locale, "/register")}
            >
              {session ? copy.free.workspace : copy.free.start}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )
        }
        paidAction={(offer, price) => {
          const name = copy.offerName(offer.interval, offer.kind);
          const planError = error?.offerId === offer.id ? error : null;
          if (isPending) return null;
          return (
            <>
              {session && !planError?.loginRequired ? (
                <button
                  type="button"
                  className="button plan-cta"
                  disabled={busyOffer !== null}
                  onClick={() => void startCheckout(offer)}
                >
                  {busyOffer === offer.id ? (
                    <>
                      <Loader2 size={17} className="spin" aria-hidden="true" />
                      {copy.ctaBusy}
                    </>
                  ) : (
                    <>
                      {copy.ctaSubscribe(name, price)}
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>
              ) : (
                <Link
                  className="button plan-cta"
                  to={`${planError?.loginRequired ? "/login" : "/register"}?returnTo=${encodeURIComponent(pricingHref(locale, offer))}`}
                >
                  {planError?.loginRequired && errorCopy
                    ? errorCopy.loginAgain
                    : copy.ctaChoose(name)}
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
              {planError && (
                <p className="plan-error" role="alert">
                  {planError.message}
                </p>
              )}
            </>
          );
        }}
      >
        <p className="plans-common">{copy.common}</p>
        <p className="plans-fineprint">{copy.fineprint}</p>
        <p className="plans-checked">
          {copy.checked} <time dateTime={BILLING_PRICE_CHECKED_AT}>{BILLING_PRICE_CHECKED_AT}</time>
        </p>
      </MembershipPlans>
    </section>
  );
}
