"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/telemetry";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    trackEvent("app_error", {
      surface: "route",
      errorKind: error.name || "Error",
      hasDigest: Boolean(error.digest),
    });
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-2xl items-center px-5 py-16">
      <section
        className="w-full rounded-[24px] border border-[#dfe5df] bg-white p-7 shadow-[0_12px_34px_rgba(32,55,40,0.08)] sm:p-10"
        aria-labelledby="error-title"
      >
        <p className="text-xs font-bold tracking-[0.14em] text-[#3f8c5d]">
          잠시 문제가 생겼어요
        </p>
        <h1
          id="error-title"
          className="mt-3 text-2xl font-bold tracking-[-0.03em] text-[#17221c]"
        >
          계산 내용을 불러오지 못했습니다
        </h1>
        <p className="mt-3 leading-7 text-[#647168]">
          입력한 내용은 브라우저에 남아 있을 수 있습니다. 잠시 후 다시
          시도해 주세요. 같은 문제가 반복되면 페이지를 새로고침해 주세요.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-[#1f6f43] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#185b37]"
          >
            다시 시도
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full border border-[#d5ddd7] bg-white px-5 py-2.5 text-sm font-bold text-[#31443a] transition hover:bg-[#f5f8f5]"
          >
            페이지 새로고침
          </button>
        </div>
      </section>
    </main>
  );
}
