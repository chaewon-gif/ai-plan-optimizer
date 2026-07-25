"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

export type AdFormat =
  | "auto"
  | "fluid"
  | "horizontal"
  | "rectangle"
  | "vertical"
  | "autorelaxed";

type ResponsiveAdProps = {
  slot?: string;
  format?: AdFormat;
  layout?: string;
  layoutKey?: string;
  fullWidthResponsive?: boolean;
  className?: string;
  minHeight?: number;
  label?: string;
};

const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();

function hasValidClient(client: string | undefined) {
  return Boolean(client && /^ca-pub-\d+$/.test(client));
}

function hasValidSlot(slot: string | undefined) {
  return Boolean(slot && /^\d+$/.test(slot));
}

export function ResponsiveAd({
  slot,
  format = "auto",
  layout,
  layoutKey,
  fullWidthResponsive = true,
  className,
  minHeight = 100,
  label = "광고",
}: ResponsiveAdProps) {
  const adRef = useRef<HTMLModElement>(null);
  const pushedRef = useRef(false);
  const [isUnfilled, setIsUnfilled] = useState(false);
  const normalizedSlot = slot?.trim();
  const isConfigured =
    hasValidClient(adsenseClient) && hasValidSlot(normalizedSlot);

  useEffect(() => {
    const element = adRef.current;

    if (
      !isConfigured ||
      !element ||
      pushedRef.current ||
      element.dataset.adsbygoogleStatus
    ) {
      return;
    }

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // Ad blockers and delayed script loading must not interrupt the calculator.
    }
  }, [isConfigured, normalizedSlot]);

  useEffect(() => {
    const element = adRef.current;
    if (!isConfigured || !element) return;

    const updateFillState = () => {
      setIsUnfilled(element.dataset.adStatus === "unfilled");
    };
    const observer = new MutationObserver(updateFillState);

    updateFillState();
    observer.observe(element, {
      attributes: true,
      attributeFilter: ["data-ad-status"],
    });

    return () => observer.disconnect();
  }, [isConfigured, normalizedSlot]);

  if (!isConfigured) return null;

  return (
    <aside
      aria-label={label}
      hidden={isUnfilled}
      className={[
        "rounded-[20px] border border-[#dfe5df] bg-white px-3 pb-3 pt-2 shadow-[0_8px_28px_rgba(32,55,40,0.035)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <p
        aria-hidden="true"
        className="mb-1 text-center text-[8px] font-semibold tracking-[0.18em] text-[#a0aaa3]"
      >
        ADVERTISEMENTS
      </p>
      <ins
        ref={adRef}
        className="adsbygoogle block w-full"
        style={{ display: "block", minHeight }}
        data-ad-client={adsenseClient}
        data-ad-slot={normalizedSlot}
        data-ad-format={format}
        data-ad-layout={layout}
        data-ad-layout-key={layoutKey}
        data-full-width-responsive={
          fullWidthResponsive ? "true" : undefined
        }
      />
    </aside>
  );
}
