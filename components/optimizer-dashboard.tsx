"use client";

import {
  ArrowUpRight,
  BarChart3,
  Bot,
  CalendarClock,
  Check,
  ChevronRight,
  CircleDollarSign,
  Database,
  ExternalLink,
  FileStack,
  Film,
  FolderClock,
  Gauge,
  History,
  Layers3,
  LineChart,
  Link2,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Users,
  X,
} from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

import {
  annualPlanEconomics,
  duplicateFeatureCost,
  formatUsd,
  mediaProjectCost,
  mixedModelRates,
  subscriptionVsApi,
  teamPlanComparison,
  tokenPortfolioCost,
} from "@/lib/calculations.mjs";
import { ArticleAd } from "@/components/ads/ArticleAd";
import { BottomAd } from "@/components/ads/BottomAd";
import { ResultAd } from "@/components/ads/ResultAd";
import {
  CalculatorGuide,
  type CalculatorGuideView,
} from "@/components/calculator-guide";
import { ScenarioWorkspace } from "@/components/scenarios/ScenarioWorkspace";
import {
  TurnstileGate,
  type TurnstileGateHandle,
} from "@/components/security/TurnstileGate";
import {
  CATEGORY_LABELS,
  FALLBACK_PRICES,
  LAST_VERIFIED_AT,
  MODEL_RATES,
  PRICE_CHANGES,
  type PriceCategory,
  type PriceRecord,
} from "@/lib/pricing-data";
import {
  CALCULATION_ENGINE_VERSION,
  SCENARIO_SCHEMA_VERSION,
  calculateScenario,
  cloneSerializable,
  createPriceSnapshot,
  mergeKnownShape,
  normalizeSavedScenario,
  sanitizeScenarioInputs,
  toJsonSafe,
  toggleScenarioSelection,
} from "@/lib/scenarios.mjs";
import {
  DEFAULT_WORKSPACE_INPUTS,
  type AnnualInputs,
  type CalculatorInputMap,
  type CalculatorType,
  type CompareInputs,
  type MediaInputs,
  type SavedScenario,
  type StackInputs,
  type TokensInputs,
  type WorkspaceInputs,
} from "@/lib/scenario-types";
import {
  getSupabaseBrowserClient,
  type SupabaseBrowserConfig,
} from "@/lib/supabase/client";
import { trackEvent } from "@/lib/telemetry";

type ViewKey =
  | "compare"
  | "tokens"
  | "media"
  | "stack"
  | "annual"
  | "sources";

export type DashboardView = ViewKey;

function isPriceCurrentlyAvailable(
  price: PriceRecord,
  checkedAt = Date.now(),
) {
  if (!price.availableUntil) return true;
  const availableUntil = Date.parse(price.availableUntil);
  return !Number.isFinite(availableUntil) || checkedAt < availableUntil;
}

const CALCULATOR_VIEWS: CalculatorGuideView[] = [
  "compare",
  "tokens",
  "media",
  "stack",
  "annual",
];

function isCalculatorView(view: ViewKey): view is CalculatorGuideView {
  return CALCULATOR_VIEWS.includes(view as CalculatorGuideView);
}

type NavItem = {
  id: ViewKey;
  label: string;
  eyebrow: string;
  icon: ComponentType<{ className?: string }>;
};

const NAV_ITEMS: NavItem[] = [
  {
    id: "compare",
    label: "플랜 비교",
    eyebrow: "구독 vs 사용량",
    icon: Gauge,
  },
  {
    id: "tokens",
    label: "모델 비용",
    eyebrow: "토큰 포트폴리오",
    icon: Bot,
  },
  {
    id: "media",
    label: "콘텐츠 생성",
    eyebrow: "이미지 · 영상",
    icon: Film,
  },
  {
    id: "stack",
    label: "SaaS 중복",
    eyebrow: "기능 겹침",
    icon: Layers3,
  },
  {
    id: "annual",
    label: "연간 할인",
    eyebrow: "선결제 회수",
    icon: CalendarClock,
  },
  {
    id: "sources",
    label: "가격 데이터",
    eyebrow: "출처 · 변경 이력",
    icon: Database,
  },
];

const VIEW_COPY: Record<
  ViewKey,
  { eyebrow: string; title: string; description: string }
> = {
  compare: {
    eyebrow: "DECISION WORKSPACE",
    title: "지금 결제하려는 플랜, 숫자로 먼저 확인하세요.",
    description:
      "팀 규모와 실제 사용량을 바꾸면 정액제·팀 플랜·API의 월 비용과 손익분기점이 즉시 다시 계산됩니다.",
  },
  tokens: {
    eyebrow: "MODEL PORTFOLIO",
    title: "모델 선택보다 중요한 건, 모델 비율입니다.",
    description:
      "입력과 출력 토큰을 분리해 최신 모델별 월 비용과 가장 큰 비용 기여 구간을 비교합니다.",
  },
  media: {
    eyebrow: "MEDIA ESTIMATOR",
    title: "한 장의 이미지보다, 승인까지의 시도 횟수를 계산하세요.",
    description:
      "재생성률과 영상 초당 단가를 포함해 프로젝트당·월간 예상 생성비를 산출합니다.",
  },
  stack: {
    eyebrow: "STACK AUDIT",
    title: "기능은 겹치는데, 청구서는 따로 오고 있지 않나요?",
    description:
      "선택한 SaaS의 기능별 비용을 균등 배분해 설명 가능한 중복 비용을 추정합니다.",
  },
  annual: {
    eyebrow: "COMMITMENT CHECK",
    title: "할인율보다 먼저 봐야 할 건, 현금 회수 시점입니다.",
    description:
      "연간 선결제액이 월 결제 누계를 앞서는 시점과 전환 비용 회수 기간을 나눠 보여줍니다.",
  },
  sources: {
    eyebrow: "PRICE INTELLIGENCE",
    title: "가격의 신뢰도까지 제품의 일부로 만드세요.",
    description:
      "마지막 검증 날짜, 공식 가격표 출처, 변경 이력을 한 화면에서 추적합니다.",
  },
};

function NumberField({
  label,
  value,
  onChange,
  suffix,
  min = 0,
  max,
  step = 1,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}) {
  const id = useId();

  return (
    <label htmlFor={id} className="block">
      <span className="mb-2 flex items-center justify-between gap-3 text-[13px] font-semibold text-[#35453b]">
        {label}
        {hint ? (
          <span className="font-normal text-[#87938c]">{hint}</span>
        ) : null}
      </span>
      <span className="group flex h-12 items-center rounded-xl border border-[#dfe5df] bg-white px-3 shadow-[0_1px_0_rgba(20,40,28,0.03)] transition focus-within:border-[#54b97d] focus-within:ring-4 focus-within:ring-[#b8efcb]/30">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            if (!Number.isFinite(parsed)) return;
            const bounded = Math.min(
              max ?? Number.POSITIVE_INFINITY,
              Math.max(min, parsed),
            );
            onChange(bounded);
          }}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tabular-nums text-[#17221c] outline-none"
        />
        {suffix ? (
          <span className="ml-2 whitespace-nowrap text-xs font-medium text-[#7c8981]">
            {suffix}
          </span>
        ) : null}
      </span>
    </label>
  );
}

function SectionTitle({
  icon: Icon,
  eyebrow,
  title,
  aside,
}: {
  icon: ComponentType<{ className?: string }>;
  eyebrow: string;
  title: string;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 items-center justify-center rounded-xl bg-[#ebf7ef] text-[#26794a]">
          <Icon className="size-4.5" />
        </span>
        <div>
          <p className="text-[10px] font-bold tracking-[0.16em] text-[#8a968e]">
            {eyebrow}
          </p>
          <h2 className="mt-1 text-[17px] font-bold tracking-[-0.025em] text-[#17221c]">
            {title}
          </h2>
        </div>
      </div>
      {aside}
    </div>
  );
}

function CostBar({
  label,
  value,
  max,
  color,
  muted,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  muted?: string;
}) {
  const width = max > 0 ? Math.max(4, Math.min(100, (value / max) * 100)) : 4;

  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#27352d]">{label}</p>
          {muted ? (
            <p className="mt-0.5 text-[11px] text-[#8b968f]">{muted}</p>
          ) : null}
        </div>
        <span className="font-mono text-sm font-semibold tabular-nums text-[#17221c]">
          {formatUsd(value)}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[#edf0ed]">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${width}%`, background: color }}
        />
      </div>
    </div>
  );
}

function Insight({
  tone = "mint",
  icon: Icon = Sparkles,
  title,
  children,
}: {
  tone?: "mint" | "blue" | "amber";
  icon?: ComponentType<{ className?: string }>;
  title: string;
  children: ReactNode;
}) {
  const tones = {
    mint: "border-[#c9ead4] bg-[#f1faf4] text-[#246c43]",
    blue: "border-[#d4defa] bg-[#f3f6ff] text-[#4863ad]",
    amber: "border-[#f0dfc1] bg-[#fff8eb] text-[#8a5d1b]",
  };

  return (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="text-xs font-bold">{title}</p>
          <div className="mt-1 text-xs leading-5 text-[#5b675f]">{children}</div>
        </div>
      </div>
    </div>
  );
}

function CompareView({
  inputs,
  onChange,
}: {
  inputs: CompareInputs;
  onChange: (inputs: CompareInputs) => void;
}) {
  const {
    members,
    personalSeatPrice,
    teamBasePrice,
    teamIncludedSeats,
    teamAdditionalSeatPrice,
    teamMinimumSeats,
    apiMembers,
    seatPrice,
    requestsPerMember,
    inputTokens,
    outputTokens,
    premiumShare,
  } = inputs;
  const update =
    <K extends keyof CompareInputs>(key: K) =>
    (value: CompareInputs[K]) =>
      onChange({ ...inputs, [key]: value });
  const setMembers = update("members");
  const setPersonalSeatPrice = update("personalSeatPrice");
  const setTeamBasePrice = update("teamBasePrice");
  const setTeamIncludedSeats = update("teamIncludedSeats");
  const setTeamAdditionalSeatPrice = update("teamAdditionalSeatPrice");
  const setTeamMinimumSeats = update("teamMinimumSeats");
  const setApiMembers = update("apiMembers");
  const setSeatPrice = update("seatPrice");
  const setRequestsPerMember = update("requestsPerMember");
  const setInputTokens = update("inputTokens");
  const setOutputTokens = update("outputTokens");
  const setPremiumShare = update("premiumShare");

  const team = useMemo(
    () =>
      teamPlanComparison({
        members,
        personalSeatPrice,
        teamBasePrice,
        teamIncludedSeats,
        teamAdditionalSeatPrice,
        teamMinimumBilledSeats: teamMinimumSeats,
      }),
    [
      members,
      personalSeatPrice,
      teamAdditionalSeatPrice,
      teamBasePrice,
      teamIncludedSeats,
      teamMinimumSeats,
    ],
  );

  const blendedRates = useMemo(
    () =>
      mixedModelRates({
        efficientModel: MODEL_RATES[0],
        premiumModel: MODEL_RATES[1],
        premiumShare: premiumShare / 100,
      }),
    [premiumShare],
  );

  const api = useMemo(
    () =>
      subscriptionVsApi({
        members: apiMembers,
        seatPrice,
        requestsPerMember,
        inputTokensPerRequest: inputTokens,
        outputTokensPerRequest: outputTokens,
        inputPricePerMillion: blendedRates.input,
        outputPricePerMillion: blendedRates.output,
      }),
    [
      apiMembers,
      blendedRates.input,
      blendedRates.output,
      inputTokens,
      outputTokens,
      requestsPerMember,
      seatPrice,
    ],
  );

  const maxTeamCost = Math.max(team.personalCost, team.teamCost, 1);
  const maxApiCost = Math.max(api.subscriptionCost, api.apiCost, 1);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)]">
      <div className="space-y-5">
        <section className="panel">
          <SectionTitle
            icon={Users}
            eyebrow="SEAT BREAK-EVEN"
            title="개인 플랜과 팀 플랜"
            aside={
              <span className="status-pill">
                {team.breakevenSeats
                  ? `${team.breakevenSeats}명부터 교차`
                  : "교차점 없음"}
              </span>
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberField
              label="팀 인원"
              value={members}
              onChange={setMembers}
              suffix="명"
              min={1}
            />
            <NumberField
              label="개인 플랜 단가"
              value={personalSeatPrice}
              onChange={setPersonalSeatPrice}
              suffix="$/인"
              step={0.5}
            />
            <NumberField
              label="팀 기본요금"
              value={teamBasePrice}
              onChange={setTeamBasePrice}
              suffix="$/월"
              step={1}
            />
            <NumberField
              label="기본 포함 좌석"
              value={teamIncludedSeats}
              onChange={setTeamIncludedSeats}
              suffix="석"
              min={0}
            />
            <NumberField
              label="추가 좌석 단가"
              value={teamAdditionalSeatPrice}
              onChange={setTeamAdditionalSeatPrice}
              suffix="$/석"
              step={0.5}
            />
            <NumberField
              label="최소 결제 좌석"
              value={teamMinimumSeats}
              onChange={setTeamMinimumSeats}
              suffix="석"
              min={1}
            />
          </div>
        </section>

        <section className="panel">
          <SectionTitle
            icon={Bot}
            eyebrow="SUBSCRIPTION VS API"
            title="정액제와 API 사용"
            aside={
              <span className="status-pill">
                Luna {100 - premiumShare}% · Terra {premiumShare}%
              </span>
            }
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <NumberField
              label="활성 사용자"
              value={apiMembers}
              onChange={setApiMembers}
              suffix="명"
              min={1}
            />
            <NumberField
              label="정액제 단가"
              value={seatPrice}
              onChange={setSeatPrice}
              suffix="$/인"
              step={1}
            />
            <NumberField
              label="1인 월 요청"
              value={requestsPerMember}
              onChange={setRequestsPerMember}
              suffix="회"
              step={50}
            />
            <NumberField
              label="요청당 입력"
              value={inputTokens}
              onChange={setInputTokens}
              suffix="토큰"
              step={100}
            />
            <NumberField
              label="요청당 출력"
              value={outputTokens}
              onChange={setOutputTokens}
              suffix="토큰"
              step={50}
            />
            <div>
              <div className="mb-2 flex items-center justify-between text-[13px] font-semibold text-[#35453b]">
                고급 모델 비율
                <span className="font-mono text-xs text-[#26794a]">
                  {premiumShare}%
                </span>
              </div>
              <div className="flex h-12 items-center rounded-xl border border-[#dfe5df] bg-white px-3">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={premiumShare}
                  onChange={(event) =>
                    setPremiumShare(Number(event.target.value))
                  }
                  aria-label="고급 모델 비율"
                  className="range-control"
                />
              </div>
            </div>
          </div>
          <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-[#7d8981]">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            구독과 API는 제공 기능·한도가 다릅니다. 이 비교는 동일한 업무량을
            현금 비용으로 환산한 의사결정 보조값입니다.
          </p>
        </section>
      </div>

      <aside className="space-y-5 xl:sticky xl:top-5 xl:self-start">
        <section className="overflow-hidden rounded-[22px] bg-[#18231d] p-5 text-white shadow-[0_18px_50px_rgba(20,40,28,0.16)] sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#9fb0a5]">
                RECOMMENDATION
              </p>
              <h2 className="mt-2 text-xl font-bold tracking-[-0.03em]">
                {team.recommendation === "team"
                  ? "팀 플랜이 유리합니다"
                  : team.recommendation === "personal"
                    ? "개인 플랜이 유리합니다"
                    : "두 플랜의 비용이 같습니다"}
              </h2>
            </div>
            <span className="flex size-10 items-center justify-center rounded-full bg-[#b8efcb] text-[#183624]">
              <TrendingDown className="size-5" />
            </span>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="text-[11px] text-[#aebbb2]">월 절감액</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                {formatUsd(team.savings)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="text-[11px] text-[#aebbb2]">팀 1인당</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                {formatUsd(team.teamPerUser)}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            <CostBar
              label="개인 플랜 합계"
              value={team.personalCost}
              max={maxTeamCost}
              color="#f3b36f"
              muted={`${members}명 × ${formatUsd(personalSeatPrice)}`}
            />
            <CostBar
              label="팀 플랜 합계"
              value={team.teamCost}
              max={maxTeamCost}
              color="#8ee0ab"
              muted={`${teamIncludedSeats}석 포함 · 추가 ${formatUsd(teamAdditionalSeatPrice)}`}
            />
          </div>

          <div className="mt-6 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#aebbb2]">최초 손익분기</span>
              <strong>
                {team.breakevenSeats
                  ? `${team.breakevenSeats}명`
                  : "현재 조건에서는 없음"}
              </strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.16em] text-[#8a968e]">
                USAGE DECISION
              </p>
              <h3 className="mt-1 text-base font-bold text-[#17221c]">
                {api.recommendation === "api"
                  ? "현재는 API가 더 경제적"
                  : "현재는 정액제가 더 경제적"}
              </h3>
            </div>
            <span className="rounded-full bg-[#e8f7ed] px-3 py-1.5 font-mono text-xs font-semibold text-[#26794a]">
              -{formatUsd(api.savings)}
            </span>
          </div>

          <div className="mt-6 space-y-5">
            <CostBar
              label="정액제"
              value={api.subscriptionCost}
              max={maxApiCost}
              color="#879cf0"
              muted={`${apiMembers}명 × ${formatUsd(seatPrice)}`}
            />
            <CostBar
              label="API 종량제"
              value={api.apiCost}
              max={maxApiCost}
              color="#63c98d"
              muted={`월 ${Math.round(api.monthlyRequests).toLocaleString("ko-KR")}회`}
            />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#e7ebe7] pt-5">
            <div>
              <p className="text-[11px] text-[#87938b]">요청당 API</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#26342c]">
                {formatUsd(
                  api.apiCost / Math.max(1, api.monthlyRequests),
                  5,
                )}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#87938b]">1인 손익분기 요청</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#26342c]">
                {Math.round(api.breakevenRequestsPerMember).toLocaleString(
                  "ko-KR",
                )}
                회
              </p>
            </div>
          </div>
        </section>
      </aside>
    </div>
  );
}

function TokensView({
  inputs,
  onChange,
}: {
  inputs: TokensInputs;
  onChange: (inputs: TokensInputs) => void;
}) {
  const {
    inputMillions,
    outputMillions,
    selectedModelIds: selectedModels,
  } = inputs;
  const setInputMillions = (value: number) =>
    onChange({ ...inputs, inputMillions: value });
  const setOutputMillions = (value: number) =>
    onChange({ ...inputs, outputMillions: value });

  const results = useMemo(
    () =>
      tokenPortfolioCost({
        inputMillions,
        outputMillions,
        models: MODEL_RATES.filter((model) =>
          selectedModels.includes(model.id),
        ),
      }).sort(
        (a: { total: number }, b: { total: number }) => a.total - b.total,
      ),
    [inputMillions, outputMillions, selectedModels],
  );

  const cheapest = results[0];
  const mostExpensive = results.at(-1);
  const maxCost = Math.max(
    ...results.map((result: { total: number }) => result.total),
    1,
  );
  const toneColor = {
    mint: "#62c98c",
    violet: "#a78bd8",
    blue: "#7f9be8",
    amber: "#e3a15f",
  };

  const toggleModel = (id: string) => {
    const selectedModelIds = selectedModels.includes(id)
      ? selectedModels.length > 1
        ? selectedModels.filter((modelId) => modelId !== id)
        : selectedModels
      : [...selectedModels, id];
    onChange({ ...inputs, selectedModelIds });
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(300px,0.72fr)_minmax(0,1.28fr)]">
      <div className="space-y-5">
        <section className="panel">
          <SectionTitle
            icon={Bot}
            eyebrow="MONTHLY VOLUME"
            title="월간 토큰 사용량"
          />
          <div className="space-y-4">
            <NumberField
              label="입력 토큰"
              value={inputMillions}
              onChange={setInputMillions}
              suffix="M tokens"
              step={5}
            />
            <NumberField
              label="출력 토큰"
              value={outputMillions}
              onChange={setOutputMillions}
              suffix="M tokens"
              step={5}
            />
          </div>
          <div className="mt-6 border-t border-[#e7ebe7] pt-5">
            <p className="mb-3 text-[11px] font-bold tracking-[0.14em] text-[#8a968e]">
              비교할 모델
            </p>
            <div className="space-y-2">
              {MODEL_RATES.map((model) => {
                const checked = selectedModels.includes(model.id);
                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => toggleModel(model.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-3 text-left transition ${
                      checked
                        ? "border-[#b8dfc5] bg-[#f1faf4]"
                        : "border-[#e3e8e4] bg-white hover:border-[#cad3cc]"
                    }`}
                    aria-pressed={checked}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-[#29372f]">
                        {model.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#8a958e]">
                        {model.provider}
                      </span>
                    </span>
                    <span
                      className={`flex size-5 items-center justify-center rounded-md ${
                        checked
                          ? "bg-[#54b97d] text-white"
                          : "bg-[#edf0ed] text-transparent"
                      }`}
                    >
                      <Check className="size-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {cheapest && mostExpensive ? (
          <Insight title="최저 비용 조합" icon={TrendingDown}>
            전량 {cheapest.name} 사용 시 월 {formatUsd(cheapest.total)}로,
            비교군 최고가 대비{" "}
            <strong>
              {formatUsd(mostExpensive.total - cheapest.total)}
            </strong>{" "}
            절감됩니다.
          </Insight>
        ) : null}
      </div>

      <section className="panel min-w-0">
        <SectionTitle
          icon={BarChart3}
          eyebrow="MODEL COST CURVE"
          title="모델별 월간 비용"
          aside={
            <span className="status-pill">
              입력 {inputMillions}M · 출력 {outputMillions}M
            </span>
          }
        />

        <div className="space-y-3">
          {results.map(
            (
              result: {
                id: string;
                name: string;
                provider: string;
                tone: keyof typeof toneColor;
                input: number;
                output: number;
                inputCost: number;
                outputCost: number;
                total: number;
                sourceUrl: string;
              },
              index: number,
            ) => (
              <article
                key={result.id}
                className={`rounded-2xl border p-4 sm:p-5 ${
                  index === 0
                    ? "border-[#b8dfc5] bg-[#f7fcf8]"
                    : "border-[#e2e7e3] bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="size-3 rounded-full"
                      style={{ background: toneColor[result.tone] }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#223028]">
                          {result.name}
                        </h3>
                        {index === 0 ? (
                          <span className="rounded-full bg-[#dff4e6] px-2 py-0.5 text-[9px] font-bold text-[#26794a]">
                            COST PICK
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#89948d]">
                        입력 ${result.input}/M · 출력 ${result.output}/M
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xl font-semibold tabular-nums text-[#17221c]">
                      {formatUsd(result.total)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#8b968f]">월 예상</p>
                  </div>
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#edf0ed]">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${Math.max(4, (result.total / maxCost) * 100)}%`,
                      background: toneColor[result.tone],
                    }}
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[#f4f6f4] px-3 py-2.5">
                    <span className="text-[#89948d]">입력 비용</span>
                    <strong className="ml-2 font-mono text-[#314037]">
                      {formatUsd(result.inputCost)}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-[#f4f6f4] px-3 py-2.5">
                    <span className="text-[#89948d]">출력 비용</span>
                    <strong className="ml-2 font-mono text-[#314037]">
                      {formatUsd(result.outputCost)}
                    </strong>
                  </div>
                </div>
              </article>
            ),
          )}
        </div>
        <p className="mt-5 text-[11px] leading-5 text-[#7e8a82]">
          표준 처리·짧은 컨텍스트 기준입니다. 캐시 쓰기, 장문 컨텍스트,
          Batch·Flex 처리, 도구 호출 비용은 별도로 더해야 합니다.
        </p>
      </section>
    </div>
  );
}

function MediaView({
  inputs,
  onChange,
}: {
  inputs: MediaInputs;
  onChange: (inputs: MediaInputs) => void;
}) {
  const {
    projects,
    imageCount,
    imagePrice,
    videoCount,
    secondsPerVideo,
    videoRate,
    retryRate,
  } = inputs;
  const update =
    <K extends keyof MediaInputs>(key: K) =>
    (value: MediaInputs[K]) =>
      onChange({ ...inputs, [key]: value });
  const setProjects = update("projects");
  const setImageCount = update("imageCount");
  const setImagePrice = update("imagePrice");
  const setVideoCount = update("videoCount");
  const setSecondsPerVideo = update("secondsPerVideo");
  const setVideoRate = update("videoRate");
  const setRetryRate = update("retryRate");

  const result = useMemo(
    () =>
      mediaProjectCost({
        imageCount,
        imageUnitPrice: imagePrice,
        videoCount,
        secondsPerVideo,
        videoPricePerSecond: videoRate,
        revisionRounds: retryRate,
      }),
    [
      imageCount,
      imagePrice,
      retryRate,
      secondsPerVideo,
      videoCount,
      videoRate,
    ],
  );

  const monthlyTotal = result.total * projects;
  const maxAssetCost = Math.max(result.imageCost, result.videoCost, 1);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)]">
      <section className="panel">
        <SectionTitle
          icon={Film}
          eyebrow="PROJECT ASSUMPTIONS"
          title="생성 자산과 재시도"
          aside={
            <span className="status-pill">승인까지 {result.attempts}회</span>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField
            label="월 프로젝트"
            value={projects}
            onChange={setProjects}
            suffix="건"
            min={1}
          />
          <NumberField
            label="프로젝트당 이미지"
            value={imageCount}
            onChange={setImageCount}
            suffix="장"
          />
          <NumberField
            label="이미지 1장 단가"
            value={imagePrice}
            onChange={setImagePrice}
            suffix="$"
            step={0.001}
            hint="중간 품질"
          />
          <NumberField
            label="프로젝트당 영상"
            value={videoCount}
            onChange={setVideoCount}
            suffix="개"
          />
          <NumberField
            label="영상 길이"
            value={secondsPerVideo}
            onChange={setSecondsPerVideo}
            suffix="초/개"
          />
          <NumberField
            label="영상 초당 단가"
            value={videoRate}
            onChange={setVideoRate}
            suffix="$/초"
            step={0.05}
          />
        </div>

        <div className="mt-5 rounded-2xl border border-[#dfe5df] bg-[#f8faf8] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-[#324038]">
                평균 재시도율
              </p>
              <p className="mt-0.5 text-[11px] text-[#87938b]">
                승인 자산 1개당 추가 생성 비율
              </p>
            </div>
            <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-semibold text-[#26794a] shadow-sm">
              {Math.round(retryRate * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={retryRate}
            onChange={(event) => setRetryRate(Number(event.target.value))}
            aria-label="평균 재시도율"
            className="range-control"
          />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Insight title="이미지 가격 기준">
            GPT Image 2 1024×1024 중간 품질의 공식 출력 추정가를
            기본값으로 사용했습니다. 입력 토큰 비용은 별도입니다.
          </Insight>
          <Insight tone="amber" icon={History} title="영상 모델 주의">
            Sora 2·Videos API의 공식 종료일은 2026년 9월 24일이며 대체
            모델은 아직 없습니다. 해당 날짜부터 기본 가격표에서 자동
            제외됩니다. 이후 입력 기본값은 역사적 비교용 마지막 검증
            단가로만 참고하세요.
          </Insight>
        </div>
      </section>

      <aside className="space-y-5">
        <section className="overflow-hidden rounded-[22px] bg-[#18231d] p-6 text-white shadow-[0_18px_50px_rgba(20,40,28,0.16)]">
          <p className="text-[10px] font-bold tracking-[0.18em] text-[#9fb0a5]">
            PROJECT ESTIMATE
          </p>
          <div className="mt-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-sm text-[#b8c4bc]">프로젝트당</p>
              <p className="mt-1 font-mono text-4xl font-semibold tracking-[-0.04em]">
                {formatUsd(result.total)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-[#9fb0a5]">월 {projects}건</p>
              <p className="mt-1 font-mono text-lg font-semibold">
                {formatUsd(monthlyTotal)}
              </p>
            </div>
          </div>
          <div className="mt-7 space-y-5">
            <CostBar
              label="이미지 생성"
              value={result.imageCost}
              max={maxAssetCost}
              color="#8ee0ab"
              muted={`${Math.ceil(imageCount * result.attempts)}회 예상 생성`}
            />
            <CostBar
              label="영상 생성"
              value={result.videoCost}
              max={maxAssetCost}
              color="#c4a6f4"
              muted={`${Math.ceil(videoCount * result.attempts)}회 · ${secondsPerVideo}초`}
            />
          </div>
        </section>

        <section className="panel">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] text-[#87938b]">승인 자산당 평균</p>
              <p className="mt-2 font-mono text-xl font-semibold text-[#17221c]">
                {formatUsd(result.costPerDeliverable)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#87938b]">재생성 포함 시도</p>
              <p className="mt-2 font-mono text-xl font-semibold text-[#17221c]">
                ×{result.attempts.toFixed(2)}
              </p>
            </div>
          </div>
        </section>

        <Insight title="결과 해석" icon={TrendingDown}>
          현재 조건에서는 프로젝트당 {formatUsd(result.total)}, 월{" "}
          {formatUsd(monthlyTotal)}가 예상됩니다. 재시도율이 10%p 오를
          때마다 이미지와 영상 생성 횟수도 같은 비율로 늘어납니다.
        </Insight>
      </aside>
    </div>
  );
}

function StackView({
  inputs,
  onChange,
}: {
  inputs: StackInputs;
  onChange: (inputs: StackInputs) => void;
}) {
  const tools = inputs.tools;

  const result = useMemo(() => duplicateFeatureCost(tools), [tools]);
  const selectedCount = tools.filter((tool) => tool.selected).length;

  const toggleTool = (id: string) => {
    onChange({
      tools: tools.map((tool) =>
        tool.id === id ? { ...tool, selected: !tool.selected } : tool,
      ),
    });
  };

  const updateToolPrice = (id: string, price: number) => {
    const boundedPrice = Number.isFinite(price) ? Math.max(0, price) : 0;
    onChange({
      tools: tools.map((tool) =>
        tool.id === id ? { ...tool, price: boundedPrice } : tool,
      ),
    });
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)]">
      <section className="panel">
        <SectionTitle
          icon={Layers3}
          eyebrow="CURRENT STACK"
          title="사용 중인 도구를 선택하세요"
          aside={<span className="status-pill">{selectedCount}개 활성</span>}
        />
        <div className="grid gap-3 md:grid-cols-2">
          {tools.map((tool) => (
            <article
              key={tool.id}
              className={`rounded-2xl border p-4 transition ${
                tool.selected
                  ? "border-[#bfdcc8] bg-[#f8fcf9]"
                  : "border-[#e3e8e4] bg-[#f7f8f7] opacity-65"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <button
                  type="button"
                  onClick={() => toggleTool(tool.id)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  aria-pressed={tool.selected}
                >
                  <span
                    className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: `${tool.color}2e`, color: tool.color }}
                  >
                    {tool.selected ? (
                      <Check className="size-4" />
                    ) : (
                      <X className="size-4" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[#29372f]">
                      {tool.name}
                    </span>
                    <span className="mt-1 block text-[11px] text-[#89948d]">
                      {tool.description}
                    </span>
                  </span>
                </button>
                <label className="flex items-center rounded-lg border border-[#dfe5df] bg-white px-2 py-1.5">
                  <span className="mr-1 text-xs text-[#87938b]">$</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={tool.price}
                    onChange={(event) =>
                      updateToolPrice(tool.id, Number(event.target.value))
                    }
                    aria-label={`${tool.name} 월 단가`}
                    className="w-10 bg-transparent text-right font-mono text-xs font-semibold text-[#26342c] outline-none"
                  />
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {tool.features.map((feature) => (
                  <span
                    key={feature}
                    className="rounded-full border border-[#e0e5e1] bg-white px-2.5 py-1 text-[10px] font-medium text-[#657169]"
                  >
                    {feature}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
        <p className="mt-5 flex items-start gap-2 text-[11px] leading-5 text-[#7d8981]">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
          기능별 비용을 각 제품 가격에 균등 배분한 설명용 추정치입니다. 제품
          하나를 해지했을 때의 실제 절감액과는 다를 수 있습니다.
        </p>
      </section>

      <aside className="space-y-5">
        <section className="overflow-hidden rounded-[22px] bg-[#18231d] p-6 text-white shadow-[0_18px_50px_rgba(20,40,28,0.16)]">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#9fb0a5]">
                OVERLAP ESTIMATE
              </p>
              <p className="mt-3 font-mono text-4xl font-semibold tracking-[-0.04em]">
                {formatUsd(result.duplicateCost)}
              </p>
              <p className="mt-2 text-xs text-[#aebbb2]">월 추정 중복 비용</p>
            </div>
            <span className="rounded-full bg-[#f4b875] px-3 py-1.5 font-mono text-xs font-bold text-[#4d3217]">
              {(result.duplicateRate * 100).toFixed(0)}%
            </span>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="text-[11px] text-[#aebbb2]">현재 월 총액</p>
              <p className="mt-2 font-mono text-xl font-semibold">
                {formatUsd(result.monthlyTotal)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="text-[11px] text-[#aebbb2]">연간 중복 추정</p>
              <p className="mt-2 font-mono text-xl font-semibold">
                {formatUsd(result.duplicateCost * 12)}
              </p>
            </div>
          </div>
        </section>

        <section className="panel">
          <SectionTitle
            icon={Link2}
            eyebrow="DUPLICATED FEATURES"
            title="겹치는 기능"
          />
          {result.duplicateFeatures.length ? (
            <div className="space-y-3">
              {result.duplicateFeatures
                .slice(0, 5)
                .map(
                  (item: {
                    feature: string;
                    tools: string[];
                    avoidable: number;
                  }) => (
                    <div
                      key={item.feature}
                      className="rounded-xl border border-[#e3e8e4] bg-[#fafbfa] p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <strong className="text-xs text-[#334139]">
                          {item.feature}
                        </strong>
                        <span className="font-mono text-xs font-semibold text-[#26794a]">
                          {formatUsd(item.avoidable)}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-[10px] text-[#89948d]">
                        {item.tools.join(" · ")}
                      </p>
                    </div>
                  ),
                )}
            </div>
          ) : (
            <div className="rounded-xl bg-[#f4f6f4] p-5 text-center text-xs text-[#7f8a83]">
              선택한 도구 사이에 겹치는 기능이 없습니다.
            </div>
          )}
        </section>

        <Insight title="결과 해석" icon={TrendingDown}>
          {result.duplicateCost > 0
            ? `현재 월 비용 중 ${formatUsd(result.duplicateCost)}가 겹치는 기능에 배분된 것으로 추정됩니다. 실제 절감액은 해지 후에도 필수 기능이 유지되는지 확인한 뒤 결정하세요.`
            : "선택한 도구 사이에 설명 가능한 중복 비용이 없습니다. 기능 품질과 계약 조건은 별도로 비교하세요."}
        </Insight>
      </aside>
    </div>
  );
}

function AnnualView({
  inputs,
  onChange,
}: {
  inputs: AnnualInputs;
  onChange: (inputs: AnnualInputs) => void;
}) {
  const { monthlyPrice, annualPrice, switchingCost, seats } = inputs;
  const update =
    <K extends keyof AnnualInputs>(key: K) =>
    (value: AnnualInputs[K]) =>
      onChange({ ...inputs, [key]: value });
  const setMonthlyPrice = update("monthlyPrice");
  const setAnnualPrice = update("annualPrice");
  const setSwitchingCost = update("switchingCost");
  const setSeats = update("seats");

  const result = useMemo(
    () =>
      annualPlanEconomics({
        monthlyPrice: monthlyPrice * seats,
        annualPrice: annualPrice * seats,
        switchingCost,
      }),
    [annualPrice, monthlyPrice, seats, switchingCost],
  );

  const maxAnnual = Math.max(monthlyPrice * 12 * seats, annualPrice * seats, 1);
  const crossover = result.cashCrossoverMonths;
  const switchPayback = result.switchingPaybackMonths;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(380px,1.1fr)]">
      <section className="panel">
        <SectionTitle
          icon={CalendarClock}
          eyebrow="BILLING TERMS"
          title="월 결제와 연간 선결제"
          aside={<span className="status-pill">USD · 세전</span>}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="좌석 수"
            value={seats}
            onChange={setSeats}
            suffix="석"
            min={1}
          />
          <NumberField
            label="월 결제 단가"
            value={monthlyPrice}
            onChange={setMonthlyPrice}
            suffix="$/석"
            step={1}
          />
          <NumberField
            label="연간 선결제 단가"
            value={annualPrice}
            onChange={setAnnualPrice}
            suffix="$/석·년"
            step={12}
          />
          <NumberField
            label="전환·교육 비용"
            value={switchingCost}
            onChange={setSwitchingCost}
            suffix="$ 일회성"
            step={10}
          />
        </div>
        <div className="mt-6 space-y-5 rounded-2xl border border-[#e1e6e2] bg-[#fafbfa] p-4">
          <CostBar
            label="월 결제 12개월"
            value={monthlyPrice * seats * 12}
            max={maxAnnual}
            color="#8398e9"
            muted={`${seats}석 × ${formatUsd(monthlyPrice)} × 12`}
          />
          <CostBar
            label="연간 선결제"
            value={annualPrice * seats}
            max={maxAnnual}
            color="#62c98c"
            muted={`${seats}석 × ${formatUsd(annualPrice)}`}
          />
        </div>
      </section>

      <aside className="space-y-5">
        <section className="overflow-hidden rounded-[22px] bg-[#18231d] p-6 text-white shadow-[0_18px_50px_rgba(20,40,28,0.16)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#9fb0a5]">
                CASH CROSSOVER
              </p>
              <p className="mt-3 font-mono text-4xl font-semibold tracking-[-0.04em]">
                {crossover === null ? "—" : `${crossover.toFixed(1)}개월`}
              </p>
              <p className="mt-2 text-xs text-[#aebbb2]">
                월 결제 누계가 연간 선결제액에 도달
              </p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-full bg-[#b8efcb] text-[#183624]">
              <LineChart className="size-5" />
            </span>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="text-[11px] text-[#aebbb2]">연간 절감</p>
              <p className="mt-2 font-mono text-xl font-semibold">
                {formatUsd(result.annualSavings)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
              <p className="text-[11px] text-[#aebbb2]">공식 할인율</p>
              <p className="mt-2 font-mono text-xl font-semibold">
                {(result.discountRate * 100).toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#aebbb2]">실효 월 비용</span>
              <strong>{formatUsd(result.annualMonthlyEquivalent)}</strong>
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-[#aebbb2]">첫해 순절감</span>
              <strong
                className={
                  result.firstYearNetSavings >= 0
                    ? "text-[#9fe2b8]"
                    : "text-[#f4b875]"
                }
              >
                {result.firstYearNetSavings >= 0 ? "+" : "-"}
                {formatUsd(Math.abs(result.firstYearNetSavings))}
              </strong>
            </div>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <Insight title="선결제 회수 시점">
            {crossover === null
              ? "월 단가가 0이라 회수 시점을 계산할 수 없습니다."
              : `${Math.ceil(crossover)}번째 월 결제 시점부터 연간 플랜의 누계가 유리합니다.`}
          </Insight>
          <Insight tone="blue" title="전환 비용 회수">
            {switchPayback === null
              ? "월 절감액이 없어 전환 비용을 회수할 수 없습니다."
              : switchingCost === 0
                ? "추가 전환 비용이 없어 즉시 할인 효과가 시작됩니다."
                : `${switchPayback.toFixed(1)}개월의 월 절감액으로 전환 비용을 회수합니다.`}
          </Insight>
        </div>
      </aside>
    </div>
  );
}

function SourcesView({
  prices,
  priceChanges,
  dataMode,
  verifiedAt,
}: {
  prices: PriceRecord[];
  priceChanges: typeof PRICE_CHANGES;
  dataMode: "fallback" | "supabase";
  verifiedAt: string;
}) {
  const [category, setCategory] = useState<PriceCategory | "all">("all");

  const filtered =
    category === "all"
      ? prices
      : prices.filter((price) => price.category === category);

  return (
    <div className="space-y-5">
      <section className="grid gap-4 md:grid-cols-3">
        <div className="panel">
          <p className="text-[11px] font-semibold text-[#87938b]">검증 가격</p>
          <div className="mt-3 flex items-end justify-between">
            <p className="font-mono text-3xl font-semibold text-[#17221c]">
              {prices.length}
            </p>
            <Database className="size-5 text-[#62b881]" />
          </div>
        </div>
        <div className="panel">
          <p className="text-[11px] font-semibold text-[#87938b]">
            마지막 전체 검증
          </p>
          <div className="mt-3 flex items-end justify-between">
            <p className="font-mono text-xl font-semibold text-[#17221c]">
              {verifiedAt}
            </p>
            <ShieldCheck className="size-5 text-[#7895e5]" />
          </div>
        </div>
        <div className="panel">
          <p className="text-[11px] font-semibold text-[#87938b]">
            현재 데이터 소스
          </p>
          <div className="mt-3 flex items-end justify-between">
            <p className="text-lg font-bold text-[#17221c]">
              {dataMode === "supabase" ? "Supabase Live" : "검증된 기본 데이터"}
            </p>
            <span
              className={`mb-1 size-2.5 rounded-full ${
                dataMode === "supabase" ? "bg-[#58c683]" : "bg-[#f0ad65]"
              }`}
            />
          </div>
        </div>
      </section>

      <section className="panel overflow-hidden p-0">
        <div className="border-b border-[#e3e8e4] p-5 sm:p-6">
          <SectionTitle
            icon={Database}
            eyebrow="VERIFIED CATALOG"
            title="공식 가격표"
            aside={
              <div className="hidden items-center gap-2 sm:flex">
                <RefreshCw className="size-3.5 text-[#809087]" />
                <span className="text-[11px] text-[#809087]">
                  {verifiedAt} 기준
                </span>
              </div>
            }
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={`filter-chip ${category === "all" ? "active" : ""}`}
            >
              전체
            </button>
            {(
              Object.entries(CATEGORY_LABELS) as [PriceCategory, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                className={`filter-chip ${category === id ? "active" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e3e8e4] bg-[#f7f9f7] text-[10px] font-bold tracking-[0.12em] text-[#8a968e]">
                <th className="px-6 py-3.5">서비스</th>
                <th className="px-4 py-3.5">구분</th>
                <th className="px-4 py-3.5">공식 단가</th>
                <th className="px-4 py-3.5">검증일</th>
                <th className="px-6 py-3.5 text-right">출처</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((price) => (
                <tr
                  key={price.id}
                  className="border-b border-[#edf0ed] text-sm last:border-0 hover:bg-[#fafcfa]"
                >
                  <td className="px-6 py-4">
                    <p className="font-semibold text-[#26342c]">
                      {price.product}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#89948d]">
                      {price.provider}
                      {price.note ? ` · ${price.note}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-4">
                    <span className="rounded-full bg-[#eef2ef] px-2.5 py-1 text-[10px] font-semibold text-[#68756d]">
                      {CATEGORY_LABELS[price.category]}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-mono font-semibold text-[#26342c]">
                      {formatUsd(price.price, 3)}
                      <span className="ml-1 font-sans text-[10px] font-normal text-[#89948d]">
                        / {price.unit}
                      </span>
                    </p>
                    {price.secondaryPrice ? (
                      <p className="mt-1 text-[10px] text-[#7f8b83]">
                        {price.secondaryLabel}:{" "}
                        {formatUsd(price.secondaryPrice, 3)}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-[#68756d]">
                    {price.lastVerifiedAt}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <a
                      href={price.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() =>
                        trackEvent("official_source_clicked", {
                          sourceHost: new URL(price.sourceUrl).hostname,
                          surface: "pricing_catalog",
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe5df] bg-white px-3 py-2 text-[11px] font-semibold text-[#3c5b48] transition hover:border-[#9bc9aa] hover:text-[#26794a]"
                    >
                      공식 가격표
                      <ExternalLink className="size-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ArticleAd className="my-1" />

      <section className="panel">
        <SectionTitle
          icon={History}
          eyebrow="CHANGE LOG"
          title="가격 변경 및 종료 일정"
        />
        <div className="grid gap-3 md:grid-cols-3">
          {priceChanges.map((change) => (
            <article
              key={`${change.date}-${change.product}`}
              className="rounded-2xl border border-[#e2e7e3] bg-[#fafbfa] p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] font-semibold text-[#7f8b83]">
                  {change.date}
                </span>
                <span className="size-2 rounded-full bg-[#65c98e]" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-[#2b3931]">
                {change.product}
              </h3>
              <p className="mt-1 text-[11px] leading-5 text-[#758078]">
                {change.change}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function DashboardLogo() {
  return (
    <div className="flex items-center gap-3">
      <span className="relative flex size-9 items-center justify-center overflow-hidden rounded-xl bg-[#18231d] text-white shadow-sm">
        <span className="absolute left-1.5 top-1.5 size-2.5 rounded-full bg-[#b8efcb]" />
        <span className="absolute bottom-1.5 right-1.5 size-2.5 rounded-sm border border-white/60" />
        <span className="h-px w-4 rotate-[-42deg] bg-white/70" />
      </span>
      <span>
        <span className="block text-[15px] font-extrabold tracking-[-0.03em] text-[#17221c]">
          AI Plan Optimizer
        </span>
        <span className="mt-0.5 block text-[9px] font-bold tracking-[0.16em] text-[#8b968f]">
          COST INTELLIGENCE
        </span>
      </span>
    </div>
  );
}

function RelatedCalculators({
  activeView,
  onSelect,
}: {
  activeView: ViewKey;
  onSelect: (view: ViewKey) => void;
}) {
  const related = NAV_ITEMS.filter(
    (item) => item.id !== activeView && item.id !== "sources",
  ).slice(0, 3);

  return (
    <section
      aria-labelledby="related-calculators-title"
      className="mt-5 rounded-[22px] border border-[#dfe5df] bg-[#eef3ef] p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold tracking-[0.16em] text-[#7e8c83]">
            RELATED CALCULATORS
          </p>
          <h2
            id="related-calculators-title"
            className="mt-1 text-lg font-extrabold tracking-[-0.03em] text-[#17221c]"
          >
            다음 비용도 이어서 확인하세요
          </h2>
        </div>
        <p className="text-[11px] text-[#7b877f]">
          입력값은 계산기별로 유지됩니다.
        </p>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {related.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="group flex items-center gap-3 rounded-2xl border border-[#dbe3dc] bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#9bc9aa] hover:shadow-md"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#ecf8f0] text-[#347a4f]">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-[#2b3931]">
                  {item.label}
                </span>
                <span className="mt-1 block text-[10px] text-[#89948d]">
                  {item.eyebrow}
                </span>
              </span>
              <ChevronRight className="size-4 text-[#9ba69f] transition group-hover:translate-x-0.5 group-hover:text-[#347a4f]" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function OptimizerDashboard({
  initialView = "compare",
  supabaseConfig = null,
}: {
  initialView?: DashboardView;
  supabaseConfig?: SupabaseBrowserConfig | null;
}) {
  const [activeView, setActiveView] = useState<ViewKey>(initialView);
  const [prices, setPrices] = useState<PriceRecord[]>(FALLBACK_PRICES);
  const [priceChanges, setPriceChanges] =
    useState<typeof PRICE_CHANGES>(PRICE_CHANGES);
  const [dataMode, setDataMode] = useState<"fallback" | "supabase">("fallback");
  const [workspaceInputs, setWorkspaceInputs] = useState<WorkspaceInputs>(() =>
    cloneSerializable(DEFAULT_WORKSPACE_INPUTS),
  );
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioSaving, setScenarioSaving] = useState(false);
  const [scenarioPanelOpen, setScenarioPanelOpen] = useState(false);
  const [selectedScenarioIds, setSelectedScenarioIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileGateHandle>(null);
  const copy = VIEW_COPY[activeView];
  const scenarioConnected = Boolean(
    supabaseConfig?.url && supabaseConfig.anonKey,
  );
  const catalogVerifiedAt = useMemo(() => {
    const dates = prices
      .map((price) => price.lastVerifiedAt)
      .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      .sort();
    return dates[0] ?? LAST_VERIFIED_AT;
  }, [prices]);

  const selectView = (view: ViewKey) => {
    setActiveView(view);
    trackEvent("calculator_viewed", {
      calculator: view,
      surface: "navigation",
    });

    const url = new URL(window.location.href);
    if (view === "compare") {
      url.searchParams.delete("calculator");
    } else {
      url.searchParams.set("calculator", view);
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  };

  useEffect(() => {
    trackEvent("calculator_viewed", {
      calculator: initialView,
      surface: initialView === "compare" ? "home" : "url",
    });
  }, [initialView]);

  useEffect(() => {
    const refreshAvailability = () => {
      const checkedAt = Date.now();
      setPrices((current) => {
        const available = current.filter((price) =>
          isPriceCurrentlyAvailable(price, checkedAt)
        );
        return available.length === current.length ? current : available;
      });
    };
    const timeout = window.setTimeout(refreshAvailability, 0);
    const interval = window.setInterval(refreshAvailability, 3_600_000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const client = getSupabaseBrowserClient(supabaseConfig);
    if (!client) return;

    let cancelled = false;
    client
      .from("pricing_catalog_view")
      .select("*")
      .eq("is_published", true)
      .order("provider_name")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data?.length) {
          trackEvent("supabase_fallback", {
            status: error ? "query_error" : "empty_catalog",
          });
          return;
        }

        const mapped = data
          .map((row): PriceRecord | null => {
            const category = row.category as PriceCategory;
            if (!CATEGORY_LABELS[category]) return null;
            return {
              id: String(row.id),
              provider: String(row.provider_name),
              product: String(row.product_name),
              category,
              unit: String(row.billing_unit),
              price: Number(row.amount_usd),
              secondaryPrice:
                row.secondary_amount_usd === null
                  ? undefined
                  : Number(row.secondary_amount_usd),
              secondaryLabel: row.secondary_label ?? undefined,
              minimumSeats:
                row.minimum_seats === null
                  ? undefined
                  : Number(row.minimum_seats),
              lastVerifiedAt: String(row.last_verified_at).slice(0, 10),
              sourceUrl: String(row.source_url),
              note: row.notes ?? undefined,
              availableUntil:
                typeof row.metadata?.sunset_at === "string"
                  ? row.metadata.sunset_at
                  : undefined,
            };
          })
          .filter((row): row is PriceRecord =>
            Boolean(row && isPriceCurrentlyAvailable(row))
          );

        if (mapped.length) {
          setPrices(mapped);
          setDataMode("supabase");
          trackEvent("pricing_catalog_loaded", { count: mapped.length });
        }
      });

    void client
      .from("published_price_change_feed")
      .select(
        "id, provider_name, product_name, summary, effective_at, verified_at",
      )
      .order("effective_at", { ascending: false, nullsFirst: false })
      .order("verified_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(6)
      .then(({ data, error }) => {
        if (cancelled || error || !data?.length) return;
        setPriceChanges(
          data.map((row) => ({
            date: String(row.effective_at ?? row.verified_at).slice(0, 10),
            provider: String(row.provider_name),
            product: String(row.product_name),
            change: String(row.summary),
          })),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [supabaseConfig]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const updateCalculatorInputs = <K extends CalculatorType>(
    calculatorType: K,
    inputs: CalculatorInputMap[K],
  ) => {
    setWorkspaceInputs((current) => ({
      ...current,
      [calculatorType]: inputs,
    }));
  };

  const ensureScenarioUser = async (
    client: NonNullable<ReturnType<typeof getSupabaseBrowserClient>>,
  ) => {
    const userResult = await client.auth.getUser();
    if (userResult.data.user) return userResult.data.user;

    const captchaToken = await turnstileRef.current?.requestToken();
    const anonymous = await client.auth.signInAnonymously(
      captchaToken ? { options: { captchaToken } } : undefined,
    );
    turnstileRef.current?.reset();
    if (anonymous.error || !anonymous.data.user) {
      throw new Error(
        "Supabase에서 익명 로그인을 활성화한 뒤 다시 시도해 주세요.",
      );
    }
    return anonymous.data.user;
  };

  const insertScenarioRow = async (
    client: NonNullable<ReturnType<typeof getSupabaseBrowserClient>>,
    fullPayload: Record<string, unknown>,
    fallbackPayload: Record<string, unknown>,
  ) => {
    const firstAttempt = await client
      .from("saved_scenarios")
      .insert(fullPayload);
    if (!firstAttempt.error) return null;

    const missingExtendedColumns =
      ["42703", "PGRST204"].includes(firstAttempt.error.code ?? "") ||
      /price_snapshot|calculation_engine_version|scenario_schema_version|summary/i.test(
        firstAttempt.error.message,
      );
    if (!missingExtendedColumns) return firstAttempt.error;

    const fallbackAttempt = await client
      .from("saved_scenarios")
      .insert(fallbackPayload);
    return fallbackAttempt.error;
  };

  const loadScenarios = async () => {
    const client = getSupabaseBrowserClient(supabaseConfig);
    if (!client) {
      setScenarios([]);
      return;
    }

    setScenarioLoading(true);
    try {
      const user = await ensureScenarioUser(client);
      const { data, error } = await client
        .from("saved_scenarios")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (error) {
        trackEvent("scenario_load_failed", { errorKind: "query_error" });
        setToast("저장된 시나리오를 불러오지 못했습니다.");
        return;
      }

      const normalized = (data ?? [])
        .map((row) => normalizeSavedScenario(row) as SavedScenario)
        .filter((scenario) =>
          CALCULATOR_VIEWS.includes(
            scenario.calculatorType as CalculatorGuideView,
          ),
        );
      setScenarios(normalized);
      setSelectedScenarioIds((current) =>
        current.filter((id) =>
          normalized.some((scenario) => scenario.id === id),
        ),
      );
    } catch (error) {
      trackEvent("scenario_load_failed", { errorKind: "auth_or_network" });
      setToast(
        error instanceof Error
          ? error.message
          : "시나리오 보관함을 열지 못했습니다.",
      );
    } finally {
      setScenarioLoading(false);
    }
  };

  const openScenarioWorkspace = () => {
    trackEvent("scenario_workspace_opened");
    setScenarioPanelOpen(true);
    void loadScenarios();
  };

  const saveScenario = async () => {
    if (!isCalculatorView(activeView)) {
      setToast("계산기 화면에서만 시나리오를 저장할 수 있습니다.");
      return;
    }
    if (scenarioSaving) return;

    const client = getSupabaseBrowserClient(supabaseConfig);
    if (!client) {
      setToast("Supabase 환경변수를 연결하면 시나리오를 저장할 수 있습니다.");
      return;
    }

    setScenarioSaving(true);
    try {
      const user = await ensureScenarioUser(client);
      const calculatorType = activeView as CalculatorType;
      const inputs = cloneSerializable(workspaceInputs[calculatorType]);
      const calculation = calculateScenario(
        calculatorType,
        inputs,
        MODEL_RATES,
      );
      const capturedAt = new Date().toISOString();
      const priceSnapshot = createPriceSnapshot({
        mode: dataMode,
        verifiedAt: catalogVerifiedAt,
        capturedAt,
        prices,
        calculatorType,
        inputs,
        modelRates: MODEL_RATES,
      });
      const navLabel =
        NAV_ITEMS.find((item) => item.id === calculatorType)?.label ??
        "계산";
      const dateLabel = new Intl.DateTimeFormat("ko-KR", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(capturedAt));
      const name = `${navLabel} · ${dateLabel}`;
      const results = toJsonSafe({
        ...calculation.details,
        summary: calculation.summary,
        priceSnapshot,
        calculationEngineVersion: CALCULATION_ENGINE_VERSION,
        scenarioSchemaVersion: SCENARIO_SCHEMA_VERSION,
      });
      const fallbackPayload = {
        user_id: user.id,
        name,
        calculator_type: calculatorType,
        inputs: toJsonSafe(inputs),
        results,
        currency: "USD",
        calculated_at: capturedAt,
      };
      const fullPayload = {
        ...fallbackPayload,
        summary: calculation.summary,
        price_snapshot: priceSnapshot,
        calculation_engine_version: CALCULATION_ENGINE_VERSION,
        scenario_schema_version: SCENARIO_SCHEMA_VERSION,
        price_snapshot_captured_at: capturedAt,
      };
      const error = await insertScenarioRow(
        client,
        fullPayload,
        fallbackPayload,
      );

      if (error) {
        trackEvent("scenario_save_failed", {
          calculator: calculatorType,
          errorKind: error.code ?? "database_error",
        });
        setToast(
          "저장하지 못했습니다. Supabase 마이그레이션과 권한을 확인해 주세요.",
        );
        return;
      }

      setToast("입력·결과·가격 버전을 함께 저장했습니다.");
      trackEvent("scenario_saved", {
        calculator: calculatorType,
        storageMode: dataMode,
      });
      setScenarioPanelOpen(true);
      await loadScenarios();
    } catch (error) {
      trackEvent("scenario_save_failed", {
        calculator: activeView,
        errorKind: "auth_or_network",
      });
      setToast(
        error instanceof Error
          ? error.message
          : "시나리오를 저장하지 못했습니다.",
      );
    } finally {
      setScenarioSaving(false);
    }
  };

  const restoreScenario = (scenario: SavedScenario) => {
    const calculatorType = scenario.calculatorType;
    if (!CALCULATOR_VIEWS.includes(calculatorType)) {
      setToast("지원하지 않는 이전 시나리오입니다.");
      return;
    }

    const restored = sanitizeScenarioInputs(
      calculatorType,
      mergeKnownShape(
        DEFAULT_WORKSPACE_INPUTS[calculatorType],
        scenario.inputs,
      ),
    ) as CalculatorInputMap[typeof calculatorType];
    setWorkspaceInputs((current) => ({
      ...current,
      [calculatorType]: restored,
    }));
    selectView(calculatorType);
    setScenarioPanelOpen(false);
    setToast(
      scenario.calculationEngineVersion === CALCULATION_ENGINE_VERSION
        ? "저장한 입력을 복원했습니다."
        : "저장한 입력을 현재 계산 엔진으로 다시 계산했습니다.",
    );
  };

  const duplicateScenario = async (scenario: SavedScenario) => {
    const client = getSupabaseBrowserClient(supabaseConfig);
    if (!client) return;

    try {
      const user = await ensureScenarioUser(client);
      const capturedAt = new Date().toISOString();
      const results = toJsonSafe({
        ...scenario.results,
        summary: scenario.summary,
        priceSnapshot: scenario.priceSnapshot,
        calculationEngineVersion: scenario.calculationEngineVersion,
        scenarioSchemaVersion: scenario.scenarioSchemaVersion,
      });
      const fallbackPayload = {
        user_id: user.id,
        name: `${scenario.name} 복사본`.slice(0, 120),
        description: scenario.description ?? null,
        calculator_type: scenario.calculatorType,
        inputs: toJsonSafe(cloneSerializable(scenario.inputs)),
        results,
        currency: scenario.currency || "USD",
        calculated_at: scenario.calculatedAt,
      };
      const fullPayload = {
        ...fallbackPayload,
        summary: scenario.summary,
        price_snapshot: scenario.priceSnapshot,
        calculation_engine_version: scenario.calculationEngineVersion,
        scenario_schema_version: scenario.scenarioSchemaVersion,
        price_snapshot_captured_at:
          scenario.priceSnapshot?.capturedAt ?? capturedAt,
      };
      const error = await insertScenarioRow(
        client,
        fullPayload,
        fallbackPayload,
      );
      if (error) {
        setToast("시나리오를 복제하지 못했습니다.");
        return;
      }
      setToast("시나리오 복사본을 만들었습니다.");
      await loadScenarios();
    } catch (error) {
      setToast(
        error instanceof Error ? error.message : "복제하지 못했습니다.",
      );
    }
  };

  const renameScenario = async (scenario: SavedScenario, name: string) => {
    const client = getSupabaseBrowserClient(supabaseConfig);
    if (!client) return;
    const normalizedName = name.trim().slice(0, 120);
    if (!normalizedName) return;

    const { error } = await client
      .from("saved_scenarios")
      .update({ name: normalizedName })
      .eq("id", scenario.id);
    if (error) {
      setToast("이름을 변경하지 못했습니다.");
      return;
    }
    setScenarios((current) =>
      current.map((item) =>
        item.id === scenario.id
          ? { ...item, name: normalizedName }
          : item,
      ),
    );
    setToast("시나리오 이름을 변경했습니다.");
  };

  const deleteScenario = async (scenario: SavedScenario) => {
    const client = getSupabaseBrowserClient(supabaseConfig);
    if (!client) return;

    const { error } = await client
      .from("saved_scenarios")
      .delete()
      .eq("id", scenario.id);
    if (error) {
      setToast("시나리오를 삭제하지 못했습니다.");
      return;
    }
    setScenarios((current) =>
      current.filter((item) => item.id !== scenario.id),
    );
    setSelectedScenarioIds((current) =>
      current.filter((id) => id !== scenario.id),
    );
    setToast("시나리오를 삭제했습니다.");
  };

  const toggleSelectedScenario = (scenario: SavedScenario) => {
    const selection = toggleScenarioSelection(
      selectedScenarioIds,
      scenario,
      scenarios,
      4,
    );
    if (selection.error === "same-calculator-only") {
      setToast("같은 계산기에서 저장한 시나리오끼리 비교할 수 있습니다.");
      return;
    }
    if (selection.error === "selection-limit") {
      setToast("한 번에 최대 4개까지 비교할 수 있습니다.");
      return;
    }
    setSelectedScenarioIds(selection.ids);
  };

  return (
    <div className="min-h-screen bg-[#f4f6f3] text-[#17221c]">
      <header className="sticky top-0 z-40 border-b border-[#dfe5df] bg-[#f8faf7]/92 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1600px] items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
          <DashboardLogo />
          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-full border border-[#dce4dd] bg-white px-3 py-2 text-[11px] text-[#68756d] shadow-sm md:flex">
              <span
                className={`size-2 rounded-full ${
                  dataMode === "supabase" ? "bg-[#59c784]" : "bg-[#f0ad65]"
                }`}
              />
              {dataMode === "supabase"
                ? "Supabase 연결됨"
                : "기본 데이터 모드"}
            </div>
            <button
              type="button"
              onClick={openScenarioWorkspace}
              aria-label="시나리오"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#dce4dd] bg-white px-3.5 text-xs font-bold text-[#45554b] shadow-sm transition hover:border-[#a8cbb3] hover:text-[#26794a] focus:outline-none focus:ring-4 focus:ring-[#b8efcb]/40"
            >
              <FolderClock className="size-3.5" />
              <span className="hidden sm:inline">시나리오</span>
              {scenarios.length ? (
                <span className="rounded-full bg-[#e4f5ea] px-1.5 py-0.5 font-mono text-[9px] text-[#26794a]">
                  {scenarios.length}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={saveScenario}
              aria-label="시나리오 저장"
              disabled={!isCalculatorView(activeView) || scenarioSaving}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#18231d] px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#26372d] focus:outline-none focus:ring-4 focus:ring-[#b8efcb]/50 disabled:cursor-not-allowed disabled:bg-[#aeb8b1]"
            >
              <Save
                className={`size-3.5 ${scenarioSaving ? "animate-pulse" : ""}`}
              />
              <span className="hidden sm:inline">
                {scenarioSaving ? "저장 중" : "시나리오 저장"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="hidden min-h-[calc(100vh-72px)] border-r border-[#dfe5df] bg-[#f8faf7] p-4 lg:block">
          <nav aria-label="계산기 메뉴" className="sticky top-[88px]">
            <p className="px-3 pb-3 pt-2 text-[9px] font-bold tracking-[0.18em] text-[#98a29b]">
              CALCULATORS
            </p>
            <div className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeView;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectView(item.id)}
                    className={`group flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                      active
                        ? "bg-[#18231d] text-white shadow-sm"
                        : "text-[#536158] hover:bg-[#edf2ee] hover:text-[#1f2d25]"
                    }`}
                    aria-current={active ? "page" : undefined}
                  >
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                        active ? "bg-white/10" : "bg-white"
                      }`}
                    >
                      <Icon
                        className={`size-4 ${
                          active ? "text-[#b8efcb]" : "text-[#718077]"
                        }`}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold">
                        {item.label}
                      </span>
                      <span
                        className={`mt-0.5 block text-[9px] ${
                          active ? "text-[#a8b7ad]" : "text-[#98a29b]"
                        }`}
                      >
                        {item.eyebrow}
                      </span>
                    </span>
                    <ChevronRight
                      className={`size-3.5 ${
                        active
                          ? "text-white/70"
                          : "text-[#b2bbb5] opacity-0 group-hover:opacity-100"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-6 rounded-2xl border border-[#dce5de] bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-[#3f9d65]" />
                <span className="text-[11px] font-bold text-[#35433a]">
                  가격 신뢰도
                </span>
              </div>
              <p className="mt-3 text-[10px] leading-4.5 text-[#7a867e]">
                {catalogVerifiedAt}에 공식 가격표 {prices.length}개를
                검증했습니다.
              </p>
              <button
                type="button"
                onClick={() => selectView("sources")}
                className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-[#26794a]"
              >
                근거 확인
                <ArrowUpRight className="size-3" />
              </button>
            </div>
          </nav>
        </aside>

        <main className="min-w-0 px-4 pb-14 pt-5 sm:px-6 lg:px-8 lg:pt-8">
          <nav
            aria-label="모바일 계산기 메뉴"
            className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.id === activeView;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectView(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold ${
                    active
                      ? "border-[#18231d] bg-[#18231d] text-white"
                      : "border-[#dce4dd] bg-white text-[#5f6d64]"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <section className="mb-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cfe6d6] bg-[#ecf8f0] px-2.5 py-1 text-[9px] font-bold tracking-[0.15em] text-[#347a4f]">
                <Sparkles className="size-3" />
                {copy.eyebrow}
              </span>
              <span className="text-[10px] font-medium text-[#8a968e]">
                마지막 가격 검증 {catalogVerifiedAt}
              </span>
            </div>
            <div className="mt-4 flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
              <div className="max-w-3xl">
                <h1 className="text-[30px] font-extrabold leading-[1.12] tracking-[-0.045em] text-[#17221c] sm:text-[38px]">
                  {copy.title}
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-[#69766e]">
                  {copy.description}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="rounded-xl border border-[#dfe5df] bg-white px-3.5 py-2.5 shadow-sm">
                  <p className="text-[9px] font-bold tracking-[0.12em] text-[#94a097]">
                    CURRENCY
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-[#334139]">
                    USD · TAX EXCL.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectView("sources")}
                  className="flex size-12 items-center justify-center rounded-xl border border-[#dfe5df] bg-white text-[#5b6a61] shadow-sm transition hover:border-[#afcdb8] hover:text-[#26794a]"
                  aria-label="가격 데이터 보기"
                >
                  <FileStack className="size-4.5" />
                </button>
              </div>
            </div>
          </section>

          {activeView === "compare" ? (
            <CompareView
              inputs={workspaceInputs.compare}
              onChange={(inputs) =>
                updateCalculatorInputs("compare", inputs)
              }
            />
          ) : null}
          {activeView === "tokens" ? (
            <TokensView
              inputs={workspaceInputs.tokens}
              onChange={(inputs) =>
                updateCalculatorInputs("tokens", inputs)
              }
            />
          ) : null}
          {activeView === "media" ? (
            <MediaView
              inputs={workspaceInputs.media}
              onChange={(inputs) => updateCalculatorInputs("media", inputs)}
            />
          ) : null}
          {activeView === "stack" ? (
            <StackView
              inputs={workspaceInputs.stack}
              onChange={(inputs) => updateCalculatorInputs("stack", inputs)}
            />
          ) : null}
          {activeView === "annual" ? (
            <AnnualView
              inputs={workspaceInputs.annual}
              onChange={(inputs) =>
                updateCalculatorInputs("annual", inputs)
              }
            />
          ) : null}
          {activeView === "sources" ? (
            <SourcesView
              prices={prices}
              priceChanges={priceChanges}
              dataMode={dataMode}
              verifiedAt={catalogVerifiedAt}
            />
          ) : null}

          {isCalculatorView(activeView) ? (
            <>
              <ResultAd className="mt-5" />
              <CalculatorGuide view={activeView} />
            </>
          ) : null}

          <BottomAd className="mt-8" />

          <RelatedCalculators
            activeView={activeView}
            onSelect={selectView}
          />

          <footer className="mt-10 flex flex-col gap-3 border-t border-[#dfe5df] pt-5 text-[10px] leading-5 text-[#89948d] sm:flex-row sm:items-center sm:justify-between">
            <p>
              계산 결과는 세금·환율·프로모션·공정 사용 제한을 제외한 의사결정
              보조 자료입니다.
            </p>
            <button
              type="button"
              onClick={() => selectView("sources")}
              className="inline-flex items-center gap-1.5 font-bold text-[#4a6253]"
            >
              <CircleDollarSign className="size-3.5" />
              공식 가격 출처 확인
            </button>
          </footer>
        </main>
      </div>

      <ScenarioWorkspace
        open={scenarioPanelOpen}
        connected={scenarioConnected}
        loading={scenarioLoading}
        scenarios={scenarios}
        selectedIds={selectedScenarioIds}
        onClose={() => setScenarioPanelOpen(false)}
        onReload={() => void loadScenarios()}
        onToggleSelected={toggleSelectedScenario}
        onRestore={restoreScenario}
        onDuplicate={(scenario) => void duplicateScenario(scenario)}
        onRename={(scenario, name) => void renameScenario(scenario, name)}
        onDelete={(scenario) => void deleteScenario(scenario)}
      />

      <TurnstileGate ref={turnstileRef} />

      {toast ? (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-[90] flex max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#18231d] px-4 py-3 text-xs font-semibold text-white shadow-2xl"
        >
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#b8efcb] text-[#173523]">
            <Check className="size-3.5" />
          </span>
          {toast}
        </div>
      ) : null}
    </div>
  );
}
