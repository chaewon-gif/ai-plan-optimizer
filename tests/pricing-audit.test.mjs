import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyPricingEvidence,
  expectedAmountsForRate,
  extractCurrencyAmounts,
  mapWithConcurrency,
  monetaryValuesEqual,
  normalizeMonetaryValue,
  pricingAuditPolicyForRate,
  summarizeAuditResults,
  validateOfficialSourceUrl,
} from "../lib/pricing-audit.mjs";

test("normalizes valid non-negative monetary values", () => {
  assert.equal(normalizeMonetaryValue("1,234.5000"), 1234.5);
  assert.equal(normalizeMonetaryValue(" 0.053 "), 0.053);
  assert.equal(normalizeMonetaryValue(-1), null);
  assert.equal(normalizeMonetaryValue("$20"), null);
  assert.equal(monetaryValuesEqual("16.6667000", 16.6667), true);
});

test("extracts loose and structured prices without treating plain numbers as prices", () => {
  const evidence = `
    <script type="application/ld+json">
      {"priceCurrency":"USD","price":"25.00"}
    </script>
    <p>Monthly: $30, annual equivalent: 20 USD.</p>
    <p>Minimum 2 seats.</p>
  `;
  const amounts = extractCurrencyAmounts(evidence, "USD");

  assert.deepEqual(amounts.structured, [25]);
  assert.deepEqual(amounts.loose, [20, 30]);
  assert.equal(amounts.loose.includes(2), false);
});

test("collects primary and secondary catalog amounts once", () => {
  assert.deepEqual(
    expectedAmountsForRate({
      amount_usd: "25.0000000000",
      metadata: { secondary_amount_usd: 20 },
      secondary_amount_usd: "20.0000000000",
    }),
    [20, 25],
  );
});

test("uses literal official-page evidence for derived catalog prices", () => {
  assert.deepEqual(
    expectedAmountsForRate({
      amount_usd: 20,
      metadata: {
        audit_expected_amounts: [20, 200],
        secondary_amount_usd: 200 / 12,
      },
    }),
    [20, 200],
  );

  assert.deepEqual(
    expectedAmountsForRate({
      amount_usd: 999,
      metadata: {
        audit_expected_amounts: [17, 20, 200],
      },
    }),
    [17, 20, 200, 999],
  );
});

test("keeps manual evidence current only until its review interval expires", () => {
  const rate = {
    last_verified_at: "2026-07-27T00:00:00.000Z",
    metadata: {
      audit_mode: "manual",
      manual_review_interval_days: 30,
    },
    source_url: "https://example.com/pricing",
  };

  const current = pricingAuditPolicyForRate(
    rate,
    "2026-08-25T23:59:59.000Z",
  );
  assert.equal(current.mode, "manual");
  assert.equal(current.manualReviewDue, false);
  assert.equal(current.nextReviewAt, "2026-08-26T00:00:00.000Z");

  const expired = pricingAuditPolicyForRate(
    rate,
    "2026-08-26T00:00:00.000Z",
  );
  assert.equal(expired.manualReviewDue, true);
});

test("uses an alternate official audit source without changing catalog source", () => {
  const policy = pricingAuditPolicyForRate({
    metadata: {
      audit_source_url: "https://example.com/audit-evidence",
    },
    source_url: "https://example.com/pricing",
  });

  assert.equal(policy.mode, "automatic");
  assert.equal(policy.sourceUrl, "https://example.com/audit-evidence");
  assert.equal(policy.catalogSourceUrl, "https://example.com/pricing");
});

test("rejects invalid manual evidence and inconsistent annual derivations", () => {
  const invalidManual = pricingAuditPolicyForRate({
    amount_usd: 20,
    last_verified_at: "2026-07-27T00:00:00.000Z",
    metadata: { audit_mode: "manual" },
    source_url: "http://localhost/pricing",
  });
  assert.equal(invalidManual.configurationError, "invalid_source_url");

  const invalidDerived = pricingAuditPolicyForRate({
    amount_usd: 20,
    metadata: {
      annual_total_usd: 200,
      secondary_amount_usd: 17,
    },
    source_url: "https://example.com/pricing",
  });
  assert.equal(
    invalidDerived.configurationError,
    "derived_amount_mismatch",
  );

  const exactDerived = pricingAuditPolicyForRate({
    amount_usd: 20,
    metadata: {
      annual_total_usd: 200,
      secondary_amount_usd: 16.6667,
    },
    source_url: "https://example.com/pricing",
  });
  assert.equal(exactDerived.configurationError, null);

  const higherPrecisionDerived = pricingAuditPolicyForRate({
    amount_usd: 20,
    metadata: {
      annual_total_usd: 200,
      secondary_amount_usd: 16.66667,
    },
    source_url: "https://example.com/pricing",
  });
  assert.equal(higherPrecisionDerived.configurationError, null);

  const fullPrecisionDerived = pricingAuditPolicyForRate({
    amount_usd: 20,
    metadata: {
      annual_total_usd: 200,
      secondary_amount_usd: 200 / 12,
    },
    source_url: "https://example.com/pricing",
  });
  assert.equal(fullPrecisionDerived.configurationError, null);
});

test("classifies structured matches as verified", () => {
  const result = classifyPricingEvidence({
    body: '<meta itemprop="price" content="25.00">',
    contentType: "text/html; charset=utf-8",
    currency: "USD",
    expectedAmounts: [25],
    httpStatus: 200,
  });

  assert.equal(result.status, "verified");
  assert.equal(result.reason, "exact_structured_match");
  assert.equal(result.confidence, "high");
  assert.equal(result.matchedAmount, 25);
});

test("sends ambiguous mismatches to review instead of declaring a price change", () => {
  const result = classifyPricingEvidence({
    body: "<p>Plans start at $30 per month.</p>",
    contentType: "text/html",
    currency: "USD",
    expectedAmounts: [25],
    httpStatus: 200,
  });

  assert.equal(result.status, "needs_review");
  assert.equal(result.reason, "amount_mismatch");
  assert.deepEqual(result.observedAmounts, [30]);
});

test("requires every expected primary and secondary amount to be present", () => {
  const result = classifyPricingEvidence({
    body: "<p>Annual billing is $20 per month.</p>",
    contentType: "text/html",
    currency: "USD",
    expectedAmounts: [20, 25],
    httpStatus: 200,
  });

  assert.equal(result.status, "needs_review");
  assert.equal(result.reason, "amount_mismatch");
});

test("marks failed requests and non-text evidence safely", () => {
  assert.equal(
    classifyPricingEvidence({
      body: "",
      expectedAmounts: [25],
      fetchErrorCode: "fetch_error",
      httpStatus: null,
    }).status,
    "unavailable",
  );
  assert.equal(
    classifyPricingEvidence({
      body: "%PDF",
      contentType: "application/pdf",
      expectedAmounts: [25],
      httpStatus: 200,
    }).reason,
    "non_text_response",
  );
});

test("accepts public HTTPS sources and rejects unsafe source URLs", () => {
  assert.equal(
    validateOfficialSourceUrl("https://www.example.com/pricing").ok,
    true,
  );
  assert.equal(
    validateOfficialSourceUrl("http://example.com/pricing").ok,
    false,
  );
  assert.equal(
    validateOfficialSourceUrl("https://127.0.0.1/pricing").ok,
    false,
  );
  assert.equal(
    validateOfficialSourceUrl("https://192.168.1.2/pricing").ok,
    false,
  );
  assert.equal(
    validateOfficialSourceUrl("https://user:pass@example.com/pricing").ok,
    false,
  );
});

test("bounded concurrency preserves result order and never exceeds the limit", async () => {
  let active = 0;
  let maximumActive = 0;
  const results = await mapWithConcurrency(
    [1, 2, 3, 4, 5],
    2,
    async (value) => {
      active += 1;
      maximumActive = Math.max(maximumActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return value * 10;
    },
  );

  assert.deepEqual(results, [10, 20, 30, 40, 50]);
  assert.equal(maximumActive, 2);
});

test("summarizes audit statuses for CI exit decisions", () => {
  assert.deepEqual(
    summarizeAuditResults([
      { status: "verified" },
      { status: "needs_review" },
      { status: "unavailable" },
    ]),
    {
      checked: 3,
      issues: 2,
      needs_review: 1,
      unavailable: 1,
      verified: 1,
    },
  );
});
