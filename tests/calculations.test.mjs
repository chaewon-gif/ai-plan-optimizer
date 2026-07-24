import assert from "node:assert/strict";
import test from "node:test";

import {
  annualPlanEconomics,
  apiUsageCost,
  duplicateFeatureCost,
  mediaProjectCost,
  teamPlanComparison,
  teamPlanBreakeven,
} from "../lib/calculations.mjs";

test("finds the first whole-seat team breakeven", () => {
  assert.equal(
    teamPlanBreakeven({
      personalSeatPrice: 24,
      teamSeatPrice: 12,
      teamFixedFee: 49,
    }),
    5,
  );
  assert.equal(
    teamPlanBreakeven({
      personalSeatPrice: 20,
      teamSeatPrice: 25,
      teamFixedFee: 0,
    }),
    null,
  );
});

test("respects included seats and minimum team billing", () => {
  const result = teamPlanComparison({
    members: 5,
    personalSeatPrice: 24,
    teamBasePrice: 60,
    teamIncludedSeats: 3,
    teamAdditionalSeatPrice: 15,
    teamMinimumBilledSeats: 3,
  });
  assert.equal(result.personalCost, 120);
  assert.equal(result.teamCost, 90);
  assert.equal(result.savings, 30);
  assert.equal(result.breakevenSeats, 3);
});

test("separates input, output, and request costs", () => {
  const result = apiUsageCost({
    members: 10,
    requestsPerMember: 100,
    inputTokensPerRequest: 2_000,
    outputTokensPerRequest: 500,
    inputPricePerMillion: 1,
    outputPricePerMillion: 6,
    requestPricePerThousand: 10,
  });
  assert.equal(result.inputCost, 2);
  assert.equal(result.outputCost, 3);
  assert.equal(result.requestCost, 10);
  assert.equal(result.total, 15);
});

test("prices media retries as additional full attempts", () => {
  const result = mediaProjectCost({
    imageCount: 10,
    imageUnitPrice: 0.04,
    videoCount: 2,
    secondsPerVideo: 8,
    videoPricePerSecond: 0.1,
    revisionRounds: 1,
  });
  assert.equal(result.imageCost, 0.8);
  assert.equal(result.videoCost, 3.2);
  assert.equal(result.total, 4);
});

test("estimates only repeated feature allocations as duplicate spend", () => {
  const result = duplicateFeatureCost([
    { name: "A", price: 20, selected: true, features: ["docs", "ai"] },
    { name: "B", price: 10, selected: true, features: ["chat", "ai"] },
  ]);
  assert.equal(result.monthlyTotal, 30);
  assert.equal(result.duplicateCost, 5);
  assert.equal(result.duplicateFeatures[0].feature, "ai");
});

test("reports annual cash crossover and switching payback", () => {
  const result = annualPlanEconomics({
    monthlyPrice: 20,
    annualPrice: 192,
    switchingCost: 24,
  });
  assert.equal(result.annualSavings, 48);
  assert.equal(result.monthlySavings, 4);
  assert.equal(result.cashCrossoverMonths, 9.6);
  assert.equal(result.switchingPaybackMonths, 6);
  assert.equal(result.firstYearNetSavings, 24);
});
