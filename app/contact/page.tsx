import type { Metadata } from "next";

import { StaticContentPage } from "@/components/static-content-page";

export const metadata: Metadata = {
  title: "문의·가격 오류 제보 | AI Plan Optimizer",
  description:
    "AI Plan Optimizer의 가격 오류, 공식 출처 변경, 기능 개선과 개인정보 관련 요청을 접수합니다.",
  alternates: {
    canonical: "/contact",
  },
};

const issuesUrl =
  "https://github.com/chaewon-gif/ai-plan-optimizer/issues";

export default function ContactPage() {
  return (
    <StaticContentPage
      eyebrow="CONTACT"
      title="문의·가격 오류 제보"
      description="가격표가 바뀌었거나 계산 결과가 예상과 다르다면 확인 가능한 근거와 함께 알려주세요."
      sections={[
        {
          title: "가격 변경 제보",
          body: (
            <>
              <p>
                제품명, 변경 전·후 가격, 통화와 과금 단위, 공식 가격표 URL,
                확인 날짜를 함께 남겨 주세요. 지역별 가격이나 세금 포함 여부가
                다르다면 해당 조건도 적어 주시면 좋습니다.
              </p>
              <a
                href={issuesUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex rounded-xl bg-[#1f6f42] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#185a35]"
              >
                GitHub에서 가격 오류 제보하기
              </a>
            </>
          ),
        },
        {
          title: "계산 오류·기능 제안",
          body: (
            <p>
              사용한 계산기, 입력값, 기대한 결과와 실제 결과를 재현 가능한
              범위에서 알려 주세요. 계정 키, 결제 정보, 고객 데이터 등 민감한
              정보는 공개 이슈에 첨부하지 마세요.
            </p>
          ),
        },
        {
          title: "개인정보 관련 요청",
          body: (
            <p>
              저장 정보의 열람·정정·삭제 요청도 GitHub 이슈로 접수할 수
              있습니다. 공개 이슈에는 개인정보를 적지 말고, 연락 방법 안내를
              요청하는 짧은 메시지만 남겨 주세요.
            </p>
          ),
        },
        {
          title: "처리 기준",
          body: (
            <p>
              공식 출처로 확인할 수 있는 가격 변경과 재현 가능한 계산 오류를
              우선 검토합니다. 제안은 서비스 목적, 정확성, 운영 부담과 이용자
              영향도를 함께 고려해 반영 여부를 결정합니다.
            </p>
          ),
        },
      ]}
    />
  );
}
