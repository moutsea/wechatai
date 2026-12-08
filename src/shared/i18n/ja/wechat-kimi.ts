import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-kimi",
  kind: "tutorial",
  title: "KimiSeek で Kimi を WeChat に接続する方法",
  description:
    "KimiSeek のアカウント連携でチャネルを取り込み、利用できる Kimi をテストして WeChat に接続します。",
  eyebrow: "Kimi × WeChat",
  h1: "KimiSeek で Kimi を WeChat に接続する方法",
  lede: "KimiSeek のアカウント連携でチャネルを取り込み、利用できる Kimi をテストして WeChat に接続します。",
  answer:
    "KimiSeek に連携すると Wechatai がチャネルを取り込み、モデル一覧の同期を試みます。API キーを手入力せずに設定できます。",
  primaryKeyword: "KimiSeek で Kimi を WeChat に接続する方法",
  secondaryKeywords: ["KimiSeek から取り込み", "モデルの接続テスト", "ClawBot で連携"],
  highlights: ["KimiSeek から取り込み", "モデルの接続テスト", "ClawBot で連携"],
  sections: [
    {
      id: "kimi-and-kimiseek",
      title: "Kimi と KimiSeek の役割",
      body: "Kimi は Moonshot AI のモデル群です。KimiSeek はアカウントを連携してチャネルを取り込むための入口で、取り込み後は他のチャネルと同様にモデルを確認、変更できます。",
    },
    {
      id: "import-steps",
      title: "取り込みと連携の手順",
      body: "1. [チャネルとモデル](/app/channels)でチャネルを追加し、提供元の横にある KimiSeek のワンクリック取り込みを選びます。開いたページでアカウントを連携します。\n2. 管理画面に戻り、同期された Kimi のテキストモデルを選び、稲妻アイコンで接続をテストします。\n3. Wechatai の WeChat 接続画面で QR コードを発行します。WeChat の「設定」→「機能」→「プラグイン」から WeChat ClawBot を開いてスキャンし、会話で `/wx status` を送って接続先を確認します。",
    },
    {
      id: "models-and-cost",
      title: "利用可能なモデルと料金",
      body: "アカウント連携だけではモデルを呼び出さず、クレジットも消費しません。テストや会話をすると、KimiSeek はモデル利用料、Wechatai は中継クレジットをそれぞれ計上します。",
    },
    {
      id: "diagnose",
      title: "取り込み後に返信がない場合",
      body: "モデル一覧が空なら再取得し、KimiSeek 側の利用権限と ID を確認してください。必要なら ID を手動登録して接続をテストします。`/wx channels` で番号を調べ、`/wx channel <n>` でチャネルを選びます。続いて `/wx models` と `/wx model <n>` でモデルを選びます。n は一覧の番号に置き換えてください。履歴は残りますが、前の会話の資料は切り替え先に再送してください。",
    },
  ],
  faq: [
    {
      question: "Moonshot AI のキーをすでに持っています。使えますか？",
      answer:
        "はい。Kimi（Moonshot AI）のプリセットでキーを保存し、モデルを取得してテストします。この場合は Moonshot AI がモデル料金を請求します。",
    },
    {
      question: "取り込んでも ClawBot が表示されないのはなぜですか？",
      answer:
        "取り込みはモデル側の設定です。WeChat の設定にプラグインの入口があるか確認してください。",
    },
  ],
  related: [
    { label: "WeChat ClawBot の利用条件", href: "/wechat-clawbot" },
    { label: "ClawBot で使えるモデル", href: "/wechat-clawbot-models" },
    { label: "WeChat で Qwen を使う", href: "/wechat-qwen" },
    { label: "WeChat で GLM を使う", href: "/wechat-glm" },
    { label: "自分の API キーを使う", href: "/bring-your-own-api-key" },
    { label: "モデル提供元と接続方法", href: "/docs/model-providers" },
    { label: "チャネルとモデルの設定", href: "/docs/channels-models" },
  ],
  updatedAt: "2026-12-07",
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
