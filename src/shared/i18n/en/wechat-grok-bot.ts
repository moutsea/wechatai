import { IMAGE_CREDITS } from "../../credits";
import { GROK_SETUP_MINUTES, GROK_WAITING_MESSAGE } from "../../grok-bot-defaults";
import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";
import { grokWaitingMessageEn } from "./copy/grok-prompts";

const content: SeoPage = {
  path: "/wechat-grok-bot",
  kind: "tutorial",
  title: "Connect Grok Bot to WeChat",
  description:
    "Send text tasks to your own Grok Bot from WeChat. Set up its webhook, learn the chat commands, check a missing reply, and see how text and returned images are billed.",
  eyebrow: "Grok Bot × WeChat",
  h1: "Connect your own Grok Bot to WeChat",
  lede: "Give your bot a task in a WeChat direct chat and receive its text and images in the same conversation.",
  answer:
    "Bind WeChat in Wechatai, add the Grok Bot plugin, and send its setup instructions to your own bot. The bot registers a webhook routine through the Wechatai connector. You keep your existing bot, model, and memory without entering a Grok API key in Wechatai or running a relay server.",
  primaryKeyword: "connect Grok Bot to WeChat",
  secondaryKeywords: [
    "Grok Bot WeChat setup",
    "Grok Bot webhook routine",
    "Grok Bot no reply in WeChat",
  ],
  highlights: ["Use your existing bot", "Send tasks by shortcut", "Receive images with replies"],
  ctaHref: "/app/wechat",
  ctaLabel: "Connect WeChat",
  secondaryCta: { label: "Open the plugin library", href: "/app/plugins" },
  sections: [
    {
      id: "connect",
      title: "Set up the connection in four steps",
      body: `1. **Copy the setup instructions.** Scan the QR code on the [WeChat connection page](/app/wechat), then send \`/wx help\` in the bound chat. Add Grok Bot in the [plugin library](/app/plugins), choose a shortcut, and generate and copy the instructions in its settings.
2. **Send them to your own bot.** Paste the whole message into your private conversation with Grok Bot. It contains the credential for this connection.
3. **Configure the connector and routine.** Have the bot configure a Remote HTTPS MCP connector named **微伴** and a routine named **微伴微信任务** triggered only by webhook. If either name already exists, have the bot update that entry.
4. **Register the webhook.** Within ${GROK_SETUP_MINUTES} minutes of generating the instructions, have the bot call \`wechatai_register_webhook\` through the connector with the routine’s POST URL and key. Replace \`<webhook POST URL>\` and \`<webhook key>\` with the values from that routine. Supply the key without a Bearer prefix. If the bot cannot read them, copy both from the routine on Grok Bot desktop and enter them in Wechatai. Once the bot has connected with the current credential, send a test task.`,
    },
    {
      id: "use",
      title: "Send a task and read the reply",
      body: `Replace “shortcut” with the name you chose. For example, if you chose grok, send \`@grok say hello\` in the bound WeChat conversation.

- \`@shortcut task\` sends one task to Grok Bot without making it the default plugin.
- \`/use shortcut\` switches the conversation to Grok Bot for subsequent text tasks.
- \`/wx status\` shows the current plugin or model.
- \`/exit\` leaves the plugin. If a text model is available in Wechatai, the chat switches to that model. If you only connected Grok Bot, no model is selected. Send \`/use grok\` to switch back to the bot or \`@grok task\` to send it a single task.

The default queue notice for a configuration created in English is “${grokWaitingMessageEn}” A configuration created in Chinese starts with “${GROK_WAITING_MESSAGE}” You can edit or disable this notice in plugin settings. After the bot claims and completes the task, its final text and any submitted images return to the original WeChat conversation. Handle any approvals in Grok Bot.`,
    },
    {
      id: "no-reply",
      title: "If a reply is missing, check whether the bot claimed the task",
      body: `| What you see | What to check first | What to do |
| --- | --- | --- |
| Setup is incomplete | Is the routine’s webhook saved in the plugin? | Send the setup instructions to the bot. If the connector already exists and registration expired, reopen registration. Send the task again once setup is complete. |
| The bot has not connected with the current credential | Has it called the 微伴 connector with this credential? | Ask the bot to connect and use one of the connector’s tools. Resend the message after that succeeds. The original message never reached the bot. |
| The library or chat says dispatch is unavailable | Is the plugin visible for this account, and is dispatch ready? | Availability depends on the account. If the plugin is visible but dispatch is unavailable, wait for service to resume before sending a new task. |
| Reconnecting | Does the notice say the task was never handed over, or was closed after a claim? | Resend an unclaimed task once reconnected. A claimed task may still be running without a reply back to this chat. Check the bot’s run history first. Neither closure incurs platform credits. |
| Credential revoked | Had the bot claimed the task before revocation? | An unclaimed task never reached the bot. Reconnect before trying again. For a task closed after a claim, check run history before resending. Neither closure incurs platform credits. |
| The receiving routine changed | Was the old routine woken before it could claim the task? | That unclaimed task was closed without a platform charge. Confirm the new routine is registered, then resend. |`,
    },
    {
      id: "billing",
      title: "How platform credits are counted",
      body: `A successful task settles once. Input includes the current user message and the history text actually supplied at claim time. Output includes the retained final reply. On the first claim, the smaller of the output caps configured at queue time and claim time becomes the task’s limit. Failed, cancelled, and timed-out tasks incur no platform credits.

Uploading an image alone incurs no image charge. When \`wechatai_finish\` successfully submits the completed result, each accepted image costs ${IMAGE_CREDITS} additional credits. Your model provider bills separately for model use inside the bot.`,
    },
  ],
  faq: [
    {
      question: "Do I need to configure a second model in Wechatai?",
      answer:
        "Your bot uses its existing model and memory. In Wechatai, bind WeChat and configure the plugin connection.",
    },
    {
      question: "Registration expired. Do I need a new connector?",
      answer:
        "If your bot already added 微伴, reopen registration in plugin settings and send it the new reminder. It can reuse the connector and credential.",
    },
    {
      question: "How do I call Grok Bot for just one message?",
      answer:
        "Send @shortcut followed by the task in the bound WeChat chat. This calls Grok Bot once without making it the default plugin. If there is no active chat, Wechatai opens one with an available text model. That model handles your next ordinary message. If no text model is available and no plugin is selected, your next ordinary message prompts you to choose a model or plugin. To keep chatting with the bot, send /use shortcut.",
    },
    {
      question: "Will replies arrive if I disable the queue notice?",
      answer:
        "Yes. The setting controls the notice sent when a task enters the queue. Completed replies and their images still return to the original chat.",
    },
    {
      question: "Should I resend a claimed task after revocation?",
      answer:
        "Check the bot’s run history first. Wechatai closed the original task, but the bot may already have acted on it. Reconnect and resend only if you want it executed again.",
    },
  ],
  related: [
    { label: "Ways to connect an agent to WeChat", href: "/wechat-agent" },
    { label: "Connect a Muse assistant to WeChat", href: "/wechat-muse" },
    { label: "Compare WeChat AI options", href: "/wechat-ai-options" },
    { label: "Grok Bot developer guide", href: "/developers/grok" },
  ],
  updatedAt: "2026-12-06",
};

export default [
  {
    path: content.path,
    title: content.title + " | Wechatai",
    description: content.description,
    updatedAt: content.updatedAt,
    content,
  },
] satisfies readonly TranslationPage[];
