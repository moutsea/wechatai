import { DASHBOARD_PATH, type TranslationPage } from "../index";

export default [
  {
    path: DASHBOARD_PATH,
    title: "ワークスペース | Wechatai",
    description: "AIモデル、エージェント、WeChat接続を管理できます。",
    updatedAt: "2026-11-23",
  },
  {
    path: `${DASHBOARD_PATH}/billing`,
    title: "メンバーシップとクレジット | Wechatai",
    description: "利用可能なクレジットとメンバーシップを確認できます。",
    updatedAt: "2026-12-10",
  },
  {
    path: `${DASHBOARD_PATH}/credits`,
    title: "クレジット明細 | Wechatai",
    description: "付与、使用、チャージによるクレジット残高の変動を確認できます。",
    updatedAt: "2026-12-10",
  },
] satisfies readonly TranslationPage[];
