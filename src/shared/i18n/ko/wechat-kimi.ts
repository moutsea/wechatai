import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-kimi",
  kind: "tutorial",
  title: "KimiSeek로 Kimi를 WeChat에 연결하는 방법",
  description:
    "KimiSeek 계정을 연동해 채널을 가져오고, 사용 가능한 Kimi 모델을 테스트한 뒤 WeChat에서 대화를 시작하세요.",
  eyebrow: "Kimi × WeChat",
  h1: "KimiSeek로 Kimi를 WeChat에 연결하는 방법",
  lede: "KimiSeek 계정을 연동해 채널을 가져오고, 사용 가능한 Kimi 모델을 테스트한 뒤 WeChat에서 대화를 시작하세요.",
  answer:
    "KimiSeek 계정을 연결하면 Wechatai가 채널을 가져오고 모델 동기화를 시도합니다. 이 방식에서는 API 키를 직접 입력할 필요가 없습니다.",
  primaryKeyword: "KimiSeek로 Kimi를 WeChat에 연결하는 방법",
  secondaryKeywords: ["KimiSeek 계정 연동", "텍스트 모델 확인", "ClawBot QR 연결"],
  highlights: ["KimiSeek 계정 연동", "텍스트 모델 확인", "ClawBot QR 연결"],
  sections: [
    {
      id: "kimi-and-kimiseek",
      title: "Kimi와 KimiSeek의 역할",
      body: "Kimi는 Moonshot AI의 모델 제품군입니다. KimiSeek는 계정을 연결하고 채널을 가져오는 경로입니다. 가져온 채널은 관리 화면에서 다른 채널처럼 확인하고 테스트할 수 있습니다.",
    },
    {
      id: "import-steps",
      title: "채널 가져오기와 연결 테스트",
      body: "1. [채널 및 모델](/app/channels)에서 채널을 추가하고 제공업체 옆의 KimiSeek 원클릭 가져오기를 선택하세요. 열린 페이지에서 계정 연동을 마치세요.\n2. 관리 화면으로 돌아와 동기화된 Kimi 텍스트 모델을 선택하고 번개 아이콘으로 연결을 테스트하세요.\n3. Wechatai의 WeChat 연결 화면에서 QR 코드를 만드세요. WeChat 설정 → 기능 → 플러그인에서 WeChat ClawBot을 열어 스캔하고, 채팅에서 `/wx status`를 보내 현재 채널과 모델을 확인하세요.",
    },
    {
      id: "models-and-cost",
      title: "사용 가능한 모델과 요금",
      body: "계정 연동만으로는 모델을 호출하거나 크레딧을 사용하지 않습니다. 연결 테스트나 대화에 사용한 모델 요금은 KimiSeek 청구서에서, 중계 크레딧은 Wechatai 사용 내역에서 확인하세요.",
    },
    {
      id: "diagnose",
      title: "가져온 뒤 모델이 보이지 않을 때",
      body: "목록을 다시 가져오세요. KimiSeek 문서에서 ID를 확인하고 계정 권한을 점검한 뒤 필요하면 모델을 수동으로 추가해 테스트하세요. `/wx channels`로 채널 번호를 확인하고 `/wx channel <n>`으로 선택하세요. 이어서 `/wx models`와 `/wx model <n>`으로 모델을 고르세요. n에는 목록의 번호를 넣습니다. 이전 대화는 보존되지만 새 모델에서 이어 가려면 자료를 다시 보내야 합니다.",
    },
  ],
  faq: [
    {
      question: "Moonshot AI 키를 이미 갖고 있어요. 사용할 수 있나요?",
      answer:
        "네. Kimi (Moonshot AI) 프리셋에 키를 저장하고 모델을 동기화한 뒤 테스트하세요. 이 경우 Moonshot AI에서 모델 사용료를 청구합니다.",
    },
    {
      question: "가져오면 ClawBot도 활성화되나요?",
      answer:
        "가져오기는 모델 채널만 설정합니다. WeChat 설정에서 플러그인이 보이는지 확인하세요.",
    },
  ],
  related: [
    { label: "WeChat ClawBot 연결 조건", href: "/wechat-clawbot" },
    { label: "ClawBot 지원 모델", href: "/wechat-clawbot-models" },
    { label: "WeChat에서 Qwen 사용하기", href: "/wechat-qwen" },
    { label: "WeChat에서 GLM 사용하기", href: "/wechat-glm" },
    { label: "개인 API 키로 연결하기", href: "/bring-your-own-api-key" },
    { label: "모델 제공업체와 연결 방법", href: "/docs/model-providers" },
    { label: "채널 및 모델 설정", href: "/docs/channels-models" },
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
