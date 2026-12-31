/**
 * English copy for the pricing page, shared by the rendered page and JSON-LD.
 * Amounts, daily allowances, refund/renewal terms and plan limits still come
 * from the existing billing, credit, link and plugin modules.
 */
import { BILLING_OFFERS } from "../../../billing-offers";
import { BUILTIN_IMAGE_CREDITS, IMAGE_CREDITS, PLAN_CREDIT_DEFAULTS, PRO_MONTHLY_CREDITS, TOPUP_PATH } from "../../../credits";
import { approxYuan, creditExample } from "../../../pricing-copy";
import { PLUGIN_LIMITS } from "../../../plugin-access";
import { WECHAT_LINK_LIMITS } from "../../../wechat-links";

const monthly = BILLING_OFFERS.find((offer) => offer.id === "plus_monthly")!;
const yearly = BILLING_OFFERS.find((offer) => offer.id === "plus_yearly")!;
const monthlyPrice = `¥${monthly.amount / 100}/month`;
const yearlyPrice = `¥${yearly.amount / 100}/year`;
const answer =
  "Free covers text chat. Plus adds files, plugins and web history. Pro includes chat and image generation without an API key.";
const plusDescription =
  "Send images and files, ask Xiaowei for help, and review your chats on the web.";

const example = creditExample("en");
const packs = BILLING_OFFERS.filter((offer) => offer.kind === "credits")
  .map((offer) => `¥${offer.amount / 100} for ${offer.credits} credits`)
  .join(", ");

export const pricingCopy = {
  seo: {
    title: "Free, Plus and Pro pricing · Built-in chat and images with Pro",
    description: `Compare Free, Plus and Pro. Pro includes chat and image generation without an API key. Free includes ${PLAN_CREDIT_DEFAULTS.free} credits. Plus costs ${monthlyPrice} or ${yearlyPrice}. No auto-renewal. Your own models and Xiaowei incur separate API charges.`,
    eyebrow: "Pricing & plans",
    h1: "Start free, upgrade to Plus or Pro",
    lede: answer,
    answer,
    primaryKeyword: "WeChat AI pricing",
    secondaryKeywords: [
      "Wechatai pricing",
      "WeChat AI cost",
      "WeChat AI free credits",
      "ClawBot pricing",
    ],
    faq: [
      {
        question: "Does the membership include model fees?",
        answer:
          "Pro includes chat and image generation without an API key. Your own models and Xiaowei require a model API key and are billed separately by the provider. Existing Muse, Hermes and OpenClaw connections keep their own settings.",
        guide: { label: "Learn about model setup", href: "/docs/channels-models" },
      },
      {
        question: "How do credits work? Do daily credits roll over?",
        answer: `Pro includes ${PRO_MONTHLY_CREDITS.toLocaleString('en')} credits per month. For ${example.input} uncached input tokens and ${example.output} output tokens, built-in Pro chat costs ${example.builtin} credits. Your own model uses ${example.own} credits. Built-in images cost ${BUILTIN_IMAGE_CREDITS} credits each including the prompt. Your own image API uses ${IMAGE_CREDITS} credits per image plus the prompt. Free includes ${PLAN_CREDIT_DEFAULTS.free} credits once, with unused balance carried across days. Plus includes ${PLAN_CREDIT_DEFAULTS.plus} credits daily; Plus credits are valid for that day and do not roll over. Webhook service notifications do not consume credits.`,
        guide: { label: "See full billing rules", href: "/docs/credits" },
      },
      {
        question: "What happens when credits run out?",
        answer: `Buying Plus during Pro does not refill your current balance. For immediate use, credit packs are available at ${packs}. Top-ups do not require Plus, and purchased credits stay valid. Buying a top-up does not unlock Plus-only features.`,
        guide: { label: "View credit packs", href: "/app" + TOPUP_PATH },
      },
      {
        question: "What can Plus's Xiaowei AI do?",
        answer:
          "Xiaowei is an assistant that runs in the Wechatai cloud. It can process files, generate documents, and carry out tasks, then send results back to WeChat. No installation or deployment is needed; configure a text model to enable it. Task counts, storage allowance, and service status are shown on the plugin page; model API fees are billed separately.",
        guide: { label: "Meet Xiaowei and its requirements", href: "/docs/cloud-agent" },
      },
      {
        question: "How much is Plus? Does it auto-renew?",
        answer: `Plus is ${monthlyPrice}, or ${yearlyPrice} (about ${approxYuan(yearly.amount / 12)}/month). New memberships are one-time payments with no auto-renewal; renewing early extends the term. When a membership expires, the account returns to the free plan and purchased credits are kept. Legacy auto-renewing subscriptions can be cancelled under "Manage subscription".`,
      },
      {
        question: "Can I get a refund after purchase?",
        answer:
          "To request a refund, contact us with your order details. We handle requests based on the actual order, usage, and applicable law; the terms of service control.",
        guide: { label: "Contact support", href: "/contact" },
      },
      {
        question: "What do I need before I start?",
        answer:
          "Check that your phone has WeChat ClawBot. With Pro, scan the QR code on another screen to start chatting and generating images. To use your own models or Xiaowei, prepare your model API key.",
        guide: { label: "Read the getting-started guide", href: "/docs/getting-started" },
      },
    ],
    related: [{ label: "Muse managed assistant for WeChat", href: "/wechat-muse" }],
  },
  page: {
    skip: "Skip to content",
    breadcrumbLabel: "Breadcrumb",
    home: "Home",
    breadcrumbCurrent: "Pricing & plans",
    faqTitle: "Still have questions?",
    estimatorSummary: "Estimate my daily usage",
    help: "Need help? Contact us",
    terms: "Terms of service",
  },
  plans: {
    title: "Compare Free, Plus and Pro",
    free: {
      name: "Free",
      badge: "Easy start",
      description: "Start with everyday questions",
      unit: "Free forever",
      note: "No membership required to get started",
      workspace: "Open workspace",
    },
    badgeFlexible: "Flexible",
    badgeSave: (saving: string) => `Save ${saving}`,
    descriptionAnnual: plusDescription,
    descriptionMonthly: plusDescription,
    unitYear: "/ year",
    unitMonth: "/ month",
    noteAnnual: (approx: string, saving: string) =>
      `About ${approx} / month, ${saving} less than monthly`,
    noteMonthly: "One-time payment for one month. Renew when needed.",
    ctaBusy: "Redirecting to payment…",
    ctaSubscribe: (name: string, price: string) => `Get ${name} · ${price}`,
    ctaChoose: (name: string) => `Choose ${name}`,
    loginAgain: "Log in again",
    checkoutFailed: "Could not start checkout. Please try again.",
    checkoutErrors: {
      unauthorized: "Your session has expired. Log in again to continue.",
      rate_limited: "Too many attempts. Please wait a moment and try again.",
      billing_unavailable: "This plan is not available for purchase right now. Try again later.",
      already_subscribed:
        "You already have a recurring or pending subscription. Turn off auto-renewal under Manage subscription before buying a one-time membership. Your remaining time will be kept.",
      payment_processing: "Your payment is being confirmed. Please refresh in a moment.",
      checkout_in_progress: "An order is already being created. Please try again shortly.",
    },
    offerName: (interval: "month" | "year") => (interval === "year" ? "Plus Yearly" : "Plus Monthly"),
    features: [
      { label: "Xiaowei AI cloud assistant", free: false, plus: true, href: "/docs/cloud-agent" },
      {
        label: "WeChat connections",
        free: WECHAT_LINK_LIMITS.free,
        plus: WECHAT_LINK_LIMITS.plus,
      },
      {
        label: "Plugin configurations",
        free: PLUGIN_LIMITS.free,
        plus: PLUGIN_LIMITS.plus ?? "Unlimited",
      },
      { label: "Image and file input", free: false, plus: true },
      { label: "View chat history on the web", free: false, plus: true },
      {
        label: "Credits",
        free: `${PLAN_CREDIT_DEFAULTS.free} total`,
        plus: `${PLAN_CREDIT_DEFAULTS.plus} / day`,
      },
    ],
    highlights: ["Xiaowei", "WeChat connections", "Plugin configurations"],
    supported: "Supported",
    unsupported: "Not supported",
    comparisonCaption: "Benefits by plan · Monthly and yearly purchases include the same features",
    comparisonHeaders: ["Feature & allowance", "Free", "Plus"],
    common:
      "All plans include model chat, AI image generation, role-play, and free service notifications.",
    fineprint:
      `One-time payment, no auto-renewal. Plus credits reset daily and Pro credits reset monthly. Free receives ${PLAN_CREDIT_DEFAULTS.free} credits once, and unused balance carries across days.`,
    checked: "Prices checked on",
  },
  estimator: {
    eyebrow: "Two costs when you bring your own API",
    title: "Estimate your text usage first",
    intro:
      "The example estimates a day spent reviewing batches of long, pasted text. Adjust the size of each request and the number of requests to see whether the initial Free grant covers your usage. The estimate runs in your browser without signing in.",
    fields: [
      "Input tokens per turn (including history)",
      "Output tokens per turn",
      "Requests per day",
      "Provider input price (CNY / million tokens)",
      "Provider output price (CNY / million tokens)",
    ],
    placeholder: "Optional, CNY price",
    creditsUnit: "credits",
    platformLabel: "Wechatai usage / day",
    platformHint: (free: number, plus: number, remaining: number) => {
      const allowance = `Free includes ${free} credits total.`;
      const plusHint = `Plus includes ${plus.toLocaleString("en-US")} per day.`;
      const difference = Math.abs(remaining);
      const amount = `${difference.toLocaleString("en-US")} ${difference === 1 ? "credit" : "credits"}`;
      if (remaining < 0)
        return `${allowance} This usage exceeds the initial Free grant by ${amount}. ${plusHint}`;
      if (remaining === 0)
        return `${allowance} This usage exactly matches the initial Free grant. ${plusHint}`;
      return `${allowance} The initial Free grant covers this usage with ${amount} to spare. ${plusHint}`;
    },
    providerLabel: "Provider model cost / day",
    providerValue: (amount: string) => `About ¥${amount}`,
    providerEmpty: "Enter a price to see the estimate",
    providerHint:
      "Model API fees are billed separately by the provider; Xiaowei's internal calls may also incur API fees.",
    invalid: "Enter valid non-negative numbers; tokens and turns must be whole numbers.",
    note:
      "Formula: (input + output × 8) ÷ 5,000, rounded up to 0.001 credit per turn. Input must include the history actually sent each turn. Does not cover cache differences, search, extra tool calls, attachments, image generation, tax, or exchange rates. This is an estimate, not a quote, and does not guarantee a fixed number of chats.",
    noteLink: "See full billing rules",
  },
  relatedHeading: "Continue exploring",
};

/**
 * Optional pricing-page extras. Other locales keep their existing paragraph
 * and annual description; only English and Chinese ship the scannable hero
 * points, the saving-led annual description and the recommended label.
 */
export const pricingExtras = {
  recommended: "Recommended",
  introPoints: [
    `Free: text chat with ${PLAN_CREDIT_DEFAULTS.free} credits`,
    `Plus: files, plugins, ${WECHAT_LINK_LIMITS.plus} connections, web history`,
    `Pro includes chat and images with ${PRO_MONTHLY_CREDITS.toLocaleString("en")} credits a month`,
    "Your own models and Xiaowei incur separate API charges",
  ],
  annualDescription: (saving: string) =>
    `Save ${saving} compared with monthly billing, built for long-term use.`,
};
