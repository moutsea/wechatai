import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-glm",
  kind: "tutorial",
  title: "Como usar o GLM no WeChat com a SiliconFlow",
  description:
    "Configure um modelo GLM da Zhipu, teste o acesso pela SiliconFlow e confira se o WeChat está usando a variante escolhida.",
  eyebrow: "GLM × WeChat",
  h1: "Como usar o GLM no WeChat com a SiliconFlow",
  lede: "Configure um modelo GLM da Zhipu, teste o acesso pela SiliconFlow e confira se o WeChat está usando a variante escolhida.",
  answer:
    "O GLM gera as respostas. A SiliconFlow dá acesso ao modelo, e o Wechatai encaminha as mensagens da conversa pelo ClawBot.",
  primaryKeyword: "Como usar o GLM no WeChat com a SiliconFlow",
  secondaryKeywords: [
    "Chave própria da SiliconFlow",
    "ID completo do modelo GLM",
    "Teste antes de vincular",
  ],
  highlights: [
    "Chave própria da SiliconFlow",
    "ID completo do modelo GLM",
    "Teste antes de vincular",
  ],
  sections: [
    {
      id: "two-layers",
      title: "Preparar a conta, o canal e o WeChat",
      body: "Confirme que o plugin [WeChat ClawBot](/wechat-clawbot) está disponível no celular. No console da SiliconFlow, gere uma chave de API e copie o ID completo do modelo GLM liberado para a sua conta.",
    },
    {
      id: "setup",
      title: "Configurar o canal e conectar o WeChat",
      body: "1. Em [Canais e modelos](/app/channels), adicione o canal SiliconFlow. O formulário preenche o protocolo OpenAI Chat Completions e o endereço da API.\n2. Salve a chave, sincronize a lista e selecione o modelo de texto GLM. Ajuste os limites de entrada e saída e clique no raio para testar a conexão.\n3. Gere o QR em Conectar WeChat. No WeChat, abra Configurações → Recursos → Plugins → WeChat ClawBot e escaneie o código. Envie `/wx status` para conferir o canal e o modelo ativos.",
    },
    {
      id: "model-check",
      title: "Verificar a versão e o acesso",
      body: "Se o modelo não aparecer, busque novamente os modelos disponíveis. Se ainda faltar, adicione manualmente o ID do console, incluindo o prefixo e a versão. Em caso de erro, confira o saldo, a permissão da chave e o endpoint do canal.\n\nA janela de contexto, a visão e o suporte a ferramentas variam entre versões do GLM. Se o texto sair cortado, confira os limites configurados e envie o material em partes.",
    },
    {
      id: "cost-diagnose",
      title: "Conferir os custos e trocar de modelo",
      body: "A SiliconFlow cobra pelos tokens do modelo. O Wechatai desconta separadamente os créditos pelo encaminhamento da entrada e da saída. O teste também pode gerar cobrança. Compare o uso registrado pela chave com a [estimativa de custos](/pricing#estimate).\n\nListe os canais com `/wx channels`, escolha com `/wx channel <n>`, liste os modelos com `/wx models` e selecione com `/wx model <n>`. Substitua n pelo número da lista. O histórico é preservado, mas o contexto não acompanha a troca.",
    },
  ],
  faq: [
    {
      question: "Posso usar uma chave da própria Zhipu?",
      answer:
        "Sim. Selecione o canal Zhipu GLM, insira sua chave e confira o ID na documentação da Zhipu. O vínculo com o WeChat segue os mesmos passos, e o uso é cobrado pela Zhipu.",
    },
    {
      question: "O que verificar se o WeChat não responder?",
      answer:
        "Teste o modelo no painel. Se funcionar, verifique o vínculo com o WeChat e envie `/wx status` para conferir a configuração ativa.",
    },
    {
      question: "Posso enviar uma imagem ao GLM?",
      answer:
        "Os anexos exigem Plus. Para imagens, o modelo escolhido precisa aceitar entrada visual. PDFs com texto extraível passam por extração de texto; documentos digitalizados precisam de OCR.",
    },
  ],
  related: [
    { label: "Modelos disponíveis no ClawBot", href: "/wechat-clawbot-models" },
    { label: "Qwen no WeChat", href: "/wechat-qwen" },
    { label: "Kimi no WeChat", href: "/wechat-kimi" },
    { label: "Provedores de modelos e formas de conexão", href: "/docs/model-providers" },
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
