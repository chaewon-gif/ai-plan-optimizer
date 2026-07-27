import {
  OptimizerDashboard,
  type DashboardView,
} from "@/components/optimizer-dashboard";
import type { SupabaseBrowserConfig } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

const DASHBOARD_VIEWS = new Set<DashboardView>([
  "compare",
  "tokens",
  "media",
  "stack",
  "annual",
  "sources",
]);

type HomeProps = {
  searchParams: Promise<{ calculator?: string | string[] }>;
};

function getSupabaseBrowserConfig(): SupabaseBrowserConfig | null {
  const runtimeEnvironment = process.env;
  const url = runtimeEnvironment["NEXT_PUBLIC_SUPABASE_URL"]?.trim();
  const anonKey = runtimeEnvironment["NEXT_PUBLIC_SUPABASE_ANON_KEY"]?.trim();

  if (!url || !anonKey) return null;

  try {
    const parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) return null;
  } catch {
    return null;
  }

  return { url, anonKey };
}

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const requested = Array.isArray(params.calculator)
    ? params.calculator[0]
    : params.calculator;
  const initialView =
    requested && DASHBOARD_VIEWS.has(requested as DashboardView)
      ? (requested as DashboardView)
      : "compare";

  return (
    <OptimizerDashboard
      initialView={initialView}
      supabaseConfig={getSupabaseBrowserConfig()}
    />
  );
}
