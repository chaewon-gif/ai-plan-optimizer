"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/telemetry";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    trackEvent("app_error", {
      surface: "global",
      errorKind: error.name || "Error",
      hasDigest: Boolean(error.digest),
    });
  }, [error]);

  return (
    <html lang="ko">
      <body
        style={{
          margin: 0,
          background: "#f4f6f3",
          color: "#17221c",
          fontFamily:
            "Pretendard, Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
        }}
      >
        <main
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: "24px",
          }}
        >
          <section
            aria-labelledby="global-error-title"
            style={{
              width: "100%",
              maxWidth: "560px",
              boxSizing: "border-box",
              border: "1px solid #dfe5df",
              borderRadius: "24px",
              background: "#fff",
              padding: "36px",
              boxShadow: "0 12px 34px rgba(32,55,40,0.08)",
            }}
          >
            <p
              style={{
                margin: 0,
                color: "#3f8c5d",
                fontSize: "12px",
                fontWeight: 800,
                letterSpacing: "0.12em",
              }}
            >
              AI PLAN OPTIMIZER
            </p>
            <h1
              id="global-error-title"
              style={{
                margin: "14px 0 0",
                fontSize: "28px",
                lineHeight: 1.3,
                letterSpacing: "-0.03em",
              }}
            >
              페이지를 표시하지 못했습니다
            </h1>
            <p
              style={{
                margin: "14px 0 0",
                color: "#647168",
                lineHeight: 1.7,
              }}
            >
              일시적인 오류일 수 있습니다. 다시 시도하거나 페이지를
              새로고침해 주세요.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                marginTop: "28px",
                border: 0,
                borderRadius: "999px",
                background: "#1f6f43",
                color: "#fff",
                padding: "11px 20px",
                font: "inherit",
                fontSize: "14px",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              다시 시도
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
