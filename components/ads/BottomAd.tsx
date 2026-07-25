import { ResponsiveAd } from "./ResponsiveAd";

type BottomAdProps = {
  variant?: "responsive" | "multiplex";
  className?: string;
};

const defaultVariant =
  process.env.NEXT_PUBLIC_ADSENSE_BOTTOM_FORMAT === "multiplex"
    ? "multiplex"
    : "responsive";

export function BottomAd({
  variant = defaultVariant,
  className,
}: BottomAdProps) {
  const isMultiplex = variant === "multiplex";

  return (
    <ResponsiveAd
      slot={
        isMultiplex
          ? process.env.NEXT_PUBLIC_ADSENSE_MULTIPLEX_SLOT
          : process.env.NEXT_PUBLIC_ADSENSE_BOTTOM_SLOT
      }
      format={isMultiplex ? "autorelaxed" : "auto"}
      fullWidthResponsive={!isMultiplex}
      minHeight={isMultiplex ? 280 : 120}
      className={className}
      label={
        isMultiplex ? "관련 콘텐츠형 광고" : "페이지 하단 광고"
      }
    />
  );
}
