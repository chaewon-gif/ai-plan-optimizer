# 출시·운영 체크리스트

AI Plan Optimizer를 공개하고 광고·가격 검증·저장 기능을 운영할 때 필요한
최소 절차입니다. 비밀값은 Git에 커밋하지 말고 Sites, Supabase, GitHub
Actions의 암호화된 설정에만 저장합니다.

## 1. 공개 전환

- 커스텀 도메인을 연결하고 `NEXT_PUBLIC_SITE_URL`을 최종 HTTPS 주소로
  설정합니다.
- 공개 접근을 허용한 뒤 `/robots.txt`, `/sitemap.xml`, `/api/health`가
  정상 응답하는지 확인합니다.
- Google Search Console에서 도메인 소유권을 확인하고 `sitemap.xml`을
  제출합니다.

## 2. AdSense

- 개인정보처리방침, 이용약관, 서비스 소개·문의 페이지를 운영자 정보에 맞게
  최종 검토합니다.
- AdSense 승인 후 아래 값을 Sites 운영 환경에 등록합니다.
  - `NEXT_PUBLIC_ADSENSE_CLIENT`
  - `NEXT_PUBLIC_ADSENSE_RESULT_SLOT`
  - `NEXT_PUBLIC_ADSENSE_ARTICLE_SLOT`
  - `NEXT_PUBLIC_ADSENSE_BOTTOM_SLOT`
  - `NEXT_PUBLIC_ADSENSE_MULTIPLEX_SLOT`
  - `NEXT_PUBLIC_ADSENSE_BOTTOM_FORMAT`
- 게시자 ID가 등록되면 `/ads.txt`가 유효한 판매자 레코드를 반환하는지
  확인합니다.
- EEA·영국·스위스 방문자를 대상으로 광고를 제공한다면 AdSense의
  Privacy & messaging에서 Google 인증 CMP를 설정합니다.

## 3. Supabase 마이그레이션

SQL Editor에서 파일명 순서대로 실행합니다.

1. `supabase/migrations/202607240001_initial_schema.sql`
2. `supabase/migrations/202607260001_saved_scenario_persistence.sql`
3. `supabase/migrations/202607270001_pricing_operations.sql`
4. `supabase/migrations/202607270002_saved_scenario_limits.sql`
5. `supabase/migrations/202607270003_pricing_review_resolution.sql`
6. 신규 프로젝트일 때만 `supabase/seed.sql`

마이그레이션 후 익명 로그인, 시나리오 CRUD, 사용자 간 RLS 격리, 사용자당
저장 한도와 payload 제한을 smoke test 합니다.

## 4. Turnstile

1. Cloudflare Turnstile에서 최종 도메인용 위젯을 생성합니다.
2. 사이트 키를 `NEXT_PUBLIC_TURNSTILE_SITE_KEY`로 Sites에 등록합니다.
3. 비밀 키는 Supabase Dashboard의 Authentication → Bot and Abuse
   Protection에 등록하고 Turnstile 보호를 활성화합니다.
4. 운영 사이트에서 새 브라우저 세션으로 첫 시나리오 저장을 시험합니다.

사이트 키가 없으면 기존 익명 로그인 흐름을 유지하므로, Supabase 쪽 보호를
먼저 켜지 않습니다.

## 5. 가격 검증

- 로컬 읽기 전용 점검: `npm run audit:pricing`
- `.github/workflows/pricing-audit.yml`은 매주 월요일 09:17(KST)에
  공식 가격표를 자동 점검하고 30일 동안 JSON 보고서를 보관합니다.
- 검토 큐 기록: 서비스 역할 키를 안전한 환경에 설정한 뒤 스크립트가
  안내하는 명시적 쓰기 옵션을 사용합니다. 예약 워크플로는
  `SUPABASE_SERVICE_ROLE_KEY` Secret이 있을 때만 쓰기 모드로 동작하고,
  없으면 읽기 전용으로 실행됩니다.
- 공식 가격표 응답 실패, 오래된 검증일, 금액 후보 변경은 자동 발행하지
  않습니다. 검토 큐에서 사람이 확인한 뒤 새 가격 버전과 변경 이력을
  발행합니다.
- 자동 요청을 차단하는 ChatGPT Help Center와 접속 지역에 따라 통화가
  달라지는 Notion 가격표는 30일 유효기간의 수동 검증으로 관리합니다.
  예약 감사는 이 기간을 연장하지 않으며, 만료 시 검토 큐에 다시 올립니다.
- Sora 2의 `effective_until`은 공식 종료일인 2026-09-24의 UTC 자정으로
  운영하는 내부 보수 기준입니다. 공식 공지는 날짜만 제공하므로 실제 종료
  시각이 별도로 공지되면 값을 갱신합니다.
- GitHub Actions 예약 점검에는 다음 저장소 Secrets를 사용합니다.
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - 쓰기 모드를 사용할 때만 `SUPABASE_SERVICE_ROLE_KEY`

## 6. 모니터링과 복구

- `/api/health`를 외부 uptime 모니터에서 5분 간격으로 확인합니다.
- 계산기 조회, 공식 출처 클릭, 시나리오 저장, Supabase fallback 이벤트에는
  입력값·시나리오 본문·사용자 식별자를 넣지 않습니다.
- 배포 전 `npm run lint`, `npm run typecheck`, `npm run test`를 모두
  통과시킵니다.
- Supabase 백업/PITR 정책과 월 1회 복구 연습 일정을 정합니다.
- 익명 사용자 정리 함수는 먼저 dry-run 조회로 삭제 대상을 확인한 뒤
  운영자 권한으로 실행합니다.
