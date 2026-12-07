import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-qwen",
  kind: "tutorial",
  title: "SiliconFlow로 Qwen을 WeChat에 연결하는 방법",
  description:
    "개인 SiliconFlow 키로 Qwen을 설정하고, 모델 ID를 확인한 뒤 QR 코드로 WeChat을 연결하는 방법을 알아보세요.",
  eyebrow: "Qwen × WeChat",
  h1: "SiliconFlow로 Qwen을 WeChat에 연결하는 방법",
  lede: "개인 SiliconFlow 키로 Qwen을 설정하고, 모델 ID를 확인한 뒤 QR 코드로 WeChat을 연결하는 방법을 알아보세요.",
  answer:
    "SiliconFlow 채널에서 사용할 수 있는 Qwen 텍스트 모델을 동기화하고 연결을 테스트한 뒤 WeChat ClawBot으로 QR 코드를 스캔하세요.",
  primaryKeyword: "SiliconFlow로 Qwen을 WeChat에 연결하는 방법",
  secondaryKeywords: ["개인 SiliconFlow 키", "Qwen 전체 모델 ID", "연결 테스트와 QR 연동"],
  highlights: ["개인 SiliconFlow 키", "Qwen 전체 모델 ID", "연결 테스트와 QR 연동"],
  sections: [
    {
      id: "prerequisites",
      title: "준비할 계정과 모델 ID",
      body: "휴대폰 WeChat에서 [ClawBot](/wechat-clawbot)을 열 수 있는지 확인하세요. SiliconFlow 콘솔에서 API 키를 만들고 계정에 허용된 Qwen 모델의 전체 ID를 복사하세요.",
    },
    {
      id: "configure",
      title: "채널 설정과 QR 코드 연결",
      body: "1. [채널 및 모델](/app/channels)에서 채널을 추가하고 SiliconFlow를 선택하세요. OpenAI Chat Completions 프로토콜과 서버 주소가 자동으로 입력됩니다.\n2. 키를 저장하고 모델을 동기화하세요. 텍스트 모델 목록에서 사용할 Qwen 모델을 선택하고 입출력 한도를 설정한 뒤 번개 아이콘으로 연결을 테스트하세요.\n3. Wechatai의 WeChat 연결 화면에서 QR 코드를 만드세요. WeChat 설정 → 기능 → 플러그인에서 WeChat ClawBot을 열어 스캔하고, 채팅에서 `/wx status`를 보내 현재 채널과 모델을 확인하세요.",
    },
    {
      id: "model-id",
      title: "모델 ID와 권한 확인",
      body: "모델이 보이지 않으면 목록을 다시 가져오세요. 여전히 없으면 콘솔에서 복사한 전체 ID를 수동으로 추가하세요. 대소문자와 버전까지 일치해야 합니다. 테스트에 실패하면 키 권한, 계정 잔액, 접속 주소를 확인하세요.\n\n모델이 자신을 소개하는 문구만으로는 버전을 확인할 수 없습니다. 채널에 저장된 모델 ID와 `/wx status`를 확인하세요.",
    },
    {
      id: "cost-and-switch",
      title: "요금 확인과 모델 전환",
      body: "SiliconFlow는 모델 사용 토큰에 따라 청구합니다. Wechatai는 중계한 입력과 출력에 따라 별도로 크레딧을 차감합니다. 연결 테스트도 과금될 수 있습니다. [비용 계산기](/pricing#estimate)에 모델 단가와 예상 사용량을 입력해 보세요.\n\n`/wx channels`로 채널 번호를 확인하고 `/wx channel <n>`으로 선택하세요. 이어서 `/wx models`와 `/wx model <n>`으로 모델을 고르세요. n에는 목록의 번호를 넣습니다. 이전 대화는 보존되지만 새 모델에서 이어 가려면 자료를 다시 보내야 합니다.",
    },
  ],
  faq: [
    {
      question: "Alibaba Cloud Model Studio 키도 쓸 수 있나요?",
      answer:
        "네. Qwen 프리셋은 베이징 엔드포인트를 사용합니다. 다른 리전이나 전용 엔드포인트는 사용자 지정 채널을 선택하고 제공업체 문서의 주소를 입력하세요.",
    },
    {
      question: "WeChat에 답장이 오지 않으면 어떻게 하나요?",
      answer:
        "관리 화면에서 먼저 모델 연결을 테스트하세요. 성공하면 WeChat 연동 상태와 `/wx status`에 표시되는 채널 및 모델을 확인하세요.",
    },
    {
      question: "Qwen 모델에 이미지나 PDF를 보낼 수 있나요?",
      answer:
        "첨부에는 Plus가 필요합니다. 이미지는 시각 입력을 지원하는 모델을 선택하세요. 텍스트 추출이 가능한 PDF는 텍스트로 처리하며 스캔한 PDF는 먼저 OCR을 거쳐야 합니다.",
    },
  ],
  related: [
    { label: "ClawBot 지원 모델", href: "/wechat-clawbot-models" },
    { label: "WeChat에서 Kimi 사용하기", href: "/wechat-kimi" },
    { label: "WeChat에서 GLM 사용하기", href: "/wechat-glm" },
    { label: "모델 제공업체와 연결 방법", href: "/docs/model-providers" },
    { label: "채널 및 모델 설정", href: "/docs/channels-models" },
    { label: "요금 및 크레딧", href: "/pricing" },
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
