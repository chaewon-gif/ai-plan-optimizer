import Link from "next/link";

const calculatorLinks = [
  { href: "/calculators/plan-vs-team", label: "개인·팀 플랜 비교" },
  { href: "/calculators/token-cost", label: "토큰 비용 계산" },
  { href: "/calculators/media-cost", label: "이미지·영상 비용" },
  { href: "/calculators/saas-overlap", label: "SaaS 중복 비용" },
  { href: "/calculators/annual-payback", label: "연간 결제 회수" },
];

const informationLinks = [
  { href: "/about", label: "서비스 소개" },
  { href: "/contact", label: "문의·가격 오류 제보" },
  { href: "/privacy", label: "개인정보처리방침" },
  { href: "/terms", label: "이용약관" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-[#dfe5df] bg-[#17221c] text-white">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-12">
        <div className="max-w-md">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-base font-extrabold tracking-[-0.03em]"
          >
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full bg-[#79db9f]"
            />
            AI Plan Optimizer
          </Link>
          <p className="mt-4 text-sm leading-6 text-[#aebbb2]">
            AI와 업무용 소프트웨어를 결제하기 전에 월 비용, 손익분기점,
            중복 기능과 선결제 회수 기간을 숫자로 확인하는 의사결정
            도구입니다.
          </p>
          <p className="mt-5 text-xs leading-5 text-[#839188]">
            계산 결과는 구매 판단을 돕는 추정치이며, 최종 계약 전에는 각
            제공사의 공식 가격표와 조건을 확인해 주세요.
          </p>
        </div>

        <nav aria-label="계산기 안내">
          <h2 className="text-xs font-bold tracking-[0.14em] text-[#79db9f]">
            CALCULATORS
          </h2>
          <ul className="mt-4 space-y-3">
            {calculatorLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-sm text-[#cbd5ce] transition hover:text-white"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="서비스 정보">
          <h2 className="text-xs font-bold tracking-[0.14em] text-[#79db9f]">
            INFORMATION
          </h2>
          <ul className="mt-4 space-y-3">
            {informationLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-sm text-[#cbd5ce] transition hover:text-white"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-5 text-[11px] text-[#839188] sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p>© 2026 AI Plan Optimizer</p>
          <p>가격은 수시로 변경될 수 있습니다.</p>
        </div>
      </div>
    </footer>
  );
}
