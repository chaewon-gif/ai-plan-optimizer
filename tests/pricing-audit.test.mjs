import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyPricingEvidence,
  expectedAmountsForRate,
  extractCurrencyAmounts,
  mapWithConcurrency,
  monetaryValuesEqual,
  normalizeMonetaryValue,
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
