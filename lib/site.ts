const fallbackSiteUrl =
  "https://ai-plan-optimizer-kr.good663735.chatgpt.site";

function normalizeSiteUrl(value: string | undefined) {
  if (!value) return fallbackSiteUrl;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return fallbackSiteUrl;
    }
    return url.origin;
  } catch {
    return fallbackSiteUrl;
  }
}

export const SITE_URL = normalizeSiteUrl(
  process.env.NEXT_PUBLIC_SITE_URL?.trim(),
);
