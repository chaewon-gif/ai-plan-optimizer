import type { Metadata } from "next";
import Link from "next/link";

import { StaticContentPage } from "@/components/static-content-page";

export const metadata: Metadata = {
  title: "개인정보처리방침 | AI Plan Optimizer",
  description:
    "AI Plan Optimizer가 처리하는 정보, 이용 목적, 보관과 삭제 방법을 안내합니다.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <StaticContentPage
      eyebrow="PRIVACY POLICY"
      title="개인정보처리방침"
      description="계산은 가능한 한 사용자의 기기에서 처리하고, 시나리오 저장 등 서비스 제공에 필요한 범위에서만 정보를 다룹니다."
      updatedAt="2026년 7월 27일"
      sections={[
        {
          title: "처리하는 정보",
          body: (
            <>
              <p>
                계산기에 입력한 팀 인원, 사용량, 단가와 선택 항목은 계산을
                위해 브라우저에서 처리됩니다. 사용자가 시나리오 저장 기능을
                선택하면 계산기 종류, 입력값, 결과 요약, 가격 스냅샷과 생성·수정
                시간이 익명 사용자 식별자와 함께 저장될 수 있습니다.
              </p>
              <p>
                접속 과정에서 IP 주소, 브라우저 종류, 접속 시각, 오류 기록과
                같은 기술 정보가 호스팅·보안 제공자의 로그에 일시적으로 남을 수
                있습니다.
              </p>
            </>
          ),
        },
        {
          title: "이용 목적",
          body: (
            <p>
              입력 정보는 비용 계산, 저장한 시나리오 복원·비교, 서비스 안정성
              확보, 오류 조사와 부정 이용 방지에 사용합니다. 사용자가 입력한
              계산 데이터를 판매하거나 별도의 광고 프로필로 직접 만들지
              않습니다.
            </p>
          ),
        },
        {
          title: "광고와 쿠키",
          body: (
            <>
              <p>
                Google AdSense가 활성화된 경우 Google과 그 파트너가 광고 제공,
                빈도 제한, 성과 측정과 부정 클릭 방지를 위해 쿠키 또는 유사
                기술을 사용할 수 있습니다. 적용 지역에서 동의가 필요한 경우
                동의 선택 후에 개인 맞춤형 광고 관련 처리가 이루어집니다.
              </p>
              <p>
                Google의 광고 데이터 처리 방식과 선택권은{" "}
                <a
                  href="https://policies.google.com/technologies/ads?hl=ko"
                  className="font-semibold text-[#347a4f] underline decoration-[#9bc9aa] underline-offset-4"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google 광고 정책
                </a>
                에서 확인할 수 있습니다.
              </p>
            </>
          ),
        },
        {
          title: "외부 처리 서비스",
          body: (
            <p>
              시나리오 저장과 데이터베이스 기능에는 Supabase가 사용되며,
              서비스 제공과 보안에는 호스팅 인프라 제공자가 관여할 수 있습니다.
              광고가 활성화되면 Google AdSense가 광고 관련 정보를 처리합니다.
              각 제공자는 자신의 정책과 계약에 따라 정보를 보호합니다.
            </p>
          ),
        },
        {
          title: "보관과 삭제",
          body: (
            <p>
              저장한 시나리오는 사용자가 삭제하거나 서비스 운영상 보관 목적이
              끝날 때까지 유지될 수 있습니다. 보안·접속 로그는 장애 대응과 법적
              의무에 필요한 기간만 보관됩니다. 삭제 또는 열람을 요청하려면{" "}
              <Link
                href="/contact"
                className="font-semibold text-[#347a4f] underline decoration-[#9bc9aa] underline-offset-4"
              >
                문의 페이지
              </Link>
              를 이용해 주세요.
            </p>
          ),
        },
        {
          title: "이용자의 권리와 방침 변경",
          body: (
            <p>
              이용자는 자신의 저장 정보에 대한 열람, 정정, 삭제와 처리 제한을
              요청할 수 있습니다. 중요한 변경이 있으면 이 페이지의 최종
              수정일을 갱신하고, 필요한 경우 서비스 화면을 통해 안내합니다.
            </p>
          ),
        },
        {
          title: "운영자 검토 안내",
          body: (
            <p>
              이 방침은 서비스 출시 준비를 위한 운영 초안이며 법률 자문이
              아닙니다. 운영자는 실제 수집 항목, 보관 기간, 사업자 정보와
              서비스 대상 지역의 관련 법령에 맞는지 공개 전에 검토하고 필요한
              내용을 보완해야 합니다.
            </p>
          ),
        },
      ]}
    />
  );
}
