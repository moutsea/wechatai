import { useLocale } from "./locale";
import { copy as sourceCopy } from "../shared/i18n/zh-CN/copy/model-endpoint-preview-page";
import { copy as koCopy } from "../shared/i18n/ko/copy/model-endpoint-preview-page";
import { workspaceCopy as ptCopy } from "../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../shared/i18n/es/copy/workspace";
import { workspaceCopy as enCopy } from "../shared/i18n/en/copy/workspace";
import { workspaceCopy as jaCopy } from "../shared/i18n/ja/copy/workspace";
import { modelEndpoint } from "../shared/model-endpoint";
import type { Protocol } from "../shared/types";

export function ModelEndpointPreview({
  baseUrl,
  protocol,
}: {
  baseUrl: string;
  protocol: Protocol;
}) {
  const { locale } = useLocale();
  const pageCopy =
    locale === "ko"
      ? koCopy
      : locale === "pt"
        ? ptCopy
        : locale === "es"
          ? esCopy
          : locale === "ja"
            ? jaCopy
            : locale === "en" ? enCopy : sourceCopy;

  let endpoint = "";
  try {
    const url = new URL(baseUrl.trim());
    // Do not repeat credentials or query-string secrets in the preview. The
    // server remains responsible for public-host/DNS and environment validation.
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    )
      endpoint = modelEndpoint(url.toString(), protocol);
  } catch {
    // Incomplete URLs are normal while typing.
  }
  return (
    <div
      className="model-endpoint-preview"
      id="channel-endpoint-preview"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="model-endpoint-preview-title">{pageCopy["实际请求地址"]}</span>
      {endpoint ? (
        <div className="model-endpoint-preview-url">
          <span>POST</span>
          <code>{endpoint}</code>
        </div>
      ) : (
        <small>
          {baseUrl.trim()
            ? pageCopy["请输入有效的 HTTP(S) 服务地址，不要包含密钥、查询参数或 # 片段。"]
            : pageCopy["填写 Base URL 后显示。"]}
        </small>
      )}
    </div>
  );
}
