import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-glm",
  kind: "tutorial",
  title: "SiliconFlow で GLM を設定して WeChat で使う方法",
  description: "Zhipu の GLM を WeChat につなぎ、利用できるモデル、接続状態、料金を確認します。",
  eyebrow: "GLM × WeChat",
  h1: "SiliconFlow で GLM を設定して WeChat で使う方法",
  lede: "Zhipu の GLM を WeChat につなぎ、利用できるモデル、接続状態、料金を確認します。",
  answer:
    "GLM が回答を生成し、SiliconFlow がモデルへのアクセスを提供します。Wechatai はそのチャネルと WeChat ClawBot の間でメッセージを中継します。",
  primaryKeyword: "SiliconFlow で GLM を設定して WeChat で使う方法",
  secondaryKeywords: ["SiliconFlow の API キー", "GLM のモデル ID", "接続テストと QR 連携"],
  highlights: ["SiliconFlow の API キー", "GLM のモデル ID", "接続テストと QR 連携"],
  sections: [
    {
      id: "two-layers",
      title: "GLM を利用できるアカウントの準備",
      body: "スマートフォンの WeChat で [ClawBot](/wechat-clawbot) を開けることを確認します。SiliconFlow の管理画面で API キーを発行し、そのアカウントで利用できる GLM のモデル ID を省略せずに控えます。",
    },
    {
      id: "setup",
      title: "チャネルの設定から QR コードの読み取りまで",
      body: "1. [チャネルとモデル](/app/channels)でチャネルを追加し、SiliconFlow を選びます。OpenAI Chat Completions と API の接続先が自動で設定されます。\n2. キーを保存してモデルを取得します。使用する GLM をテキストモデル一覧から選び、入出力の上限を確認して稲妻アイコンで接続をテストします。\n3. Wechatai の WeChat 接続画面で QR コードを発行します。WeChat の「設定」→「機能」→「プラグイン」から WeChat ClawBot を開いてスキャンし、会話で `/wx status` を送って接続先を確認します。",
    },
    {
      id: "model-check",
      title: "モデル ID と権限の確認",
      body: "一覧にない場合は再取得し、それでも見つからなければ管理画面の完全な ID を手動で追加します。大文字と小文字、バージョンも含めて照合してください。テストに失敗したら、キーの権限、残高、接続先を確認します。\n\nGLM はバージョンによってコンテキスト長、視覚入力、ツール対応が異なります。回答が途中で切れる場合は入出力の上限を調整し、資料を分割してください。",
    },
    {
      id: "cost-diagnose",
      title: "料金の確認とモデルの切り替え",
      body: "SiliconFlow はモデルのトークン使用量を請求し、Wechatai は中継した入出力に応じてクレジットを差し引きます。接続テストにも費用がかかる場合があります。[料金試算](/pricing#estimate)には利用するモデルの単価を入力してください。\n\n`/wx channels` で番号を調べ、`/wx channel <n>` でチャネルを選びます。続いて `/wx models` と `/wx model <n>` でモデルを選びます。n は一覧の番号に置き換えてください。履歴は残りますが、前の会話の資料は切り替え先に再送してください。",
    },
  ],
  faq: [
    {
      question: "Zhipu のキーで直接接続できますか？",
      answer:
        "はい。Zhipu GLM のプリセットを選び、キーと Zhipu が指定するモデル ID を設定します。WeChat との連携手順は同じで、モデル料金は Zhipu 側で精算されます。",
    },
    {
      question: "WeChat に返信が来ないときは？",
      answer:
        "まず管理画面で接続テストを実行します。成功したら WeChat との連携状態と `/wx status` のチャネル・モデルを確認してください。",
    },
    {
      question: "GLM に画像や PDF を送れますか？",
      answer:
        "添付には Plus が必要です。画像には視覚入力に対応したモデルを使います。文字を抽出できる PDF はテキストとして処理され、スキャンした PDF には事前に OCR が必要です。",
    },
  ],
  related: [
    { label: "ClawBot で使えるモデル", href: "/wechat-clawbot-models" },
    { label: "WeChat で Qwen を使う", href: "/wechat-qwen" },
    { label: "WeChat で Kimi を使う", href: "/wechat-kimi" },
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
