import {
  OptimizerDashboard,
  type DashboardView,
} from "@/components/optimizer-dashboard";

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

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const requested = Array.isArray(params.calculator)
    ? params.calculator[0]
    : params.calculator;
  const initialView =
    requested && DASHBOARD_VIEWS.has(requested as DashboardView)
      ? (requested as DashboardView)
      : "compare";

  return <OptimizerDashboard initialView={initialView} />;
}
