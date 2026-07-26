# AI Plan Optimizer

AI·SaaS 구독, API 토큰, 이미지·영상 생성, 중복 SaaS 기능과 연간
결제의 손익분기점을 계산하는 Next.js App Router 웹앱입니다.

## 로컬 실행

```bash
npm install
npm run dev
```

## Supabase 연결

1. Supabase 프로젝트를 만듭니다.
2. `supabase/migrations/202607240001_initial_schema.sql`을 적용합니다.
3. `supabase/migrations/202607260001_saved_scenario_persistence.sql`을
   적용해 시나리오 가격 스냅샷과 계산 엔진 버전 컬럼을 추가합니다.
4. `supabase/seed.sql`을 실행해 2026-07-24 검증 가격과 변경 이력을
   넣습니다.
5. `.env.example`을 `.env.local`로 복사하고 프로젝트 URL과 anon key를
   입력합니다.
6. 저장 기능을 사용하려면 Supabase Auth에서 Anonymous Sign-ins를
   활성화합니다.

환경변수가 없거나 Supabase에 연결할 수 없을 때는
`lib/pricing-data.ts`의 마지막 검증일과 공식 출처가 포함된 기본 데이터로
계산기가 계속 동작합니다. 연결 후에는 `pricing_catalog_view`의 공개 가격을
우선 사용합니다.

## 시나리오 보관함

계산기 상단의 `시나리오 저장`은 현재 계산기의 전체 입력, 결과 요약, 수동
단가, 사용 모델 단가, 공식 가격표 참조, 계산 엔진 버전을 함께 저장합니다.
`시나리오` 보관함에서는 저장값 복원, 복제, 이름 변경, 삭제가 가능하며 같은
계산기에서 저장한 시나리오를 최대 4개까지 비교할 수 있습니다.

복원할 때는 저장된 입력을 현재 계산 엔진으로 다시 계산합니다. 저장 당시
결과와 가격 스냅샷은 감사·변경 비교를 위해 그대로 보존됩니다. 두 번째
마이그레이션을 아직 적용하지 않은 초기 스키마에서도 확장 메타데이터를
`results` JSON에 보존하며, 마이그레이션 적용 시 전용 컬럼으로 승격됩니다.

## Google AdSense 연결

`.env.local`에 승인된 AdSense 게시자 ID와 위치별 광고 단위 ID를 입력합니다.

- `NEXT_PUBLIC_ADSENSE_CLIENT`: `ca-pub-...` 형식의 게시자 ID
- `NEXT_PUBLIC_ADSENSE_RESULT_SLOT`: 계산 결과 다음 반응형 광고
- `NEXT_PUBLIC_ADSENSE_ARTICLE_SLOT`: 긴 상세 설명 중간 광고
- `NEXT_PUBLIC_ADSENSE_BOTTOM_SLOT`: 관련 계산기 위 반응형 광고
- `NEXT_PUBLIC_ADSENSE_MULTIPLEX_SLOT`: 하단 Multiplex 전용 광고 단위
- `NEXT_PUBLIC_ADSENSE_BOTTOM_FORMAT`: `responsive` 또는 `multiplex`

게시자 ID나 해당 위치의 슬롯 ID가 비어 있으면 광고 컴포넌트는 아무 공간도
차지하지 않습니다. 하단을 Multiplex로 운영할 때는 AdSense에서 생성한
Multiplex 전용 슬롯 ID를 함께 입력해야 합니다.

## 검증

```bash
npm run build
npm test
```

가격 데이터는 세전 USD 기준이며, 구매 직전에 각 항목의 공식 가격표 링크를
다시 확인해야 합니다.
