import type { SeoPage } from "../../seo-pages";
import { hasRegisteredTranslation, type TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-grok",
  kind: "tutorial",
  title: "Use Grok in WeChat with your own xAI API key",
  description:
    "Add an xAI channel in Wechatai, sync a Grok text model, test the connection, and get a reply in WeChat. Learn how xAI billing and Wechatai credits work and where to connect an existing Grok Bot.",
  eyebrow: "Grok × WeChat",
  h1: "Chat with Grok in WeChat using your own xAI API key",
  lede: "Ordinary chat uses the Grok text model you select in Wechatai. To keep using an existing Grok Bot’s tools and memory, connect that bot through the plugin library.",
  answer:
    "Yes. A user has confirmed that ordinary Grok text chat works in a linked WeChat conversation on their phone. You need an xAI API key with access to a text model. Add a Grok (xAI) channel in Wechatai, test the model, then send /wx status in WeChat to check the active channel and model before asking your first question.",
  primaryKeyword: "use Grok in WeChat",
  secondaryKeywords: ["Grok WeChat setup", "connect xAI API to WeChat", "Grok text chat in WeChat"],
  highlights: [
    "Bring your own xAI API key",
    "Check the active model on your phone",
    "xAI bills model usage separately",
  ],
  sections: [
    {
      id: "setup",
      title: "From adding a channel to receiving your first reply",
      body: `1. Open [Channels & models](/app/channels), click **Add channel**, and select **Grok (xAI)**. The preset fills in the Responses protocol and the base URL \`https://api.x.ai/v1\`. Enter your xAI API key in the channel form and save.
2. Check the **text models** imported when you saved the channel. Click **Fetch available models** to sync again. Choose a text model that your key can call.
3. Click the lightning icon **Test connection** on that model’s row and wait for a successful result. If the request fails, check the model ID, key permissions, and xAI API balance against the error.
4. Open [WeChat connection](/app/wechat) and check that the link is connected. For a new link, follow the QR binding instructions. In the linked WeChat conversation, send \`/wx status\` to check the active channel and model. If it shows a different model or plugin, use the switching commands in the FAQ below. Then ask “What causes the phases of the Moon? Answer in one sentence.” Look for the reply in the same conversation on your phone.`,
    },
    {
      id: "billing",
      title: "What do xAI and Wechatai each charge for?",
      body: "Fetching the model list and sending `/wx status` are free of Wechatai credit charges. **Test connection** makes a model request. A successful connection test and ordinary chat replies consume platform credits, and xAI bills API usage to your own account. Send `/wx balance` to check platform credits and use the xAI console to check model usage. See [Wechatai pricing](/pricing).",
    },
  ],
  faq: [
    {
      question: "I already have a Grok Bot. Which setup should I use?",
      answer:
        "To use that bot’s tools and memory, add a Grok Bot configuration in the Wechatai plugin library and send the setup instructions to your bot. For ordinary text chat with an xAI model, enter your own API key in Channels & models.",
    },
    {
      question: "Can I test text chat with a Grok Imagine image model from the list?",
      answer:
        "Choose a model from the text models list. Grok Imagine image models appear under image generation. If you see only image models, check which text models your key can access in xAI and sync the list again.",
    },
    {
      question: "The connection test passed. Why is WeChat still using my previous model?",
      answer:
        "In the linked conversation, send /wx channels to see channel numbers and /wx channel NUMBER to select xAI. Use /wx models and /wx model NUMBER to choose the text model, then confirm it with /wx status before sending your question. You can keep the existing WeChat link.",
    },
  ],
  get related() {
    return [
      {
        label: "Connect an existing Grok Bot to WeChat",
        href: hasRegisteredTranslation("en", "/wechat-grok-bot")
          ? "/wechat-grok-bot"
          : "/app/plugins",
      },
      { label: "Which models does WeChat ClawBot support?", href: "/wechat-clawbot-models" },
    ];
  },
  updatedAt: "2026-12-07",
};

export default [
  {
    path: content.path,
    title: `${content.title} | Wechatai`,
    description: content.description,
    updatedAt: content.updatedAt,
    content,
  },
] satisfies readonly TranslationPage[];
