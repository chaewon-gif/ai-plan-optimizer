export type PriceCategory =
  | "subscription"
  | "text-api"
  | "image-api"
  | "video-api"
  | "saas";

export type PriceRecord = {
  id: string;
  provider: string;
  product: string;
  category: PriceCategory;
  unit: string;
  price: number;
  secondaryPrice?: number;
  secondaryLabel?: string;
  minimumSeats?: number;
  lastVerifiedAt: string;
  sourceUrl: string;
  note?: string;
  availableUntil?: string;
};

export type ModelRate = {
  id: string;
  provider: string;
  name: string;
  input: number;
  output: number;
  tone: "mint" | "violet" | "blue" | "amber";
  sourceUrl: string;
};

export const LAST_VERIFIED_AT = "2026-07-27";
export const SORA_2_SUNSET_AT = "2026-09-24T00:00:00Z";

export const MODEL_RATES: ModelRate[] = [
  {
    id: "gpt-5.6-luna",
    provider: "OpenAI",
    name: "GPT-5.6 Luna",
    input: 1,
    output: 6,
    tone: "mint",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "gpt-5.6-terra",
    provider: "OpenAI",
    name: "GPT-5.6 Terra",
    input: 2.5,
    output: 15,
    tone: "blue",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "gpt-5.6-sol",
    provider: "OpenAI",
    name: "GPT-5.6 Sol",
    input: 5,
    output: 30,
    tone: "violet",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "claude-opus-4.8",
    provider: "Anthropic",
    name: "Claude Opus 4.8",
    input: 5,
    output: 25,
    tone: "amber",
    sourceUrl:
      "https://platform.claude.com/docs/en/about-claude/models/overview",
  },
];

export const FALLBACK_PRICES: PriceRecord[] = [
  {
    id: "chatgpt-plus",
    provider: "OpenAI",
    product: "ChatGPT Plus",
    category: "subscription",
    unit: "사용자 / 월",
    price: 20,
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl:
      "https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus",
    note: "API 사용료는 별도",
  },
  {
    id: "chatgpt-business",
    provider: "OpenAI",
    product: "ChatGPT Business",
    category: "subscription",
    unit: "사용자 / 월",
    price: 25,
    secondaryPrice: 20,
    secondaryLabel: "연간 결제 시 월 환산",
    minimumSeats: 2,
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl:
      "https://help.openai.com/en/articles/8792536-manage-billing-on-the-chatgpt-business-subscription-plan",
    note: "표준 좌석 최소 2개",
  },
  {
    id: "claude-pro",
    provider: "Anthropic",
    product: "Claude Pro",
    category: "subscription",
    unit: "사용자 / 월",
    price: 20,
    secondaryPrice: 200 / 12,
    secondaryLabel: "연간 $200의 월 환산",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl:
      "https://support.claude.com/en/articles/11049762-choose-a-claude-plan",
    note: "API 사용료는 별도",
  },
  {
    id: "claude-team-standard",
    provider: "Anthropic",
    product: "Claude Team Standard",
    category: "subscription",
    unit: "사용자 / 월",
    price: 25,
    secondaryPrice: 20,
    secondaryLabel: "연간 결제 시 월 환산",
    minimumSeats: 2,
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl:
      "https://support.claude.com/en/articles/9266767-what-is-the-team-plan",
    note: "최소 2석",
  },
  {
    id: "gpt-5.6-luna-input",
    provider: "OpenAI",
    product: "GPT-5.6 Luna · 입력",
    category: "text-api",
    unit: "1M 토큰",
    price: 1,
    secondaryPrice: 6,
    secondaryLabel: "출력 1M 토큰",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "gpt-5.6-terra-input",
    provider: "OpenAI",
    product: "GPT-5.6 Terra · 입력",
    category: "text-api",
    unit: "1M 토큰",
    price: 2.5,
    secondaryPrice: 15,
    secondaryLabel: "출력 1M 토큰",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "gpt-5.6-sol-input",
    provider: "OpenAI",
    product: "GPT-5.6 Sol · 입력",
    category: "text-api",
    unit: "1M 토큰",
    price: 5,
    secondaryPrice: 30,
    secondaryLabel: "출력 1M 토큰",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    id: "claude-opus-4.8-input",
    provider: "Anthropic",
    product: "Claude Opus 4.8 · 입력",
    category: "text-api",
    unit: "1M 토큰",
    price: 5,
    secondaryPrice: 25,
    secondaryLabel: "출력 1M 토큰",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl:
      "https://platform.claude.com/docs/en/about-claude/models/overview",
  },
  {
    id: "gpt-image-2-medium",
    provider: "OpenAI",
    product: "GPT Image 2 · 1024² 중간",
    category: "image-api",
    unit: "이미지 1장",
    price: 0.053,
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl:
      "https://developers.openai.com/api/docs/guides/image-generation",
    note: "출력 추정가 · 입력 토큰 별도",
  },
  {
    id: "sora-2-720p",
    provider: "OpenAI",
    product: "Sora 2 · 720p",
    category: "video-api",
    unit: "생성 영상 1초",
    price: 0.1,
    secondaryPrice: 0.05,
    secondaryLabel: "Batch 초당 단가",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    note: "Sora 2·Videos API 2026-09-24 종료 예정 · 공식 대체 모델 없음",
    availableUntil: SORA_2_SUNSET_AT,
  },
  {
    id: "notion-plus",
    provider: "Notion",
    product: "Notion Plus",
    category: "saas",
    unit: "사용자 / 월",
    price: 12,
    secondaryPrice: 10,
    secondaryLabel: "연간 결제 시 월 환산",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://www.notion.com/pricing",
  },
  {
    id: "notion-business",
    provider: "Notion",
    product: "Notion Business",
    category: "saas",
    unit: "사용자 / 월",
    price: 24,
    secondaryPrice: 20,
    secondaryLabel: "연간 결제 시 월 환산",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://www.notion.com/pricing",
  },
  {
    id: "slack-pro",
    provider: "Slack",
    product: "Slack Pro",
    category: "saas",
    unit: "사용자 / 월",
    price: 8.75,
    secondaryPrice: 7.25,
    secondaryLabel: "연간 결제 시 월 환산",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://slack.com/pricing",
    note: "활성 사용자 기준",
  },
  {
    id: "slack-business-plus",
    provider: "Slack",
    product: "Slack Business+",
    category: "saas",
    unit: "사용자 / 월",
    price: 18,
    secondaryPrice: 15,
    secondaryLabel: "연간 결제 시 월 환산",
    lastVerifiedAt: LAST_VERIFIED_AT,
    sourceUrl: "https://slack.com/pricing",
    note: "활성 사용자 기준",
  },
];

export const PRICE_CHANGES = [
  {
    date: "2026-09-24",
    provider: "OpenAI",
    product: "Sora 2 API",
    change: "Sora 2·Videos API 종료 예정 · 공식 대체 모델 없음",
  },
  {
    date: "2026-04-02",
    provider: "OpenAI",
    product: "ChatGPT Business",
    change: "월간·연간 표준 좌석 가격 각각 $5 인하",
  },
  {
    date: "2025-06-17",
    provider: "Slack",
    product: "Slack Business+",
    change: "월 $18 · 연간 결제 시 월 환산 $15로 인상",
  },
];

export const CATEGORY_LABELS: Record<PriceCategory, string> = {
  subscription: "AI 정액제",
  "text-api": "텍스트 API",
  "image-api": "이미지 API",
  "video-api": "영상 API",
  saas: "업무 SaaS",
};
