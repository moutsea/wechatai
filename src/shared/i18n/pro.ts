import type { Locale } from "./index";

export const japaneseBuiltInChatBilling =
  "内蔵チャットは要約とツール呼び出しを含む提供元の使用量に基づき、1 回のやり取りごとに 0.001 クレジット単位で切り上げます。";

const japaneseProRecovery =
  "Pro を更新するか、チャネルとモデルでご自身のモデルに切り替えてください。API 料金は提供元が請求します。";

export const japaneseProModelExpired =
  `Pro の期限切れにより内蔵モデルを利用できません。${japaneseProRecovery}`;

const zh = {
  channel: "微伴内置",
  ready: "内置已就绪",
  chat: "无需配置 AI 渠道，不用算 Token，只看 credits 余额。",
  scan: "内置 DeepSeek Flash 已就绪，微信扫码就能聊。",
  open: "内置 DeepSeek Flash 已就绪，打开微信就能聊。",
  existing: "已有会话保留原配置。发送 /wx channels 可切换到「微伴内置」，使用 Pro 内置聊天。",
  image: "在微信发送「@{shortcut} 一幅山水画」即可使用前沿顶级生图模型。",
  price: "每张 {cost} credits，含提示词",
  addChannel: "添加自备渠道（可选）",
  ownImage: "配置自备生图",
  switchModel: "切换到内置模型",
  own: "自备模型",
  uncached: "未命中缓存的输入",
  cached: "缓存命中输入",
  output: "输出",
  example: "例如，{input} 个未命中输入和 {output} 个输出消耗 {cost} credits。",
  rules:
    "内置与自备模型共用余额，优先消耗最早到期的额度。内置聊天按服务商返回的用量计算，包含摘要和工具调用，每轮合计后向上取整到 0.001 credit。请求前预留额度，失败时释放。加油包不含 Pro 会员资格。",
  grant: "每月赠送",
  usage: "内置服务消耗 {amount} credits",
  expiry:
    "Pro 已到期，当前会话已暂停。请续费 Pro，或在「渠道与模型」切换到自备模型。自备模型的 API 费用由服务商收取。",
  preorder: "预购 Plus",
  queued: "预购的 Plus 将在 Pro 到期后生效，届时内置聊天和生图将暂停。",
  upgrade: "升级 Pro 立即生效，剩余 Plus 时长在 Pro 到期后接续。",
  nextGrant: "下次发放",
  lastGrant: "本期额度到期",
  topup: "需要立即补充额度请购买加油包。提前续费不会提前发放下期额度。",
};

export const proCopy = {
  "zh-CN": zh,
  en: {
    channel: "Wechatai built-in",
    ready: "Built-in model ready",
    chat: "No provider setup or token tracking needed. Just check your credit balance.",
    scan: "Scan the WeChat QR code to chat with DeepSeek Flash.",
    open: "Open WeChat to chat with DeepSeek Flash.",
    existing: "Existing chats keep their settings. Send /wx channels to switch to built-in DeepSeek Flash.",
    image: "Send “@{shortcut} a mountain lake” in WeChat to use the top-tier image model.",
    price: "{cost} credits per image including the prompt",
    addChannel: "Add your own provider (optional)",
    ownImage: "Set up your own image model",
    switchModel: "Switch to built-in chat",
    own: "Your own models",
    uncached: "Uncached input",
    cached: "Cached input",
    output: "Output",
    example:
      "For example, {input} uncached input tokens and {output} output tokens cost {cost} credits.",
    rules:
      "Built-in and personal models share one balance. Credits expiring soonest are used first. Built-in chat uses provider counts, including summaries and tool calls, rounded up to 0.001 credit per turn. Reserved credits are released on failure. Credit packs do not include Pro.",
    grant: "Monthly grant",
    usage: "Built-in usage · {amount} credits",
    expiry:
      "Pro has expired and this conversation is paused. Renew Pro or select your own model in Channels and models. Your provider charges for API usage.",
    preorder: "Buy Plus for later",
    queued: "Prepaid Plus starts when Pro expires. Built-in chat and image generation will pause.",
    upgrade: "Pro starts immediately. Your remaining Plus time resumes after Pro ends.",
    nextGrant: "Next grant",
    lastGrant: "Credits expire",
    topup:
      "Buy a credit pack for immediate use. Renewing early does not release next month’s credits early.",
  },
  ja: {
    channel: "Wechatai 内蔵",
    ready: "内蔵モデル利用可能",
    chat: "接続先の設定もトークンの計算も不要です。クレジット残高だけをご確認ください。",
    scan: "WeChat で QR コードを読み取ると DeepSeek Flash と会話できます。",
    open: "WeChat を開くと DeepSeek Flash と会話できます。",
    existing: "既存の会話の設定は変わりません。/wx channels で内蔵の DeepSeek Flash に切り替えられます。",
    image: "WeChat で「@{shortcut} 山と湖の風景」と送ると最先端の画像生成モデルを利用できます。",
    price: "プロンプト込みで 1 枚 {cost} クレジット",
    addChannel: "自分の接続先を追加（任意）",
    ownImage: "自分の画像生成モデルを設定",
    switchModel: "内蔵モデルに切り替える",
    own: "ご自身のモデル",
    uncached: "キャッシュ未使用の入力",
    cached: "キャッシュ済み入力",
    output: "出力",
    example:
      "例えば、キャッシュ未使用の入力 {input} トークンと出力 {output} トークンで {cost} クレジットを消費します。",
    rules:
      `内蔵モデルとご自身のモデルは残高を共有し、期限が近い分から消費します。${japaneseBuiltInChatBilling}失敗時は仮確保を解除します。クレジットパックに Pro 会員資格は含まれません。`,
    grant: "毎月の付与",
    usage: "内蔵サービスの利用 · {amount} クレジット",
    expiry: `Pro の期限切れで会話を一時停止しました。${japaneseProRecovery}`,
    preorder: "Plus を事前購入",
    queued: "事前購入した Plus は Pro 終了後に始まり、内蔵チャットと画像生成は停止します。",
    upgrade: "Pro はすぐに有効になり、残りの Plus 期間は Pro 終了後に再開します。",
    nextGrant: "次回付与",
    lastGrant: "クレジット期限",
    topup:
      "今すぐ補充するにはクレジットパックを購入してください。早期更新しても次回の付与日は変わりません。",
  },
  ko: {
    channel: "Wechatai 내장",
    ready: "내장 모델 준비 완료",
    chat: "제공업체를 설정하거나 토큰을 계산할 필요 없이 크레딧 잔액만 확인하세요.",
    scan: "위챗에서 QR 코드를 스캔하면 DeepSeek Flash와 대화할 수 있습니다.",
    open: "위챗을 열어 DeepSeek Flash와 대화하세요.",
    existing: "기존 대화 설정은 유지됩니다. /wx channels 명령으로 내장 DeepSeek Flash로 전환하세요.",
    image: "위챗에서 “@{shortcut} 산과 호수”를 보내면 최첨단 이미지 생성 모델을 사용할 수 있습니다.",
    price: "프롬프트 포함 이미지당 {cost}크레딧",
    addChannel: "내 제공업체 추가(선택 사항)",
    ownImage: "내 이미지 모델 설정",
    switchModel: "내장 모델로 전환",
    own: "직접 연결한 모델",
    uncached: "캐시 미적중 입력",
    cached: "캐시 적중 입력",
    output: "출력",
    example: "예를 들어 캐시 미적중 입력 {input}토큰과 출력 {output}토큰은 {cost}크레딧입니다.",
    rules:
      "내장 모델과 직접 연결한 모델은 잔액을 공유하며 만료가 가까운 크레딧부터 사용합니다. 내장 채팅은 요약과 도구 호출을 포함한 제공업체 사용량을 대화 턴마다 합산해 0.001크레딧 단위로 올림합니다. 실패하면 예약된 크레딧을 반환합니다. 크레딧 팩에는 Pro 멤버십이 포함되지 않습니다.",
    grant: "월 지급",
    usage: "내장 서비스 사용량 · {amount}크레딧",
    expiry:
      "Pro 만료로 이 대화가 일시 중지되었습니다. Pro를 갱신하거나 채널 및 모델에서 직접 연결한 모델로 전환하세요. API 비용은 제공업체가 청구합니다.",
    preorder: "Plus 미리 구매",
    queued: "Pro가 만료되면 미리 구매한 Plus가 시작되며 내장 채팅과 이미지 생성은 중지됩니다.",
    upgrade: "Pro는 즉시 시작되고 남은 Plus 기간은 Pro 종료 후 이어집니다.",
    nextGrant: "다음 지급",
    lastGrant: "크레딧 만료",
    topup: "즉시 충전하려면 크레딧 팩을 구매하세요. 미리 갱신해도 다음 지급일은 그대로입니다.",
  },
  es: {
    channel: "Wechatai integrado",
    ready: "Modelo integrado listo",
    chat: "No tienes que configurar un proveedor ni calcular tokens. Solo revisa tu saldo de créditos.",
    scan: "Escanea el código QR con WeChat para chatear con DeepSeek Flash.",
    open: "Abre WeChat para chatear con DeepSeek Flash.",
    existing: "Tus chats conservan su configuración. Envía /wx channels para cambiar al modelo integrado DeepSeek Flash.",
    image: "Envía «@{shortcut} un lago entre montañas» en WeChat para usar el modelo de imágenes de última generación.",
    price: "{cost} créditos por imagen con el texto incluido",
    addChannel: "Añadir proveedor propio (opcional)",
    ownImage: "Configurar mi modelo de imágenes",
    switchModel: "Usar el chat integrado",
    own: "Tus propios modelos",
    uncached: "Entrada sin caché",
    cached: "Entrada en caché",
    output: "Salida",
    example:
      "Por ejemplo, {input} tokens de entrada sin caché y {output} de salida cuestan {cost} créditos.",
    rules:
      "Los modelos integrados y propios comparten el saldo. Se usan primero los créditos que caducan antes. El chat integrado suma el uso registrado por el proveedor, incluidos resúmenes y herramientas, y redondea hacia arriba a 0,001 créditos por turno. Si falla, se libera la reserva. Los paquetes no incluyen Pro.",
    grant: "Asignación mensual",
    usage: "Uso integrado · {amount} créditos",
    expiry:
      "Pro ha caducado y la conversación está en pausa. Renueva Pro o elige tu modelo en Canales y modelos. Tu proveedor cobra por el uso de la API.",
    preorder: "Comprar Plus por adelantado",
    queued:
      "El Plus comprado por adelantado comenzará cuando caduque Pro. El chat y la generación de imágenes integrados se pausarán.",
    upgrade: "Pro se activa de inmediato. El tiempo restante de Plus se reanuda al terminar Pro.",
    nextGrant: "Próxima asignación",
    lastGrant: "Caducidad del saldo mensual",
    topup:
      "Compra un paquete si necesitas créditos ahora. Renovar antes no adelanta la próxima asignación.",
  },
  pt: {
    channel: "Wechatai integrado",
    ready: "Modelo integrado pronto",
    chat: "Não é preciso configurar um provedor nem calcular tokens. Basta conferir seu saldo de créditos.",
    scan: "Escaneie o código QR com o WeChat para conversar com o DeepSeek Flash.",
    open: "Abra o WeChat para conversar com o DeepSeek Flash.",
    existing: "Suas conversas mantêm as configurações atuais. Envie /wx channels para usar o DeepSeek Flash integrado.",
    image: "Envie “@{shortcut} um lago entre montanhas” no WeChat para usar o modelo de imagens de última geração.",
    price: "{cost} créditos por imagem, incluindo o texto",
    addChannel: "Adicionar provedor próprio (opcional)",
    ownImage: "Configurar meu modelo de imagens",
    switchModel: "Usar o chat integrado",
    own: "Seus próprios modelos",
    uncached: "Entrada sem cache",
    cached: "Entrada em cache",
    output: "Saída",
    example:
      "Por exemplo, {input} tokens de entrada sem cache e {output} de saída custam {cost} créditos.",
    rules:
      "Modelos integrados e próprios compartilham o saldo. Os créditos que vencem antes são usados primeiro. O chat integrado soma o uso registrado pelo provedor, incluindo resumos e ferramentas, e arredonda para cima em unidades de 0,001 crédito por turno. Em caso de falha, a reserva é liberada. Os pacotes não incluem o Pro.",
    grant: "Créditos mensais",
    usage: "Uso integrado · {amount} créditos",
    expiry:
      "O Pro expirou e esta conversa está pausada. Renove o Pro ou selecione seu modelo em Canais e modelos. O provedor cobra pelo uso da API.",
    preorder: "Antecipar compra do Plus",
    queued:
      "O Plus comprado com antecedência começará quando o Pro expirar. O chat e a geração de imagens integrados serão pausados.",
    upgrade:
      "O Pro começa imediatamente. O tempo restante do Plus é retomado após o término do Pro.",
    nextGrant: "Próxima concessão",
    lastGrant: "Vencimento dos créditos",
    topup:
      "Compre um pacote se precisar de créditos agora. Renovar antes não antecipa a próxima concessão.",
  },
} satisfies Record<Locale, typeof zh>;
