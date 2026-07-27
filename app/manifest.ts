import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AI Plan Optimizer — AI·SaaS 요금제 손익분기 계산기",
    short_name: "Plan Optimizer",
    description:
      "AI·SaaS 요금제의 월 비용, 손익분기점과 선결제 회수 기간을 계산합니다.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f3",
    theme_color: "#17221c",
    lang: "ko",
    categories: ["finance", "business", "productivity"],
  };
}
