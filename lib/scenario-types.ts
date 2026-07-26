export type CalculatorType =
  | "compare"
  | "tokens"
  | "media"
  | "stack"
  | "annual";

export type ScenarioToolInput = {
  id: string;
  name: string;
  description: string;
  price: number;
  selected: boolean;
  features: string[];
  color: string;
};

export type CompareInputs = {
  members: number;
  personalSeatPrice: number;
  teamBasePrice: number;
  teamIncludedSeats: number;
  teamAdditionalSeatPrice: number;
  teamMinimumSeats: number;
  apiMembers: number;
  seatPrice: number;
  requestsPerMember: number;
  inputTokens: number;
  outputTokens: number;
  premiumShare: number;
};

export type TokensInputs = {
  inputMillions: number;
  outputMillions: number;
  selectedModelIds: string[];
};

export type MediaInputs = {
  projects: number;
  imageCount: number;
  imagePrice: number;
  videoCount: number;
  secondsPerVideo: number;
  videoRate: number;
  retryRate: number;
};

export type StackInputs = {
  tools: ScenarioToolInput[];
};

export type AnnualInputs = {
  monthlyPrice: number;
  annualPrice: number;
  switchingCost: number;
  seats: number;
};

export type CalculatorInputMap = {
  compare: CompareInputs;
  tokens: TokensInputs;
  media: MediaInputs;
  stack: StackInputs;
  annual: AnnualInputs;
};

export type WorkspaceInputs = {
  [K in CalculatorType]: CalculatorInputMap[K];
};

export type ScenarioMetric = {
  key: string;
  label: string;
  value: number | string | null;
  format: "usd" | "number" | "percent" | "text";
};

export type ScenarioSummary = {
  monthlyCost: number | null;
  annualCost: number | null;
  threeYearCost: number | null;
  savings: number | null;
  recommendation: string;
  breakEvenLabel: string;
  metrics: ScenarioMetric[];
};

export type PriceSnapshotRate = {
  id: string;
  provider: string;
  product: string;
  unit: string;
  price: number;
  secondaryPrice?: number;
  lastVerifiedAt: string;
  sourceUrl: string;
};

export type ScenarioManualRate = {
  key: string;
  label: string;
  value: number;
  unit: string;
};

export type ScenarioModelRate = {
  id: string;
  provider: string;
  name: string;
  input: number;
  output: number;
  unit: "1M tokens";
  lastVerifiedAt: string;
  sourceUrl: string;
};

export type ScenarioPriceSnapshot = {
  mode: "manual";
  catalogMode: "fallback" | "supabase";
  verifiedAt: string;
  oldestVerifiedAt: string;
  capturedAt: string;
  inputMode: "manual_with_verified_defaults";
  rates: PriceSnapshotRate[];
  manualRates: ScenarioManualRate[];
  modelRates: ScenarioModelRate[];
};

export type SavedScenario = {
  id: string;
  name: string;
  description?: string | null;
  calculatorType: CalculatorType;
  inputs: CalculatorInputMap[CalculatorType];
  results: Record<string, unknown>;
  summary: ScenarioSummary;
  priceSnapshot: ScenarioPriceSnapshot;
  currency: string;
  calculationEngineVersion: string;
  scenarioSchemaVersion: number;
  calculatedAt: string;
  createdAt: string;
  updatedAt: string;
};

export const DEFAULT_TOOLS: ScenarioToolInput[] = [
  {
    id: "chatgpt-business",
    name: "ChatGPT Business",
    description: "AI 업무 · 데이터 분석",
    price: 25,
    selected: true,
    features: ["AI 작성", "파일 분석", "데이터 분석", "검색"],
    color: "#70d7a0",
  },
  {
    id: "claude-team",
    name: "Claude Team",
    description: "AI 업무 · 프로젝트",
    price: 25,
    selected: true,
    features: ["AI 작성", "파일 분석", "프로젝트", "검색"],
    color: "#f0a66a",
  },
  {
    id: "notion-business",
    name: "Notion Business",
    description: "문서 · 프로젝트 · AI",
    price: 24,
    selected: true,
    features: ["문서", "프로젝트", "AI 작성", "검색"],
    color: "#8ea8ff",
  },
  {
    id: "slack-business-plus",
    name: "Slack Business+",
    description: "메시징 · 미팅 · AI 검색",
    price: 18,
    selected: true,
    features: ["메시징", "미팅", "파일 분석", "검색"],
    color: "#c6a7f7",
  },
];

export const DEFAULT_WORKSPACE_INPUTS: WorkspaceInputs = {
  compare: {
    members: 5,
    personalSeatPrice: 24,
    teamBasePrice: 60,
    teamIncludedSeats: 3,
    teamAdditionalSeatPrice: 15,
    teamMinimumSeats: 3,
    apiMembers: 8,
    seatPrice: 20,
    requestsPerMember: 600,
    inputTokens: 1200,
    outputTokens: 450,
    premiumShare: 20,
  },
  tokens: {
    inputMillions: 80,
    outputMillions: 20,
    selectedModelIds: [
      "gpt-5.6-luna",
      "gpt-5.6-terra",
      "gpt-5.6-sol",
      "claude-opus-4.8",
    ],
  },
  media: {
    projects: 4,
    imageCount: 20,
    imagePrice: 0.053,
    videoCount: 3,
    secondsPerVideo: 8,
    videoRate: 0.1,
    retryRate: 0.25,
  },
  stack: {
    tools: DEFAULT_TOOLS,
  },
  annual: {
    monthlyPrice: 24,
    annualPrice: 240,
    switchingCost: 0,
    seats: 5,
  },
};
