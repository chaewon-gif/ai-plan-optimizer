import Script from "next/script";

const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();

function hasValidClient(client: string | undefined) {
  return Boolean(client && /^ca-pub-\d+$/.test(client));
}

export function AdSenseScript() {
  if (!hasValidClient(adsenseClient)) return null;

  return (
    <Script
      id="google-adsense"
      async
      crossOrigin="anonymous"
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
    />
  );
}
