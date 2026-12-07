import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-kimi",
  kind: "tutorial",
  title: "Conectar Kimi a WeChat mediante KimiSeek",
  description:
    "Importa el canal KimiSeek en Wechatai, comprueba qué modelos Kimi están disponibles y vincula tu cuenta de WeChat.",
  eyebrow: "Kimi × WeChat",
  h1: "Conectar Kimi a WeChat mediante KimiSeek",
  lede: "Importa el canal KimiSeek en Wechatai, comprueba qué modelos Kimi están disponibles y vincula tu cuenta de WeChat.",
  answer:
    "Al vincular tu cuenta de KimiSeek, Wechatai importa el canal e intenta sincronizar los modelos sin que tengas que escribir una clave API.",
  primaryKeyword: "Conectar Kimi a WeChat mediante KimiSeek",
  secondaryKeywords: ["Importación con KimiSeek", "Selección del modelo", "Vinculación por QR"],
  highlights: ["Importación con KimiSeek", "Selección del modelo", "Vinculación por QR"],
  sections: [
    {
      id: "kimi-and-kimiseek",
      title: "Qué se importa",
      body: "Kimi es la familia de modelos de Moonshot AI. KimiSeek proporciona la conexión de la cuenta. Al terminar podrás editar y probar el canal importado.",
    },
    {
      id: "import-steps",
      title: "Importar, probar y vincular",
      body: "1. En [Canales y modelos](/app/channels), añade un canal y elige la importación en un clic de KimiSeek. Completa la vinculación en la página que se abre.\n2. Regresa al panel, selecciona un modelo de texto Kimi y prueba la conexión con el icono del rayo.\n3. En Wechatai, genera el código QR de conexión. En WeChat, abre Ajustes → Funciones → Complementos → WeChat ClawBot y escanéalo. Envía `/wx status` para comprobar el canal y el modelo antes de iniciar la conversación.",
    },
    {
      id: "models-and-cost",
      title: "Disponibilidad y facturación",
      body: "La vinculación por sí sola no hace llamadas al modelo. KimiSeek factura el uso de su API y Wechatai descuenta los créditos de retransmisión. Comprueba ambos saldos si fallan las pruebas.",
    },
    {
      id: "diagnose",
      title: "Si la lista de modelos está vacía",
      body: "Solicita otra vez los modelos disponibles. Si falta el que necesitas, confirma el ID y los permisos en KimiSeek, añádelo manualmente y pruébalo. Consulta los canales con `/wx channels` y selecciona uno con `/wx channel <n>`. Luego usa `/wx models` para ver los modelos de ese canal y elige uno con `/wx model <n>`. En cada paso, sustituye n por el número de la lista correspondiente. El historial se conserva, pero tendrás que reenviar el material si cambias de modelo.",
    },
  ],
  faq: [
    {
      question: "¿Puedo utilizar una clave de Moonshot AI?",
      answer:
        "Sí. Añade un canal con el preajuste Kimi (Moonshot AI) e introduce tu clave. En ese caso la facturación del modelo corresponde a Moonshot AI.",
    },
    {
      question: "¿Qué pasa si no veo ClawBot?",
      answer:
        "Comprueba si el complemento está disponible en tu cuenta de WeChat. La importación de KimiSeek no habilita el complemento en WeChat.",
    },
  ],
  related: [
    { label: "Requisitos de acceso a WeChat ClawBot", href: "/wechat-clawbot" },
    { label: "Modelos disponibles en ClawBot", href: "/wechat-clawbot-models" },
    { label: "Qwen en WeChat", href: "/wechat-qwen" },
    { label: "GLM en WeChat", href: "/wechat-glm" },
    { label: "Usar tu propia clave API", href: "/bring-your-own-api-key" },
    { label: "Proveedores de modelos y formas de conexión", href: "/docs/model-providers" },
    { label: "Canales y modelos", href: "/docs/channels-models" },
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
