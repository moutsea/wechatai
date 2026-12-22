import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, Minus } from "lucide-react";
import { BILLING_OFFERS, FREE_PLAN_AMOUNT_CENTS } from "../../shared/billing-offers";
import type { BillingOffer } from "../../shared/billing";
import { workspaceCurrency } from "../workspace-copy";
import { approxYuan } from "../../shared/pricing-copy";
import {
  PLAN_CREDIT_DEFAULTS,
  PRO_MONTHLY_CREDITS,
  BUILTIN_IMAGE_CREDITS,
  BUILTIN_IMAGE_NAME,
} from "../../shared/credits";
import { pricingCopyFor } from "../../shared/i18n/copy";
import { startFreeLabel } from "../../shared/i18n/start-free";
import { PLUGIN_LIMITS } from "../../shared/plugin-access";
import { WECHAT_LINK_LIMITS } from "../../shared/wechat-links";
import type { Locale } from "../../shared/i18n";
import { localizedPublicHref } from "../locale";

const memberships = BILLING_OFFERS.filter((o) => o.kind !== "credits");
export type MembershipOffer = (typeof memberships)[number];
type PaidTier = MembershipOffer["kind"];
export type Interval = MembershipOffer["interval"];
const tiers = ["free", "plus", "pro"] as const;
type Tier = (typeof tiers)[number];

export function offersForInterval(interval: Interval) {
  return memberships.filter((offer) => offer.interval === interval);
}

export function pricingHref(locale: Locale, offer: MembershipOffer) {
  // Keep published Plus URLs and existing Pro checkout return links working.
  const target =
    offer.kind === "pro"
      ? `?offer=${offer.id}#plan-pro`
      : `?interval=${offer.interval}#plan-${offer.interval}`;
  return localizedPublicHref(locale, "/pricing") + target;
}

const features = [
  { label: "每日赠送 credits", free: PLAN_CREDIT_DEFAULTS.free, plus: PLAN_CREDIT_DEFAULTS.plus },
  {
    label: "微信连接",
    free: `${WECHAT_LINK_LIMITS.free} 个`,
    plus: `${WECHAT_LINK_LIMITS.plus} 个`,
  },
  { label: "插件配置", free: `${PLUGIN_LIMITS.free} 个`, plus: "不限" },
  { label: "图片与文件输入", free: false, plus: true },
  { label: "网页查看聊天记录", free: false, plus: true },
  { label: "小薇 AI 云端助手", free: false, plus: true, href: "/xiaowei" },
];

const plansCopyZh = {
  title: "免费版、Plus 与 Pro 对比",
  free: {
    name: "免费版",
    badge: "轻松体验",
    description: "用自己的 API Key 接入模型，体验微信里的日常问答。",
    unit: "永久免费",
    note: "无需购买会员，即可开始使用",
    workspace: "进入工作台",
    start: "免费开始",
  },
  plusBadge: "进阶功能",
  plusDescription: "自备 API Key，连接更多微信，解锁不限数量的插件和小薇 AI。",
  intervalLabel: "会员付费周期",
  month: "月付",
  year: "年付",
  proBadge: "免 API Key",
  proLead: "无需配置 AI 渠道，即开即用",
  proDescription: `内置 DeepSeek Flash 和${BUILTIN_IMAGE_NAME}。生图每张 ${BUILTIN_IMAGE_CREDITS} credits，含提示词。`,
  monthlyCredits: "每月赠送 credits",
  monthHighlight: "每月 credits",
  once: "一次",
  freeCredits: "一次性赠送 credits",
  freeHighlight: "总计 credits",
  current: "当前方案",
  daily: "天",
  monthly: "月",
  builtIn: "内置聊天和生图",
  offerName: (interval: Interval, kind: PaidTier = "plus") =>
    `${kind === "plus" ? "Plus" : "Pro"} ${interval === "month" ? "月付" : "年付"}`,
  unitYear: "/ 年",
  unitMonth: "/ 月",
  noteAnnual: (monthlyPrice: string, saving: string) =>
    `折合 ${monthlyPrice} / 月，比按月买省 ${saving}`,
  noteMonthly: "按月购买，按需续费",
  ctaBusy: "正在跳转支付…",
  ctaSubscribe: (name: string, price: string) => `开通 ${name} · ${price}`,
  ctaChoose: (name: string) => `选择 ${name}`,
  features,
  highlights: ["每天 credits", "微信连接", "插件配置"],
  supported: "支持",
  unsupported: "不支持",
  comparisonCaption: "权益对比 · 同一方案月付与年付权益相同",
  comparisonHeaders: ["功能与额度", "免费版", "Plus"],
  common:
    "Pro 内置聊天和生图只扣 credits，无需另付 API 费用。自备模型和小薇的 API 费用另付服务商。",
  fineprint: `会员均为单次购买，不自动续费。免费版一次性赠送 ${PLAN_CREDIT_DEFAULTS.free} credits，余额跨日保留。Plus 按天、Pro 按开通日每月发放赠额，到期不结转。`,
  checked: "价格核查于",
};

const tierLabels = {
  en: {
    intervalLabel: "Billing period",
    month: "Monthly",
    year: "Yearly",
    current: "Current plan",
    proBadge: "No API key",
    proLead: "Start instantly without provider setup.",
    proDescription: `Scan to use DeepSeek Flash and a top-tier image model. Each image costs ${BUILTIN_IMAGE_CREDITS} credits including the prompt.`,
    monthlyCredits: "Monthly credits",
    dailyCredits: "Daily credits",
    freeCredits: "One-time credits",
    freeHighlight: "Total credits",
    dayHighlight: "Daily credits",
    monthHighlight: "Monthly credits",
    once: "once",
    daily: "day",
    monthly: "mo",
    builtIn: "Built-in chat and images",
    common:
      "Pro chat and images use credits. Your own models and Xiaowei incur separate API charges.",
  },
  ja: {
    intervalLabel: "お支払い期間",
    month: "月払い",
    year: "年払い",
    current: "利用中",
    proBadge: "API キー不要",
    proLead: "接続先の設定なしですぐに利用できます。",
    proDescription: `DeepSeek Flash と最先端の画像生成モデルを内蔵。画像はプロンプト込みで 1 枚 ${BUILTIN_IMAGE_CREDITS} クレジットです。`,
    monthlyCredits: "毎月のクレジット",
    dailyCredits: "毎日のクレジット",
    freeCredits: "初回クレジット",
    freeHighlight: "初回のみ",
    dayHighlight: "毎日",
    monthHighlight: "毎月",
    once: "初回",
    daily: "日",
    monthly: "月",
    builtIn: "内蔵チャットと画像生成",
    common:
      "Pro の内蔵チャットと画像生成はクレジットで利用できます。自分のモデルと小薇の API 料金は別途です。",
  },
  ko: {
    intervalLabel: "결제 주기",
    month: "월간",
    year: "연간",
    current: "사용 중",
    proBadge: "키 불필요",
    proLead: "별도 설정 없이 QR 코드로 시작하세요.",
    proDescription: `DeepSeek Flash와 최고급 이미지 모델을 제공합니다. 이미지 한 장당 프롬프트 포함 ${BUILTIN_IMAGE_CREDITS}크레딧입니다.`,
    monthlyCredits: "매월 크레딧",
    dailyCredits: "매일 크레딧",
    freeCredits: "최초 1회 크레딧",
    freeHighlight: "최초 1회",
    dayHighlight: "매일",
    monthHighlight: "매월",
    once: "1회",
    daily: "일",
    monthly: "월",
    builtIn: "내장 채팅과 이미지 생성",
    common:
      "Pro 내장 채팅과 이미지 생성은 크레딧을 사용합니다. 직접 설정한 모델과 샤오웨이 API 요금은 별도입니다.",
  },
  es: {
    intervalLabel: "Periodo de pago",
    month: "Mensual",
    year: "Anual",
    current: "Plan actual",
    proBadge: "Sin clave API",
    proLead: "Escanea y empieza sin configurar un proveedor.",
    proDescription: `Incluye DeepSeek Flash y un modelo de imagen avanzado. Cada imagen cuesta ${BUILTIN_IMAGE_CREDITS} créditos con el texto incluido.`,
    monthlyCredits: "Créditos al mes",
    dailyCredits: "Créditos al día",
    freeCredits: "Créditos iniciales",
    freeHighlight: "Total",
    dayHighlight: "Al día",
    monthHighlight: "Al mes",
    once: "total",
    daily: "día",
    monthly: "mes",
    builtIn: "Chat e imágenes integrados",
    common:
      "El chat y las imágenes de Pro usan créditos. Tu proveedor cobra aparte por tus modelos y Xiaowei.",
  },
  pt: {
    intervalLabel: "Período de cobrança",
    month: "Mensal",
    year: "Anual",
    current: "Plano atual",
    proBadge: "Sem chave API",
    proLead: "Escaneie e comece sem configurar um provedor.",
    proDescription: `Inclui DeepSeek Flash e um modelo avançado de imagens. Cada imagem custa ${BUILTIN_IMAGE_CREDITS} créditos, incluindo o prompt.`,
    monthlyCredits: "Créditos por mês",
    dailyCredits: "Créditos por dia",
    freeCredits: "Créditos iniciais",
    freeHighlight: "Total",
    dayHighlight: "Por dia",
    monthHighlight: "Por mês",
    once: "total",
    daily: "dia",
    monthly: "mês",
    builtIn: "Chat e imagens integrados",
    common:
      "Chat e imagens do Pro usam créditos. Modelos próprios e Xiaowei têm custos de API separados.",
  },
};

export function plansCopy(locale: Locale) {
  if (locale === "zh-CN") return plansCopyZh;
  const copy = pricingCopyFor(locale)!.plans;
  const labels = tierLabels[locale];
  // Older translations show credits either first or last. Normalize the row order for comparison.
  const features = copy.features.filter(
    (row) => row.href || typeof row.free !== "string" || typeof row.plus !== "string",
  );
  const creditRow = {
    label: labels.dailyCredits,
    free: PLAN_CREDIT_DEFAULTS.free,
    plus: PLAN_CREDIT_DEFAULTS.plus,
  };
  return {
    ...copy,
    ...labels,
    free: { ...copy.free, start: startFreeLabel[locale] },
    plusBadge: copy.badgeFlexible,
    plusDescription: copy.descriptionMonthly,
    features: [
      creditRow,
      ...features.filter((row) => !row.href),
      ...features.filter((row) => row.href),
    ],
    highlights: [labels.dayHighlight, ...copy.highlights.slice(1)],
    offerName: (interval: Interval, kind: PaidTier = "plus") =>
      copy.offerName(interval).replace("Plus", kind === "pro" ? "Pro" : "Plus"),
  };
}

export function BillingInterval({
  interval,
  onChange,
  disabled,
  locale = "zh-CN",
}: {
  interval: Interval;
  onChange: (value: Interval) => void;
  disabled?: boolean;
  locale?: Locale;
}) {
  const copy = plansCopy(locale);
  return (
    <div className="billing-interval" role="group" aria-label={copy.intervalLabel}>
      {(["month", "year"] as const).map((value) => (
        <button
          type="button"
          key={value}
          disabled={disabled}
          aria-pressed={interval === value}
          onClick={() => onChange(value)}
        >
          {copy[value]}
        </button>
      ))}
    </div>
  );
}

type Value = string | number | boolean;
type Feature = { label: string; href?: string; free: Value; plus: Value; pro: Value };
function PlanValue({ value, locale }: { value: Value; locale: Locale }) {
  const copy = plansCopy(locale);
  return typeof value === "boolean" ? (
    <strong className={value ? "plan-supported" : "plan-unavailable"}>
      {value ? <Check size={16} aria-hidden="true" /> : <Minus size={16} aria-hidden="true" />}
      {value ? copy.supported : copy.unsupported}
    </strong>
  ) : (
    <strong>{value}</strong>
  );
}

type Props = {
  locale?: Locale;
  initialInterval?: Interval;
  requestedId?: string;
  disabled?: boolean;
  currentPlan?: Tier;
  catalog?: BillingOffer[];
  grants?: { free: number; plus: number };
  freeAction: ReactNode;
  paidAction: (offer: MembershipOffer, price: string) => ReactNode;
  children?: ReactNode;
};

export function MembershipPlans({
  locale = "zh-CN",
  initialInterval = "year",
  requestedId,
  currentPlan,
  disabled,
  catalog,
  grants = PLAN_CREDIT_DEFAULTS,
  freeAction,
  paidAction,
  children,
}: Props) {
  const [interval, setInterval] = useState<Interval>(initialInterval);
  const copy = plansCopy(locale);
  const paid = offersForInterval(interval);
  const annual = interval === "year";
  const amount = (offer: MembershipOffer) => {
    const price = catalog?.find((o) => o.id === offer.id)?.price;
    return price === undefined ? offer.amount : Math.round(price * 100);
  };
  const yuan = (cents: number) =>
    catalog ? workspaceCurrency(locale, cents / 100, "cny") : "¥" + String(cents / 100);
  const rows: Feature[] = copy.features.map((row, i) =>
    i === 0 ? { ...row, ...grants, pro: PRO_MONTHLY_CREDITS } : { ...row, pro: row.plus },
  );
  rows.push({ label: copy.builtIn, free: false, plus: false, pro: true });
  const labelFor = (row: Feature) =>
    row.href ? <Link to={localizedPublicHref(locale, row.href)}>{row.label}</Link> : row.label;
  const format = (value: Value) =>
    typeof value === "number" ? value.toLocaleString("en-US") : value;
  return (
    <div className="plans">
      <div className="plans-selection">
        <div className="plans-toolbar">
          <BillingInterval
            locale={locale}
            interval={interval}
            onChange={setInterval}
            disabled={disabled}
          />
        </div>
        <div className="plans-grid">
          {tiers.map((tier) => {
            const offer = paid.find((item) => item.kind === tier);
            const pro = tier === "pro";
            const name = pro ? "Pro" : tier === "plus" ? "Plus" : copy.free.name;
            const id = tier === "plus" ? `plan-${interval}` : `plan-${tier}`;
            const price = yuan(offer ? amount(offer) : FREE_PLAN_AMOUNT_CENTS);
            const description = pro
              ? copy.proDescription
              : offer
                ? copy.plusDescription
                : copy.free.description;
            const badge = pro ? copy.proBadge : offer ? copy.plusBadge : copy.free.badge;
            let note = copy.free.note;
            if (offer) {
              const month = memberships.find(
                (item) => item.kind === tier && item.interval === "month",
              )!;
              note = annual
                ? copy.noteAnnual(
                    approxYuan(amount(offer) / 12),
                    yuan(amount(month) * 12 - amount(offer)),
                  )
                : copy.noteMonthly;
            }
            return (
              <article
                id={id}
                key={tier}
                className={`plan plan-${tier}`}
                aria-labelledby={`plan-${tier}-title`}
                aria-current={currentPlan === tier || requestedId === id ? "true" : undefined}
              >
                {/* Both legacy Plus links must resolve before the yearly static HTML becomes interactive. */}
                <div
                  className="plan-top"
                  id={tier === "plus" ? (annual ? "plan-month" : "plan-year") : undefined}
                >
                  <h3 id={`plan-${tier}-title`}>{name}</h3>
                  <span className="plan-badge">{currentPlan === tier ? copy.current : badge}</span>
                </div>
                <p className="plan-description">
                  {pro && <strong>{copy.proLead}</strong>}
                  {description}
                </p>
                <div className="plan-cost">
                  <p className="plan-price">
                    <strong>{price}</strong>
                    <span className="plan-price-unit">
                      {offer ? (annual ? copy.unitYear : copy.unitMonth) : copy.free.unit}
                    </span>
                  </p>
                  <p className="plan-note">{note}</p>
                </div>
                <div className="plan-action">{offer ? paidAction(offer, price) : freeAction}</div>
                <dl className="plan-highlights">
                  {copy.highlights.map((label, i) => (
                    <div key={label}>
                      <dt>
                        {i === 0 && pro
                          ? copy.monthHighlight
                          : i === 0 && !offer
                            ? copy.freeHighlight
                            : label}
                      </dt>
                      <dd>{format(rows[i][tier])}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="plan-features">
                  {rows.map((row, i) => (
                    <li key={row.label} className={i === 0 ? "plan-credit-value" : undefined}>
                      <span>
                        {i === 0 && pro
                          ? copy.monthlyCredits
                          : i === 0 && !offer
                            ? copy.freeCredits
                            : labelFor(row)}
                      </span>
                      <PlanValue value={format(row[tier])} locale={locale} />
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
      <div
        className="plans-comparison"
        role="region"
        aria-labelledby="comparison-caption"
        tabIndex={0}
      >
        <table>
          <caption id="comparison-caption">{copy.comparisonCaption}</caption>
          <thead>
            <tr>
              {[...copy.comparisonHeaders, "Pro"].map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.label}>
                <th scope="row">{i === 0 ? "Credits" : labelFor(row)}</th>
                {tiers.map((tier) => (
                  <td key={tier}>
                    <PlanValue
                      value={
                        i === 0
                          ? `${format(row[tier])}/${tier === "pro" ? copy.monthly : tier === "free" ? copy.once : copy.daily}`
                          : row[tier]
                      }
                      locale={locale}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {children}
    </div>
  );
}
