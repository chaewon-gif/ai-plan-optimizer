import type { Metadata } from "next";
import Link from "next/link";

import { StaticContentPage } from "@/components/static-content-page";

export const metadata: Metadata = {
  title: "서비스 소개 | AI Plan Optimizer",
  description:
    "AI Plan Optimizer가 AI·SaaS 비용을 계산하고 가격 출처와 변경 이력을 관리하는 방법을 소개합니다.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return (
    <StaticContentPage
      eyebrow="ABOUT THE PRODUCT"
      title="결제 전에, 숫자로 확인하세요."
      description="AI Plan Optimizer는 복잡한 AI·SaaS 요금제를 같은 비용 기준으로 바꿔 비교하는 독립적인 의사결정 도구입니다."
      sections={[
        {
          title: "왜 만들었나요?",
          body: (
            <p>
              좌석 수, 토큰, API 호출, 생성 횟수와 저장공간처럼 과금 단위가
              달라지면 가격표만 보고 실제 월 비용을 비교하기 어렵습니다. 필요한
              입력만 바꾸면 비용 구조와 손익분기점을 바로 이해할 수 있도록
              만들었습니다.
            </p>
          ),
        },
        {
          title: "무엇을 계산하나요?",
          body: (
            <p>
              개인·팀 플랜과 API 비용, 모델별 입력·출력 토큰 비용,
              이미지·영상 프로젝트의 재생성 비용, 여러 SaaS의 중복 기능,
              연간 선결제의 현금 회수 시점을 계산합니다. 각 계산기의 공식과
              주의점도 함께 설명합니다.
            </p>
          ),
        },
        {
          title: "가격 데이터 원칙",
          body: (
            <p>
              공개된 공식 가격표를 우선 출처로 사용하고 마지막 검증 날짜를
              표시합니다. 가격 변경 이력을 남겨 계산 당시의 근거를 확인할 수
              있게 하는 것이 목표입니다. 실제 구매 전에는 원문 가격표를 다시
              확인해 주세요.
            </p>
          ),
        },
        {
          title: "독립성과 투명성",
          body: (
            <p>
              이 서비스는 계산기에 표시되는 AI·SaaS 제공사와 제휴 관계를
              전제로 하지 않습니다. 광고가 게재되더라도 광고 구매 여부가
              계산식이나 추천 결과를 바꾸지 않도록 분리합니다.
            </p>
          ),
        },
        {
          title: "함께 더 정확하게",
          body: (
            <p>
              잘못된 가격, 끊어진 공식 출처 또는 보완할 계산 항목을 발견했다면{" "}
              <Link
                href="/contact"
                className="font-semibold text-[#347a4f] underline decoration-[#9bc9aa] underline-offset-4"
              >
                문의·가격 오류 제보
              </Link>
              를 이용해 주세요. 검증 가능한 공식 링크를 함께 보내면 더 빠르게
              확인할 수 있습니다.
            </p>
          ),
        },
      ]}
    />
  );
}
