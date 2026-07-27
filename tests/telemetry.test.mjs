import assert from "node:assert/strict";
import test from "node:test";

import {
  createTelemetryDetail,
  isTelemetryAllowed,
  sanitizeTelemetryProperties,
  TELEMETRY_EVENT_TYPE,
} from "../lib/telemetry-core.mjs";

test("telemetry event contract uses the first-party custom event name", () => {
  assert.equal(TELEMETRY_EVENT_TYPE, "ai-plan-optimizer:telemetry");
});

test("telemetry accepts allowlisted events and strips PII-like properties", () => {
  const detail = createTelemetryDetail(
    "scenario_saved",
    {
      calculator: "plan_comparison",
      status: "success",
      email: "someone@example.com",
      scenarioName: "Confidential launch plan",
      sourceHost: "openai.com",
      count: 42,
    },
    "2026-07-27T00:00:00.000Z",
  );

  assert.deepEqual(detail, {
    schemaVersion: 1,
    eventName: "scenario_saved",
    occurredAt: "2026-07-27T00:00:00.000Z",
    properties: {
      calculator: "plan_comparison",
      status: "success",
      sourceHost: "openai.com",
      count: 42,
    },
  });
});

test("telemetry rejects unknown events and unsafe free-form values", () => {
  assert.equal(createTelemetryDetail("user_identified", { status: "ok" }), null);
  assert.deepEqual(
    sanitizeTelemetryProperties({
      status: "a sentence with spaces",
      sourceHost: "https://example.com/path?customer=1",
      hasDigest: true,
      storageMode: null,
    }),
    { hasDigest: true },
  );
});

test("telemetry respects browser privacy signals", () => {
  assert.equal(isTelemetryAllowed({}), true);
  assert.equal(isTelemetryAllowed({ doNotTrack: "1" }), false);
  assert.equal(isTelemetryAllowed({ globalPrivacyControl: true }), false);
});
