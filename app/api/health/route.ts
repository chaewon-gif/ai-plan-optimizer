export const dynamic = "force-dynamic";

const HEALTH_TIMEOUT_MS = 5000;

type SupabaseCheck = "ok" | "misconfigured" | "unreachable";

function jsonResponse(supabase: SupabaseCheck, durationMs: number) {
  const healthy = supabase === "ok";

  return Response.json(
    {
      status: healthy ? "ok" : "degraded",
      checks: {
        runtime: "ok",
        supabase,
      },
      durationMs,
      checkedAt: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        "cache-control": "no-store, max-age=0",
        "x-content-type-options": "nosniff",
      },
    },
  );
}

export async function GET() {
  const startedAt = Date.now();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return jsonResponse("misconfigured", Date.now() - startedAt);
  }

  let catalogUrl: URL;

  try {
    catalogUrl = new URL("/rest/v1/pricing_catalog_view", supabaseUrl);
    catalogUrl.searchParams.set("select", "id");
    catalogUrl.searchParams.set("limit", "1");
  } catch {
    return jsonResponse("misconfigured", Date.now() - startedAt);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);

  try {
    const response = await fetch(catalogUrl, {
      method: "GET",
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${anonKey}`,
        accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });

    return jsonResponse(
      response.ok ? "ok" : "unreachable",
      Date.now() - startedAt,
    );
  } catch {
    return jsonResponse("unreachable", Date.now() - startedAt);
  } finally {
    clearTimeout(timeout);
  }
}
