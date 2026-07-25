import { ResponsiveAd } from "./ResponsiveAd";

type ResultAdProps = {
  className?: string;
};

export function ResultAd({ className }: ResultAdProps) {
  return (
    <ResponsiveAd
      slot={process.env.NEXT_PUBLIC_ADSENSE_RESULT_SLOT}
      format="auto"
      minHeight={100}
      className={className}
      label="계산 결과 다음 광고"
    />
  );
}
