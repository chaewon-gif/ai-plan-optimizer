import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";

import { AdSenseScript } from "@/components/ads/AdSenseScript";

import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (host?.startsWith("localhost") ? "http" : "https");
  const origin = host ? `${protocol}://${host}` : "http://localhost:3000";
  const socialImage = `${origin}/og.png`;

  return {
    metadataBase: new URL(origin),
    title: "AI Plan Optimizer — AI·SaaS 요금제 손익분기 계산기",
    description:
      "팀 인원, 토큰, API 요청량, 생성 자산과 SaaS 중복 기능을 입력해 가장 경제적인 플랜과 손익분기점을 계산하세요.",
    applicationName: "AI Plan Optimizer",
    openGraph: {
      title: "AI Plan Optimizer",
      description: "결제 전에, 숫자로 확인하는 AI·SaaS 비용 의사결정 도구",
      type: "website",
      locale: "ko_KR",
      url: origin,
      images: [
        {
          url: socialImage,
          width: 1730,
          height: 909,
          alt: "AI Plan Optimizer — 결제 전에, 숫자로 확인하세요.",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "AI Plan Optimizer",
      description: "AI·SaaS 요금제의 월 비용과 손익분기점을 한 화면에서",
      images: [socialImage],
    },
  };
}

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f4f6f3",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <AdSenseScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
