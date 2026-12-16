import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-clawbot",
  kind: "tutorial",
  title: "WeChat ClawBot Entry Missing or QR Scan Failing? Troubleshooting",
  description:
    "Check whether phone WeChat has the ClawBot entry, what to do when it is missing, and how to fix QR scan failures. Covers scanning inside the plugin, showing the QR code on another device, and generating a new code after expiry. Wechatai cannot enable the entry or bypass the plugin.",
  eyebrow: "ClawBot entry and scan troubleshooting",
  h1: "WeChat ClawBot entry missing or QR scan failing: how to troubleshoot",
  lede: "First confirm whether phone WeChat has the ClawBot plugin entry, then bind by scanning inside that plugin. Use the order below when the entry is missing, the code cannot be scanned, or the QR code expires. Wechatai cannot enable the entry for you and has no binding route that bypasses the plugin.",
  answer:
    "Check Me → Settings → Features → Plugins → WeChat ClawBot on phone WeChat. If the entry is missing, update WeChat, fully quit and reopen it; if it is still missing, the feature has not been enabled for that account, and Wechatai cannot enable it or bypass the plugin. To bind, generate a QR code under WeChat connection in Wechatai, then scan and confirm it inside WeChat ClawBot using Scan or Connect a new OpenClaw. When browsing Wechatai on a phone, display the QR code on a computer or another device. If you have scanned the code and confirmation is pending, complete it on your phone in WeChat. If the QR code expires or cannot be scanned, select the original link under WeChat connection and generate a new QR code.",
  primaryKeyword: "WeChat ClawBot entry missing",
  secondaryKeywords: [
    "WeChat ClawBot entry",
    "WeChat ClawBot QR scan failing",
    "WeChat ClawBot QR code expired",
    "where is WeChat ClawBot plugin",
    "how to scan WeChat ClawBot",
  ],
  highlights: [
    "Check the plugin entry on phone WeChat first",
    "A missing entry can only be enabled by WeChat",
    "Scanning must happen inside the ClawBot plugin",
  ],
  steps: [
    {
      title: "Check the entry on phone WeChat",
      text: "Open WeChat → Me → Settings, then look under Features → Plugins → WeChat ClawBot. If the entry is missing, follow the missing-entry steps below first.",
    },
    {
      title: "Generate the connection QR code",
      text: "Sign in to Wechatai, choose an existing link or create one under WeChat connection, and click Get QR code. If you are browsing on a phone, open the same link on a computer or another device to display the QR code.",
    },
    {
      title: "Scan and confirm inside the plugin",
      text: "In phone WeChat, open Plugins → WeChat ClawBot and use Scan, or open Details → Connect a new OpenClaw. Scan the QR code and confirm on the phone. If WeChat shows a number, enter it on the Wechatai page and submit.",
    },
    {
      title: "Check the scan status",
      text: "If you have scanned the code and confirmation is pending, finish confirming in WeChat on your phone first. If you need to scan again, select the original link under WeChat connection. If the QR code is still valid but will not scan, click “Generate new QR code”. If the page says the QR code has expired, click “Get QR code”. Scan the new code. Old QR codes and screenshots cannot be reused. Continue with the scan-failure checks below if it still fails.",
    },
  ],
  sections: [
    {
      id: "entry",
      title: "Does phone WeChat have the ClawBot entry?",
      body: `On phone WeChat, open **Me → Settings → Features → Plugins → WeChat ClawBot**. If you can see this item, your WeChat version and account have the plugin entry, and you can continue to scan and bind.

The entry is rolled out by WeChat in batches at the account level: on the same WeChat version, some accounts have it and others do not. If you cannot see it, the issue is not your Wechatai or model configuration, and an ordinary Scan does not replace plugin binding.`,
    },
    {
      id: "missing",
      title: "What to do when the entry is missing",
      body: `Check these in order:

1. **Update WeChat**: check for updates under Me → Settings → About WeChat, install the latest version, then fully quit and reopen WeChat.
2. **Check the path**: look under Plugins in the Features group in Settings, then find WeChat ClawBot; it is not under Discover or the ordinary Scan entry.
3. **Account rollout**: if the entry is still missing, WeChat has not enabled this plugin feature for that account. The entry is controlled by WeChat; **Wechatai cannot enable it for you and has no binding method that bypasses the plugin entry**. An ordinary Scan cannot replace the binding flow inside the plugin.`,
    },
    {
      id: "scan",
      title: "Scan to bind inside the ClawBot plugin",
      body: `1. Sign in to Wechatai and open [WeChat connection](/app/wechat). Select an existing link, or click Create link first if you have none.
2. Click Get QR code. **If you are browsing Wechatai on your phone**, sign in to the same Wechatai account on a computer or another device, open the same WeChat link to display the QR code, then scan it with phone WeChat; do not display and scan on the same screen.
3. On phone WeChat, go to Me → Settings → Features → Plugins → WeChat ClawBot, then use Scan or Details → Connect a new OpenClaw. Scan the Wechatai QR code and confirm on the phone. Do not use the ordinary Scan entry on WeChat's home screen.
4. If phone WeChat shows a number, enter it in the input box on the Wechatai page and submit. Wait until Wechatai shows Connected, then send \`/wx help\` in the matching one-to-one WeChat ClawBot chat to verify that messages flow both ways. Scanning itself does not require a configured model or API key.`,
    },
    {
      id: "scan-fail",
      title: "What to do when scanning fails or the QR code expires",
      body: `| What you see | What to do |
| --- | --- |
| The page says the QR code has expired | Under [WeChat connection](/app/wechat), select the original link, click Get QR code to generate a new code, then scan again inside the WeChat ClawBot plugin. Old QR codes and screenshots cannot be reused, and you do not need to create a new link. |
| The QR code is still valid but will not scan | Make sure the full QR code is visible and the screen is bright enough, then adjust the distance and retry. When displaying the code on another device, avoid glare or cropping. If it still fails, click “Generate new QR code” on the original link. |
| The page stays at “Scanned, confirm on your phone” | Complete the confirmation on phone WeChat; the page does not show Connected until confirmation is finished. |
| The ordinary Scan or camera scan does not open binding | Close the ordinary scanner and use Scan or Details → Connect a new OpenClaw inside Plugins → WeChat ClawBot. Wechatai can bind only through the plugin entry. |
| You switched WeChat accounts or authorization expired | Use the WeChat account you plan to use every day. If authorization has expired or the connection has expired, select the original link under [WeChat connection](/app/wechat) and generate a new QR code to scan again. |
| The entry is still missing or scanning keeps failing | Check the version and entry location in [Does phone WeChat have the ClawBot entry?](#entry). When the entry has not been enabled, Wechatai cannot enable it or bypass the plugin. |`,
    },
    {
      id: "no-reply",
      title: "Bound but getting no reply?",
      body: `This page covers entry and scan issues only. If messages still get no reply after scanning and binding, treat it as a reply or connection-state problem and do not rescan first. See [FAQ: it connects, but why do I get no reply?](/docs/faq#no-reply) and [connection troubleshooting](/docs/wechat-connection#reconnect).`,
    },
  ],
  faq: [
    {
      question: "Phone WeChat has no ClawBot entry. Can Wechatai enable it?",
      answer:
        "No. WeChat rolls the entry out to accounts in batches. Wechatai cannot enable it for an account and has no binding method that bypasses the plugin entry. Update phone WeChat, fully quit and reopen it, then check Me → Settings → Features → Plugins → WeChat ClawBot; if it is still missing, wait for WeChat to enable it for the account.",
    },
    {
      question: "Can I bind with WeChat's ordinary Scan?",
      answer:
        "No. You must scan the Wechatai QR code inside WeChat → Me → Settings → Features → Plugins → WeChat ClawBot using Scan or Connect a new OpenClaw. An ordinary Scan or camera scanner cannot replace binding inside the plugin.",
    },
    {
      question: "How do I display and scan the QR code when browsing Wechatai on my phone?",
      answer:
        "Sign in to the same Wechatai account on a computer or another device, open the same WeChat link, and click Get QR code to display it. Then scan it with phone WeChat inside the ClawBot plugin. If phone WeChat shows a number, enter that number on the Wechatai page and submit.",
    },
    {
      question: "The QR code expired or will not scan. Do I need a new link?",
      answer:
        "No. If you have scanned the code and confirmation is pending, finish confirming in WeChat on your phone first. If you need to scan again, select the original link under WeChat connection. If the QR code is still valid but will not scan, click “Generate new QR code”. If the page says the QR code has expired, click “Get QR code”. Scan the new code. Old QR codes and screenshots cannot be reused.",
    },
    {
      question: "Do I need a model or API key before scanning?",
      answer:
        "No. Scanning only connects Wechatai to your WeChat ClawBot. After binding, send /wx help in the matching direct chat to verify the connection. For ordinary chat, configure a model channel and API key later as needed.",
    },
  ],
  related: [
    { label: "WeChat AI: bring your own model into WeChat", href: "/wechat-ai" },
    { label: "Connecting WeChat (docs)", href: "/docs/wechat-connection" },
    { label: "Troubleshooting FAQ", href: "/docs/faq" },
    { label: "Connect a Muse hosted assistant to WeChat", href: "/wechat-muse" },
    { label: "Which models ClawBot supports", href: "/wechat-clawbot-models" },
  ],
  updatedAt: "2026-12-16",
};

export default [
  {
    path: "/wechat-clawbot",
    title: "WeChat ClawBot Entry Missing or QR Scan Failing: Troubleshooting | Wechatai",
    description: content.description,
    updatedAt: "2026-12-16",
    content,
  },
] satisfies readonly TranslationPage[];
