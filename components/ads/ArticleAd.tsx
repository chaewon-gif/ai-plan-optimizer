import { ResponsiveAd } from "./ResponsiveAd";

type ArticleAdProps = {
  enabled?: boolean;
  className?: string;
};

export function ArticleAd({
  enabled = true,
  className,
}: ArticleAdProps) {
  if (!enabled) return null;

  return (
    <ResponsiveAd
      slot={process.env.NEXT_PUBLIC_ADSENSE_ARTICLE_SLOT}
      format="auto"
      minHeight={250}
      className={className}
      label="상세 설명 중간 광고"
    />
  );
}
