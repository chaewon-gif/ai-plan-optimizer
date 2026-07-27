const CURRENCY_SYMBOLS = {
  EUR: ["€"],
  GBP: ["£"],
  JPY: ["¥", "￥"],
  KRW: ["₩", "￦"],
  USD: ["US\\$", "\\$"],
};

const NUMBER_PATTERN =
  "(?:\\d{1,3}(?:[\\s,]\\d{3})+|\\d+)(?:\\.\\d+)?";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function uniqueSortedNumbers(values) {
  return [...new Set(values.filter(Number.isFinite).map((value) => {
    const rounded = Number(value.toFixed(10));
    return Object.is(rounded, -0) ? 0 : rounded;
  }))].sort((left, right) => left - right);
}

function decodeBasicHtmlEntities(value) {
  return value
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&dollar;|&#36;/gi, "$")
    .replace(/&euro;|&#8364;/gi, "€")
    .replace(/&pound;|&#163;/gi, "£")
    .replace(/&yen;|&#165;/gi, "¥")
    .replace(/&won;|&#8361;/gi, "₩")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'");
}

export function normalizeMonetaryValue(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  if (typeof value !== "string") return null;

  const normalized = value
    .trim()
    .replace(/\u00a0/g, " ")
    .replace(/,/g, "")
    .replace(/\s+/g, "");
  const match = normalized.match(/^-?(?:\d+(?:\.\d+)?|\.\d+)$/);
  if (!match) return null;

  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export function extractCurrencyAmounts(body, currency = "USD") {
  if (typeof body !== "string" || body.length === 0) {
    return { loose: [], structured: [] };
  }

  const text = decodeBasicHtmlEntities(body);
  const code = String(currency || "USD").toUpperCase();
  const symbols = CURRENCY_SYMBOLS[code] ?? [];
  const beforeTokens = [
    escapeRegExp(code),
    ...symbols,
  ].join("|");
  const afterTokens = [
    escapeRegExp(code),
    ...(code === "USD" ? ["US\\s+dollars?"] : []),
  ].join("|");

  const looseValues = [];
  const beforePattern = new RegExp(
    `(?:${beforeTokens})\\s*(${NUMBER_PATTERN})`,
    "gi",
  );
  const afterPattern = new RegExp(
    `(${NUMBER_PATTERN})\\s*(?:${afterTokens})\\b`,
    "gi",
  );

  for (const match of text.matchAll(beforePattern)) {
    const amount = normalizeMonetaryValue(match[1]);
    if (amount !== null) looseValues.push(amount);
  }
  for (const match of text.matchAll(afterPattern)) {
    const amount = normalizeMonetaryValue(match[1]);
    if (amount !== null) looseValues.push(amount);
  }

  const structuredValues = [];
  const structuredPatterns = [
    new RegExp(
      `["']price["']\\s*:\\s*["']?(${NUMBER_PATTERN})`,
      "gi",
    ),
    new RegExp(
      `itemprop\\s*=\\s*["']price["'][^>]{0,240}?(?:content|value)\\s*=\\s*["'](${NUMBER_PATTERN})`,
      "gi",
    ),
    new RegExp(
      `(?:content|value)\\s*=\\s*["'](${NUMBER_PATTERN})["'][^>]{0,240}?itemprop\\s*=\\s*["']price["']`,
      "gi",
    ),
    new RegExp(
      `data-(?:unit-)?price\\s*=\\s*["'](${NUMBER_PATTERN})["']`,
      "gi",
    ),
  ];

  for (const pattern of structuredPatterns) {
    for (const match of text.matchAll(pattern)) {
      const amount = normalizeMonetaryValue(match[1]);
      if (amount !== null) structuredValues.push(amount);
    }
  }

  return {
    loose: uniqueSortedNumbers(looseValues),
    structured: uniqueSortedNumbers(structuredValues),
  };
}

export function expectedAmountsForRate(rate) {
  const configuredEvidence = rate?.metadata?.audit_expected_amounts;
  const primaryAmounts = [
    rate?.price_amount,
    rate?.amount_usd,
  ];
  const candidates =
    Array.isArray(configuredEvidence) && configuredEvidence.length > 0
      ? [...primaryAmounts, ...configuredEvidence]
      : [
          ...primaryAmounts,
          rate?.secondary_amount_usd,
          rate?.metadata?.secondary_amount_usd,
        ];

  return uniqueSortedNumbers(
    candidates
      .map(normalizeMonetaryValue)
      .filter((value) => value !== null),
  );
}

function normalizedDateValue(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return value;
  return Date.parse(value);
}

export function pricingAuditPolicyForRate(rate, checkedAt = Date.now()) {
  const metadata =
    rate?.metadata
    && typeof rate.metadata === "object"
    && !Array.isArray(rate.metadata)
      ? rate.metadata
      : {};
  const catalogSourceUrl =
    rate?.source_url
    || rate?.official_source_url
    || "";
  const configuredSource =
    typeof metadata.audit_source_url === "string"
      ? metadata.audit_source_url.trim()
      : "";
  const sourceUrl =
    configuredSource
    || catalogSourceUrl;
  const expectedAmounts = expectedAmountsForRate(rate);
  const catalogSourceValidation = validateOfficialSourceUrl(catalogSourceUrl);
  const sourceValidation = validateOfficialSourceUrl(sourceUrl);
  let configurationError = !catalogSourceValidation.ok
    ? catalogSourceValidation.reason
    : sourceValidation.ok
      ? null
      : sourceValidation.reason;

  if (!configurationError && expectedAmounts.length === 0) {
    configurationError = "missing_expected_amount";
  }

  const annualTotal = normalizeMonetaryValue(metadata.annual_total_usd);
  const secondaryAmount = normalizeMonetaryValue(
    rate?.secondary_amount_usd ?? metadata.secondary_amount_usd,
  );
  if (
    !configurationError
    && annualTotal !== null
    && secondaryAmount !== null
  ) {
    const derivedMonthlyAmount = annualTotal / 12;
    const derivationTolerance = Math.max(
      0.00005,
      Math.abs(derivedMonthlyAmount) * 0.000000001,
    );
    if (
      Math.abs(secondaryAmount - derivedMonthlyAmount)
      > derivationTolerance
    ) {
      configurationError = "derived_amount_mismatch";
    }
  }

  if (metadata.audit_mode !== "manual") {
    return {
      catalogSourceUrl,
      configurationError,
      expectedAmounts,
      manualReviewDue: false,
      mode: "automatic",
      nextReviewAt: null,
      sourceUrl,
    };
  }

  const configuredInterval = Number(metadata.manual_review_interval_days);
  const intervalDays = Number.isInteger(configuredInterval)
    && configuredInterval >= 1
    && configuredInterval <= 3650
    ? configuredInterval
    : 30;
  const lastVerifiedAt = normalizedDateValue(rate?.last_verified_at);
  const checkedAtValue = normalizedDateValue(checkedAt);
  const nextReviewAtValue = Number.isFinite(lastVerifiedAt)
    ? lastVerifiedAt + intervalDays * 86_400_000
    : Number.NaN;
  const manualReviewDue =
    !Number.isFinite(checkedAtValue)
    || !Number.isFinite(nextReviewAtValue)
    || checkedAtValue >= nextReviewAtValue;

  return {
    catalogSourceUrl,
    configurationError,
    expectedAmounts,
    manualReviewDue,
    mode: "manual",
    nextReviewAt: Number.isFinite(nextReviewAtValue)
      ? new Date(nextReviewAtValue).toISOString()
      : null,
    sourceUrl,
  };
}

export function monetaryValuesEqual(left, right) {
  const first = normalizeMonetaryValue(left);
  const second = normalizeMonetaryValue(right);
  if (first === null || second === null) return false;

  const tolerance = Math.max(0.000001, Math.abs(first) * 0.000001);
  return Math.abs(first - second) <= tolerance;
}

export function classifyPricingEvidence({
  body,
  contentType = "",
  currency = "USD",
  expectedAmounts,
  fetchErrorCode = null,
  httpStatus,
}) {
  const expected = uniqueSortedNumbers(
    (Array.isArray(expectedAmounts) ? expectedAmounts : [])
      .map(normalizeMonetaryValue)
      .filter((value) => value !== null),
  );

  if (fetchErrorCode) {
    return {
      confidence: "none",
      expectedAmounts: expected,
      matchedAmount: null,
      observedAmounts: [],
      reason: fetchErrorCode,
      status: "unavailable",
    };
  }

  if (
    !Number.isInteger(httpStatus)
    || httpStatus < 200
    || httpStatus >= 300
  ) {
    return {
      confidence: "none",
      expectedAmounts: expected,
      matchedAmount: null,
      observedAmounts: [],
      reason: "source_unavailable",
      status: "unavailable",
    };
  }

  const normalizedContentType = String(contentType).toLowerCase();
  const comparableContent =
    normalizedContentType === ""
    || normalizedContentType.startsWith("text/")
    || normalizedContentType.includes("html")
    || normalizedContentType.includes("json")
    || normalizedContentType.includes("xml");

  if (!comparableContent) {
    return {
      confidence: "none",
      expectedAmounts: expected,
      matchedAmount: null,
      observedAmounts: [],
      reason: "non_text_response",
      status: "needs_review",
    };
  }

  if (expected.length === 0) {
    return {
      confidence: "none",
      expectedAmounts: [],
      matchedAmount: null,
      observedAmounts: [],
      reason: "other",
      status: "needs_review",
    };
  }

  const extracted = extractCurrencyAmounts(body, currency);
  const observed = uniqueSortedNumbers([
    ...extracted.structured,
    ...extracted.loose,
  ]);
  const containsAllExpected = (values) => expected.every((expectedAmount) =>
    values.some((observedAmount) =>
      monetaryValuesEqual(expectedAmount, observedAmount)
    )
  );

  if (containsAllExpected(extracted.structured)) {
    return {
      confidence: "high",
      expectedAmounts: expected,
      matchedAmount: expected[0],
      observedAmounts: observed,
      reason: "exact_structured_match",
      status: "verified",
    };
  }

  if (containsAllExpected(observed)) {
    return {
      confidence: "medium",
      expectedAmounts: expected,
      matchedAmount: expected[0],
      observedAmounts: observed,
      reason: "exact_text_match",
      status: "verified",
    };
  }

  return {
    confidence: extracted.structured.length > 0 ? "high" : "low",
    expectedAmounts: expected,
    matchedAmount: null,
    observedAmounts: observed,
    reason: observed.length > 0 ? "amount_mismatch" : "amount_not_found",
    status: "needs_review",
  };
}

function isPrivateIpv4(hostname) {
  const parts = hostname.split(".");
  if (
    parts.length !== 4
    || parts.some((part) => !/^\d{1,3}$/.test(part))
  ) {
    return false;
  }

  const octets = parts.map(Number);
  if (octets.some((part) => part < 0 || part > 255)) return true;

  return (
    octets[0] === 0
    || octets[0] === 10
    || octets[0] === 127
    || (octets[0] === 169 && octets[1] === 254)
    || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
    || (octets[0] === 192 && octets[1] === 168)
    || octets[0] >= 224
  );
}

export function validateOfficialSourceUrl(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { ok: false, reason: "invalid_source_url" };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const invalidHostname =
    hostname === "localhost"
    || hostname.endsWith(".localhost")
    || hostname.endsWith(".local")
    || hostname === "::1"
    || (
      hostname.includes(":")
      && (
        hostname.startsWith("fc")
        || hostname.startsWith("fd")
        || hostname.startsWith("fe80:")
      )
    )
    || isPrivateIpv4(hostname);

  if (
    parsed.protocol !== "https:"
    || parsed.username
    || parsed.password
    || (parsed.port && parsed.port !== "443")
    || invalidHostname
  ) {
    return { ok: false, reason: "invalid_source_url" };
  }

  return { ok: true, url: parsed };
}

export async function mapWithConcurrency(items, concurrency, mapper) {
  const values = Array.from(items);
  if (values.length === 0) return [];

  const limit = Math.max(
    1,
    Math.min(values.length, Math.floor(Number(concurrency) || 1)),
  );
  const results = new Array(values.length);
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < values.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(values[index], index);
    }
  };

  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

export function summarizeAuditResults(results) {
  const summary = {
    checked: 0,
    needs_review: 0,
    unavailable: 0,
    verified: 0,
  };

  for (const result of results) {
    summary.checked += 1;
    if (Object.hasOwn(summary, result.status)) {
      summary[result.status] += 1;
    }
  }

  summary.issues = summary.needs_review + summary.unavailable;
  return summary;
}
