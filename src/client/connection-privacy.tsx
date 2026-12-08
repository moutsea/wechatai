import { localizedHref, useLocale } from "./locale";
import { copy as sourceCopy } from "../shared/i18n/zh-CN/copy/connection-privacy-page";
import { copy as koCopy } from "../shared/i18n/ko/copy/connection-privacy-page";
import { workspaceCopy as ptCopy } from "../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../shared/i18n/es/copy/workspace";
import { workspaceCopy as enCopy } from "../shared/i18n/en/copy/workspace";
import { workspaceCopy as jaCopy } from "../shared/i18n/ja/copy/workspace";
import { Link } from "react-router-dom";
import { KeyRound } from "lucide-react";
export function ConnectionPrivacy({ wechat = false }: { wechat?: boolean }) {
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

  return (
    <p className="form-note connection-privacy">
      <KeyRound size={15} aria-hidden="true" />
      {wechat
        ? pageCopy[
            "扫码授权此链接收发与你的 ClawBot 单聊消息；内容会经过微伴及你选择的服务。可在「微信连接」断开链接，聊天记录需另行删除。"
          ]
        : pageCopy[
            "Key 加密保存在微伴服务端，调用时会解密并发给你配置的服务地址；对话与必要上下文也会交给该服务。这不是端到端加密。可删除渠道，并在服务商后台撤销 Key。"
          ]}
      <Link to={localizedHref(locale, "/privacy")}>{pageCopy["隐私与删除范围"]}</Link>
    </p>
  );
}
