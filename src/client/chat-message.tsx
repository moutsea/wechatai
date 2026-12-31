import { useLocale } from "./locale";
import { copy as sourceCopy } from "../shared/i18n/zh-CN/copy/chat-message-page";
import { copy as koCopy } from "../shared/i18n/ko/copy/chat-message-page";
import { workspaceCopy as ptCopy } from "../shared/i18n/pt/copy/workspace";
import { workspaceCopy as esCopy } from "../shared/i18n/es/copy/workspace";
import { workspaceCopy as jaCopy } from "../shared/i18n/ja/copy/workspace";
import { workspaceCopy as enCopy } from "../shared/i18n/en/copy/workspace";
import { ChevronDown, MessageCircle, RotateCcw } from "lucide-react";
import { BUILTIN_IMAGE_NAME } from "../shared/credits";
import type { ChatMessage } from "../shared/types";
import { formatCopy } from "../shared/i18n/dashboard";
import { workspaceLabel, workspaceReceiptCredits } from "./workspace-copy";
import { ChatMarkdown, CopyMessage } from "./chat-markdown";

export function ModelAvatar({ src }: { src?: string }) {
  return (
    <span className="message-avatar assistant" aria-hidden="true">
      {src ? (
        <img src={src} alt="" width={36} height={36} loading="lazy" decoding="async" />
      ) : (
        <MessageCircle size={18} strokeWidth={1.7} />
      )}
    </span>
  );
}

export function ChatMessageBubble({
  message,
  modelName,
  avatar,
}: {
  message: ChatMessage;
  modelName?: string;
  avatar?: string;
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

  if (message.role === "system") {
    let text = message.content;
    if (locale === "ja" || locale === "en") {
      const native = /^(.+) 原生命令 \/(new|reset) 已返回；微伴历史记录保留。$/.exec(text);
      text = native
        ? formatCopy(workspaceLabel(locale, "{agent} 原生命令 /{command} 已返回；微伴历史记录保留。"), {
            agent: native[1],
            command: native[2],
          })
        : workspaceLabel(locale, text);
    }
    return (
      <div className="context-divider">
        <RotateCcw size={13} />
        {text}
      </div>
    );
  }
  const isUser = message.role === "user";
  const generatedImage =
    locale === "ja" && !isUser && (message.generatedImage || message.model === BUILTIN_IMAGE_NAME)
      ? /^!\[AI 生成图片\]\((\/api\/assets\/[0-9a-f-]{36})\)$/.exec(message.content)
      : null;
  const imageSource = generatedImage
    ? message.model === BUILTIN_IMAGE_NAME ? jaCopy[BUILTIN_IMAGE_NAME] : message.model
    : undefined;
  const displayContent = generatedImage
    ? `![${jaCopy["AI 生成图片"]}](${generatedImage[1]})`
    : message.content;
  return (
    <article
      className={`chat-message ${message.role}`}
      aria-label={isUser ? pageCopy["我的消息"] : pageCopy["模型回复"]}
    >
      {isUser ? (
        <span className="message-avatar user" aria-hidden="true">
          {pageCopy["我"]}
        </span>
      ) : (
        <ModelAvatar src={avatar} />
      )}
      <div className="message-body">
        <div className="message-label">
          <span title={isUser ? undefined : (imageSource ?? message.model)}>
            {isUser ? pageCopy["我"] : imageSource || modelName || message.model || "AI"}
          </span>
          <time
            dateTime={new Date(message.createdAt).toISOString()}
            title={new Date(message.createdAt).toLocaleString(locale === "ko" ? "ko-KR" : locale === "pt" ? "pt-BR" : locale === "es" ? "es-ES" : locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "zh-CN")}
          >
            {new Date(message.createdAt).toLocaleTimeString(locale === "ko" ? "ko-KR" : locale === "pt" ? "pt-BR" : locale === "es" ? "es-ES" : locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "zh-CN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </time>
        </div>
        <div className="message-content">
          {isUser ? (
            message.content
          ) : (
            <ChatMarkdown content={displayContent} id={`${message.sessionId}-${message.id}`} />
          )}
        </div>
        {!isUser && (
          <div className="message-tools">
            <CopyMessage text={message.content} />
            <details className="message-usage">
              <summary>
                {workspaceReceiptCredits(locale, message.cost)} credits
                <ChevronDown size={12} />
              </summary>
              <span>
                {message.inputTokens.toLocaleString()}
                {pageCopy[" 输入 ·"]} {message.outputTokens.toLocaleString()}
                {pageCopy[" 输出"]}
                {message.estimated && pageCopy["（估算）"]}
              </span>
            </details>
          </div>
        )}
      </div>
    </article>
  );
}
