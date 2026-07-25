import { ArticleAd } from "@/components/ads/ArticleAd";

export type CalculatorGuideView =
  | "compare"
  | "tokens"
  | "media"
  | "stack"
  | "annual";

type GuideSection = {
  title: string;
  body: string;
  formula?: string;
};

type Guide = {
  eyebrow: string;
  title: string;
  summary: string;
  longForm: boolean;
  sections: GuideSection[];
};

const GUIDES: Record<CalculatorGuideView, Guide> = {
  compare: {
    eyebrow: "PLAN MATH",
    title: "플랜 비교 결과를 읽는 방법",
    summary:
      "팀 좌석의 최소 결제 조건과 API의 실제 요청량을 같은 월 비용 단위로 바꿔 비교합니다.",
    longForm: true,
    sections: [
      {
        title: "계산 공식",
        body: "개인 플랜은 인원에 1인 단가를 곱합니다. 팀 플랜은 기본요금에 포함 좌석을 초과한 좌석 비용을 더하고, 최소 결제 좌석 조건을 먼저 적용합니다.",
        formula:
          "개인 = 인원 × 1인 단가\n팀 = 기본요금 + 초과 좌석 × 추가 단가",
      },
      {
        title: "실제 계산 사례",
        body: "5명이 개인 플랜을 각각 $24에 쓰면 월 $120입니다. 3석 포함 팀 플랜이 $60이고 추가 좌석이 $15라면 팀 비용은 $90으로, 월 $30 차이가 납니다.",
      },
      {
        title: "최소 좌석과 포함량",
        body: "현재 인원이 최소 좌석보다 적어도 최소 좌석 수만큼 청구될 수 있습니다. 손익분기 인원은 이 조건을 반영해 팀 플랜이 처음으로 같거나 저렴해지는 정수 인원입니다.",
      },
      {
        title: "API 비교 시 주의",
        body: "정액제와 API는 제공 기능과 한도가 다릅니다. 캐시, 배치 할인, 도구 호출료와 공정 사용 제한이 있다면 최종 구매 전에 별도 비용으로 더해야 합니다.",
      },
    ],
  },
  tokens: {
    eyebrow: "TOKEN GUIDE",
    title: "모델별 토큰 비용 계산법",
    summary:
      "입력과 출력 토큰을 각각 백만 토큰 단가로 환산해 모델별 월 비용을 비교합니다.",
    longForm: false,
    sections: [
      {
        title: "월 비용 공식",
        body: "입력 비용과 출력 비용을 따로 계산한 뒤 합산합니다. 출력 단가가 입력보다 높은 모델은 출력 비율을 줄이는 것만으로도 비용 변화가 크게 나타납니다.",
        formula:
          "월 비용 = 입력 M토큰 × 입력 단가 + 출력 M토큰 × 출력 단가",
      },
      {
        title: "비교 결과 해석",
        body: "가장 저렴한 모델이 모든 업무에 가장 적합하다는 뜻은 아닙니다. 품질이 필요한 구간만 고급 모델로 보내는 라우팅 비율을 설계할 때 비용 기준선으로 사용하세요.",
      },
      {
        title: "별도 계산 항목",
        body: "캐시 입력, 장문 컨텍스트, Batch·Flex 처리, 이미지·오디오 토큰과 도구 호출은 일반 입력·출력 단가와 다를 수 있습니다.",
      },
    ],
  },
  media: {
    eyebrow: "PROJECT COST GUIDE",
    title: "이미지·영상 프로젝트 비용 계산법",
    summary:
      "최종 납품 수량뿐 아니라 재생성률과 영상 청구 단위를 포함해야 실제 제작비에 가까워집니다.",
    longForm: true,
    sections: [
      {
        title: "계산 공식",
        body: "이미지는 생성 횟수와 장당 단가를 곱하고, 영상은 생성 횟수·길이·초당 단가를 곱합니다. 두 비용을 합한 뒤 월 프로젝트 수를 적용합니다.",
        formula:
          "프로젝트 비용 = 이미지 수 × 시도 횟수 × 장당 단가\n+ 영상 수 × 시도 횟수 × 청구 초 × 초당 단가",
      },
      {
        title: "실제 계산 사례",
        body: "이미지 20장, 영상 3개를 만들고 평균 재시도율이 25%라면 각각 25회와 3.75회의 생성 비용을 예상합니다. 월 4개 프로젝트라면 프로젝트 비용에 4를 곱합니다.",
      },
      {
        title: "손실률·재생성률 적용",
        body: "재시도율 25%는 승인 자산 한 개를 얻기 위해 평균 1.25회 생성한다는 뜻입니다. 반려율, 변형안 제작, 프롬프트 실패가 잦다면 최근 프로젝트 평균으로 조정하세요.",
      },
      {
        title: "제품 포장 단위 계산",
        body: "영상 서비스가 1초가 아닌 5초·10초 단위로 청구하거나 크레딧 묶음으로 판매된다면 실제 길이를 청구 단위로 올림한 뒤 단가를 적용해야 합니다.",
      },
    ],
  },
  stack: {
    eyebrow: "STACK AUDIT GUIDE",
    title: "중복 기능 비용을 해석하는 방법",
    summary:
      "기능별 배분 비용과 실제 해지로 줄일 수 있는 청구액을 구분하면 과대 절감 추정을 피할 수 있습니다.",
    longForm: true,
    sections: [
      {
        title: "기능별 배분 공식",
        body: "각 제품의 월 비용을 제공 기능 수로 나누고, 같은 기능을 제공하는 제품이 두 개 이상이면 가장 큰 한 몫을 제외한 나머지를 중복 배분 비용으로 계산합니다.",
        formula:
          "중복 배분 비용 = 같은 기능의 배분액 합계 - 가장 큰 배분액",
      },
      {
        title: "실제 계산 사례",
        body: "문서·검색·AI 작성 기능이 여러 제품에 겹치면 각 제품 가격의 일부가 중복으로 표시됩니다. 이 값은 비용 구조를 설명하는 지표이지 곧바로 줄어드는 청구액은 아닙니다.",
      },
      {
        title: "실제 절감액 확인",
        body: "제품 하나를 해지해도 필수 기능이 다른 제품으로 모두 유지되는지 확인해야 합니다. 남은 제품 조합의 총액과 현재 청구액의 차이가 실행 가능한 절감액입니다.",
      },
      {
        title: "계약과 품질 차이",
        body: "연간 계약, 최소 좌석, 데이터 이전비와 비슷해 보이지만 품질이 다른 기능을 반영하세요. 갱신 전에는 해지가 불가능한 제품을 고정 비용으로 보는 편이 안전합니다.",
      },
    ],
  },
  annual: {
    eyebrow: "PAYBACK GUIDE",
    title: "연간 할인 회수 기간 계산법",
    summary:
      "할인율과 현금 회수 시점을 분리해 보면 연간 선결제가 실제 운영 기간에 맞는지 판단하기 쉽습니다.",
    longForm: false,
    sections: [
      {
        title: "현금 교차 공식",
        body: "연간 선결제액을 월 결제 단가로 나누면 월 결제 누계가 선결제액에 도달하는 시점을 계산할 수 있습니다.",
        formula: "현금 교차 시점 = 연간 선결제액 ÷ 월 결제액",
      },
      {
        title: "결과 해석",
        body: "교차 시점보다 오래 사용할 가능성이 높을 때 연간 결제가 유리합니다. 사용 기간이 짧거나 인원 변동이 크다면 할인보다 유연성의 가치가 더 클 수 있습니다.",
      },
      {
        title: "전환 비용 포함",
        body: "교육, 데이터 이전, 계약 해지 비용이 있다면 첫해 절감액에서 차감합니다. 월 절감액이 0보다 클 때만 전환 비용 회수 기간이 생깁니다.",
      },
    ],
  },
};

function GuideCard({ section }: { section: GuideSection }) {
  return (
    <article className="rounded-2xl border border-[#e2e7e3] bg-[#fafbfa] p-4 sm:p-5">
      <h3 className="text-sm font-bold text-[#2b3931]">{section.title}</h3>
      <p className="mt-2 text-xs leading-5 text-[#6f7c74]">{section.body}</p>
      {section.formula ? (
        <pre className="mt-4 overflow-x-auto whitespace-pre-wrap rounded-xl bg-[#18231d] px-4 py-3 font-mono text-[11px] leading-5 text-[#d9eee0]">
          {section.formula}
        </pre>
      ) : null}
    </article>
  );
}

export function CalculatorGuide({ view }: { view: CalculatorGuideView }) {
  const guide = GUIDES[view];
  const openingSections = guide.sections.slice(0, 2);
  const remainingSections = guide.sections.slice(2);

  return (
    <section
      aria-labelledby={`guide-${view}`}
      className="panel mt-5"
    >
      <div className="max-w-3xl">
        <p className="text-[10px] font-bold tracking-[0.16em] text-[#7e8c83]">
          {guide.eyebrow}
        </p>
        <h2
          id={`guide-${view}`}
          className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[#17221c]"
        >
          {guide.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#69766e]">
          {guide.summary}
        </p>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {openingSections.map((section) => (
          <GuideCard key={section.title} section={section} />
        ))}
      </div>

      <ArticleAd enabled={guide.longForm} className="my-6" />

      {remainingSections.length ? (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {remainingSections.map((section) => (
            <GuideCard key={section.title} section={section} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
