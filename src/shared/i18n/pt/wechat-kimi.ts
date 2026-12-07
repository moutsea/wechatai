import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-kimi",
  kind: "tutorial",
  title: "Como conectar o Kimi ao WeChat pelo KimiSeek",
  description:
    "Importe um canal KimiSeek, confira os modelos de texto disponíveis e escaneie o QR para conversar com o Kimi no WeChat.",
  eyebrow: "Kimi × WeChat",
  h1: "Como conectar o Kimi ao WeChat pelo KimiSeek",
  lede: "Importe um canal KimiSeek, confira os modelos de texto disponíveis e escaneie o QR para conversar com o Kimi no WeChat.",
  answer:
    "Ao vincular a conta do KimiSeek, o Wechatai importa o canal e tenta sincronizar os modelos. Você pode testar o Kimi sem digitar uma chave manualmente.",
  primaryKeyword: "Como conectar o Kimi ao WeChat pelo KimiSeek",
  secondaryKeywords: ["Importação pelo KimiSeek", "Teste de conexão", "Vínculo pelo ClawBot"],
  highlights: ["Importação pelo KimiSeek", "Teste de conexão", "Vínculo pelo ClawBot"],
  sections: [
    {
      id: "kimi-and-kimiseek",
      title: "O papel do Kimi e do KimiSeek",
      body: "Kimi é a família de modelos da Moonshot AI. O KimiSeek permite vincular a conta e importar o canal. Após a importação, o canal aparece no painel para consulta, teste e troca de modelo.",
    },
    {
      id: "import-steps",
      title: "Importar a conta e testar o modelo",
      body: "1. Abra [Canais e modelos](/app/channels), adicione um canal e escolha a importação em um clique do KimiSeek. Conclua o vínculo na página aberta.\n2. Volte ao painel, selecione o modelo de texto e clique no raio para testar a conexão.\n3. Gere o QR em Conectar WeChat. No WeChat, abra Configurações → Recursos → Plugins → WeChat ClawBot e escaneie o código. Envie `/wx status` para conferir o canal e o modelo ativos.",
    },
    {
      id: "models-and-cost",
      title: "Disponibilidade e cobrança",
      body: "Vincular a conta não chama o modelo nem consome créditos. Ao testar ou conversar, consulte a cobrança da API no KimiSeek e os créditos de encaminhamento no Wechatai.",
    },
    {
      id: "diagnose",
      title: "Resolver problemas após a importação",
      body: "Se a lista estiver vazia, busque os modelos novamente. Verifique a permissão da conta, copie o ID da documentação do KimiSeek e adicione o modelo manualmente se necessário. Liste os canais com `/wx channels`, escolha com `/wx channel <n>`, liste os modelos com `/wx models` e selecione com `/wx model <n>`. Substitua n pelo número da lista. O histórico é preservado, mas o contexto não acompanha a troca.",
    },
  ],
  faq: [
    {
      question: "Já tenho uma chave da Moonshot AI. Posso usá-la?",
      answer:
        "Sim. Escolha o canal Kimi (Moonshot AI), salve a chave e teste o modelo. Nesse caso, a Moonshot AI cobra diretamente pelo uso.",
    },
    {
      question: "O KimiSeek ativa o ClawBot?",
      answer:
        "A importação configura o canal do modelo. Para concluir o vínculo, o plugin precisa estar disponível no WeChat.",
    },
  ],
  related: [
    { label: "Requisitos de acesso ao WeChat ClawBot", href: "/wechat-clawbot" },
    { label: "Modelos disponíveis no ClawBot", href: "/wechat-clawbot-models" },
    { label: "Qwen no WeChat", href: "/wechat-qwen" },
    { label: "GLM no WeChat", href: "/wechat-glm" },
    { label: "Usar sua própria chave de API", href: "/bring-your-own-api-key" },
    { label: "Provedores de modelos e formas de conexão", href: "/docs/model-providers" },
    { label: "Canais e modelos", href: "/docs/channels-models" },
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
