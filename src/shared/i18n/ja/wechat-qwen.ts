import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-qwen",
  kind: "tutorial",
  title: "SiliconFlow 経由で Qwen を WeChat に接続する方法",
  description:
    "SiliconFlow のキーで Qwen を設定し、モデル ID を検証してから WeChat に連携する手順を紹介します。",
  eyebrow: "Qwen × WeChat",
  h1: "SiliconFlow 経由で Qwen を WeChat に接続する方法",
  lede: "SiliconFlow のキーで Qwen を設定し、モデル ID を検証してから WeChat に連携する手順を紹介します。",
  answer:
    "SiliconFlow チャネルで Qwen のテキストモデルを同期し、接続テストが通ったら WeChat ClawBot で QR コードを読み取ります。",
  primaryKeyword: "SiliconFlow 経由で Qwen を WeChat に接続する方法",
  secondaryKeywords: ["SiliconFlow の API キー", "Qwen のモデル ID", "接続テストと QR 連携"],
  highlights: ["SiliconFlow の API キー", "Qwen のモデル ID", "接続テストと QR 連携"],
  sections: [
    {
      id: "prerequisites",
      title: "WeChat、API キー、モデル ID の準備",
      body: "スマートフォンの WeChat で [ClawBot](/wechat-clawbot) を開けることを確認します。SiliconFlow の管理画面で API キーを発行し、そのアカウントで利用できる Qwen のモデル ID を省略せずに控えます。",
    },
    {
      id: "configure",
      title: "チャネルの設定から QR コードの読み取りまで",
      body: "1. [チャネルとモデル](/app/channels)でチャネルを追加し、SiliconFlow を選びます。OpenAI Chat Completions と API の接続先が自動で設定されます。\n2. キーを保存してモデルを取得します。使用する Qwen をテキストモデル一覧から選び、入出力の上限を確認して稲妻アイコンで接続をテストします。\n3. Wechatai の WeChat 接続画面で QR コードを発行します。WeChat の「設定」→「機能」→「プラグイン」から WeChat ClawBot を開いてスキャンし、会話で `/wx status` を送って接続先を確認します。",
    },
    {
      id: "model-id",
      title: "モデル ID と権限の確認",
      body: "一覧にない場合は再取得し、それでも見つからなければ管理画面の完全な ID を手動で追加します。大文字と小文字、バージョンも含めて照合してください。テストに失敗したら、キーの権限、残高、接続先を確認します。\n\nモデル自身の自己紹介ではバージョンを特定できません。保存した ID と `/wx status` の表示を確認してください。",
    },
    {
      id: "cost-and-switch",
      title: "料金の確認とモデルの切り替え",
      body: "SiliconFlow はモデルのトークン使用量を請求し、Wechatai は中継した入出力に応じてクレジットを差し引きます。接続テストにも費用がかかる場合があります。[料金試算](/pricing#estimate)には利用するモデルの単価を入力してください。\n\n`/wx channels` で番号を調べ、`/wx channel <n>` でチャネルを選びます。続いて `/wx models` と `/wx model <n>` でモデルを選びます。n は一覧の番号に置き換えてください。履歴は残りますが、前の会話の資料は切り替え先に再送してください。",
    },
  ],
  faq: [
    {
      question: "Alibaba Cloud Model Studio のキーも使えますか？",
      answer:
        "はい。Qwen のプリセットは北京のエンドポイントを使います。他のリージョンや専用の接続先ではカスタムチャネルを選び、提供元が指定する URL を入力します。",
    },
    {
      question: "WeChat に返信が来ないときは？",
      answer:
        "まず管理画面で接続テストを実行します。成功したら WeChat との連携状態と `/wx status` のチャネル・モデルを確認してください。",
    },
    {
      question: "Qwen に画像や PDF を送れますか？",
      answer:
        "添付には Plus が必要です。画像には視覚入力に対応したモデルを使います。文字を抽出できる PDF はテキストとして処理され、スキャンした PDF には事前に OCR が必要です。",
    },
  ],
  related: [
    { label: "ClawBot で使えるモデル", href: "/wechat-clawbot-models" },
    { label: "WeChat で Kimi を使う", href: "/wechat-kimi" },
    { label: "WeChat で GLM を使う", href: "/wechat-glm" },
    { label: "モデル提供元と接続方法", href: "/docs/model-providers" },
    { label: "チャネルとモデルの設定", href: "/docs/channels-models" },
    { label: "料金とクレジット", href: "/pricing" },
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
