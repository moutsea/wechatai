import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-claude",
  kind: "tutorial",
  title: "Como usar o Claude no WeChat pela API da Anthropic",
  description:
    "Configure o canal Anthropic Messages, vincule o WeChat e use o Claude para conversar ou resumir documentos. Veja como conferir limites e custos.",
  eyebrow: "Claude × WeChat",
  h1: "Como usar o Claude no WeChat pela API da Anthropic",
  lede: "Configure o canal Anthropic Messages, vincule o WeChat e use o Claude para conversar ou resumir documentos. Veja como conferir limites e custos.",
  answer:
    "Para conversar com o Claude, use sua própria chave de API e vincule o WeChat pelo ClawBot. A conversa pela API funciona com o computador desligado.",
  primaryKeyword: "Como usar o Claude no WeChat pela API da Anthropic",
  secondaryKeywords: ["API da Anthropic", "Análise de documentos", "Cobrança por uso"],
  highlights: ["API da Anthropic", "Análise de documentos", "Cobrança por uso"],
  sections: [
    {
      id: "two-roads",
      title: "Quando usar a API ou o Claude Code",
      body: "A API recebe o texto e os anexos enviados no chat. Para executar comandos ou editar arquivos no computador, é preciso um agente como o Claude Code com as devidas permissões em um dispositivo online.",
    },
    {
      id: "why-claude",
      title: "Escolher a versão do Claude",
      body: "Confira a janela de contexto, o limite de saída, o suporte a imagens, as permissões e o preço do ID escolhido. As variantes da família Claude diferem nesses pontos.",
    },
    {
      id: "config",
      title: "Configurar e testar o canal",
      body: "1. Gere uma chave no console da Anthropic e confira o saldo.\n2. Em [Canais e modelos](/app/channels), selecione Claude (Anthropic), com o protocolo Anthropic Messages. Salve a chave e sincronize os modelos. Se faltar algum, adicione o ID completo.\n3. Ajuste os limites de entrada e saída e teste a conexão no ícone de raio. Gere o QR em Conectar WeChat. No WeChat, abra Configurações → Recursos → Plugins → WeChat ClawBot e escaneie o código. Envie `/wx status` para conferir o canal e o modelo ativos.",
    },
    {
      id: "long-context",
      title: "Ler documentos longos",
      body: "Comece uma sessão com `/wx new` para cada documento. Envie capítulos separados e indique o formato desejado. [Anexos](/docs/attachments) exigem Plus, imagens exigem visão e PDFs digitalizados precisam de OCR.",
    },
    {
      id: "cost",
      title: "Conferir as duas cobranças",
      body: "A Anthropic cobra pelo consumo da API. O Wechatai contabiliza o encaminhamento em créditos, com peso oito vezes maior para tokens de saída. Use a [estimativa de custos](/pricing#estimate) com seus preços e volumes reais.",
    },
  ],
  faq: [
    {
      question: "Minha assinatura do Claude inclui créditos de API?",
      answer:
        "Não. A assinatura do chat e o uso da API têm cobranças separadas. A chave e o saldo da API ficam no console da Anthropic.",
    },
    {
      question: "Como alterno entre Claude e outro modelo?",
      answer:
        "Liste os canais com `/wx channels`, escolha com `/wx channel <n>`, liste os modelos com `/wx models` e selecione com `/wx model <n>`. Substitua n pelo número da lista. O histórico é preservado, mas o contexto não acompanha a troca.",
    },
    {
      question: "Que cuidados tomar com um canal de terceiros?",
      answer:
        "Verifique quem opera o serviço e como protege a chave e as mensagens. Configure o protocolo e a URL de acordo com a documentação do provedor.",
    },
  ],
  related: [
    { label: "Modelos disponíveis no ClawBot", href: "/wechat-clawbot-models" },
    { label: "DeepSeek no WeChat", href: "/wechat-deepseek" },
    { label: "GPT no WeChat", href: "/wechat-gpt" },
    { label: "Usar sua própria chave de API", href: "/bring-your-own-api-key" },
    { label: "Canais e modelos", href: "/docs/channels-models" },
    { label: "Preços e créditos", href: "/pricing" },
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
