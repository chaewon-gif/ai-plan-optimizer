#!/usr/bin/env node

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  classifyPricingEvidence,
  mapWithConcurrency,
  pricingAuditPolicyForRate,
  summarizeAuditResults,
  validateOfficialSourceUrl,
} from "../lib/pricing-audit.mjs";

const AUDITOR_VERSION = "2026-07-27.3";
const CATALOG_PAGE_SIZE = 500;
const MAX_REDIRECTS = 4;

class AuditError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function emit(payload, pretty = false) {
  process.stdout.write(`${JSON.stringify(payload, null, pretty ? 2 : 0)}\n`);
}

function loadLocalEnvironment() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;

  for (const rawLine of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (!match || process.env[match[1]] !== undefined) continue;

    let value = match[2].trim();
    if (
      value.length >= 2
      && ((value.startsWith('"') && value.endsWith('"'))
        || (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
}

function parseIntegerFlag(value, { maximum, minimum, name }) {
  const parsed = Number(value);
  if (
    !Number.isInteger(parsed)
    || parsed < minimum
    || parsed > maximum
  ) {
    throw new AuditError(`invalid_${name}`);
  }
  return parsed;
}

function parseArguments(argv) {
  const options = {
    concurrency: 4,
    maxBytes: 1_000_000,
    pretty: false,
    staleDays: 0,
    timeoutMs: 10_000,
    triggerKind: "manual",
    write: false,
  };

  const valueFlags = new Map([
    ["--concurrency", ["concurrency", 1, 8]],
    ["--max-bytes", ["maxBytes", 16_384, 2_000_000]],
    ["--stale-days", ["staleDays", 0, 3650]],
    ["--timeout-ms", ["timeoutMs", 1_000, 30_000]],
  ]);

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--write") {
      options.write = true;
      continue;
    }
    if (argument === "--pretty") {
      options.pretty = true;
      continue;
    }
    if (argument === "--help") {
      options.help = true;
      continue;
    }
    if (argument === "--trigger") {
      const triggerKind = argv[index + 1];
      if (!["manual", "scheduled", "ci"].includes(triggerKind)) {
        throw new AuditError("invalid_trigger");
      }
      options.triggerKind = triggerKind;
      index += 1;
      continue;
    }

    const [flag, inlineValue] = argument.split("=", 2);
    if (valueFlags.has(flag)) {
      const [name, minimum, maximum] = valueFlags.get(flag);
      const value = inlineValue ?? argv[index + 1];
      if (inlineValue === undefined) index += 1;
      options[name] = parseIntegerFlag(value, { maximum, minimum, name });
      continue;
    }

    throw new AuditError("unknown_argument");
  }

  return options;
}

function publicUrl(value) {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

async function readLimitedText(response, maxBytes) {
  if (!response.body) return { body: "", truncated: false };

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let bytesRead = 0;
  let truncated = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const remaining = maxBytes - bytesRead;
    if (remaining <= 0) {
      truncated = true;
      await reader.cancel();
      break;
    }

    const chunk = value.byteLength > remaining
      ? value.subarray(0, remaining)
      : value;
    chunks.push(decoder.decode(chunk, { stream: true }));
    bytesRead += chunk.byteLength;

    if (value.byteLength > remaining || bytesRead >= maxBytes) {
      truncated = true;
      await reader.cancel();
      break;
    }
  }

  chunks.push(decoder.decode());
  return { body: chunks.join(""), truncated };
}

async function fetchOfficialSource(rawUrl, { maxBytes, timeoutMs }) {
  const initialValidation = validateOfficialSourceUrl(rawUrl);
  if (!initialValidation.ok) {
    return {
      body: "",
      contentType: "",
      fetchErrorCode: initialValidation.reason,
      finalUrl: null,
      httpStatus: null,
      responseTruncated: false,
      snapshotChecksum: null,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = initialValidation.url;
    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
      const response = await fetch(currentUrl, {
        headers: {
          accept: "text/html,application/xhtml+xml,application/json,text/plain;q=0.8,*/*;q=0.2",
          "user-agent": `AIPlanOptimizerPricingAudit/${AUDITOR_VERSION}`,
        },
        redirect: "manual",
        signal: controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location || redirectCount === MAX_REDIRECTS) {
          return {
            body: "",
            contentType: response.headers.get("content-type") ?? "",
            fetchErrorCode: "fetch_error",
            finalUrl: publicUrl(currentUrl),
            httpStatus: response.status,
            responseTruncated: false,
            snapshotChecksum: null,
          };
        }

        const redirectValidation = validateOfficialSourceUrl(
          new URL(location, currentUrl).href,
        );
        if (!redirectValidation.ok) {
          return {
            body: "",
            contentType: "",
            fetchErrorCode: "invalid_source_url",
            finalUrl: null,
            httpStatus: response.status,
            responseTruncated: false,
            snapshotChecksum: null,
          };
        }
        currentUrl = redirectValidation.url;
        continue;
      }

      const { body, truncated } = await readLimitedText(response, maxBytes);
      return {
        body,
        contentType: response.headers.get("content-type") ?? "",
        fetchErrorCode: null,
        finalUrl: publicUrl(currentUrl),
        httpStatus: response.status,
        responseTruncated: truncated,
        snapshotChecksum: body
          ? createHash("sha256").update(body).digest("hex")
          : null,
      };
    }
  } catch (error) {
    return {
      body: "",
      contentType: "",
      fetchErrorCode: "fetch_error",
      finalUrl: null,
      httpStatus: null,
      responseTruncated: false,
      snapshotChecksum: null,
      timedOut: error?.name === "AbortError",
    };
  } finally {
    clearTimeout(timeout);
  }

  return {
    body: "",
    contentType: "",
    fetchErrorCode: "fetch_error",
    finalUrl: null,
    httpStatus: null,
    responseTruncated: false,
    snapshotChecksum: null,
  };
}

async function readCatalog(client) {
  const rows = [];
  for (let offset = 0; ; offset += CATALOG_PAGE_SIZE) {
    const { data, error } = await client
      .from("pricing_catalog_view")
      .select([
        "pricing_rate_id",
        "product_id",
        "plan_id",
        "provider_slug",
        "product_slug",
        "plan_slug",
        "rate_key",
        "currency",
        "amount_usd",
        "secondary_amount_usd",
        "source_url",
        "last_verified_at",
        "verification_status",
        "metadata",
      ].join(","))
      .order("pricing_rate_id", { ascending: true })
      .range(offset, offset + CATALOG_PAGE_SIZE - 1);

    if (error) throw new AuditError("catalog_read_failed");
    rows.push(...(data ?? []));
    if (!data || data.length < CATALOG_PAGE_SIZE) break;
  }
  return rows;
}

function selectAuditCandidates(rows, staleDays) {
  if (staleDays === 0) return rows;

  const checkedAt = Date.now();
  const cutoff = Date.now() - staleDays * 86_400_000;
  return rows.filter((row) => {
    const policy = pricingAuditPolicyForRate(row, checkedAt);
    if (policy.configurationError) return true;
    if (policy.mode === "manual") {
      return policy.manualReviewDue;
    }
    if (row.verification_status !== "verified") return true;
    const verifiedAt = Date.parse(row.last_verified_at);
    return !Number.isFinite(verifiedAt) || verifiedAt < cutoff;
  });
}

function severityFor(reason) {
  if (
    [
      "amount_mismatch",
      "derived_amount_mismatch",
      "invalid_source_url",
      "missing_expected_amount",
    ].includes(reason)
  ) {
    return "high";
  }
  if (
    ["source_unavailable", "fetch_error", "manual_review_due"].includes(reason)
  ) {
    return "medium";
  }
  return "low";
}

function queueReason(reason) {
  const allowed = new Set([
    "amount_mismatch",
    "amount_not_found",
    "source_unavailable",
    "non_text_response",
    "invalid_source_url",
    "fetch_error",
    "other",
  ]);
  return reason === "manual_review_due"
    ? "other"
    : allowed.has(reason)
      ? reason
      : "other";
}

async function createVerificationRun(serviceClient, options) {
  const { data, error } = await serviceClient
    .from("pricing_verification_runs")
    .insert({
      auditor_version: AUDITOR_VERSION,
      metadata: {
        concurrency: options.concurrency,
        max_bytes: options.maxBytes,
        stale_days: options.staleDays,
        timeout_ms: options.timeoutMs,
      },
      trigger_kind: options.triggerKind,
    })
    .select("id")
    .single();

  if (error || !data?.id) throw new AuditError("verification_run_create_failed");
  return data.id;
}

async function writeAuditResults(serviceClient, runId, results, summary) {
  const checkedAt = new Date().toISOString();
  const verificationRows = results
    .filter((result) => result.persist_verification)
    .map((result) => ({
      is_published: result.status === "verified",
      notes: `Automated pricing audit: ${result.reason}; confidence=${result.confidence}; evidence=${result.source_url_raw}.`,
      official_source_url: result.catalog_source_url_raw,
      plan_id: result.plan_id,
      pricing_rate_id: result.pricing_rate_id,
      product_id: result.product_id,
      snapshot_checksum: result.snapshot_checksum,
      status: result.status === "verified"
        ? "verified"
        : result.status === "unavailable"
          ? "unavailable"
          : "needs_review",
      verification_run_id: runId,
      verified_at: checkedAt,
    }));

  for (let offset = 0; offset < verificationRows.length; offset += 100) {
    const { error } = await serviceClient
      .from("pricing_verifications")
      .insert(verificationRows.slice(offset, offset + 100));
    if (error) throw new AuditError("verification_write_failed");
  }

  const reviewRows = results
    .filter((result) => result.status !== "verified")
    .map((result) => {
      const reason = queueReason(result.reason);
      return {
        dedupe_key: createHash("sha256")
          .update(`${result.pricing_rate_id}:${result.reason}`)
          .digest("hex"),
        evidence: {
          audit_mode: result.audit_mode,
          checked_at: checkedAt,
          confidence: result.confidence,
          detected_reason: result.reason,
          final_url: result.final_url,
          http_status: result.http_status,
          next_review_at: result.next_review_at,
          response_truncated: result.response_truncated,
        },
        expected_values: result.expected_amounts,
        last_detected_at: checkedAt,
        observed_values: result.observed_amounts,
        official_source_url: result.catalog_source_url_raw,
        plan_id: result.plan_id,
        pricing_rate_id: result.pricing_rate_id,
        product_id: result.product_id,
        reason_code: reason,
        reviewed_at: null,
        severity: severityFor(result.reason),
        source_checksum: result.snapshot_checksum,
        status: "pending",
        verification_run_id: runId,
      };
    });

  for (let offset = 0; offset < reviewRows.length; offset += 100) {
    const { error } = await serviceClient
      .from("pricing_review_queue")
      .upsert(reviewRows.slice(offset, offset + 100), {
        onConflict: "dedupe_key",
      });
    if (error) throw new AuditError("review_queue_write_failed");
  }

  const verifiedRateIds = results
    .filter((result) =>
      result.persist_verification && result.status === "verified"
    )
    .map((result) => result.pricing_rate_id);
  for (let offset = 0; offset < verifiedRateIds.length; offset += 100) {
    const batch = verifiedRateIds.slice(offset, offset + 100);
    const { error } = await serviceClient
      .from("pricing_review_queue")
      .update({
        resolution_notes: "Resolved by a later automated exact-price match.",
        reviewed_at: checkedAt,
        status: "resolved",
      })
      .in("pricing_rate_id", batch)
      .in("status", ["pending", "in_review"]);
    if (error) throw new AuditError("review_queue_resolution_failed");
  }

  const status = summary.issues > 0
    ? "completed_with_issues"
    : "completed";
  const { error: completionError } = await serviceClient
    .from("pricing_verification_runs")
    .update({
      checked_count: summary.checked,
      completed_at: checkedAt,
      error_count: results.filter((result) =>
        result.reason === "fetch_error"
      ).length,
      needs_review_count: summary.needs_review,
      status,
      unavailable_count: summary.unavailable,
      verified_count: summary.verified,
    })
    .eq("id", runId);

  if (completionError) throw new AuditError("verification_run_update_failed");
}

async function markRunFailed(serviceClient, runId, errorCode) {
  if (!runId) return;
  await serviceClient
    .from("pricing_verification_runs")
    .update({
      completed_at: new Date().toISOString(),
      error_count: 1,
      metadata: { failure_code: errorCode },
      status: "failed",
    })
    .eq("id", runId);
}

async function main() {
  loadLocalEnvironment();
  const options = parseArguments(process.argv.slice(2));

  if (options.help) {
    emit({
      usage: "node scripts/audit-pricing.mjs [--stale-days N] [--concurrency N] [--timeout-ms N] [--max-bytes N] [--trigger manual|scheduled|ci] [--write] [--pretty]",
      write_safety: "--write also requires SUPABASE_SERVICE_ROLE_KEY",
    }, options.pretty);
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey) {
    throw new AuditError("missing_public_supabase_environment");
  }
  try {
    new URL(supabaseUrl);
  } catch {
    throw new AuditError("invalid_supabase_url");
  }
  if (options.write && !serviceRoleKey) {
    throw new AuditError("write_requires_service_role");
  }

  const { createClient } = await import("@supabase/supabase-js");
  const clientOptions = {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  };
  const readClient = createClient(supabaseUrl, anonKey, clientOptions);
  const serviceClient = options.write
    ? createClient(supabaseUrl, serviceRoleKey, clientOptions)
    : null;

  const catalog = await readCatalog(readClient);
  const candidates = selectAuditCandidates(catalog, options.staleDays);
  let runId = null;

  try {
    if (serviceClient) {
      runId = await createVerificationRun(serviceClient, options);
    }

    const checkedAt = new Date().toISOString();
    const policies = candidates.map((row) =>
      pricingAuditPolicyForRate(row, checkedAt)
    );
    const sourceUrls = [...new Set(
      policies
        .filter((policy) =>
          policy.mode === "automatic" && !policy.configurationError
        )
        .map((policy) => policy.sourceUrl),
    )];
    const fetchedSources = await mapWithConcurrency(
      sourceUrls,
      options.concurrency,
      (sourceUrl) => fetchOfficialSource(sourceUrl, options),
    );
    const sourceResults = new Map(
      sourceUrls.map((sourceUrl, index) => [
        sourceUrl,
        fetchedSources[index],
      ]),
    );
    const results = candidates.map((row, index) => {
      const policy = policies[index];
      if (policy.configurationError) {
        return {
          audit_mode: policy.mode,
          catalog_source_url_raw: policy.catalogSourceUrl,
          checked_at: checkedAt,
          confidence: "none",
          currency: row.currency,
          expected_amounts: policy.expectedAmounts,
          final_url: publicUrl(policy.sourceUrl),
          http_status: null,
          matched_amount: null,
          next_review_at: policy.nextReviewAt,
          observed_amounts: [],
          persist_verification: false,
          plan_id: row.plan_id,
          plan_slug: row.plan_slug,
          pricing_rate_id: row.pricing_rate_id,
          product_id: row.product_id,
          product_slug: row.product_slug,
          provider_slug: row.provider_slug,
          rate_key: row.rate_key,
          reason: policy.configurationError,
          response_truncated: false,
          snapshot_checksum: null,
          source_url: publicUrl(policy.sourceUrl),
          source_url_raw: policy.sourceUrl,
          status: "needs_review",
        };
      }

      if (policy.mode === "manual") {
        return {
          audit_mode: policy.mode,
          catalog_source_url_raw: policy.catalogSourceUrl,
          checked_at: checkedAt,
          confidence: policy.manualReviewDue ? "none" : "high",
          currency: row.currency,
          expected_amounts: policy.expectedAmounts,
          final_url: publicUrl(policy.sourceUrl),
          http_status: null,
          matched_amount: null,
          next_review_at: policy.nextReviewAt,
          observed_amounts: [],
          persist_verification: false,
          plan_id: row.plan_id,
          plan_slug: row.plan_slug,
          pricing_rate_id: row.pricing_rate_id,
          product_id: row.product_id,
          product_slug: row.product_slug,
          provider_slug: row.provider_slug,
          rate_key: row.rate_key,
          reason: policy.manualReviewDue
            ? "manual_review_due"
            : "manual_verification_current",
          response_truncated: false,
          snapshot_checksum: null,
          source_url: publicUrl(policy.sourceUrl),
          source_url_raw: policy.sourceUrl,
          status: policy.manualReviewDue ? "needs_review" : "verified",
        };
      }

      const source = sourceResults.get(policy.sourceUrl);
      const classification = classifyPricingEvidence({
        body: source.body,
        contentType: source.contentType,
        currency: row.currency,
        expectedAmounts: policy.expectedAmounts,
        fetchErrorCode: source.fetchErrorCode,
        httpStatus: source.httpStatus,
      });

      return {
        audit_mode: policy.mode,
        catalog_source_url_raw: policy.catalogSourceUrl,
        checked_at: checkedAt,
        confidence: classification.confidence,
        currency: row.currency,
        expected_amounts: classification.expectedAmounts,
        final_url: source.finalUrl,
        http_status: source.httpStatus,
        matched_amount: classification.matchedAmount,
        next_review_at: null,
        observed_amounts: classification.observedAmounts.slice(0, 50),
        persist_verification: true,
        plan_id: row.plan_id,
        plan_slug: row.plan_slug,
        pricing_rate_id: row.pricing_rate_id,
        product_id: row.product_id,
        product_slug: row.product_slug,
        provider_slug: row.provider_slug,
        rate_key: row.rate_key,
        reason: classification.reason,
        response_truncated: source.responseTruncated,
        snapshot_checksum: source.snapshotChecksum,
        source_url: publicUrl(policy.sourceUrl),
        source_url_raw: policy.sourceUrl,
        status: classification.status,
      };
    });
    const summary = summarizeAuditResults(results);

    if (serviceClient) {
      await writeAuditResults(serviceClient, runId, results, summary);
    }

    emit({
      auditor_version: AUDITOR_VERSION,
      mode: options.write ? "write" : "read_only",
      ok: summary.issues === 0,
      options: {
        concurrency: options.concurrency,
        max_bytes: options.maxBytes,
        stale_days: options.staleDays,
        timeout_ms: options.timeoutMs,
      },
      results: results.map((result) => ({
        ...result,
        catalog_source_url_raw: undefined,
        persist_verification: undefined,
        source_url_raw: undefined,
      })),
      run_id: runId,
      summary,
    }, options.pretty);

    process.exitCode = summary.issues > 0 ? 2 : 0;
  } catch (error) {
    const code = error instanceof AuditError
      ? error.code
      : "audit_failed";
    if (serviceClient) await markRunFailed(serviceClient, runId, code);
    throw new AuditError(code);
  }
}

main().catch((error) => {
  emit({
    error: {
      code: error instanceof AuditError ? error.code : "audit_failed",
    },
    ok: false,
  });
  process.exitCode = 1;
});
