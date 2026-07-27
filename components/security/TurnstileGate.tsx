"use client";

import Script from "next/script";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

type TurnstileWidgetId = string | number;

type TurnstileApi = {
  execute: (widget: TurnstileWidgetId) => void;
  remove: (widget: TurnstileWidgetId) => void;
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      appearance: "interaction-only";
      execution: "execute";
      size: "flexible";
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback": () => void;
      "timeout-callback": () => void;
    },
  ) => TurnstileWidgetId;
  reset: (widget: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export type TurnstileGateHandle = {
  configured: boolean;
  requestToken: () => Promise<string | undefined>;
  reset: () => void;
};

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

export const TurnstileGate = forwardRef<TurnstileGateHandle>(
  function TurnstileGate(_, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetRef = useRef<TurnstileWidgetId | null>(null);
    const pendingRef = useRef<{
      promise: Promise<string | undefined>;
      reject: (error: Error) => void;
      resolve: (token: string | undefined) => void;
      timeout: number;
    } | null>(null);
    const [scriptReady, setScriptReady] = useState(
      () => typeof window !== "undefined" && Boolean(window.turnstile),
    );

    const clearPending = useCallback(() => {
      if (!pendingRef.current) return;
      window.clearTimeout(pendingRef.current.timeout);
      pendingRef.current = null;
    }, []);

    const rejectPending = useCallback(
      (message: string) => {
        const pending = pendingRef.current;
        if (!pending) return;
        clearPending();
        pending.reject(new Error(message));
      },
      [clearPending],
    );

    useEffect(() => {
      const container = containerRef.current;
      const turnstile = window.turnstile;
      if (!siteKey || !scriptReady || !container || !turnstile) return;
      if (widgetRef.current !== null) return;

      widgetRef.current = turnstile.render(container, {
        sitekey: siteKey,
        action: "anonymous_signin",
        appearance: "interaction-only",
        execution: "execute",
        size: "flexible",
        callback: (token) => {
          const pending = pendingRef.current;
          if (!pending) return;
          clearPending();
          pending.resolve(token);
        },
        "error-callback": () => {
          rejectPending("보안 확인에 실패했습니다. 잠시 후 다시 시도해 주세요.");
        },
        "expired-callback": () => {
          rejectPending("보안 확인 시간이 만료되었습니다. 다시 시도해 주세요.");
        },
        "timeout-callback": () => {
          rejectPending("보안 확인 시간이 초과되었습니다. 다시 시도해 주세요.");
        },
      });

      return () => {
        if (widgetRef.current !== null && window.turnstile) {
          window.turnstile.remove(widgetRef.current);
        }
        widgetRef.current = null;
        rejectPending("보안 확인이 취소되었습니다.");
      };
    }, [clearPending, rejectPending, scriptReady]);

    useImperativeHandle(
      ref,
      () => ({
        configured: Boolean(siteKey),
        requestToken: () => {
          if (!siteKey) return Promise.resolve(undefined);
          if (pendingRef.current) return pendingRef.current.promise;

          const turnstile = window.turnstile;
          const widget = widgetRef.current;
          if (!turnstile || widget === null) {
            return Promise.reject(
              new Error("보안 확인을 준비하는 중입니다. 잠시 후 다시 시도해 주세요."),
            );
          }

          let resolvePromise:
            | ((token: string | undefined) => void)
            | undefined;
          let rejectPromise: ((error: Error) => void) | undefined;
          const promise = new Promise<string | undefined>((resolve, reject) => {
            resolvePromise = resolve;
            rejectPromise = reject;
          });
          const timeout = window.setTimeout(() => {
            rejectPending("보안 확인 시간이 초과되었습니다. 다시 시도해 주세요.");
          }, 20_000);

          pendingRef.current = {
            promise,
            resolve: resolvePromise!,
            reject: rejectPromise!,
            timeout,
          };
          turnstile.execute(widget);
          return promise;
        },
        reset: () => {
          clearPending();
          const turnstile = window.turnstile;
          if (turnstile && widgetRef.current !== null) {
            turnstile.reset(widgetRef.current);
          }
        },
      }),
      [clearPending, rejectPending],
    );

    if (!siteKey) return null;

    return (
      <>
        <Script
          id="cloudflare-turnstile"
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={() => setScriptReady(true)}
          onReady={() => setScriptReady(true)}
        />
        <div
          ref={containerRef}
          aria-label="자동 가입 방지 보안 확인"
          className="fixed bottom-4 right-4 z-[100] max-w-[calc(100vw-32px)]"
        />
      </>
    );
  },
);
