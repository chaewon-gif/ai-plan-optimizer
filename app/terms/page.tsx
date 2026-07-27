import type { Metadata } from "next";
import Link from "next/link";

import { StaticContentPage } from "@/components/static-content-page";

export const metadata: Metadata = {
  title: "이용약관 | AI Plan Optimizer",
  description:
    "AI Plan Optimizer의 계산 결과, 가격 정보와 서비스 이용 조건을 안내합니다.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
  return (
    <StaticContentPage
      eyebrow="TERMS OF USE"
      title="이용약관"
      description="AI Plan Optimizer는 소프트웨어 구매 판단을 돕는 계산 도구입니다. 아래 조건을 확인한 뒤 이용해 주세요."
      updatedAt="2026년 7월 27일"
      sections={[
        {
          title: "서비스의 목적",
          body: (
            <p>
              서비스는 사용자가 입력한 인원, 사용량과 단가를 기준으로 AI·SaaS
              비용과 손익분기점을 추정합니다. 결과는 정보 제공을 위한 참고
              자료이며 회계, 세무, 법률 또는 투자 자문이 아닙니다.
            </p>
          ),
        },
        {
          title: "가격과 계산 결과",
          body: (
            <>
              <p>
                가격표는 공식 출처를 우선 확인하지만 제공사의 정책, 지역,
                세금, 환율, 계약 조건과 프로모션에 따라 실제 청구액이 달라질 수
                있습니다. 표시된 마지막 검증 날짜 이후 가격이 변경되었을 수도
                있습니다.
              </p>
              <p>
                구매 또는 계약 전에는 반드시 제공사의 최신 공식 가격표와 견적을
                확인해야 합니다. 계산 결과만을 근거로 한 결정에 대해 서비스가
                특정한 절감액이나 성과를 보증하지는 않습니다.
              </p>
            </>
          ),
        },
        {
          title: "이용자의 책임",
          body: (
            <p>
              사용자는 정확한 입력값을 사용하고 결과를 자신의 상황에 맞게
              검토해야 합니다. 개인정보, 인증 정보, 영업비밀 또는 제3자의
              권리를 침해하는 내용을 시나리오 이름이나 입력값에 포함하지
              않아야 합니다.
            </p>
          ),
        },
        {
          title: "금지되는 이용",
          body: (
            <p>
              서비스 방해, 취약점 악용, 비정상적인 자동 요청, 데이터 무단
              수집, 접근 권한 우회와 관련 법령을 위반하는 이용은 금지됩니다.
              안정성과 다른 이용자를 보호하기 위해 이러한 접근을 제한할 수
              있습니다.
            </p>
          ),
        },
        {
          title: "서비스 변경과 책임 범위",
          body: (
            <p>
              계산식, 가격 데이터와 기능은 정확성과 편의성을 높이기 위해
              변경될 수 있습니다. 점검, 장애 또는 외부 서비스의 변경으로 일부
              기능이 일시 중단될 수 있으며, 법이 허용하는 범위에서 간접 손해나
              기대 절감액의 상실에 대한 책임은 제한됩니다.
            </p>
          ),
        },
        {
          title: "문의와 약관 변경",
          body: (
            <p>
              약관이나 서비스 이용에 관한 의견은{" "}
              <Link
                href="/contact"
                className="font-semibold text-[#347a4f] underline decoration-[#9bc9aa] underline-offset-4"
              >
                문의 페이지
              </Link>
              로 접수할 수 있습니다. 중요한 약관 변경은 최종 수정일과 함께
              안내하며, 대한민국 법령을 기준으로 해석합니다.
            </p>
          ),
        },
      ]}
    />
  );
}
