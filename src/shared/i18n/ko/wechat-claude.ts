import type { SeoPage } from "../../seo-pages";
import type { TranslationPage } from "../index";

const content: SeoPage = {
  path: "/wechat-claude",
  kind: "tutorial",
  title: "Anthropic API로 Claude를 WeChat에 연결하는 방법",
  description:
    "Anthropic Messages 채널을 설정하고 WeChat을 연동하세요. 긴 문서를 보낼 때 필요한 모델 기능과 요금 계산 방식도 확인할 수 있습니다.",
  eyebrow: "Claude × WeChat",
  h1: "Anthropic API로 Claude를 WeChat에 연결하는 방법",
  lede: "Anthropic Messages 채널을 설정하고 WeChat을 연동하세요. 긴 문서를 보낼 때 필요한 모델 기능과 요금 계산 방식도 확인할 수 있습니다.",
  answer:
    "일반 채팅에는 모델 접근 권한이 있는 개인 API 키와 WeChat ClawBot이 필요합니다. API 호출은 서버에서 처리하므로 컴퓨터를 계속 켜 둘 필요가 없습니다.",
  primaryKeyword: "Anthropic API로 Claude를 WeChat에 연결하는 방법",
  secondaryKeywords: ["Anthropic API 연결", "긴 문서 요약", "사용량에 따른 요금"],
  highlights: ["Anthropic API 연결", "긴 문서 요약", "사용량에 따른 요금"],
  sections: [
    {
      id: "two-roads",
      title: "API 채팅과 Claude Code 브리지",
      body: "대화나 요약에는 직접 API를 사용하면 됩니다. 컴퓨터의 파일을 수정하거나 명령을 실행하려면 온라인 상태의 기기에서 필요한 권한을 가진 Claude Code 같은 에이전트와 브리지를 실행해야 합니다.",
    },
    {
      id: "why-claude",
      title: "작업에 맞는 Claude 모델 선택",
      body: "사용하려는 ID의 문맥 길이, 최대 출력, 이미지 입력 지원, 키 권한과 단가를 확인하세요. Claude라는 이름이 같아도 버전에 따라 조건이 다릅니다.",
    },
    {
      id: "config",
      title: "채널 구성과 테스트",
      body: "1. Anthropic Console에서 API 키를 만들고 잔액을 확인하세요.\n2. [채널 및 모델](/app/channels)에서 Claude (Anthropic)를 선택해 Anthropic Messages 설정으로 키를 저장하고 모델 목록을 가져오세요. 모델이 없으면 전체 ID를 수동으로 추가하세요.\n3. 입출력 한도를 설정하고 번개 아이콘으로 연결을 테스트하세요. Wechatai의 WeChat 연결 화면에서 QR 코드를 만드세요. WeChat 설정 → 기능 → 플러그인에서 WeChat ClawBot을 열어 스캔하고, 채팅에서 `/wx status`를 보내 현재 채널과 모델을 확인하세요.",
    },
    {
      id: "long-context",
      title: "긴 자료를 보내는 방법",
      body: "문서별로 `/wx new`를 보내 세션을 열고 장 단위로 나눠 보내세요. 요약 형식과 길이를 지정하면 좋습니다. [첨부 파일](/docs/attachments)에는 Plus가 필요합니다. 이미지는 시각 입력 지원 모델을 사용하고 스캔한 PDF는 먼저 OCR로 처리하세요.",
    },
    {
      id: "cost",
      title: "비용 계산",
      body: "Anthropic은 API 토큰에 대해 청구하고 Wechatai는 중계 크레딧을 계산합니다. 크레딧 계산 시 출력 토큰의 가중치는 입력의 8배입니다. [비용 계산기](/pricing#estimate)에 실제 단가와 사용량을 입력하세요.",
    },
  ],
  faq: [
    {
      question: "Claude 구독으로 API를 이용할 수 있나요?",
      answer:
        "채팅 구독과 API 요금은 별도입니다. Anthropic Console에서 키를 만들고 API 잔액을 확인하세요.",
    },
    {
      question: "다른 모델로 전환하려면 어떻게 하나요?",
      answer:
        "`/wx channels`로 채널 번호를 확인하고 `/wx channel <n>`으로 선택하세요. 이어서 `/wx models`와 `/wx model <n>`으로 모델을 고르세요. n에는 목록의 번호를 넣습니다. 이전 대화는 보존되지만 새 모델에서 이어 가려면 자료를 다시 보내야 합니다.",
    },
    {
      question: "외부 중계 채널을 사용할 때 무엇을 확인하나요?",
      answer:
        "운영 주체, API 키 보관 방식과 메시지 전송 경로를 확인하세요. 프로토콜과 Base URL은 제공업체 문서에 맞춰 설정하세요.",
    },
  ],
  related: [
    { label: "ClawBot 지원 모델", href: "/wechat-clawbot-models" },
    { label: "WeChat에서 DeepSeek 사용하기", href: "/wechat-deepseek" },
    { label: "WeChat에서 GPT 사용하기", href: "/wechat-gpt" },
    { label: "개인 API 키로 연결하기", href: "/bring-your-own-api-key" },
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
