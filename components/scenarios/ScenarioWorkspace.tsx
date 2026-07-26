"use client";

import {
  Check,
  Copy,
  GitCompareArrows,
  LoaderCircle,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type {
  SavedScenario,
  ScenarioMetric,
  ScenarioPriceSnapshot,
} from "@/lib/scenario-types";

type ScenarioWorkspaceProps = {
  open: boolean;
  connected: boolean;
  loading: boolean;
  scenarios: SavedScenario[];
  selectedIds: string[];
  onClose: () => void;
  onReload: () => void;
  onToggleSelected: (scenario: SavedScenario) => void;
  onRestore: (scenario: SavedScenario) => void;
  onDuplicate: (scenario: SavedScenario) => void;
  onRename: (scenario: SavedScenario, name: string) => void;
  onDelete: (scenario: SavedScenario) => void;
};

const CALCULATOR_LABELS: Record<string, string> = {
  compare: "플랜 비교",
  tokens: "모델 비용",
  media: "콘텐츠 생성",
  stack: "SaaS 중복",
  annual: "연간 할인",
};

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

function formatMetric(metric: ScenarioMetric) {
  if (metric.value === null || metric.value === undefined) return "—";
  if (metric.format === "text") return String(metric.value);
  if (metric.format === "percent") {
    return `${(Number(metric.value) * 100).toFixed(1)}%`;
  }
  if (metric.format === "number") {
    return Number(metric.value).toLocaleString("ko-KR", {
      maximumFractionDigits: 2,
    });
  }
  return currencyFormatter.format(Number(metric.value));
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "날짜 미확인";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function priceVerificationLabel(snapshot?: ScenarioPriceSnapshot) {
  if (!snapshot?.verifiedAt) return "날짜 미확인";
  if (
    snapshot.oldestVerifiedAt &&
    snapshot.oldestVerifiedAt !== snapshot.verifiedAt
  ) {
    return `${snapshot.oldestVerifiedAt}–${snapshot.verifiedAt}`;
  }
  return snapshot.verifiedAt;
}

function priceSnapshotSignature(snapshot?: ScenarioPriceSnapshot) {
  const rates = Array.isArray(snapshot?.rates)
    ? snapshot.rates
        .filter(Boolean)
        .map((rate) =>
          [
            rate.id,
            rate.price,
            rate.secondaryPrice ?? "",
            rate.lastVerifiedAt,
          ].join(":"),
        )
        .sort()
    : [];
  const modelRates = Array.isArray(snapshot?.modelRates)
    ? snapshot.modelRates
        .filter(Boolean)
        .map((rate) =>
          [
            rate.id,
            rate.input,
            rate.output,
            rate.lastVerifiedAt,
          ].join(":"),
        )
        .sort()
    : [];
  return JSON.stringify({
    catalogMode:
      snapshot?.catalogMode ?? snapshot?.mode ?? "unknown",
    rates,
    modelRates,
  });
}

function ScenarioCompareDialog({
  scenarios,
  onClose,
}: {
  scenarios: SavedScenario[];
  onClose: () => void;
}) {
  const metricKeys = useMemo(() => {
    const map = new Map<string, { key: string; label: string }>();
    for (const scenario of scenarios) {
      for (const item of scenario.summary.metrics ?? []) {
        if (!map.has(item.key)) {
          map.set(item.key, { key: item.key, label: item.label });
        }
      }
    }
    return [...map.values()];
  }, [scenarios]);

  const cheapestId = useMemo(() => {
    if (scenarios[0]?.calculatorType === "compare") return undefined;
    const comparable = scenarios.filter((scenario) =>
      typeof scenario.summary.monthlyCost === "number" &&
      Number.isFinite(scenario.summary.monthlyCost),
    );
    return [...comparable].sort(
      (a, b) =>
        Number(a.summary.monthlyCost) - Number(b.summary.monthlyCost),
    )[0]?.id;
  }, [scenarios]);
  const hasMixedPriceSnapshots = useMemo(() => {
    const signatures = scenarios.map((scenario) =>
      priceSnapshotSignature(scenario.priceSnapshot),
    );
    return new Set(signatures).size > 1;
  }, [scenarios]);
  const isPlanComparison = scenarios[0]?.calculatorType === "compare";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0f1813]/55 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="scenario-compare-title"
        className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-t-[26px] bg-[#f5f7f4] shadow-2xl sm:rounded-[26px]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#dfe5df] bg-[#f9fbf8]/95 px-5 py-4 backdrop-blur sm:px-7">
          <div>
            <p className="text-[9px] font-bold tracking-[0.16em] text-[#7f8c84]">
              SCENARIO COMPARISON
            </p>
            <h2
              id="scenario-compare-title"
              className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-[#17221c]"
            >
              {CALCULATOR_LABELS[scenarios[0]?.calculatorType] ?? "계산"}{" "}
              시나리오 비교
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="비교 닫기"
            className="flex size-10 items-center justify-center rounded-xl border border-[#dce3dd] bg-white text-[#647168]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-x-auto p-5 sm:p-7">
          <div
            className="grid min-w-[760px] gap-3"
            style={{
              gridTemplateColumns: `150px repeat(${scenarios.length}, minmax(180px, 1fr))`,
            }}
          >
            <div />
            {scenarios.map((scenario) => (
              <article
                key={scenario.id}
                className={`rounded-2xl border p-4 ${
                  scenario.id === cheapestId
                    ? "border-[#7bc99a] bg-[#effaf3]"
                    : "border-[#dfe5df] bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#edf2ee] px-2 py-1 text-[9px] font-bold text-[#68756d]">
                    {CALCULATOR_LABELS[scenario.calculatorType]}
                  </span>
                  {scenario.id === cheapestId ? (
                    <span className="rounded-full bg-[#ccefd8] px-2 py-1 text-[9px] font-bold text-[#26794a]">
                      LOWEST
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-3 line-clamp-2 text-sm font-bold text-[#26342c]">
                  {scenario.name}
                </h3>
                <p className="mt-2 text-[10px] text-[#89948d]">
                  {formatDate(scenario.calculatedAt)}
                </p>
                <p className="mt-1 text-[9px] text-[#89948d]">
                  가격 검증 {priceVerificationLabel(scenario.priceSnapshot)}
                </p>
              </article>
            ))}

            <div className="flex items-center text-xs font-bold text-[#536158]">
              추천
            </div>
            {scenarios.map((scenario) => (
              <div
                key={`${scenario.id}-recommendation`}
                className="rounded-xl border border-[#e0e5e1] bg-white p-3 text-sm font-bold text-[#2d4636]"
              >
                {scenario.summary.recommendation || "—"}
              </div>
            ))}

            {[
              [
                "monthlyCost",
                isPlanComparison
                  ? "권장 좌석 월 비용"
                  : "월 기준 비용",
              ],
              [
                "annualCost",
                isPlanComparison
                  ? "권장 좌석 첫해 비용"
                  : "첫해 비용",
              ],
              [
                "threeYearCost",
                isPlanComparison
                  ? "권장 좌석 3년 비용"
                  : "3년 비용",
              ],
              ["savings", "절감 가능액"],
              ["breakEvenLabel", "손익분기"],
            ].map(([key, label]) => (
              <div key={key} className="contents">
                <div className="flex items-center text-xs font-bold text-[#536158]">
                  {label}
                </div>
                {scenarios.map((scenario) => {
                  const value =
                    scenario.summary[key as keyof typeof scenario.summary];
                  return (
                    <div
                      key={`${scenario.id}-${key}`}
                      className="rounded-xl border border-[#e0e5e1] bg-white p-3 font-mono text-sm font-semibold text-[#26342c]"
                    >
                      {key === "breakEvenLabel"
                        ? String(value || "—")
                        : typeof value === "number" &&
                            Number.isFinite(value)
                          ? currencyFormatter.format(value)
                          : "—"}
                    </div>
                  );
                })}
              </div>
            ))}

            {metricKeys.map((definition) => (
              <div key={definition.key} className="contents">
                <div className="flex items-center text-xs font-bold text-[#536158]">
                  {definition.label}
                </div>
                {scenarios.map((scenario) => {
                  const metric = scenario.summary.metrics?.find(
                    (item) => item.key === definition.key,
                  );
                  return (
                    <div
                      key={`${scenario.id}-${definition.key}`}
                      className="rounded-xl border border-[#e0e5e1] bg-white p-3 font-mono text-sm font-semibold text-[#26342c]"
                    >
                      {metric ? formatMetric(metric) : "—"}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {new Set(
            scenarios.map((scenario) => scenario.calculationEngineVersion),
          ).size > 1 ? (
            <p className="mt-4 rounded-xl border border-[#efd8b4] bg-[#fff8eb] p-3 text-xs leading-5 text-[#80591f]">
              서로 다른 계산 엔진 버전으로 저장된 시나리오가 포함되어 있습니다.
              복원하면 현재 엔진으로 다시 계산됩니다.
            </p>
          ) : null}
          {hasMixedPriceSnapshots ? (
            <p className="mt-3 rounded-xl border border-[#d9dff0] bg-[#f3f6ff] p-3 text-xs leading-5 text-[#4e6399]">
              가격 검증일 또는 가격 카탈로그 모드가 다른 시나리오가 섞여
              있습니다. 최저가 표시는 저장 당시 조건 기준이며, 구매 전 최신
              가격으로 다시 계산하세요.
            </p>
          ) : null}
          {isPlanComparison ? (
            <p className="mt-3 rounded-xl border border-[#dce5de] bg-white p-3 text-xs leading-5 text-[#657269]">
              좌석 플랜과 API는 서로 독립된 판단입니다. 상단 대표 비용은
              좌석 플랜만 뜻하며, 정액제·API 비용은 아래 개별 지표로
              비교합니다.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export function ScenarioWorkspace({
  open,
  connected,
  loading,
  scenarios,
  selectedIds,
  onClose,
  onReload,
  onToggleSelected,
  onRestore,
  onDuplicate,
  onRename,
  onDelete,
}: ScenarioWorkspaceProps) {
  const [compareOpen, setCompareOpen] = useState(false);
  const selected = scenarios.filter((scenario) =>
    selectedIds.includes(scenario.id),
  );

  useEffect(() => {
    if (!open || compareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [compareOpen, onClose, open]);

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        aria-label="시나리오 패널 닫기"
        onClick={onClose}
        className="fixed inset-0 z-[55] cursor-default bg-[#101813]/35 backdrop-blur-[2px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="scenario-workspace-title"
        className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-[470px] flex-col border-l border-[#dfe5df] bg-[#f7f9f6] shadow-[-20px_0_60px_rgba(22,39,29,0.16)]"
      >
        <div className="flex items-start justify-between border-b border-[#dfe5df] bg-white px-5 py-5">
          <div>
            <p className="text-[9px] font-bold tracking-[0.16em] text-[#7f8c84]">
              SAVED SCENARIOS
            </p>
            <h2
              id="scenario-workspace-title"
              className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-[#17221c]"
            >
              의사결정 시나리오
            </h2>
            <p className="mt-1 text-[11px] text-[#7d8981]">
              같은 계산기끼리 최대 4개를 비교할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="시나리오 패널 닫기"
            className="flex size-10 items-center justify-center rounded-xl border border-[#dce3dd] bg-white text-[#647168]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#e2e7e3] px-5 py-3">
          <span className="text-[11px] font-semibold text-[#66736b]">
            {scenarios.length}개 저장 · {selectedIds.length}/4개 선택
          </span>
          <button
            type="button"
            onClick={onReload}
            disabled={!connected || loading}
            className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#347a4f] disabled:opacity-40"
          >
            <RotateCcw className={`size-3 ${loading ? "animate-spin" : ""}`} />
            새로고침
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {!connected ? (
            <div className="rounded-2xl border border-[#efd9b8] bg-[#fff8ec] p-5">
              <p className="text-sm font-bold text-[#6f4e1f]">
                Supabase 연결이 필요합니다
              </p>
              <p className="mt-2 text-xs leading-5 text-[#876b42]">
                환경변수와 익명 로그인을 연결하면 시나리오가 계정별로 안전하게
                저장됩니다.
              </p>
            </div>
          ) : loading ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-xs text-[#7b877f]">
              <LoaderCircle className="size-4 animate-spin" />
              시나리오를 불러오는 중입니다
            </div>
          ) : scenarios.length ? (
            <div className="space-y-3">
              {scenarios.map((scenario) => {
                const checked = selectedIds.includes(scenario.id);
                return (
                  <article
                    key={scenario.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                      checked
                        ? "border-[#79c797] ring-2 ring-[#c9efd6]"
                        : "border-[#dfe5df]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleSelected(scenario)}
                        aria-pressed={checked}
                        aria-label={`${scenario.name} 비교 ${checked ? "해제" : "선택"}`}
                        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg border ${
                          checked
                            ? "border-[#54b97d] bg-[#54b97d] text-white"
                            : "border-[#cfd8d1] bg-white text-transparent"
                        }`}
                      >
                        <Check className="size-3.5" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#edf2ee] px-2 py-1 text-[9px] font-bold text-[#657269]">
                            {CALCULATOR_LABELS[scenario.calculatorType] ??
                              scenario.calculatorType}
                          </span>
                          <span className="text-[9px] text-[#919b94]">
                            가격{" "}
                            {priceVerificationLabel(
                              scenario.priceSnapshot,
                            )}
                          </span>
                        </div>
                        <h3 className="mt-2 truncate text-sm font-bold text-[#26342c]">
                          {scenario.name}
                        </h3>
                        <p className="mt-1 text-[10px] text-[#89948d]">
                          {formatDate(scenario.calculatedAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-semibold text-[#26342c]">
                          {typeof scenario.summary?.monthlyCost === "number" &&
                          Number.isFinite(scenario.summary.monthlyCost)
                            ? currencyFormatter.format(
                                scenario.summary.monthlyCost,
                              )
                            : "—"}
                        </p>
                        <p className="mt-0.5 text-[9px] text-[#929c95]">
                          월 기준
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl bg-[#f4f7f4] px-3 py-2.5">
                      <p className="text-[10px] font-semibold text-[#4e6054]">
                        {scenario.summary?.recommendation ?? "요약 정보 없음"}
                      </p>
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => onRestore(scenario)}
                        className="rounded-lg border border-[#dce3dd] px-2 py-2 text-[9px] font-bold text-[#3e5b49]"
                      >
                        복원
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(scenario)}
                        className="flex items-center justify-center rounded-lg border border-[#dce3dd] px-2 py-2 text-[#637168]"
                        aria-label={`${scenario.name} 복제`}
                      >
                        <Copy className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const name = window.prompt(
                            "새 시나리오 이름",
                            scenario.name,
                          );
                          if (name?.trim() && name.trim() !== scenario.name) {
                            onRename(scenario, name.trim());
                          }
                        }}
                        className="flex items-center justify-center rounded-lg border border-[#dce3dd] px-2 py-2 text-[#637168]"
                        aria-label={`${scenario.name} 이름 변경`}
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `"${scenario.name}" 시나리오를 삭제할까요?`,
                            )
                          ) {
                            onDelete(scenario);
                          }
                        }}
                        className="flex items-center justify-center rounded-lg border border-[#eadbd8] px-2 py-2 text-[#a45b4f]"
                        aria-label={`${scenario.name} 삭제`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#ccd6ce] bg-white p-6 text-center">
              <p className="text-sm font-bold text-[#4f5f55]">
                저장된 시나리오가 없습니다
              </p>
              <p className="mt-2 text-xs leading-5 text-[#89948d]">
                계산기에서 값을 조정한 뒤 상단의 시나리오 저장을 눌러보세요.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-[#dfe5df] bg-white p-4">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            disabled={selected.length < 2}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18231d] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#26372d] disabled:cursor-not-allowed disabled:bg-[#c9d0cb]"
          >
            <GitCompareArrows className="size-4" />
            {selected.length < 2
              ? "2개 이상 선택하면 비교할 수 있습니다"
              : `${selected.length}개 시나리오 비교`}
          </button>
        </div>
      </aside>

      {compareOpen ? (
        <ScenarioCompareDialog
          scenarios={selected}
          onClose={() => setCompareOpen(false)}
        />
      ) : null}
    </>
  );
}
