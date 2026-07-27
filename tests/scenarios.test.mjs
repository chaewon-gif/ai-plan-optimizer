import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const testDirectory = dirname(fileURLToPath(import.meta.url));

function firstExistingPath(candidates) {
  const match = candidates.find((candidate) => existsSync(candidate));
  if (!match) {
    throw new Error(`Required fixture was not found: ${candidates.join(", ")}`);
  }
  return match;
}

const scenarioSourcePath = firstExistingPath([
  resolve(testDirectory, "../../scenario-update/lib/scenarios.mjs"),
  resolve(testDirectory, "../lib/scenarios.mjs"),
]);
const scenarioTypesPath = firstExistingPath([
  resolve(testDirectory, "../../scenario-update/lib/scenario-types.ts"),
  resolve(testDirectory, "../lib/scenario-types.ts"),
]);
const calculationsPath = firstExistingPath([
  resolve(dirname(scenarioSourcePath), "calculations.mjs"),
  "D:\\Workspace\\ai-plan-optimizer\\lib\\calculations.mjs",
]);
const pricingDataPath = firstExistingPath([
  resolve(testDirectory, "../lib/pricing-data.ts"),
  "D:\\Workspace\\ai-plan-optimizer\\lib\\pricing-data.ts",
]);

async function importScenarioModule() {
  const source = await readFile(scenarioSourcePath, "utf8");
  const calculationsUrl = pathToFileURL(calculationsPath).href;
  const rewritten = source.replace(
    'from "./calculations.mjs"',
    `from ${JSON.stringify(calculationsUrl)}`,
  );

  assert.notEqual(
    rewritten,
    source,
    "scenarios.mjs must keep its calculations.mjs import",
  );

  return import(
    `data:text/javascript;base64,${Buffer.from(rewritten).toString("base64")}`
  );
}

const [
  {
    calculateScenario,
    createPriceSnapshot,
    mergeKnownShape,
    normalizeSavedScenario,
    sanitizeScenarioInputs,
    toJsonSafe,
    toggleScenarioSelection,
  },
  { DEFAULT_WORKSPACE_INPUTS },
  { FALLBACK_PRICES, LAST_VERIFIED_AT, MODEL_RATES },
] = await Promise.all([
  importScenarioModule(),
  import(pathToFileURL(scenarioTypesPath).href),
  import(pathToFileURL(pricingDataPath).href),
]);

function assertClose(actual, expected, tolerance = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test("기본 비교 계산은 개인·팀 및 정액제·API 회귀값을 유지한다", () => {
  const result = calculateScenario(
    "compare",
    DEFAULT_WORKSPACE_INPUTS.compare,
    MODEL_RATES,
  );

  assert.equal(result.details.team.personalCost, 120);
  assert.equal(result.details.team.teamCost, 90);
  assert.equal(result.details.team.breakevenSeats, 3);
  assert.equal(result.details.team.recommendation, "team");
  assert.equal(result.details.api.subscriptionCost, 160);
  assertClose(result.details.api.apiCost, 24.336);
  assert.equal(result.summary.monthlyCost, 90);
  assert.equal(result.summary.annualCost, 1_080);
  assert.equal(result.summary.threeYearCost, 3_240);
  assert.equal(result.summary.savings, 30);
  assert.equal(result.summary.recommendation, "팀 플랜 · API");
  assert.equal(result.summary.breakEvenLabel, "3명");
});

test("기본 토큰 계산은 모델 비용 순서와 최저 비용을 유지한다", () => {
  const result = calculateScenario(
    "tokens",
    DEFAULT_WORKSPACE_INPUTS.tokens,
    MODEL_RATES,
  );

  assert.deepEqual(
    result.details.models.map(({ id, total }) => [id, total]),
    [
      ["gpt-5.6-luna", 200],
      ["gpt-5.6-terra", 500],
      ["claude-opus-4.8", 900],
      ["gpt-5.6-sol", 1_000],
    ],
  );
  assert.equal(result.summary.monthlyCost, 200);
  assert.equal(result.summary.annualCost, 2_400);
  assert.equal(result.summary.threeYearCost, 7_200);
  assert.equal(result.summary.savings, 800);
  assert.equal(result.summary.recommendation, "GPT-5.6 Luna");
});

test("기본 미디어 계산은 재시도율을 포함한 프로젝트 비용을 유지한다", () => {
  const result = calculateScenario(
    "media",
    DEFAULT_WORKSPACE_INPUTS.media,
    MODEL_RATES,
  );

  assert.equal(result.details.attempts, 1.25);
  assertClose(result.details.imageCost, 1.325);
  assertClose(result.details.videoCost, 3);
  assertClose(result.details.total, 4.325);
  assertClose(result.details.monthlyTotal, 17.3);
  assertClose(result.summary.annualCost, 207.6);
  assertClose(result.summary.threeYearCost, 622.8);
  assert.equal(result.summary.recommendation, "월 4개 프로젝트");
});

test("기본 SaaS 스택 계산은 총액과 중복 비용을 유지한다", () => {
  const result = calculateScenario(
    "stack",
    DEFAULT_WORKSPACE_INPUTS.stack,
    MODEL_RATES,
  );

  assert.equal(result.details.monthlyTotal, 92);
  assertClose(result.details.duplicateCost, 45.75);
  assertClose(result.details.duplicateRate, 45.75 / 92);
  assertClose(result.details.optimizedMonthly, 46.25);
  assert.equal(result.summary.monthlyCost, 92);
  assert.equal(result.summary.annualCost, 1_104);
  assertClose(result.summary.savings, 45.75);
  assert.equal(result.summary.recommendation, "중복 정리 검토");
});

test("기본 연간 결제 계산은 할인과 회수 기간을 유지한다", () => {
  const result = calculateScenario(
    "annual",
    DEFAULT_WORKSPACE_INPUTS.annual,
    MODEL_RATES,
  );

  assert.equal(result.details.monthlyTotal, 120);
  assert.equal(result.details.annualTotal, 1_200);
  assert.equal(result.details.annualMonthlyEquivalent, 100);
  assert.equal(result.details.annualSavings, 240);
  assert.equal(result.details.cashCrossoverMonths, 10);
  assert.equal(result.summary.monthlyCost, 100);
  assert.equal(result.summary.annualCost, 1_200);
  assert.equal(result.summary.threeYearCost, 3_600);
  assert.equal(result.summary.recommendation, "연간 결제");
  assert.equal(result.summary.breakEvenLabel, "10.0개월");
});

test("toJsonSafe는 중첩된 비유한 숫자를 null로 바꾸고 직렬화할 수 있다", () => {
  const unsafe = {
    finite: 12.5,
    missing: undefined,
    bigint: 42n,
    nan: Number.NaN,
    positiveInfinity: Number.POSITIVE_INFINITY,
    nested: [Number.NEGATIVE_INFINITY, { value: 7 }],
  };

  const safe = toJsonSafe(unsafe);

  assert.deepEqual(safe, {
    finite: 12.5,
    missing: null,
    bigint: "42",
    nan: null,
    positiveInfinity: null,
    nested: [null, { value: 7 }],
  });
  assert.doesNotThrow(() => JSON.stringify(safe));
  assert.equal(unsafe.nested[0], Number.NEGATIVE_INFINITY);
});

test("mergeKnownShape는 알려진 키와 타입만 복원하고 기본값을 보존한다", () => {
  const defaults = {
    count: 5,
    label: "기본",
    enabled: true,
    nested: { ratio: 0.2 },
    items: [{ id: "", price: 0 }],
    tags: [],
  };
  const stored = {
    count: "12",
    label: 99,
    enabled: "yes",
    nested: { ratio: "invalid", ignored: true },
    items: [{ id: "tool-a", price: "9.5", ignored: true }],
    tags: ["alpha", "beta"],
    extra: "drop-me",
  };

  const merged = mergeKnownShape(defaults, stored);

  assert.deepEqual(merged, {
    count: 12,
    label: "기본",
    enabled: true,
    nested: { ratio: 0.2 },
    items: [{ id: "tool-a", price: 9.5 }],
    tags: ["alpha", "beta"],
  });
  assert.equal(Object.hasOwn(merged, "extra"), false);

  merged.items[0].price = 100;
  merged.tags.push("gamma");
  assert.equal(defaults.items[0].price, 0);
  assert.deepEqual(stored.tags, ["alpha", "beta"]);
  assert.deepEqual(
    mergeKnownShape([{ id: "default", price: 1 }], []),
    [{ id: "default", price: 1 }],
  );
});

test("복원 입력 정규화는 음수 비용과 범위를 벗어난 비율을 차단한다", () => {
  assert.deepEqual(
    sanitizeScenarioInputs("media", {
      projects: -3,
      imageCount: -10,
      imagePrice: -0.5,
      videoCount: -2,
      secondsPerVideo: -8,
      videoRate: -1,
      retryRate: 99,
    }),
    {
      projects: 1,
      imageCount: 0,
      imagePrice: 0,
      videoCount: 0,
      secondsPerVideo: 0,
      videoRate: 0,
      retryRate: 2,
    },
  );
  const annual = calculateScenario(
    "annual",
    {
      monthlyPrice: -24,
      annualPrice: -240,
      switchingCost: -50,
      seats: -5,
    },
    MODEL_RATES,
  );
  assert.equal(annual.summary.monthlyCost, 0);
  assert.equal(annual.summary.annualCost, 0);
  assert.equal(annual.summary.threeYearCost, 0);
});

test("가격 스냅샷은 계산기별 관련 가격 카테고리만 포함한다", () => {
  const metadata = {
    mode: "fallback",
    verifiedAt: LAST_VERIFIED_AT,
    capturedAt: "2026-07-26T10:00:00.000Z",
    prices: FALLBACK_PRICES,
  };
  const expectedIds = {
    compare: [
      "chatgpt-plus",
      "chatgpt-business",
      "claude-pro",
      "claude-team-standard",
      "gpt-5.6-luna-input",
      "gpt-5.6-terra-input",
      "gpt-5.6-sol-input",
      "claude-opus-4.8-input",
    ],
    tokens: [
      "gpt-5.6-luna-input",
      "gpt-5.6-terra-input",
      "gpt-5.6-sol-input",
      "claude-opus-4.8-input",
    ],
    media: ["gpt-image-2-medium", "sora-2-720p"],
    stack: [
      "chatgpt-plus",
      "chatgpt-business",
      "claude-pro",
      "claude-team-standard",
      "notion-plus",
      "notion-business",
      "slack-pro",
      "slack-business-plus",
    ],
    annual: [
      "chatgpt-plus",
      "chatgpt-business",
      "claude-pro",
      "claude-team-standard",
      "notion-plus",
      "notion-business",
      "slack-pro",
      "slack-business-plus",
    ],
  };

  for (const [calculatorType, ids] of Object.entries(expectedIds)) {
    const snapshot = createPriceSnapshot({
      ...metadata,
      calculatorType,
      inputs: DEFAULT_WORKSPACE_INPUTS[calculatorType],
      modelRates: MODEL_RATES,
    });
    assert.equal(snapshot.mode, "manual");
    assert.equal(snapshot.catalogMode, "fallback");
    assert.equal(snapshot.verifiedAt, LAST_VERIFIED_AT);
    assert.equal(snapshot.capturedAt, metadata.capturedAt);
    assert.equal(snapshot.inputMode, "manual_with_verified_defaults");
    assert.deepEqual(
      snapshot.rates.map(({ id }) => id),
      ids,
      `${calculatorType} price filter`,
    );
  }

  const compareSnapshot = createPriceSnapshot({
    ...metadata,
    calculatorType: "compare",
    inputs: DEFAULT_WORKSPACE_INPUTS.compare,
    modelRates: MODEL_RATES,
  });
  assert.equal(
    compareSnapshot.rates.find(({ id }) => id === "chatgpt-business")
      .secondaryPrice,
    20,
  );
  assert.equal(
    Object.hasOwn(compareSnapshot.rates[0], "category"),
    false,
  );
  assert.deepEqual(
    compareSnapshot.modelRates.map(({ id }) => id),
    ["gpt-5.6-luna", "gpt-5.6-terra"],
  );
  assert.deepEqual(
    compareSnapshot.manualRates.map(({ key, value }) => [key, value]),
    [
      ["personalSeatPrice", 24],
      ["teamBasePrice", 60],
      ["teamAdditionalSeatPrice", 15],
      ["seatPrice", 20],
    ],
  );

  const tokenSnapshot = createPriceSnapshot({
    ...metadata,
    calculatorType: "tokens",
    inputs: {
      ...DEFAULT_WORKSPACE_INPUTS.tokens,
      selectedModelIds: ["gpt-5.6-luna", "claude-opus-4.8"],
    },
    modelRates: MODEL_RATES,
  });
  assert.deepEqual(
    tokenSnapshot.modelRates.map(({ id }) => id),
    ["gpt-5.6-luna", "claude-opus-4.8"],
  );

  const datedMediaSnapshot = createPriceSnapshot({
    ...metadata,
    calculatorType: "media",
    inputs: DEFAULT_WORKSPACE_INPUTS.media,
    modelRates: MODEL_RATES,
    prices: FALLBACK_PRICES.map((price) =>
      price.id === "gpt-image-2-medium"
        ? { ...price, lastVerifiedAt: "2026-06-30" }
        : price.id === "sora-2-720p"
          ? { ...price, lastVerifiedAt: "2026-07-25" }
          : price,
    ),
  });
  assert.equal(datedMediaSnapshot.oldestVerifiedAt, "2026-06-30");
  assert.equal(datedMediaSnapshot.verifiedAt, "2026-07-25");
});

test("레거시 저장 행은 results 안의 요약과 버전 메타데이터로 정규화된다", () => {
  const legacySummary = {
    monthlyCost: 90,
    annualCost: 1_080,
    recommendation: "팀 플랜",
  };
  const embeddedPriceSnapshot = {
    mode: "fallback",
    verifiedAt: "2026-07-24",
    capturedAt: "2026-07-20T01:00:00.000Z",
    rates: [],
  };
  const normalized = normalizeSavedScenario({
    id: 42,
    name: "",
    calculator_type: "plan_comparison",
    inputs: { members: 5 },
    results: {
      summary: legacySummary,
      priceSnapshot: embeddedPriceSnapshot,
      calculationEngineVersion: "embedded-v2",
      scenarioSchemaVersion: 2,
      legacyResult: true,
    },
    summary: {},
    price_snapshot: {},
    calculation_engine_version: "legacy-v1",
    scenario_schema_version: 1,
    created_at: "2026-07-20T01:00:00.000Z",
    updated_at: "2026-07-21T02:00:00.000Z",
  });

  assert.equal(normalized.id, "42");
  assert.equal(normalized.name, "이름 없는 시나리오");
  assert.equal(normalized.description, null);
  assert.equal(normalized.calculatorType, "compare");
  assert.deepEqual(normalized.inputs, { members: 5 });
  assert.deepEqual(normalized.summary, {
    ...legacySummary,
    threeYearCost: null,
    savings: null,
    breakEvenLabel: "미확인",
    metrics: [],
  });
  assert.deepEqual(normalized.priceSnapshot, embeddedPriceSnapshot);
  assert.equal(normalized.currency, "USD");
  assert.equal(normalized.calculationEngineVersion, "embedded-v2");
  assert.equal(normalized.scenarioSchemaVersion, 2);
  assert.equal(normalized.calculatedAt, "2026-07-21T02:00:00.000Z");
  assert.equal(normalized.createdAt, "2026-07-20T01:00:00.000Z");
  assert.equal(normalized.updatedAt, "2026-07-21T02:00:00.000Z");
});

test("불완전한 레거시 요약은 최저가로 오인되지 않도록 null로 유지한다", () => {
  const normalized = normalizeSavedScenario({
    id: "legacy-empty",
    name: "이전 저장",
    calculator_type: "tokens",
    inputs: {},
    results: {
      summary: {
        metrics: [
          null,
          { key: "", label: "잘못된 키", value: 1, format: "usd" },
          {
            key: "valid",
            label: "유효 지표",
            value: Number.POSITIVE_INFINITY,
            format: "usd",
          },
        ],
      },
    },
    created_at: "2026-07-20T01:00:00.000Z",
  });

  assert.equal(normalized.summary.monthlyCost, null);
  assert.equal(normalized.summary.annualCost, null);
  assert.deepEqual(normalized.summary.metrics, [
    {
      key: "valid",
      label: "유효 지표",
      value: null,
      format: "usd",
    },
  ]);
});

test("시나리오 선택은 동일 계산기에서만 최대 4개까지 허용한다", () => {
  const scenarios = [
    ...Array.from({ length: 5 }, (_, index) => ({
      id: `compare-${index + 1}`,
      calculatorType: "compare",
    })),
    { id: "media-1", calculatorType: "media" },
  ];

  assert.deepEqual(
    toggleScenarioSelection([], scenarios[0], scenarios),
    { ids: ["compare-1"], error: null },
  );
  assert.deepEqual(
    toggleScenarioSelection(["compare-1"], scenarios[0], scenarios),
    { ids: [], error: null },
  );
  assert.deepEqual(
    toggleScenarioSelection(["compare-1"], scenarios[5], scenarios),
    { ids: ["compare-1"], error: "same-calculator-only" },
  );
  assert.deepEqual(
    toggleScenarioSelection(
      ["compare-1", "compare-2", "compare-3"],
      scenarios[3],
      scenarios,
    ),
    {
      ids: ["compare-1", "compare-2", "compare-3", "compare-4"],
      error: null,
    },
  );
  assert.deepEqual(
    toggleScenarioSelection(
      ["compare-1", "compare-2", "compare-3", "compare-4"],
      scenarios[4],
      scenarios,
    ),
    {
      ids: ["compare-1", "compare-2", "compare-3", "compare-4"],
      error: "selection-limit",
    },
  );
});
