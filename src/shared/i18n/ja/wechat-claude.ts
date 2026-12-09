import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-claude",
  kind: "tutorial",
  title: "Anthropic の API で Claude を WeChat に接続する方法",
  description:
    "Anthropic Messages の設定、WeChat との連携、長文を扱うときの制限と利用料を確認します。",
  eyebrow: "Claude × WeChat",
  h1: "Anthropic の API で Claude を WeChat に接続する方法",
  lede: "Anthropic Messages の設定、WeChat との連携、長文を扱うときの制限と利用料を確認します。",
  answer:
    "Claude との通常の会話には、自分の API キーと WeChat ClawBot を使います。モデルはサーバー側で動くため、パソコンを起動しておく必要はありません。",
  primaryKeyword: "Anthropic の API で Claude を WeChat に接続する方法",
  secondaryKeywords: ["Anthropic API で接続", "長文の分割と要約", "モデル料金と中継料金"],
  highlights: ["Anthropic API で接続", "長文の分割と要約", "モデル料金と中継料金"],
  sections: [
    {
      id: "two-roads",
      title: "API 接続と Claude Code の使い分け",
      body: "会話や要約には直接 API を使えます。端末のファイル操作やコマンド実行には、起動中の端末で権限を与えた Claude Code などのエージェントとブリッジが必要です。",
    },
    {
      id: "why-claude",
      title: "用途に合わせてモデルを選ぶ",
      body: "使用する ID のコンテキスト長、出力上限、画像入力への対応、キーの権限と単価を確認します。Claude のモデルごとに条件が異なります。",
    },
    {
      id: "config",
      title: "チャネルを設定してテストする",
      body: "1. Anthropic Console でキーを発行し、残高を確認します。\n2. [チャネルとモデル](/app/channels)で Claude (Anthropic) を選び、Anthropic Messages の設定でキーを保存します。モデルを取得し、見つからなければ完全な ID を手動で追加します。\n3. 入出力の上限を設定し、稲妻アイコンで接続をテストします。Wechatai の WeChat 接続画面で QR コードを発行します。WeChat の「設定」→「機能」→「プラグイン」から WeChat ClawBot を開いてスキャンし、会話で `/wx status` を送って接続先を確認します。",
    },
    {
      id: "long-context",
      title: "長い資料を送るとき",
      body: "資料ごとに `/wx new` で会話を始め、章単位で送り、要約の形式を指定します。[ファイル添付](/docs/attachments)には Plus が必要です。画像には視覚入力対応モデルを選び、スキャンした PDF には事前に OCR をかけてください。",
    },
    {
      id: "cost",
      title: "費用の見積もり",
      body: "Anthropic の API 料金と Wechatai の中継クレジットを別々に確認します。クレジットの計算では出力トークンの重みは入力の 8 倍です。[料金試算](/pricing#estimate)で実際の単価と利用量を入力できます。",
    },
  ],
  faq: [
    {
      question: "Claude のサブスクリプションで API を利用できますか？",
      answer:
        "チャットのサブスクリプションとは別に Anthropic Console のキーと API 利用残高が必要です。",
    },
    {
      question: "モデルを切り替えるには？",
      answer:
        "`/wx channels` で番号を調べ、`/wx channel <n>` でチャネルを選びます。続いて `/wx models` と `/wx model <n>` でモデルを選びます。n は一覧の番号に置き換えてください。履歴は残りますが、前の会話の資料は切り替え先に再送してください。",
    },
    {
      question: "外部の中継事業者を使う場合は？",
      answer:
        "事業者とキーの保管方法、メッセージの転送先を確認し、提供元が指定するプロトコルと Base URL を設定してください。",
    },
  ],
  related: [
    { label: "ClawBot で使えるモデル", href: "/wechat-clawbot-models" },
    { label: "WeChat で DeepSeek を使う", href: "/wechat-deepseek" },
    { label: "WeChat で GPT を使う", href: "/wechat-gpt" },
    { label: "自分の API キーを使う", href: "/bring-your-own-api-key" },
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
