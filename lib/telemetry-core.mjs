export const TELEMETRY_EVENT_TYPE = "ai-plan-optimizer:telemetry";

const ALLOWED_EVENT_NAMES = new Set([
  "app_error",
  "calculation_completed",
  "calculator_viewed",
  "official_source_clicked",
  "pricing_catalog_loaded",
  "scenario_load_failed",
  "scenario_saved",
  "scenario_save_failed",
  "scenario_workspace_opened",
  "supabase_fallback",
]);

const ALLOWED_PROPERTY_KEYS = new Set([
  "calculator",
  "count",
  "errorKind",
  "hasDigest",
  "placement",
  "sourceHost",
  "status",
  "storageMode",
  "surface",
]);

const SAFE_TOKEN = /^[\p{L}\p{N}_.-]{1,64}$/u;

export function isTelemetryAllowed(preference = {}) {
  return (
    preference.doNotTrack !== "1" &&
    preference.globalPrivacyControl !== true
  );
}

export function sanitizeTelemetryProperties(properties = {}) {
  const sanitized = {};

  if (
    properties === null ||
    typeof properties !== "object" ||
    Array.isArray(properties)
  ) {
    return sanitized;
  }

  for (const [key, value] of Object.entries(properties)) {
    if (!ALLOWED_PROPERTY_KEYS.has(key) || value === null) continue;

    if (typeof value === "boolean") {
      sanitized[key] = value;
      continue;
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      sanitized[key] = Math.round(value * 1000) / 1000;
      continue;
    }

    if (typeof value === "string" && SAFE_TOKEN.test(value)) {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

export function createTelemetryDetail(
  eventName,
  properties = {},
  occurredAt = new Date().toISOString(),
) {
  if (!ALLOWED_EVENT_NAMES.has(eventName)) return null;

  return Object.freeze({
    schemaVersion: 1,
    eventName,
    occurredAt,
    properties: Object.freeze(sanitizeTelemetryProperties(properties)),
  });
}
