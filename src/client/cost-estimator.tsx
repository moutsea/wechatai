import { useState } from "react";
import { Link } from "react-router-dom";
import { estimateTextCost } from "../shared/cost-estimate";
import { DAILY_CREDIT_DEFAULTS } from "../shared/credits";
import { pricingCopyFor } from "../shared/i18n/copy";
import { useDocumentInputs } from "./document-handoff";
import { localizedHref, useLocale } from "./locale";
import "./cost-estimator.css";

const estimateInputIds = [
  "estimate-input-tokens",
  "estimate-output-tokens",
  "estimate-rounds",
  "estimate-input-price",
  "estimate-output-price",
];

const estimatorCopyZh = {
  eyebrow: "自备 API 的两笔费用",
  title: "先估算自己的文字用量",
  intro:
    "示例按一天内分批整理粘贴的长文本估算。可以修改每轮文本量和每天轮数，看免费版的日赠额度是否够用。试算在浏览器内完成，无需登录。",
  fields: [
    "每轮输入 tokens（含历史上下文）",
    "每轮输出 tokens",
    "每天请求轮数",
    "服务商输入价（元 / 百万 tokens）",
    "服务商输出价（元 / 百万 tokens）",
  ],
  placeholder: "选填，人民币单价",
  creditsUnit: "credits",
  platformLabel: "微伴中转用量 / 天",
  platformHint: (free: number, plus: number, remaining: number) => {
    const allowance = `免费版每天赠送 ${free} credits`;
    const plusHint = `Plus 每天赠送 ${plus} credits。`;
    if (remaining < 0) return `${allowance}，这组用量还差 ${-remaining} credits。${plusHint}`;
    if (remaining === 0) return `${allowance}，这组用量恰好用完当天赠额。${plusHint}`;
    return `${allowance}，这组用量可由当天赠额覆盖，还剩 ${remaining} credits。${plusHint}`;
  },
  providerLabel: "服务商模型费用 / 天",
  providerValue: (amount: string) => `约 ¥${amount}`,
  providerEmpty: "填写单价后显示",
  providerHint: "模型 API 费用另付服务商；小薇的内部多次调用也可能产生 API 费用。",
  invalid: "请填写有效的非负数字，tokens 和轮数须为整数。",
  note: "估算公式：（输入 + 输出 × 8）÷ 5000，每轮向上取整至 0.001 credit。输入须包含每轮实际发送的历史上下文。未覆盖缓存差价、搜索、工具额外调用、附件、生图、税费或汇率；不是报价，也不保证固定聊天次数。",
  noteLink: "查看完整计费规则",
};

function parseProviderPrice(value: string): number {
  if (value === "") return 0;
  if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(value)) return NaN;
  return Number(value.replace(",", "."));
}

export function CostEstimator() {
  const inputs = useDocumentInputs();
  const { locale } = useLocale();
  const copy = pricingCopyFor(locale)?.estimator ?? estimatorCopyZh;
  const numberLocale =
    locale === "pt" ? "pt-BR"
    : locale === "es" ? "es-ES"
    : locale === "en" ? "en-US"
    : locale === "ja" ? "ja-JP"
    : locale === "ko" ? "ko-KR"
    : "zh-CN";
  const [values, setValues] = useState(() => {
    const example =
      locale === "zh-CN" || locale === "en"
        ? ["25000", "5000", "40", "", ""]
        : ["1000", "1000", "10", "", ""];
    return example.map((value, index) => inputs?.get(estimateInputIds[index]) ?? value);
  });
  const spanishPrices = locale === "es";
  const parsePrice = spanishPrices ? parseProviderPrice : Number;
  const [input, output, rounds, inputPrice, outputPrice] = values;
  const estimate =
    input !== "" && output !== "" && rounds !== ""
      ? estimateTextCost(
          Number(input),
          Number(output),
          Number(rounds),
          parsePrice(inputPrice),
          parsePrice(outputPrice),
        )
      : null;
  const priced = inputPrice !== "" && outputPrice !== "";
  return (
    <section className="cost-estimator" id="estimate" aria-labelledby="cost-estimator-title">
      <header>
        <p className="eyebrow">{copy.eyebrow}</p>
        <h2 id="cost-estimator-title">{copy.title}</h2>
        <p>{copy.intro}</p>
      </header>
      <div className="cost-fields">
        {copy.fields.map((label, index) => {
          const decimalText = spanishPrices && index >= 3;
          return (
            <label key={label}>
              {label}
              <input
                id={estimateInputIds[index]}
                type={decimalText ? "text" : "number"}
                min={decimalText ? undefined : 0}
                step={decimalText ? undefined : index < 3 ? 1 : "any"}
                inputMode={decimalText ? "decimal" : undefined}
                value={values[index]}
                placeholder={index > 2 ? copy.placeholder : undefined}
                onChange={(e) =>
                  setValues((old) => old.map((v, i) => (i === index ? e.target.value : v)))
                }
              />
            </label>
          );
        })}
      </div>
      <div className="cost-results" aria-live="polite">
        {estimate ? (
          <>
            <div>
              <span>{copy.platformLabel}</span>
              <strong>
                {estimate.credits.toLocaleString(numberLocale, { maximumFractionDigits: 3 })}{" "}
                {copy.creditsUnit}
              </strong>
              <p>
                {copy.platformHint(
                  DAILY_CREDIT_DEFAULTS.free,
                  DAILY_CREDIT_DEFAULTS.plus,
                  Number((DAILY_CREDIT_DEFAULTS.free - estimate.credits).toFixed(3)),
                )}
              </p>
            </div>
            <div>
              <span>{copy.providerLabel}</span>
              <strong>
                {priced
                  ? copy.providerValue(
                      estimate.modelYuan.toLocaleString(numberLocale, { maximumFractionDigits: 4 }),
                    )
                  : copy.providerEmpty}
              </strong>
              <p>{copy.providerHint}</p>
            </div>
          </>
        ) : (
          <p>{copy.invalid}</p>
        )}
      </div>
      <p className="cost-estimator-note">
        {copy.note}
        <Link to={localizedHref(locale, "/docs/credits")}>{copy.noteLink}</Link>
      </p>
    </section>
  );
}
