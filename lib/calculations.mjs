const nonNegative = (value) => Math.max(0, Number(value) || 0);

export function formatUsd(value, maximumFractionDigits = 2) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits,
  }).format(nonNegative(value));
}

export function teamPlanBreakeven({
  personalSeatPrice,
  teamSeatPrice,
  teamFixedFee,
}) {
  const personal = nonNegative(personalSeatPrice);
  const teamSeat = nonNegative(teamSeatPrice);
  const fixed = nonNegative(teamFixedFee);

  if (personal <= teamSeat) return null;
  return Math.max(1, Math.ceil(fixed / (personal - teamSeat)));
}

export function teamPlanComparison({
  members,
  personalSeatPrice,
  teamBasePrice,
  teamIncludedSeats,
  teamAdditionalSeatPrice,
  teamMinimumBilledSeats,
  searchLimit = 10_000,
}) {
  const currentMembers = Math.max(1, Math.round(nonNegative(members)));
  const personal = nonNegative(personalSeatPrice);
  const base = nonNegative(teamBasePrice);
  const included = Math.round(nonNegative(teamIncludedSeats));
  const additional = nonNegative(teamAdditionalSeatPrice);
  const minimum = Math.max(1, Math.round(nonNegative(teamMinimumBilledSeats)));

  const costsAt = (seatCount) => {
    const seats = Math.max(1, Math.round(nonNegative(seatCount)));
    const billableSeats = Math.max(seats, minimum);
    return {
      personalCost: seats * personal,
      teamCost: base + Math.max(0, billableSeats - included) * additional,
    };
  };

  let breakevenSeats = null;
  for (let seats = 1; seats <= searchLimit; seats += 1) {
    const costs = costsAt(seats);
    if (costs.teamCost <= costs.personalCost) {
      breakevenSeats = seats;
      break;
    }
  }

  const current = costsAt(currentMembers);
  return {
    ...current,
    breakevenSeats,
    savings: Math.abs(current.personalCost - current.teamCost),
    recommendation:
      current.personalCost === current.teamCost
        ? "tie"
        : current.teamCost < current.personalCost
          ? "team"
          : "personal",
    personalPerUser: current.personalCost / currentMembers,
    teamPerUser: current.teamCost / currentMembers,
  };
}

export function mixedModelRates({
  efficientModel,
  premiumModel,
  premiumShare,
}) {
  const share = Math.min(1, nonNegative(premiumShare));
  return {
    input:
      efficientModel.input * (1 - share) + premiumModel.input * share,
    output:
      efficientModel.output * (1 - share) + premiumModel.output * share,
  };
}

export function apiUsageCost({
  members,
  requestsPerMember,
  inputTokensPerRequest,
  outputTokensPerRequest,
  inputPricePerMillion,
  outputPricePerMillion,
  requestPricePerThousand = 0,
}) {
  const monthlyRequests =
    nonNegative(members) * nonNegative(requestsPerMember);
  const inputCost =
    (monthlyRequests * nonNegative(inputTokensPerRequest) * nonNegative(inputPricePerMillion)) /
    1_000_000;
  const outputCost =
    (monthlyRequests * nonNegative(outputTokensPerRequest) * nonNegative(outputPricePerMillion)) /
    1_000_000;
  const requestCost =
    (monthlyRequests * nonNegative(requestPricePerThousand)) / 1_000;

  return {
    monthlyRequests,
    inputCost,
    outputCost,
    requestCost,
    total: inputCost + outputCost + requestCost,
  };
}

export function subscriptionVsApi({
  members,
  seatPrice,
  requestsPerMember,
  inputTokensPerRequest,
  outputTokensPerRequest,
  inputPricePerMillion,
  outputPricePerMillion,
  requestPricePerThousand = 0,
}) {
  const safeMembers = Math.max(1, nonNegative(members));
  const subscriptionCost = safeMembers * nonNegative(seatPrice);
  const api = apiUsageCost({
    members: safeMembers,
    requestsPerMember,
    inputTokensPerRequest,
    outputTokensPerRequest,
    inputPricePerMillion,
    outputPricePerMillion,
    requestPricePerThousand,
  });
  const costPerRequest =
    (nonNegative(inputTokensPerRequest) * nonNegative(inputPricePerMillion)) /
      1_000_000 +
    (nonNegative(outputTokensPerRequest) * nonNegative(outputPricePerMillion)) /
      1_000_000 +
    nonNegative(requestPricePerThousand) / 1_000;
  const breakevenRequestsPerMember =
    costPerRequest > 0
      ? subscriptionCost / safeMembers / costPerRequest
      : Number.POSITIVE_INFINITY;

  return {
    subscriptionCost,
    apiCost: api.total,
    savings: Math.abs(subscriptionCost - api.total),
    recommendation:
      api.total <= subscriptionCost ? "api" : "subscription",
    breakevenRequestsPerMember,
    ...api,
  };
}

export function tokenPortfolioCost({
  inputMillions,
  outputMillions,
  models,
}) {
  return models.map((model) => {
    const inputCost = nonNegative(inputMillions) * nonNegative(model.input);
    const outputCost = nonNegative(outputMillions) * nonNegative(model.output);
    return {
      ...model,
      inputCost,
      outputCost,
      total: inputCost + outputCost,
    };
  });
}

export function mediaProjectCost({
  imageCount,
  imageUnitPrice,
  videoCount,
  secondsPerVideo,
  videoPricePerSecond,
  revisionRounds,
}) {
  const attempts = 1 + nonNegative(revisionRounds);
  const imageCost =
    nonNegative(imageCount) * nonNegative(imageUnitPrice) * attempts;
  const videoCost =
    nonNegative(videoCount) *
    nonNegative(secondsPerVideo) *
    nonNegative(videoPricePerSecond) *
    attempts;

  return {
    attempts,
    imageCost,
    videoCost,
    total: imageCost + videoCost,
    costPerDeliverable:
      nonNegative(imageCount) + nonNegative(videoCount) > 0
        ? (imageCost + videoCost) /
          (nonNegative(imageCount) + nonNegative(videoCount))
        : 0,
  };
}

export function duplicateFeatureCost(tools) {
  const selected = tools.filter((tool) => tool.selected);
  const monthlyTotal = selected.reduce(
    (sum, tool) => sum + nonNegative(tool.price),
    0,
  );
  const featureAllocations = new Map();

  for (const tool of selected) {
    const features = Array.isArray(tool.features) ? tool.features : [];
    const allocation = features.length
      ? nonNegative(tool.price) / features.length
      : 0;
    for (const feature of features) {
      const values = featureAllocations.get(feature) ?? [];
      values.push({ tool: tool.name, value: allocation });
      featureAllocations.set(feature, values);
    }
  }

  let duplicateCost = 0;
  const duplicateFeatures = [];
  for (const [feature, allocations] of featureAllocations.entries()) {
    if (allocations.length < 2) continue;
    const sorted = [...allocations].sort((a, b) => b.value - a.value);
    const avoidable = sorted
      .slice(1)
      .reduce((sum, allocation) => sum + allocation.value, 0);
    duplicateCost += avoidable;
    duplicateFeatures.push({
      feature,
      tools: sorted.map((allocation) => allocation.tool),
      avoidable,
    });
  }

  return {
    monthlyTotal,
    duplicateCost,
    duplicateRate: monthlyTotal > 0 ? duplicateCost / monthlyTotal : 0,
    duplicateFeatures: duplicateFeatures.sort(
      (a, b) => b.avoidable - a.avoidable,
    ),
  };
}

export function annualPlanEconomics({
  monthlyPrice,
  annualPrice,
  switchingCost = 0,
}) {
  const monthly = nonNegative(monthlyPrice);
  const annual = nonNegative(annualPrice);
  const switching = nonNegative(switchingCost);
  const annualMonthlyEquivalent = annual / 12;
  const annualSavings = Math.max(0, monthly * 12 - annual);
  const monthlySavings = Math.max(0, monthly - annualMonthlyEquivalent);

  return {
    annualMonthlyEquivalent,
    annualSavings,
    monthlySavings,
    discountRate: monthly > 0 ? annualSavings / (monthly * 12) : 0,
    cashCrossoverMonths: monthly > 0 ? annual / monthly : null,
    switchingPaybackMonths:
      monthlySavings > 0 ? switching / monthlySavings : null,
    firstYearNetSavings: annualSavings - switching,
  };
}
