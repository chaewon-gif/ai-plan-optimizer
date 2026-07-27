import Link from "next/link";
import type { ReactNode } from "react";

type ContentSection = {
  title: string;
  body: ReactNode;
};

type StaticContentPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  updatedAt?: string;
  sections: ContentSection[];
};

export function StaticContentPage({
  eyebrow,
  title,
  description,
  updatedAt,
  sections,
}: StaticContentPageProps) {
  return (
    <main className="min-h-screen px-5 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#347a4f] transition hover:text-[#235f3c]"
        >
          <span aria-hidden="true">←</span>
          계산기로 돌아가기
        </Link>

        <header className="mt-8 rounded-[28px] border border-[#dfe5df] bg-white p-6 shadow-[0_12px_40px_rgba(32,55,40,0.055)] sm:p-10">
          <p className="text-[11px] font-bold tracking-[0.16em] text-[#4f8a65]">
            {eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.045em] text-[#17221c] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-4 text-base leading-7 text-[#66736b]">
            {description}
          </p>
          {updatedAt ? (
            <p className="mt-6 text-xs font-semibold text-[#8a958e]">
              시행·최종 수정일: {updatedAt}
            </p>
          ) : null}
        </header>

        <div className="mt-6 space-y-4">
          {sections.map((section, index) => (
            <section
              key={section.title}
              className="rounded-[22px] border border-[#dfe5df] bg-white p-6 sm:p-8"
            >
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#e8f7ed] text-[11px] font-extrabold text-[#347a4f]"
                >
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold tracking-[-0.025em] text-[#25342b]">
                    {section.title}
                  </h2>
                  <div className="mt-3 space-y-3 text-sm leading-7 text-[#66736b]">
                    {section.body}
                  </div>
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
