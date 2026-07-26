import {
  annualPlanEconomics,
  duplicateFeatureCost,
  mediaProjectCost,
  mixedModelRates,
  subscriptionVsApi,
  teamPlanComparison,
  tokenPortfolioCost,
} from "./calculations.mjs";

export const SCENARIO_SCHEMA_VERSION = 2;
export const CALCULATION_ENGINE_VERSION = "2026.07.26-v2";

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const hasEntries = (value) =>
  isObject(value) && Object.keys(value).length > 0;

const finiteNumber = (value, fallback = null) => {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeMetric = (value) => {
  if (!isObject(value)) return null;
  if (
    typeof value.key !== "string" ||
    !value.key.trim() ||
    typeof value.label !== "string" ||
    !value.label.trim()
  ) {
    return null;
  }
  const allowedFormats = new Set(["usd", "number", "percent", "text"]);
  const format = allowedFormats.has(value.format) ? value.format : "text";
  let metricValue = value.value ?? null;
  if (format !== "text") {
    metricValue = finiteNumber(metricValue);
  } else if (
    metricValue !== null &&
    typeof metricValue !== "string" &&
    typeof metricValue !== "number"
  ) {
    metricValue = String(metricValue);
  }
  return {
    key: value.key.trim(),
    label: value.label.trim(),
    value: metricValue,
    format,
  };
};

export function cloneSerializable(value) {
  return JSON.parse(JSON.stringify(value));
}

export function toJsonSafe(value) {
  if (value === undefined) return null;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) {
    return value.map(toJsonSafe);
  }
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, toJsonSafe(child)]),
    );
  }
  return value;
}

export function mergeKnownShape(defaultValue, storedValue) {
  if (typeof defaultValue === "number") {
    const parsed = Number(storedValue);
    return Number.isFinite(parsed) ? parsed : defaultValue;
  }
  if (typeof defaultValue === "string") {
    return typeof storedValue === "string" ? storedValue : defaultValue;
  }
  if (typeof defaultValue === "boolean") {
    return typeof storedValue === "boolean" ? storedValue : defaultValue;
  }
  if (Array.isArray(defaultValue)) {
    if (!Array.isArray(storedValue)) return cloneSerializable(defaultValue);
    if (!storedValue.length && defaultValue.length) {
      return cloneSerializable(defaultValue);
    }
    if (!defaultValue.length) return cloneSerializable(storedValue);
    return storedValue.map((item) =>
      mergeKnownShape(defaultValue[0], item),
    );
  }
  if (isObject(defaultValue)) {
    const source = isObject(storedValue) ? storedValue : {};
    return Object.fromEntries(
      Object.entries(defaultValue).map(([key, child]) => [
        key,
        mergeKnownShape(child, source[key]),
      ]),
    );
  }
  return cloneSerializable(defaultValue);
}

const atLeast = (value, minimum) =>
  Math.max(minimum, finiteNumber(value, minimum));

const between = (value, minimum, maximum) =>
  Math.min(maximum, atLeast(value, minimum));

export function sanitizeScenarioInputs(calculatorType, inputs) {
  const safe = cloneSerializable(inputs);

  if (calculatorType === "compare") {
    return {
      ...safe,
      members: atLeast(safe.members, 1),
      personalSeatPrice: atLeast(safe.personalSeatPrice, 0),
      teamBasePrice: atLeast(safe.teamBasePrice, 0),
      teamIncludedSeats: atLeast(safe.teamIncludedSeats, 0),
      teamAdditionalSeatPrice: atLeast(
        safe.teamAdditionalSeatPrice,
        0,
      ),
      teamMinimumSeats: atLeast(safe.teamMinimumSeats, 1),
      apiMembers: atLeast(safe.apiMembers, 1),
      seatPrice: atLeast(safe.seatPrice, 0),
      requestsPerMember: atLeast(safe.requestsPerMember, 0),
      inputTokens: atLeast(safe.inputTokens, 0),
      outputTokens: atLeast(safe.outputTokens, 0),
      premiumShare: between(safe.premiumShare, 0, 100),
    };
  }

  if (calculatorType === "tokens") {
    return {
      ...safe,
      inputMillions: atLeast(safe.inputMillions, 0),
      outputMillions: atLeast(safe.outputMillions, 0),
      selectedModelIds: Array.isArray(safe.selectedModelIds)
        ? safe.selectedModelIds.filter((id) => typeof id === "string")
        : [],
    };
  }

  if (calculatorType === "media") {
    return {
      ...safe,
      projects: atLeast(safe.projects, 1),
      imageCount: atLeast(safe.imageCount, 0),
      imagePrice: atLeast(safe.imagePrice, 0),
      videoCount: atLeast(safe.videoCount, 0),
      secondsPerVideo: atLeast(safe.secondsPerVideo, 0),
      videoRate: atLeast(safe.videoRate, 0),
      retryRate: between(safe.retryRate, 0, 2),
    };
  }

  if (calculatorType === "stack") {
    return {
      ...safe,
      tools: Array.isArray(safe.tools)
        ? safe.tools.map((tool) => ({
            ...tool,
            price: atLeast(tool?.price, 0),
          }))
        : [],
    };
  }

  if (calculatorType === "annual") {
    return {
      ...safe,
      monthlyPrice: atLeast(safe.monthlyPrice, 0),
      annualPrice: atLeast(safe.annualPrice, 0),
      switchingCost: atLeast(safe.switchingCost, 0),
      seats: atLeast(safe.seats, 1),
    };
  }

  return safe;
}

function metric(key, label, value, format = "usd") {
  return { key, label, value: toJsonSafe(value), format };
}

function withSummary(details, summary) {
  return { details: toJsonSafe(details), summary: toJsonSafe(summary) };
}

export function calculateScenario(calculatorType, inputs, modelRates) {
  inputs = sanitizeScenarioInputs(calculatorType, inputs);

  if (calculatorType === "compare") {
    const team = teamPlanComparison({
      members: inputs.members,
      personalSeatPrice: inputs.personalSeatPrice,
      teamBasePrice: inputs.teamBasePrice,
      teamIncludedSeats: inputs.teamIncludedSeats,
      teamAdditionalSeatPrice: inputs.teamAdditionalSeatPrice,
      teamMinimumBilledSeats: inputs.teamMinimumSeats,
    });
    const blendedRates = mixedModelRates({
      efficientModel: modelRates[0],
      premiumModel: modelRates[1],
      premiumShare: inputs.premiumShare / 100,
    });
    const api = subscriptionVsApi({
      members: inputs.apiMembers,
      seatPrice: inputs.seatPrice,
      requestsPerMember: inputs.requestsPerMember,
      inputTokensPerRequest: inputs.inputTokens,
      outputTokensPerRequest: inputs.outputTokens,
      inputPricePerMillion: blendedRates.input,
      outputPricePerMillion: blendedRates.output,
    });
    const teamMonthly = Math.min(team.personalCost, team.teamCost);
    const recommendation = `${team.recommendation === "team" ? "팀 플랜" : team.recommendation === "personal" ? "개인 플랜" : "좌석 비용 동일"} · ${api.recommendation === "api" ? "API" : "정액제"}`;

    return withSummary(
      { team, api, blendedRates },
      {
        monthlyCost: teamMonthly,
        annualCost: teamMonthly * 12,
        threeYearCost: teamMonthly * 36,
        savings: team.savings,
        recommendation,
        breakEvenLabel: team.breakevenSeats
          ? `${team.breakevenSeats}명`
          : "없음",
        metrics: [
          metric("personalCost", "개인 플랜 월 비용", team.personalCost),
          metric("teamCost", "팀 플랜 월 비용", team.teamCost),
          metric("subscriptionCost", "정액제 월 비용", api.subscriptionCost),
          metric("apiCost", "API 월 비용", api.apiCost),
          metric(
            "apiBreakeven",
            "1인 API 손익분기 요청",
            api.breakevenRequestsPerMember,
            "number",
          ),
        ],
      },
    );
  }

  if (calculatorType === "tokens") {
    const selected = modelRates.filter((model) =>
      inputs.selectedModelIds.includes(model.id),
    );
    const models = tokenPortfolioCost({
      inputMillions: inputs.inputMillions,
      outputMillions: inputs.outputMillions,
      models: selected,
    }).sort((a, b) => a.total - b.total);
    const cheapest = models[0];
    const mostExpensive = models.at(-1);
    const monthlyCost = cheapest?.total ?? 0;

    return withSummary(
      { models },
      {
        monthlyCost,
        annualCost: monthlyCost * 12,
        threeYearCost: monthlyCost * 36,
        savings:
          cheapest && mostExpensive
            ? mostExpensive.total - cheapest.total
            : 0,
        recommendation: cheapest?.name ?? "선택 모델 없음",
        breakEvenLabel: "모델별 단가 비교",
        metrics: models.map((model) =>
          metric(model.id, model.name, model.total),
        ),
      },
    );
  }

  if (calculatorType === "media") {
    const project = mediaProjectCost({
      imageCount: inputs.imageCount,
      imageUnitPrice: inputs.imagePrice,
      videoCount: inputs.videoCount,
      secondsPerVideo: inputs.secondsPerVideo,
      videoPricePerSecond: inputs.videoRate,
      revisionRounds: inputs.retryRate,
    });
    const monthlyTotal = project.total * inputs.projects;

    return withSummary(
      { ...project, monthlyTotal },
      {
        monthlyCost: monthlyTotal,
        annualCost: monthlyTotal * 12,
        threeYearCost: monthlyTotal * 36,
        savings: 0,
        recommendation: `월 ${inputs.projects}개 프로젝트`,
        breakEvenLabel: `평균 ${project.attempts.toFixed(2)}회 시도`,
        metrics: [
          metric("projectCost", "프로젝트당 비용", project.total),
          metric("imageCost", "프로젝트 이미지 비용", project.imageCost),
          metric("videoCost", "프로젝트 영상 비용", project.videoCost),
          metric(
            "attempts",
            "승인까지 평균 시도",
            project.attempts,
            "number",
          ),
        ],
      },
    );
  }

  if (calculatorType === "stack") {
    const overlap = duplicateFeatureCost(inputs.tools);
    const optimizedMonthly = Math.max(
      0,
      overlap.monthlyTotal - overlap.duplicateCost,
    );

    return withSummary(
      { ...overlap, optimizedMonthly },
      {
        monthlyCost: overlap.monthlyTotal,
        annualCost: overlap.monthlyTotal * 12,
        threeYearCost: overlap.monthlyTotal * 36,
        savings: overlap.duplicateCost,
        recommendation:
          overlap.duplicateCost > 0 ? "중복 정리 검토" : "현재 조합 유지",
        breakEvenLabel: `${(overlap.duplicateRate * 100).toFixed(0)}% 중복`,
        metrics: [
          metric("monthlyTotal", "현재 월 총액", overlap.monthlyTotal),
          metric("duplicateCost", "월 중복 추정", overlap.duplicateCost),
          metric(
            "duplicateRate",
            "중복 비율",
            overlap.duplicateRate,
            "percent",
          ),
          metric("optimizedMonthly", "정리 후 추정 월액", optimizedMonthly),
        ],
      },
    );
  }

  if (calculatorType === "annual") {
    const monthlyTotal = inputs.monthlyPrice * inputs.seats;
    const annualTotal = inputs.annualPrice * inputs.seats;
    const economics = annualPlanEconomics({
      monthlyPrice: monthlyTotal,
      annualPrice: annualTotal,
      switchingCost: inputs.switchingCost,
    });
    const monthlyPlanAnnual = monthlyTotal * 12;
    const annualPlanFirstYear = annualTotal + inputs.switchingCost;
    const chooseAnnual = economics.firstYearNetSavings > 0;
    const firstYearCost = chooseAnnual
      ? annualPlanFirstYear
      : monthlyPlanAnnual;
    const threeYearCost = chooseAnnual
      ? annualTotal * 3 + inputs.switchingCost
      : monthlyPlanAnnual * 3;

    return withSummary(
      { ...economics, monthlyTotal, annualTotal },
      {
        monthlyCost: firstYearCost / 12,
        annualCost: firstYearCost,
        threeYearCost,
        savings: economics.annualSavings,
        recommendation: chooseAnnual ? "연간 결제" : "월 결제 유지",
        breakEvenLabel:
          economics.cashCrossoverMonths === null
            ? "없음"
            : `${economics.cashCrossoverMonths.toFixed(1)}개월`,
        metrics: [
          metric("monthlyPlanAnnual", "월 결제 12개월", monthlyPlanAnnual),
          metric("annualTotal", "연간 선결제", annualTotal),
          metric(
            "annualPlanFirstYear",
            "연간 플랜 첫해 총비용",
            annualPlanFirstYear,
          ),
          metric("annualSavings", "연간 절감", economics.annualSavings),
          metric(
            "firstYearNetSavings",
            "첫해 순절감",
            economics.firstYearNetSavings,
          ),
        ],
      },
    );
  }

  throw new Error(`Unsupported calculator type: ${calculatorType}`);
}

export function createPriceSnapshot({
  mode,
  verifiedAt,
  capturedAt,
  prices,
  calculatorType,
  inputs = {},
  modelRates = /** @type {Array<{
    id: string;
    provider: string;
    name: string;
    input: number;
    output: number;
    sourceUrl: string;
  }>} */ ([]),
}) {
  const categoriesByCalculator = {
    compare: new Set(["subscription", "text-api"]),
    tokens: new Set(["text-api"]),
    media: new Set(["image-api", "video-api"]),
    stack: new Set(["subscription", "saas"]),
    annual: new Set(["subscription", "saas"]),
  };
  const categories = categoriesByCalculator[calculatorType] ?? new Set();
  const manualRate = (key, label, value, unit) => ({
    key,
    label,
    value: finiteNumber(value, 0),
    unit,
  });
  const manualRatesByCalculator = {
    compare: [
      manualRate(
        "personalSeatPrice",
        "개인 플랜 단가",
        inputs.personalSeatPrice,
        "USD / 사용자 / 월",
      ),
      manualRate(
        "teamBasePrice",
        "팀 기본요금",
        inputs.teamBasePrice,
        "USD / 월",
      ),
      manualRate(
        "teamAdditionalSeatPrice",
        "추가 좌석 단가",
        inputs.teamAdditionalSeatPrice,
        "USD / 좌석 / 월",
      ),
      manualRate(
        "seatPrice",
        "정액제 단가",
        inputs.seatPrice,
        "USD / 사용자 / 월",
      ),
    ],
    tokens: [],
    media: [
      manualRate(
        "imagePrice",
        "이미지 단가",
        inputs.imagePrice,
        "USD / 이미지",
      ),
      manualRate(
        "videoRate",
        "영상 단가",
        inputs.videoRate,
        "USD / 초",
      ),
    ],
    stack: Array.isArray(inputs.tools)
      ? inputs.tools
          .filter((tool) => tool?.selected)
          .map((tool) =>
            manualRate(
              `tool:${tool.id}`,
              `${tool.name} 월 단가`,
              tool.price,
              "USD / 월",
            ),
          )
      : [],
    annual: [
      manualRate(
        "monthlyPrice",
        "월 결제 단가",
        inputs.monthlyPrice,
        "USD / 좌석 / 월",
      ),
      manualRate(
        "annualPrice",
        "연간 선결제 단가",
        inputs.annualPrice,
        "USD / 좌석 / 년",
      ),
      manualRate(
        "switchingCost",
        "전환·교육 비용",
        inputs.switchingCost,
        "USD / 일회성",
      ),
    ],
  };
  const usedModelIds =
    calculatorType === "compare"
      ? new Set(modelRates.slice(0, 2).map((model) => model.id))
      : calculatorType === "tokens" &&
          Array.isArray(inputs.selectedModelIds)
        ? new Set(inputs.selectedModelIds)
        : new Set();
  const rateSnapshots = prices
    .filter((price) => categories.has(price.category))
    .map((price) => ({
      id: price.id,
      provider: price.provider,
      product: price.product,
      unit: price.unit,
      price: price.price,
      secondaryPrice: price.secondaryPrice,
      lastVerifiedAt: price.lastVerifiedAt,
      sourceUrl: price.sourceUrl,
    }));
  const modelRateSnapshots = modelRates
    .filter((model) => usedModelIds.has(model.id))
    .map((model) => ({
      id: model.id,
      provider: model.provider,
      name: model.name,
      input: finiteNumber(model.input, 0),
      output: finiteNumber(model.output, 0),
      unit: "1M tokens",
      lastVerifiedAt: verifiedAt,
      sourceUrl: model.sourceUrl,
    }));
  const verificationDates = [
    ...rateSnapshots.map((rate) => rate.lastVerifiedAt),
    ...modelRateSnapshots.map((rate) => rate.lastVerifiedAt),
  ]
    .filter((value) => typeof value === "string" && value)
    .sort();
  const oldestVerifiedAt = verificationDates[0] ?? verifiedAt;
  const snapshotVerifiedAt =
    verificationDates.at(-1) ?? verifiedAt;

  return {
    mode: "manual",
    catalogMode: mode,
    verifiedAt: snapshotVerifiedAt,
    oldestVerifiedAt,
    capturedAt,
    inputMode: "manual_with_verified_defaults",
    rates: rateSnapshots,
    manualRates:
      manualRatesByCalculator[calculatorType] ?? [],
    modelRates: modelRateSnapshots,
  };
}

export function normalizeSavedScenario(row) {
  const calculatedAt =
    row.calculated_at ?? row.updated_at ?? row.created_at ?? new Date(0).toISOString();
  const results = isObject(row.results) ? row.results : {};
  const summarySource = hasEntries(row.summary)
    ? row.summary
    : isObject(results.summary)
      ? results.summary
      : {};
  const summary = {
    monthlyCost: finiteNumber(summarySource.monthlyCost),
    annualCost: finiteNumber(summarySource.annualCost),
    threeYearCost: finiteNumber(summarySource.threeYearCost),
    savings: finiteNumber(summarySource.savings),
    recommendation: String(summarySource.recommendation ?? "요약 정보 없음"),
    breakEvenLabel: String(summarySource.breakEvenLabel ?? "미확인"),
    metrics: Array.isArray(summarySource.metrics)
      ? summarySource.metrics.map(normalizeMetric).filter(Boolean)
      : [],
  };
  const calculatorType =
    row.calculator_type === "plan_comparison"
      ? "compare"
      : row.calculator_type;
  const embeddedEngine =
    typeof results.calculationEngineVersion === "string" &&
    results.calculationEngineVersion.trim()
      ? results.calculationEngineVersion.trim()
      : null;
  const rowEngine =
    typeof row.calculation_engine_version === "string" &&
    row.calculation_engine_version.trim()
      ? row.calculation_engine_version.trim()
      : null;
  const embeddedSchemaVersion = finiteNumber(
    results.scenarioSchemaVersion,
    null,
  );
  const rowSchemaVersion = finiteNumber(row.scenario_schema_version, null);

  return {
    id: String(row.id),
    name: String(row.name || "이름 없는 시나리오"),
    description: row.description ?? null,
    calculatorType,
    inputs: isObject(row.inputs) ? row.inputs : {},
    results,
    summary,
    priceSnapshot: hasEntries(row.price_snapshot)
      ? row.price_snapshot
      : isObject(results.priceSnapshot)
        ? results.priceSnapshot
        : {},
    currency: row.currency ?? "USD",
    calculationEngineVersion:
      rowEngine && rowEngine !== "legacy-v1"
        ? rowEngine
        : embeddedEngine ?? rowEngine ?? "legacy-v1",
    scenarioSchemaVersion:
      rowSchemaVersion && rowSchemaVersion !== 1
        ? rowSchemaVersion
        : embeddedSchemaVersion ?? rowSchemaVersion ?? 1,
    calculatedAt,
    createdAt: row.created_at ?? calculatedAt,
    updatedAt: row.updated_at ?? calculatedAt,
  };
}

export function toggleScenarioSelection(
  selectedIds,
  scenario,
  scenarios,
  maxSelected = 4,
) {
  if (selectedIds.includes(scenario.id)) {
    return {
      ids: selectedIds.filter((id) => id !== scenario.id),
      error: null,
    };
  }

  const selected = scenarios.filter((item) =>
    selectedIds.includes(item.id),
  );
  if (
    selected.length &&
    selected[0].calculatorType !== scenario.calculatorType
  ) {
    return { ids: selectedIds, error: "same-calculator-only" };
  }
  if (selectedIds.length >= maxSelected) {
    return { ids: selectedIds, error: "selection-limit" };
  }
  return { ids: [...selectedIds, scenario.id], error: null };
}
