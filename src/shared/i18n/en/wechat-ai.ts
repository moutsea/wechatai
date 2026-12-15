import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const OWN_API_COST_NOTE =
  "When you use your own model, search, or image API, you pay the provider separately; this is not included in Wechatai membership or credits.";

const CLOUD_AGENT_COST_NOTE =
  "Xiaowei is available to Plus members once the operator enables it. It uses the text model you configured in Wechatai, and model API fees are paid to the provider separately. The platform charges credits for the task input and final reply text, and each returned image costs 5 credits; non-image files are not charged extra. Execution count is separately limited.";

const content: SeoPage = {
  path: "/wechat-ai",
  kind: "product",
  title: "WeChat AI: Connect Your Own LLM to WeChat Chat",
  description:
    "WeChat AI means using an LLM directly in WeChat. Bring your own API key to Wechatai. When enabled by the operator, the Plus cloud assistant Xiaowei uses your own model, consumes credits, and limits task runs.",
  eyebrow: "WeChat AI",
  h1: "WeChat AI: bring your own model into WeChat chat",
  lede: "No app switching, and no copying questions into a web page. Connect a model with your own API key; when you need background tasks, check on the Plugins page whether the Plus cloud assistant Xiaowei is available. It follows the WeChat profile's normal model by default and can also be set separately.",
  answer: `WeChat AI means calling a large language model directly inside WeChat for Q&A, writing, translation, image generation, and task handling. Wechatai supports bring-your-own API keys and also offers the cloud assistant Xiaowei. ${OWN_API_COST_NOTE}${CLOUD_AGENT_COST_NOTE}`,
  primaryKeyword: "WeChat AI",
  secondaryKeywords: [
    "WeChat AI assistant",
    "connect AI to WeChat",
    "use ChatGPT in WeChat",
    "WeChat AI bot",
    "call an LLM from WeChat",
  ],
  highlights: [
    "Bring your own API key, with transparent costs",
    "Switch between multiple models in one WeChat",
    "Six built-in everyday plugins",
  ],
  steps: [
    {
      title: "Set up your own API: register and add a channel",
      text: "Choose a provider and enter its API key, confirm that a text model was imported or add one manually, then click Test connection on the model row. Use the Custom entry for third-party endpoints.",
    },
    {
      title: "Scan the QR code to connect WeChat",
      text: "After the channel and text model are configured, generate a QR code. In WeChat, open Settings, go to the Features group, then Plugins → WeChat ClawBot → Scan to bind.",
    },
    {
      title: "Send a message",
      text: "Ask a question in the chat. Use /wx models to list model numbers, /wx model <number> to switch, and /wx status to check the current state.",
    },
  ],
  sections: [
    {
      id: "what",
      title: "“WeChat AI” usually means three different things",
      body: `Search results for “WeChat AI” often mix three things. Separate them first so you know which one you need:

- **AI built into WeChat**: lightweight features such as chat-history search and input suggestions. WeChat decides the model and quota, and you cannot replace it with your own.
- **AI inside an official account or mini program**: you ask inside that account or mini program, cannot leave that window, and cannot carry the context elsewhere.
- **A model connected to WeChat chat**: the AI becomes a WeChat contact you use like a friend. You can switch models, keep context, and attach plugins. Wechatai does the third.

The main difference between the third option and an AIGC tool is the entry point. A tool asks you to open a web page, sign in, and paste the question. Once connected to WeChat, WeChat itself is the entry point: forwarding text, taking a photo, or sending a voice message can all become input.`,
    },
    {
      id: "how-it-works",
      title: "How Wechatai connects a model to WeChat",
      body: `Wechatai is not a model vendor and does not resell tokens. When you use your own API, it does three things:

1. **Holds your key**: choose a provider and enter the API key when adding a channel, then import or add a model. Presets fill in the endpoint and protocol; third-party endpoints can be configured through Custom. Wechatai forwards requests according to the channel protocol.
2. **Receives WeChat messages**: the WeChat ClawBot plugin turns messages into model requests and sends replies back to the chat window.
3. **Adds what only WeChat needs**: session management, commands, plugins, reminder pushes, and credit metering.

With this path, model quality depends on the model you choose. Your API provider charges model usage; Wechatai charges credits for text by weighted token, AI images cost 5 credits each with prompt text billed separately, and the two bills are settled separately.

${CLOUD_AGENT_COST_NOTE}First configure a usable text model and API key under Channels & models, then enable Xiaowei where it is available. Without a separately assigned model, it follows the normal model selected for that WeChat profile and keeps using the last normal model after entering the plugin; assign a fixed model in the plugin when needed. For setup and usage, see the [Xiaowei guide](/docs/cloud-agent).`,
    },
    {
      id: "what-you-can-do",
      title: "What you can do after connecting WeChat",
      body: `Beyond ordinary Q&A, Wechatai includes several high-frequency scenarios that you can switch between with commands in WeChat:

| Plugin | What it does | Who it suits |
| --- | --- | --- |
| DS Chat | The model searches or reads the web on demand, using your own search API | People who need current information |
| AI images | Generates images with your own image model | People making assets or illustrations |
| Roleplay | Character cards, personas, and story memory | Writing and casual chat |
| Personal assistant | Notes, expenses, to-dos, and scheduled reminders | Everyday management |
| OpenClaw / Hermes | Connects your own agent to WeChat | Automation and task runs |
| Notifications | Pushes HTTP webhooks into WeChat | Orders, alerts, and task results |

DS Chat can also answer directly; entering the plugin does not mean every reply has been verified online.

First send \`/wx plugins\` to see configured aliases, then send \`/use <alias>\` to enter or switch plugins (for example, \`/use ds\`). These are shortcut aliases, not the plugin display names. Send \`/exit\` to return to normal chat, and \`/wx status\` to check the current state. Each plugin has its own page in the [usage docs](/docs). Notifications receive pushes over HTTP and do not require entering chat mode.`,
    },
    {
      id: "models",
      title: "Which models can you connect",
      body: `Any provider that offers one of the three protocols above can be connected. Common choices include:

- **DeepSeek**: low cost and strong Chinese, a mainstay for everyday Q&A and writing. See [Using DeepSeek in WeChat](/docs/deepseek-in-wechat) for setup.
- **Claude**: steadier long-document understanding and code reading, useful for long files.
- **GPT series**: the broadest ecosystem, with mature plugin and tool-calling support.
- **Self-hosted or relay services**: anything compatible with the protocols above, including your own gateway.

One WeChat link can hold several models. Use \`/wx models\` to see model numbers in the current channel, then \`/wx model <number>\` to switch. Across channels, send \`/wx channels\` first, then \`/wx channel <number>\`. Switching does not require rebinding, but you enter the target model's own session. You can also bind multiple WeChat links at once (Plus supports 10) to keep work and personal accounts separate.`,
    },
    {
      id: "cost",
      title: "How costs work: no subscription required",
      body: `With your own API, costs split into two parts:

- **Wechatai credits**: text costs 1 credit per 5,000 weighted tokens, with output counted at 8× weight; AI images cost 5 credits each, with prompt text billed separately. Ordinary text chat requires no subscription: the free plan includes 500 credits total, and when they run out you can buy credit packs as needed without Plus; purchased credits stay valid. Plus includes 1,000 credits per day for heavier use.
- **Model API fees**: charged by your API provider under its own price list. Wechatai does not handle or mark up these fees.

${CLOUD_AGENT_COST_NOTE}

Notification pushes do not consume credits. Attachments (images and files) require Plus. For current prices and quotas, see [Pricing](/pricing) and [Membership and credits](/docs/credits).`,
    },
    {
      id: "fit",
      title: "Choose by use: when it fits, and when it does not",
      body: `Match your actual need first:

- **Only occasional questions or quick lookups**: use the AI capabilities already available in your WeChat account first; they usually need no model API key.
- **Use a specific model in one-to-one chat**: confirm that WeChat has the entry under Settings → Features → Plugins → WeChat ClawBot, then prepare the provider's API key. Wechatai connects compatible models with the key you configure.
- **Already use an agent such as OpenClaw or Hermes**: connect the compatible agent to a ClawBot one-to-one chat and keep its model and configuration; a self-hosted agent still needs its device and process online.
- **Need automatic group replies**: Wechatai handles only one-to-one ClawBot messages and does not support groups; choose a solution that explicitly supports group replies.
- **Need scheduled reminders or timed pushes**: the personal assistant handles reminders, and the notifications plugin receives webhook pushes; proactive messages are limited by the 24-hour reply window after recent interaction.

**It fits Wechatai if**: you already use a model API and want it available in WeChat; you do not want many apps on your phone; you want small tools (notes, reminders, image generation) behind one entry point; or you want to call your own agent remotely from WeChat.

**Check first**: when you need background execution, check the cloud availability status on the Plugins page. Cloud tasks follow the WeChat profile's normal model by default and can also be set separately. Cloud tasks require Plus, still consume credits, and are limited in execution count; they are not an unlimited free model. Teams that need enterprise compliance audits and data isolation should use a formal enterprise procurement process; this site is a personal-use tool.

Wechatai is an MIT-licensed open-source project with public code, and you can also self-host it.`,
    },
    {
      id: "options",
      title: "Four access approaches and how to choose",
      body: `There are roughly four ways to use AI in WeChat. The differences come down to who provides the model, how fees are calculated, and who sees the data:

| Approach | Who provides the model | How fees work | Best for |
| --- | --- | --- | --- |
| Built-in WeChat AI | WeChat | Free quota and pricing follow the corresponding WeChat feature documentation | Occasional questions without configuration |
| Commercial platform | Models listed by the platform | Platform credits or plans bundling model and service | People who do not want to handle API keys and will pay for convenience |
| Self-hosted open source | You configure it, and can change the code | Runtime and maintenance cost; cloud API model fees are separate | Deep customization with operations capacity |
| BYOK relay (Wechatai) | The provider you configure | Wechatai credits plus model API fees, billed separately | Choosing your own model and seeing every charge |

Check four things together: **whether the model can be replaced, whether fees are separate, who sees the data, and whether the access channel and account rules are acceptable**. Open source or hosted alone does not tell you the risk.

Wechatai is the fourth approach and uses the official WeChat ClawBot plugin channel. It supports OpenAI Chat Completions, OpenAI Responses, and Anthropic Messages. Protocol compatibility does not mean every model, tool, or attachment works; verify the specific model with your key, account, and upstream endpoint. The data flow and privacy boundary are in the next section; pair-by-pair differences are in [WeChat AI comparisons](/compare), and account risk is in [can using AI in WeChat get my account banned](/wechat-ai-ban-risk). If you have not chosen an access route yet, see [how to build a WeChat bot: choose the route first](/wechat-bot).`,
    },
    {
      id: "image",
      title: "Image understanding and generation: conditions, ratios, billing",
      body: `**Image understanding** requires Plus and a model that supports vision input. Images and files are stored only about 15 minutes for the model to read and do not remain in attachment storage afterwards.

**AI images** generates images from text, and the setup order matters:

1. Add an image service channel and model whose upstream supports \`/v1/images/generations\` under Channels & models.
2. Open the plugins page, enable AI images, bind that image model, and set a shortcut such as \`draw\`.
3. In WeChat, send \`@draw an orange cat sitting on a windowsill 3:4\` for a single call, or \`/use draw\` to enter image mode; \`/exit\` returns to ordinary chat. Put \`16:9\`, \`9:16\`, or \`3:4\` in the prompt to choose a ratio; without one, the model's default applies.

Each call generates one image. Image-to-image is not supported, and you cannot keep editing the previous image. Billing is **5 credits per image plus prompt text by weighted tokens**; the image model's own fees are paid separately to your provider. Originals are kept for 30 days: Plus can view them in web conversation history, while Free users should save them in WeChat. Image generation and the other plugins work only in one-to-one chats with WeChat ClawBot, not in groups. Setup details are in the [AI image documentation](/docs/image-generation).`,
    },
    {
      id: "companion",
      title: "Companion scenarios and character setup",
      body: `A “WeChat AI companion” is not a separate product; it is a way of using one: put a model in the chat box you open every day, keep the same conversation and model, and continue where you left off. It is **not a social product**: there is no stranger community, matching, or feed, and it does not read your contacts, friend list, or anyone else's chat history.

Everyday scenarios map to built-in plugins:

- **Writing, learning, casual chat**: ordinary model chat is enough.
- **Notes, expenses, to-dos, scheduled reminders**: use the personal assistant; reminders fire on Beijing time, and the push itself does not call the model or consume credits.
- **Server alerts, orders, or script results on schedule**: use the notifications webhook; no chat mode is needed.
- **Long conversations with a fixed persona**: use roleplay. Start from a built-in character or import a character card; each character can bind a different model, and the persona, opening line, and world book are stored in the plugin configuration.

The personal assistant and roleplay are invoked by shortcut: \`/use shortcut\` enters, \`/exit\` returns to the ordinary model, and \`@shortcut content\` calls once. Character details are in the [roleplay documentation](/docs/roleplay) and [WeChat character card import](/wechat-character-card).`,
    },
    {
      id: "privacy",
      title: "Data flow and privacy boundaries",
      body: `Wechatai is a third-party service, **officially unaffiliated with WeChat, Tencent, or any model provider**, and is not endorsed by them.

- **API keys**: after submission, keys are encrypted at rest on the server (AES-GCM, with the key derived from the deployment's \`ENCRYPTION_KEY\` and bound to the purpose). Public interfaces such as the channel list return only whether the key is configured (\`hasKey: true/false\`), never the secret, and pages always show a mask. This is not end-to-end encryption; the server can obtain plaintext while forwarding, so create a dedicated key with a spending limit.
- **Model calls**: requests with your own model go from this site's server to the provider you entered. Xiaowei tasks are sent to the operator's AGT service and the model provider you choose; the selected model's channel configuration and key are synced to AGT encrypted for execution.
- **Deletion boundary**: deleting a channel or plugin only removes the credentials stored for that configuration in Wechatai; it does not delete copies already sent to AGT or another external service. To invalidate a key, revoke it with its issuer. Platform chat, conversation summaries, and cloud task bodies can be cleared, while assistant records must be deleted separately; clearing a chat does not clear assistant records. Platform deletion does not delete WeChat-side records, model provider logs, or AGT execution history and memory.

The full data scope and deletion entries are in the [privacy policy](/privacy); common questions about fees and affiliation are answered below.`,
    },
  ],
  faq: [
    {
      question: "Is WeChat AI an official WeChat feature?",
      answer:
        "No. Official WeChat AI refers to built-in features such as chat-history search and input suggestions. Wechatai is a third-party service that connects your own model to WeChat chat through the WeChat ClawBot plugin. It does not interfere with the official features.",
    },
    {
      question: "Do I need my own API key to use AI in WeChat?",
      answer: `Ordinary model chat requires an API key from a model provider, entered into Wechatai's channel settings. ${CLOUD_AGENT_COST_NOTE}See the Xiaowei guide for the full setup.`,
    },
    {
      question: "How many models can one WeChat profile use at once?",
      answer:
        "One WeChat link can contain multiple channels and models. Use /wx models to see numbers, then /wx model <number> to switch. Across channels, use /wx channels and /wx channel <number> first. The free plan can bind 1 WeChat link; Plus can bind 10.",
    },
    {
      question: "Does chat context carry over after switching models?",
      answer:
        "Old sessions and chat history are kept, but switching takes you to the target model's most recent active session, or creates one. The current context is not automatically handed over. If you were in a plugin, you also leave plugin mode. To start a blank session with the target model, send /wx new; to reset the current session context, send /wx reset.",
    },
    {
      question: "Is the free quota enough for everyday use?",
      answer:
        "The free plan includes 500 credits total, with the number of turns depending on input and output. Output counts at 8× weight, so long generations consume faster. If it is not enough, buy credit packs as needed or upgrade to Plus.",
    },
    {
      question: "Can I still use the AI when my phone is not nearby?",
      answer:
        "Yes. Model calls run on the server. Only agents connected to your own device (such as OpenClaw or Hermes) depend on that device being online. Ordinary Q&A, image generation, and assistant plugins do not depend on your phone's connection.",
    },
    {
      question: "What if I cannot find the WeChat ClawBot entry?",
      answer:
        "Wechatai cannot enable ClawBot for a WeChat account and has no binding method that bypasses the plugin entry. Check that WeChat is current under Me → Settings → About WeChat, then confirm Plugins → WeChat ClawBot under the Features group in Settings; if the entry is still missing, wait for the account rollout. After binding, send /wx help in the chat to verify the connection.",
    },
    {
      question: "Can I use it without a subscription?",
      answer:
        "Ordinary text chat requires no subscription. The free plan includes 500 credits total; when they run out, you can buy credit packs as needed without Plus, and purchased credits stay valid. Consider Plus only when you need more daily credits, multiple WeChat links, attachments, or the cloud assistant. Model API fees are always paid separately to your provider.",
    },
    {
      question: "How do I generate images in WeChat?",
      answer:
        "Add an image model whose upstream supports /v1/images/generations, then bind it in the AI images plugin and set a shortcut. Send @shortcut plus a description for a single image, or /use shortcut to enter image mode. Each image costs 5 credits plus prompt text, and image-to-image is not supported. Image understanding also requires Plus and a vision-capable model.",
    },
    {
      question: "How are API keys and chat records handled?",
      answer:
        "API keys are encrypted at rest on the server; public interfaces return only whether a key is configured, and pages show a mask. This is not end-to-end encryption, so create a dedicated key with a spending limit. Platform chat and cloud task bodies can be cleared, while assistant records must be deleted separately; platform deletion does not delete WeChat-side records, model provider logs, or AGT history and memory.",
    },
  ],
  related: [
    { label: "Using DeepSeek in WeChat", href: "/wechat-deepseek" },
    { label: "Using GPT in WeChat", href: "/wechat-gpt" },
    { label: "Connect a hosted Muse assistant to WeChat", href: "/wechat-muse" },
    { label: "Connect an agent to WeChat", href: "/wechat-agent" },
    { label: "Connect your own Grok Bot to WeChat", href: "/wechat-grok-bot" },
    { label: "How the WeChat ClawBot plugin works", href: "/wechat-clawbot" },
    { label: "Can using AI in WeChat get my account banned?", href: "/wechat-ai-ban-risk" },
    { label: "WeChat AI with your own API key", href: "/bring-your-own-api-key" },
    { label: "WeChat AI comparisons", href: "/compare" },
    { label: "Image understanding and generation", href: "/docs/image-generation" },
    { label: "Roleplay and personas", href: "/docs/roleplay" },
    { label: "Privacy policy", href: "/privacy" },
    { label: "Pricing and free quota", href: "/pricing" },
    { label: "Getting started", href: "/docs/getting-started" },
    { label: "WeChat command reference", href: "/docs/commands" },
  ],
  updatedAt: "2026-12-15",
};

export default [
  {
    path: "/wechat-ai",
    title: "WeChat AI: Connect Your Own LLM to WeChat | Wechatai",
    description: content.description,
    updatedAt: "2026-12-15",
    content,
  },
] satisfies readonly TranslationPage[];
