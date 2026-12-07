import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-claude",
  kind: "tutorial",
  title: "Cómo usar Claude en WeChat con la API de Anthropic",
  description:
    "Conecta Claude mediante Anthropic Messages, comprueba el modelo y vincula WeChat. Consulta los requisitos para documentos largos y los dos conceptos de facturación.",
  eyebrow: "Claude × WeChat",
  h1: "Cómo usar Claude en WeChat con la API de Anthropic",
  lede: "Conecta Claude mediante Anthropic Messages, comprueba el modelo y vincula WeChat. Consulta los requisitos para documentos largos y los dos conceptos de facturación.",
  answer:
    "Para chatear con Claude basta una clave API con acceso al modelo y el complemento ClawBot. El ordenador puede permanecer apagado.",
  primaryKeyword: "Cómo usar Claude en WeChat con la API de Anthropic",
  secondaryKeywords: ["API de Anthropic", "Documentos largos", "Coste por uso"],
  highlights: ["API de Anthropic", "Documentos largos", "Coste por uso"],
  sections: [
    {
      id: "two-roads",
      title: "API directa o Claude Code",
      body: "La API procesa el texto que envías. Para leer archivos locales o ejecutar comandos necesitas un agente como Claude Code en un dispositivo conectado, con los permisos adecuados.",
    },
    {
      id: "why-claude",
      title: "Elegir una variante de Claude",
      body: "Comprueba la ventana de contexto, la salida máxima, la capacidad visual y el precio del ID concreto. El acceso depende de los permisos de tu clave.",
    },
    {
      id: "config",
      title: "Configurar y probar Claude",
      body: "1. Crea una clave en Anthropic Console y confirma el saldo.\n2. En [Canales y modelos](/app/channels), añade Claude (Anthropic) con el protocolo Anthropic Messages. Guarda la clave y sincroniza los modelos. Si falta uno, introduce su ID completo.\n3. Ajusta los límites y prueba la conexión con el rayo. En Wechatai, genera el código QR de conexión. En WeChat, abre Ajustes → Funciones → Complementos → WeChat ClawBot y escanéalo. Envía `/wx status` para comprobar el canal y el modelo antes de iniciar la conversación.",
    },
    {
      id: "long-context",
      title: "Trabajar con documentos largos",
      body: "Abre una conversación para cada documento con `/wx new`. Divide el texto en capítulos y especifica el formato de respuesta. Los [adjuntos](/docs/attachments) requieren Plus; las imágenes necesitan visión y los PDF escaneados necesitan OCR.",
    },
    {
      id: "cost",
      title: "Calcular el coste",
      body: "Anthropic factura los tokens de la API; Wechatai mide la retransmisión en créditos. La salida pesa ocho veces más que la entrada en el cálculo de créditos. Compara ambas cuentas en el [estimador](/pricing#estimate).",
    },
  ],
  faq: [
    {
      question: "¿Mi suscripción a Claude incluye la API?",
      answer:
        "No. El chat por suscripción y el saldo de Anthropic Console se facturan por separado.",
    },
    {
      question: "¿Cómo vuelvo a otro modelo?",
      answer:
        "Consulta los canales con `/wx channels` y selecciona uno con `/wx channel <n>`. Luego usa `/wx models` para ver los modelos de ese canal y elige uno con `/wx model <n>`. En cada paso, sustituye n por el número de la lista correspondiente. El historial se conserva, pero tendrás que reenviar el material si cambias de modelo.",
    },
    {
      question: "¿Y si uso un intermediario?",
      answer:
        "Comprueba quién lo opera y cómo protege la clave y tus mensajes. Configura su protocolo y Base URL según su documentación.",
    },
  ],
  related: [
    { label: "Modelos disponibles en ClawBot", href: "/wechat-clawbot-models" },
    { label: "DeepSeek en WeChat", href: "/wechat-deepseek" },
    { label: "GPT en WeChat", href: "/wechat-gpt" },
    { label: "Usar tu propia clave API", href: "/bring-your-own-api-key" },
    { label: "Canales y modelos", href: "/docs/channels-models" },
    { label: "Precios y créditos", href: "/pricing" },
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
