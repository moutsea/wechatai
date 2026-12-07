import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-glm",
  kind: "tutorial",
  title: "Cómo usar GLM en WeChat a través de SiliconFlow",
  description:
    "Conecta un modelo GLM de Zhipu a WeChat. Configura el canal SiliconFlow, verifica el acceso de tu clave y comprueba la vinculación.",
  eyebrow: "GLM × WeChat",
  h1: "Cómo usar GLM en WeChat a través de SiliconFlow",
  lede: "Conecta un modelo GLM de Zhipu a WeChat. Configura el canal SiliconFlow, verifica el acceso de tu clave y comprueba la vinculación.",
  answer:
    "GLM genera la respuesta, SiliconFlow da acceso al modelo y Wechatai reenvía los mensajes entre el canal y WeChat ClawBot.",
  primaryKeyword: "Cómo usar GLM en WeChat a través de SiliconFlow",
  secondaryKeywords: [
    "Clave propia de SiliconFlow",
    "ID completo de GLM",
    "Prueba antes de vincular",
  ],
  highlights: ["Clave propia de SiliconFlow", "ID completo de GLM", "Prueba antes de vincular"],
  sections: [
    {
      id: "two-layers",
      title: "Preparar WeChat, la clave y el modelo GLM",
      body: "Comprueba que tu WeChat permite escanear desde [ClawBot](/wechat-clawbot). En la consola de SiliconFlow, crea una clave API y copia el identificador completo de la variante de GLM a la que tiene acceso tu cuenta.",
    },
    {
      id: "setup",
      title: "Configurar el canal y vincular WeChat",
      body: "1. En [Canales y modelos](/app/channels), añade un canal SiliconFlow. Conserva el protocolo OpenAI Chat Completions y la dirección del servicio que rellena el preajuste.\n2. Introduce la clave, guarda y sincroniza los modelos. Selecciona GLM, ajusta los límites de entrada y salida y pulsa el rayo para probar la conexión.\n3. En Wechatai, genera el código QR de conexión. En WeChat, abre Ajustes → Funciones → Complementos → WeChat ClawBot y escanéalo. Envía `/wx status` para comprobar el canal y el modelo antes de iniciar la conversación.",
    },
    {
      id: "model-check",
      title: "Comprobar el modelo disponible",
      body: "Si falta el modelo, vuelve a consultar la lista y, si sigue sin aparecer, añade manualmente el ID que copiaste. Respeta las mayúsculas y la versión. Si falla la prueba, revisa permisos, saldo y dirección del servicio.\n\nLas variantes de GLM difieren en ventana de contexto, visión y uso de herramientas. Ante una respuesta truncada, revisa los límites del modelo y divide el texto.",
    },
    {
      id: "cost-diagnose",
      title: "Comparar cargos y cambiar de modelo",
      body: "SiliconFlow factura los tokens del modelo. Wechatai contabiliza por separado los créditos de retransmisión según la entrada y la salida. La prueba de conexión también puede generar cargos. Compara el consumo de la clave con el [estimador](/pricing#estimate).\n\nConsulta los canales con `/wx channels` y selecciona uno con `/wx channel <n>`. Luego usa `/wx models` para ver los modelos de ese canal y elige uno con `/wx model <n>`. En cada paso, sustituye n por el número de la lista correspondiente. El historial se conserva, pero tendrás que reenviar el material si cambias de modelo.",
    },
  ],
  faq: [
    {
      question: "¿Sirve una clave de la plataforma de Zhipu?",
      answer:
        "Sí. Añade el canal preconfigurado Zhipu GLM con tu clave y el ID publicado por Zhipu. La vinculación con WeChat es la misma y Zhipu factura el uso.",
    },
    {
      question: "¿Qué hago si WeChat no responde?",
      answer:
        "Prueba primero el modelo en el panel. Si funciona, comprueba la vinculación y consulta `/wx status` en WeChat.",
    },
    {
      question: "¿Puedo enviar imágenes a GLM?",
      answer:
        "Los adjuntos requieren Plus. Para imágenes, el modelo concreto debe admitir visión. Un PDF con texto extraíble se procesa como texto; un escaneo necesita OCR.",
    },
  ],
  related: [
    { label: "Modelos disponibles en ClawBot", href: "/wechat-clawbot-models" },
    { label: "Qwen en WeChat", href: "/wechat-qwen" },
    { label: "Kimi en WeChat", href: "/wechat-kimi" },
    { label: "Proveedores de modelos y formas de conexión", href: "/docs/model-providers" },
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
