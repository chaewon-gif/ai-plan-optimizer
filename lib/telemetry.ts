"use client";

import {
  createTelemetryDetail,
  isTelemetryAllowed,
  TELEMETRY_EVENT_TYPE,
} from "./telemetry-core.mjs";

export type TelemetryProperties = Record<
  string,
  string | number | boolean | null
>;

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
  }

  interface Navigator {
    globalPrivacyControl?: boolean;
  }
}

/**
 * Emits a deliberately small, identifier-free browser event.
 *
 * The function never sends a network request, creates an identifier, or stores
 * an event. Consumers can listen for `ai-plan-optimizer:telemetry`. A
 * pre-existing analytics dataLayer receives the same allowlisted detail only
 * when NEXT_PUBLIC_TELEMETRY_DATA_LAYER is explicitly set to "true".
 */
export function trackEvent(
  name: string,
  properties: TelemetryProperties = {},
): void {
  if (typeof window === "undefined") return;

  const allowed = isTelemetryAllowed({
    doNotTrack: navigator.doNotTrack,
    globalPrivacyControl: navigator.globalPrivacyControl,
  });

  if (!allowed) return;

  const detail = createTelemetryDetail(name, properties);
  if (!detail) return;

  window.dispatchEvent(
    new CustomEvent(TELEMETRY_EVENT_TYPE, {
      detail,
    }),
  );

  if (
    process.env.NEXT_PUBLIC_TELEMETRY_DATA_LAYER === "true" &&
    Array.isArray(window.dataLayer)
  ) {
    window.dataLayer.push({
      event: "ai_plan_optimizer",
      ...detail,
    });
  }
}
