import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ArticleAd } from "@/components/ads/ArticleAd";
import { BottomAd } from "@/components/ads/BottomAd";
import {
  CALCULATOR_PAGES,
  CALCULATOR_SLUGS,
  isCalculatorSlug,
} from "@/lib/calculator-pages";
import { SITE_URL } from "@/lib/site";

type CalculatorPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return CALCULATOR_SLUGS.map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: CalculatorPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (!isCalculatorSlug(slug)) return {};

  const page = CALCULATOR_PAGES[slug];
  const canonical = `/calculators/${slug}`;

  return {
    title: `${page.title} | AI Plan Optimizer`,
    description: page.description,
    alternates: {
      canonical,
    },
    openGraph: {
      title: page.title,
      description: page.description,
      type: "article",
      locale: "ko_KR",
      url: canonical,
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
    },
  };
}

export default async function CalculatorLandingPage({
  params,
}: CalculatorPageProps) {
  const { slug } = await params;
  if (!isCalculatorSlug(slug)) notFound();

  const page = CALCULATOR_PAGES[slug];
  const calculatorHref = `/?calculator=${page.query}`;
  const relatedPages = CALCULATOR_SLUGS.filter(
    (relatedSlug) => relatedSlug !== slug,
  ).slice(0, 3);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: page.title,
    description: page.description,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    url: `${SITE_URL}/calculators/${slug}`,
    isAccessibleForFree: true,
    inLanguage: "ko-KR",
    provider: {
      "@type": "Organization",
      name: "AI Plan Optimizer",
      url: SITE_URL,
    },
  };

  return (
    <main className="min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />

      <div className="border-b border-[#dfe5df] bg-white/75 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-extrabold tracking-[-0.025em] text-[#17221c]"
          >
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full bg-[#54b97d]"
            />
            AI Plan Optimizer
          </Link>
          <Link
            href={calculatorHref}
            className="rounded-full bg-[#17221c] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#2e4237]"
          >
            계산기 열기
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
        <nav
          aria-label="현재 위치"
          className="flex flex-wrap items-center gap-2 text-xs text-[#7c8880]"
        >
          <Link href="/" className="hover:text-[#347a4f]">
            홈
          </Link>
          <span aria-hidden="true">/</span>
          <span>계산기 가이드</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="font-semibold text-[#4a5a50]">
            {page.title}
          </span>
        </nav>

        <header className="mt-7 overflow-hidden rounded-[30px] bg-[#17221c] p-7 text-white shadow-[0_18px_55px_rgba(23,34,28,0.16)] sm:p-11">
          <p className="text-[11px] font-bold tracking-[0.18em] text-[#79db9f]">
            {page.eyebrow}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight tracking-[-0.05em] sm:text-5xl">
            {page.title}
          </h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-[#c3cec6] sm:text-base">
            {page.description}
          </p>
          <Link
            href={calculatorHref}
            className="mt-7 inline-flex rounded-xl bg-[#79db9f] px-5 py-3 text-sm font-extrabold text-[#173523] transition hover:bg-[#9ae8b6]"
          >
            내 조건으로 무료 계산하기
            <span aria-hidden="true" className="ml-2">
              →
            </span>
          </Link>
        </header>

        <section className="mt-7 grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
          <article className="rounded-[24px] border border-[#dfe5df] bg-white p-6 sm:p-8">
            <h2 className="text-lg font-extrabold tracking-[-0.03em] text-[#243229]">
              계산 전에 알아둘 점
            </h2>
            <p className="mt-3 text-sm leading-7 text-[#66736b]">
              {page.summary}
            </p>
          </article>
          <article className="rounded-[24px] bg-[#e6f5eb] p-6 sm:p-8">
            <p className="text-[10px] font-bold tracking-[0.14em] text-[#4f8a65]">
              {page.formulaLabel}
            </p>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-6 text-[#244831]">
              {page.formula}
            </pre>
          </article>
        </section>

        <section className="mt-6 rounded-[24px] border border-[#dfe5df] bg-white p-6 sm:p-8">
          <p className="text-[10px] font-bold tracking-[0.14em] text-[#718078]">
            WORKED EXAMPLE
          </p>
          <h2 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[#243229]">
            {page.example.title}
          </h2>
          <ul className="mt-5 grid gap-2 sm:grid-cols-3">
            {page.example.inputs.map((input) => (
              <li
                key={input}
                className="rounded-xl border border-[#e4e9e5] bg-[#fafbfa] p-4 text-xs leading-5 text-[#5f6d64]"
              >
                {input}
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-xl border-l-4 border-[#54b97d] bg-[#f1f9f4] px-4 py-3 text-sm leading-6 text-[#3e5948]">
            {page.example.result}
          </p>
        </section>

        <div className="mt-6 space-y-4">
          {page.sections.slice(0, 2).map((section) => (
            <article
              key={section.title}
              className="rounded-[24px] border border-[#dfe5df] bg-white p-6 sm:p-8"
            >
              <h2 className="text-xl font-extrabold tracking-[-0.03em] text-[#243229]">
                {section.title}
              </h2>
              <div className="mt-4 space-y-3 text-sm leading-7 text-[#66736b]">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              {section.formula ? (
                <pre className="mt-5 overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#17221c] p-4 font-mono text-xs leading-6 text-[#d9eee0]">
                  {section.formula}
                </pre>
              ) : null}
              {section.checklist ? (
                <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                  {section.checklist.map((item) => (
                    <li
                      key={item}
                      className="flex gap-2 rounded-xl bg-[#f5f8f6] px-4 py-3 text-xs leading-5 text-[#536159]"
                    >
                      <span aria-hidden="true" className="text-[#3f9d65]">
                        ✓
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>

        <ArticleAd enabled className="my-7" />

        {page.sections.slice(2).map((section) => (
          <article
            key={section.title}
            className="rounded-[24px] border border-[#dfe5df] bg-white p-6 sm:p-8"
          >
            <h2 className="text-xl font-extrabold tracking-[-0.03em] text-[#243229]">
              {section.title}
            </h2>
            <div className="mt-4 space-y-3 text-sm leading-7 text-[#66736b]">
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            {section.formula ? (
              <pre className="mt-5 overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#17221c] p-4 font-mono text-xs leading-6 text-[#d9eee0]">
                {section.formula}
              </pre>
            ) : null}
            {section.checklist ? (
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {section.checklist.map((item) => (
                  <li
                    key={item}
                    className="flex gap-2 rounded-xl bg-[#f5f8f6] px-4 py-3 text-xs leading-5 text-[#536159]"
                  >
                    <span aria-hidden="true" className="text-[#3f9d65]">
                      ✓
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        ))}

        <section className="mt-7 rounded-[26px] border border-[#bddcc7] bg-[#f0faf3] p-7 text-center sm:p-10">
          <h2 className="text-2xl font-extrabold tracking-[-0.04em] text-[#1f3a29]">
            이제 실제 조건을 입력해 보세요.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-[#607167]">
            기본값을 기준으로 시작한 뒤 팀 인원, 사용량과 단가를 바꾸면 결과와
            손익분기점이 즉시 갱신됩니다.
          </p>
          <Link
            href={calculatorHref}
            className="mt-6 inline-flex rounded-xl bg-[#1f6f42] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#185a35]"
          >
            {page.title} 계산기 열기
          </Link>
        </section>

        <BottomAd className="my-8" />

        <section aria-labelledby="related-guides" className="mt-8">
          <h2
            id="related-guides"
            className="text-xl font-extrabold tracking-[-0.03em] text-[#243229]"
          >
            관련 계산 가이드
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {relatedPages.map((relatedSlug) => {
              const related = CALCULATOR_PAGES[relatedSlug];
              return (
                <Link
                  key={related.slug}
                  href={`/calculators/${related.slug}`}
                  className="group rounded-[20px] border border-[#dfe5df] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#9bc9aa] hover:shadow-md"
                >
                  <span className="text-[10px] font-bold tracking-[0.12em] text-[#4f8a65]">
                    {related.eyebrow}
                  </span>
                  <span className="mt-2 block text-sm font-extrabold leading-5 text-[#2b3931]">
                    {related.title}
                  </span>
                  <span className="mt-3 block text-xs font-bold text-[#347a4f]">
                    가이드 보기
                    <span
                      aria-hidden="true"
                      className="ml-1 transition group-hover:ml-2"
                    >
                      →
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
