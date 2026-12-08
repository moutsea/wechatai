import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-qwen",
  kind: "tutorial",
  title: "Cómo conectar Qwen a WeChat con SiliconFlow",
  description:
    "Configura Qwen en Wechatai con tu clave de SiliconFlow, comprueba el ID del modelo y vincula WeChat por QR.",
  eyebrow: "Qwen × WeChat",
  h1: "Cómo conectar Qwen a WeChat con SiliconFlow",
  lede: "Configura Qwen en Wechatai con tu clave de SiliconFlow, comprueba el ID del modelo y vincula WeChat por QR.",
  answer:
    "Para conversar con Qwen, añade el canal SiliconFlow, sincroniza un modelo de texto y pruébalo antes de escanear desde ClawBot.",
  primaryKeyword: "Cómo conectar Qwen a WeChat con SiliconFlow",
  secondaryKeywords: [
    "Clave propia de SiliconFlow",
    "ID completo de Qwen",
    "Prueba antes de vincular",
  ],
  highlights: ["Clave propia de SiliconFlow", "ID completo de Qwen", "Prueba antes de vincular"],
  sections: [
    {
      id: "prerequisites",
      title: "Qué necesitas para usar Qwen",
      body: "Comprueba que tu WeChat permite escanear desde [ClawBot](/wechat-clawbot). En la consola de SiliconFlow, crea una clave API y copia el identificador completo de la variante de Qwen a la que tiene acceso tu cuenta.",
    },
    {
      id: "configure",
      title: "Configurar el canal y vincular WeChat",
      body: "1. En [Canales y modelos](/app/channels), añade un canal SiliconFlow. Conserva el protocolo OpenAI Chat Completions y la dirección del servicio que rellena el preajuste.\n2. Introduce la clave, guarda y sincroniza los modelos. Selecciona Qwen, ajusta los límites de entrada y salida y pulsa el rayo para probar la conexión.\n3. En Wechatai, genera el código QR de conexión. En WeChat, abre Ajustes → Funciones → Complementos → WeChat ClawBot y escanéalo. Envía `/wx status` para comprobar el canal y el modelo antes de iniciar la conversación.",
    },
    {
      id: "model-id",
      title: "Comprobar el modelo disponible",
      body: "Si falta el modelo, vuelve a consultar la lista y, si sigue sin aparecer, añade manualmente el ID que copiaste. Respeta las mayúsculas y la versión. Si falla la prueba, revisa permisos, saldo y dirección del servicio.\n\nComprueba el ID guardado y `/wx status`; la presentación que genera el propio modelo no identifica la versión.",
    },
    {
      id: "cost-and-switch",
      title: "Comparar cargos y cambiar de modelo",
      body: "SiliconFlow factura los tokens del modelo. Wechatai contabiliza por separado los créditos de retransmisión según la entrada y la salida. La prueba de conexión también puede generar cargos. Compara el consumo de la clave con el [estimador](/pricing#estimate).\n\nConsulta los canales con `/wx channels` y selecciona uno con `/wx channel <n>`. Luego usa `/wx models` para ver los modelos de ese canal y elige uno con `/wx model <n>`. En cada paso, sustituye n por el número de la lista correspondiente. El historial se conserva, pero tendrás que reenviar el material si cambias de modelo.",
    },
  ],
  faq: [
    {
      question: "¿Puedo usar Alibaba Cloud Model Studio?",
      answer:
        "Sí. El preajuste Qwen usa el endpoint de Pekín. Para otra región o un endpoint dedicado, elige un canal personalizado y copia la dirección de tu proveedor.",
    },
    {
      question: "¿Qué hago si WeChat no responde?",
      answer:
        "Prueba primero el modelo en el panel. Si funciona, comprueba la vinculación y consulta `/wx status` en WeChat.",
    },
    {
      question: "¿Puedo enviar imágenes a Qwen?",
      answer:
        "Los adjuntos requieren Plus. Para imágenes, el modelo concreto debe admitir visión. Un PDF con texto extraíble se procesa como texto; un escaneo necesita OCR.",
    },
  ],
  related: [
    { label: "Modelos disponibles en ClawBot", href: "/wechat-clawbot-models" },
    { label: "Kimi en WeChat", href: "/wechat-kimi" },
    { label: "GLM en WeChat", href: "/wechat-glm" },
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
