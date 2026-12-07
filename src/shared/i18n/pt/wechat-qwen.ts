import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-qwen",
  kind: "tutorial",
  title: "Como conectar o Qwen ao WeChat pela SiliconFlow",
  description:
    "Configure o Qwen com sua chave da SiliconFlow, verifique o ID do modelo e vincule o WeChat com o QR do ClawBot.",
  eyebrow: "Qwen × WeChat",
  h1: "Como conectar o Qwen ao WeChat pela SiliconFlow",
  lede: "Configure o Qwen com sua chave da SiliconFlow, verifique o ID do modelo e vincule o WeChat com o QR do ClawBot.",
  answer:
    "Adicione o canal SiliconFlow, sincronize a variante do Qwen disponível para sua conta e teste a conexão antes de vincular o WeChat.",
  primaryKeyword: "Como conectar o Qwen ao WeChat pela SiliconFlow",
  secondaryKeywords: [
    "Chave própria da SiliconFlow",
    "ID completo do modelo Qwen",
    "Teste antes de vincular",
  ],
  highlights: [
    "Chave própria da SiliconFlow",
    "ID completo do modelo Qwen",
    "Teste antes de vincular",
  ],
  sections: [
    {
      id: "prerequisites",
      title: "O que preparar para usar o Qwen",
      body: "Confirme que o plugin [WeChat ClawBot](/wechat-clawbot) está disponível no celular. No console da SiliconFlow, gere uma chave de API e copie o ID completo do modelo Qwen liberado para a sua conta.",
    },
    {
      id: "configure",
      title: "Configurar o canal e conectar o WeChat",
      body: "1. Em [Canais e modelos](/app/channels), adicione o canal SiliconFlow. O formulário preenche o protocolo OpenAI Chat Completions e o endereço da API.\n2. Salve a chave, sincronize a lista e selecione o modelo de texto Qwen. Ajuste os limites de entrada e saída e clique no raio para testar a conexão.\n3. Gere o QR em Conectar WeChat. No WeChat, abra Configurações → Recursos → Plugins → WeChat ClawBot e escaneie o código. Envie `/wx status` para conferir o canal e o modelo ativos.",
    },
    {
      id: "model-id",
      title: "Verificar a versão e o acesso",
      body: "Se o modelo não aparecer, busque novamente os modelos disponíveis. Se ainda faltar, adicione manualmente o ID do console, incluindo o prefixo e a versão. Em caso de erro, confira o saldo, a permissão da chave e o endpoint do canal.\n\nConfira o ID salvo e a saída de `/wx status`. A forma como o modelo se apresenta na conversa não identifica sua versão.",
    },
    {
      id: "cost-and-switch",
      title: "Conferir os custos e trocar de modelo",
      body: "A SiliconFlow cobra pelos tokens do modelo. O Wechatai desconta separadamente os créditos pelo encaminhamento da entrada e da saída. O teste também pode gerar cobrança. Compare o uso registrado pela chave com a [estimativa de custos](/pricing#estimate).\n\nListe os canais com `/wx channels`, escolha com `/wx channel <n>`, liste os modelos com `/wx models` e selecione com `/wx model <n>`. Substitua n pelo número da lista. O histórico é preservado, mas o contexto não acompanha a troca.",
    },
  ],
  faq: [
    {
      question: "Posso usar o Alibaba Cloud Model Studio?",
      answer:
        "Sim. A configuração predefinida do Qwen usa o endpoint de Pequim. Para outra região ou um endpoint dedicado, use um canal personalizado com a URL da documentação do provedor.",
    },
    {
      question: "O que verificar se o WeChat não responder?",
      answer:
        "Teste o modelo no painel. Se funcionar, verifique o vínculo com o WeChat e envie `/wx status` para conferir a configuração ativa.",
    },
    {
      question: "Posso enviar uma imagem ao Qwen?",
      answer:
        "Os anexos exigem Plus. Para imagens, o modelo escolhido precisa aceitar entrada visual. PDFs com texto extraível passam por extração de texto; documentos digitalizados precisam de OCR.",
    },
  ],
  related: [
    { label: "Modelos disponíveis no ClawBot", href: "/wechat-clawbot-models" },
    { label: "Kimi no WeChat", href: "/wechat-kimi" },
    { label: "GLM no WeChat", href: "/wechat-glm" },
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
