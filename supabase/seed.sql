-- AI Plan Optimizer verified seed catalog
-- USD, tax excluded. Last verified: 2026-07-27.

insert into public.providers (
  slug,
  name,
  homepage_url,
  is_published
)
values
  ('openai', 'OpenAI', 'https://openai.com', true),
  ('anthropic', 'Anthropic', 'https://anthropic.com', true),
  ('notion', 'Notion', 'https://notion.com', true),
  ('slack', 'Slack', 'https://slack.com', true)
on conflict (slug) do update
set
  name = excluded.name,
  homepage_url = excluded.homepage_url,
  is_published = excluded.is_published;

insert into public.products (
  provider_id,
  slug,
  name,
  service_kind,
  official_pricing_url,
  pricing_notes,
  last_verified_at,
  is_published
)
select
  providers.id,
  seed.product_slug,
  seed.product_name,
  seed.service_kind,
  seed.source_url,
  seed.pricing_notes,
  '2026-07-27 00:00:00+00'::timestamptz,
  true
from (
  values
    (
      'openai',
      'chatgpt',
      'ChatGPT',
      'subscription',
      'https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus',
      'ChatGPT 구독과 API 사용료는 별도'
    ),
    (
      'openai',
      'openai-api',
      'OpenAI API',
      'text-api',
      'https://developers.openai.com/api/docs/pricing',
      '표준 처리·짧은 컨텍스트 기준'
    ),
    (
      'openai',
      'gpt-image',
      'GPT Image',
      'image-api',
      'https://developers.openai.com/api/docs/guides/image-generation',
      '이미지 출력 추정가, 입력 토큰 별도'
    ),
    (
      'openai',
      'sora-api',
      'Sora API',
      'video-api',
      'https://developers.openai.com/api/docs/pricing',
      'Sora 2·Videos API는 2026-09-24 종료 예정'
    ),
    (
      'anthropic',
      'claude',
      'Claude',
      'subscription',
      'https://claude.com/pricing',
      'Claude 구독과 API 사용료는 별도'
    ),
    (
      'anthropic',
      'claude-api',
      'Claude API',
      'text-api',
      'https://platform.claude.com/docs/en/about-claude/models/overview',
      '표준 처리 기준'
    ),
    (
      'notion',
      'notion',
      'Notion',
      'saas',
      'https://www.notion.com/pricing',
      '사용자당 가격'
    ),
    (
      'slack',
      'slack',
      'Slack',
      'saas',
      'https://slack.com/pricing',
      '활성 사용자 기준 과금'
    )
) as seed(
  provider_slug,
  product_slug,
  product_name,
  service_kind,
  source_url,
  pricing_notes
)
join public.providers
  on providers.slug = seed.provider_slug
on conflict (provider_id, slug) do update
set
  name = excluded.name,
  service_kind = excluded.service_kind,
  official_pricing_url = excluded.official_pricing_url,
  pricing_notes = excluded.pricing_notes,
  last_verified_at = greatest(
    products.last_verified_at,
    excluded.last_verified_at
  ),
  is_published = excluded.is_published;

insert into public.plans (
  product_id,
  slug,
  name,
  minimum_seats,
  display_order,
  is_published
)
select
  products.id,
  seed.plan_slug,
  seed.plan_name,
  seed.minimum_seats,
  seed.display_order,
  true
from (
  values
    ('openai', 'chatgpt', 'plus', 'Plus', 1, 10),
    ('openai', 'chatgpt', 'business', 'Business', 2, 20),
    ('openai', 'openai-api', 'gpt-5-6-luna', 'GPT-5.6 Luna', 1, 10),
    ('openai', 'openai-api', 'gpt-5-6-terra', 'GPT-5.6 Terra', 1, 20),
    ('openai', 'openai-api', 'gpt-5-6-sol', 'GPT-5.6 Sol', 1, 30),
    ('openai', 'gpt-image', 'gpt-image-2-medium', 'GPT Image 2 · 1024² 중간', 1, 10),
    ('openai', 'sora-api', 'sora-2-720p', 'Sora 2 · 720p', 1, 10),
    ('anthropic', 'claude', 'pro', 'Pro', 1, 10),
    ('anthropic', 'claude', 'team-standard', 'Team Standard', 2, 20),
    ('anthropic', 'claude-api', 'claude-opus-4-8', 'Claude Opus 4.8', 1, 10),
    ('notion', 'notion', 'plus', 'Plus', 1, 10),
    ('notion', 'notion', 'business', 'Business', 1, 20),
    ('slack', 'slack', 'pro', 'Pro', 1, 10),
    ('slack', 'slack', 'business-plus', 'Business+', 1, 20)
) as seed(
  provider_slug,
  product_slug,
  plan_slug,
  plan_name,
  minimum_seats,
  display_order
)
join public.providers
  on providers.slug = seed.provider_slug
join public.products
  on products.provider_id = providers.id
 and products.slug = seed.product_slug
on conflict (product_id, slug) do update
set
  name = excluded.name,
  minimum_seats = excluded.minimum_seats,
  display_order = excluded.display_order,
  is_published = excluded.is_published;

insert into public.pricing_rates (
  plan_id,
  rate_key,
  label,
  meter_key,
  pricing_model,
  billing_period,
  currency,
  market,
  price_amount,
  unit_quantity,
  usage_unit,
  effective_from,
  official_source_url,
  last_verified_at,
  metadata,
  is_published
)
select
  plans.id,
  seed.rate_key,
  seed.rate_label,
  seed.meter_key,
  'per_unit',
  seed.billing_period,
  'USD',
  'GLOBAL',
  seed.price_amount,
  seed.unit_quantity,
  seed.usage_unit,
  '2026-07-24 00:00:00+00'::timestamptz,
  seed.source_url,
  '2026-07-27 00:00:00+00'::timestamptz,
  seed.metadata::jsonb,
  true
from (
  values
    (
      'openai', 'chatgpt', 'plus', 'monthly', '월간 결제',
      'seat', 'month', 20::numeric, 1::numeric, '사용자',
      'https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus',
      '{"audit_mode":"manual","manual_review_interval_days":30,"audit_notes":"Official Help Center blocks automated requests.","notes":"연간 결제 없음"}'
    ),
    (
      'openai', 'chatgpt', 'business', 'monthly', '월간 결제',
      'seat', 'month', 25::numeric, 1::numeric, '사용자',
      'https://help.openai.com/en/articles/8792536-manage-billing-on-the-chatgpt-business-subscription-plan',
      '{"secondary_amount_usd":20,"secondary_label":"연간 결제 시 월 환산","annual_total_usd":240,"audit_mode":"manual","manual_review_interval_days":30,"audit_notes":"Official Help Center blocks automated requests.","notes":"최소 2석"}'
    ),
    (
      'openai', 'openai-api', 'gpt-5-6-luna', 'standard-input', '표준 입력',
      'input_token', 'usage', 1::numeric, 1000000::numeric, '입력 1M 토큰',
      'https://developers.openai.com/api/docs/pricing',
      '{"secondary_amount_usd":6,"secondary_label":"출력 1M 토큰"}'
    ),
    (
      'openai', 'openai-api', 'gpt-5-6-terra', 'standard-input', '표준 입력',
      'input_token', 'usage', 2.5::numeric, 1000000::numeric, '입력 1M 토큰',
      'https://developers.openai.com/api/docs/pricing',
      '{"secondary_amount_usd":15,"secondary_label":"출력 1M 토큰"}'
    ),
    (
      'openai', 'openai-api', 'gpt-5-6-sol', 'standard-input', '표준 입력',
      'input_token', 'usage', 5::numeric, 1000000::numeric, '입력 1M 토큰',
      'https://developers.openai.com/api/docs/pricing',
      '{"secondary_amount_usd":30,"secondary_label":"출력 1M 토큰"}'
    ),
    (
      'openai', 'gpt-image', 'gpt-image-2-medium', 'standard-image', '중간 품질 이미지',
      'image', 'usage', 0.053::numeric, 1::numeric, '이미지 1장',
      'https://developers.openai.com/api/docs/guides/image-generation',
      '{"notes":"1024² 중간 품질 출력 추정가, 입력 토큰 별도"}'
    ),
    (
      'openai', 'sora-api', 'sora-2-720p', 'standard-second', '720p 표준',
      'video_second', 'usage', 0.1::numeric, 1::numeric, '생성 영상 1초',
      'https://developers.openai.com/api/docs/pricing',
      '{"secondary_amount_usd":0.05,"secondary_label":"Batch 초당 단가","deprecated":true,"sunset_at":"2026-09-24T00:00:00Z","replacement":null,"notes":"Sora 2·Videos API 2026-09-24 종료 예정 · 공식 대체 모델 없음"}'
    ),
    (
      'anthropic', 'claude', 'pro', 'monthly', '월간 결제',
      'seat', 'month', 20::numeric, 1::numeric, '사용자',
      'https://support.claude.com/en/articles/11049762-choose-a-claude-plan',
      '{"secondary_amount_usd":16.6667,"secondary_label":"연간 $200의 월 환산","annual_total_usd":200,"audit_source_url":"https://claude.com/pricing","audit_expected_amounts":[17,20,200],"notes":"연간 화면의 $17은 $200 ÷ 12를 반올림한 표시값"}'
    ),
    (
      'anthropic', 'claude', 'team-standard', 'monthly', '월간 결제',
      'seat', 'month', 25::numeric, 1::numeric, '사용자',
      'https://support.claude.com/en/articles/9266767-what-is-the-team-plan',
      '{"secondary_amount_usd":20,"secondary_label":"연간 결제 시 월 환산","notes":"최소 2석"}'
    ),
    (
      'anthropic', 'claude-api', 'claude-opus-4-8', 'standard-input', '표준 입력',
      'input_token', 'usage', 5::numeric, 1000000::numeric, '입력 1M 토큰',
      'https://platform.claude.com/docs/en/about-claude/models/overview',
      '{"secondary_amount_usd":25,"secondary_label":"출력 1M 토큰"}'
    ),
    (
      'notion', 'notion', 'plus', 'monthly', '월간 결제',
      'seat', 'month', 12::numeric, 1::numeric, '사용자',
      'https://www.notion.com/pricing',
      '{"secondary_amount_usd":10,"secondary_label":"연간 결제 시 월 환산","audit_mode":"manual","manual_review_interval_days":30,"audit_notes":"Pricing is localized and billing-cycle content is rendered dynamically."}'
    ),
    (
      'notion', 'notion', 'business', 'monthly', '월간 결제',
      'seat', 'month', 24::numeric, 1::numeric, '사용자',
      'https://www.notion.com/pricing',
      '{"secondary_amount_usd":20,"secondary_label":"연간 결제 시 월 환산","audit_mode":"manual","manual_review_interval_days":30,"audit_notes":"Pricing is localized and billing-cycle content is rendered dynamically."}'
    ),
    (
      'slack', 'slack', 'pro', 'monthly', '월간 결제',
      'seat', 'month', 8.75::numeric, 1::numeric, '사용자',
      'https://slack.com/pricing',
      '{"secondary_amount_usd":7.25,"secondary_label":"연간 결제 시 월 환산"}'
    ),
    (
      'slack', 'slack', 'business-plus', 'monthly', '월간 결제',
      'seat', 'month', 18::numeric, 1::numeric, '사용자',
      'https://slack.com/pricing',
      '{"secondary_amount_usd":15,"secondary_label":"연간 결제 시 월 환산"}'
    )
) as seed(
  provider_slug,
  product_slug,
  plan_slug,
  rate_key,
  rate_label,
  meter_key,
  billing_period,
  price_amount,
  unit_quantity,
  usage_unit,
  source_url,
  metadata
)
join public.providers
  on providers.slug = seed.provider_slug
join public.products
  on products.provider_id = providers.id
 and products.slug = seed.product_slug
join public.plans
  on plans.product_id = products.id
 and plans.slug = seed.plan_slug
on conflict on constraint pricing_rates_version_key do update
set
  label = excluded.label,
  price_amount = excluded.price_amount,
  unit_quantity = excluded.unit_quantity,
  usage_unit = excluded.usage_unit,
  official_source_url = excluded.official_source_url,
  last_verified_at = greatest(
    pricing_rates.last_verified_at,
    excluded.last_verified_at
  ),
  metadata = excluded.metadata,
  is_published = excluded.is_published;

update public.pricing_rates
set effective_until = '2026-09-24 00:00:00+00'::timestamptz
from public.plans
join public.products
  on products.id = plans.product_id
join public.providers
  on providers.id = products.provider_id
where pricing_rates.plan_id = plans.id
  and providers.slug = 'openai'
  and products.slug = 'sora-api'
  and plans.slug = 'sora-2-720p'
  and pricing_rates.rate_key = 'standard-second'
  and pricing_rates.effective_from = '2026-07-24 00:00:00+00'::timestamptz;

insert into public.pricing_verifications (
  product_id,
  plan_id,
  pricing_rate_id,
  status,
  verified_at,
  official_source_url,
  notes,
  is_published
)
select
  products.id,
  plans.id,
  pricing_rates.id,
  'verified',
  '2026-07-27 00:00:00+00'::timestamptz,
  pricing_rates.official_source_url,
  case
    when products.slug = 'chatgpt' and plans.slug = 'plus'
      then 'Manual official-source review: $20/month; no annual plan. Automated Help Center requests return HTTP 403.'
    when products.slug = 'chatgpt' and plans.slug = 'business'
      then 'Manual official-source review: $25 monthly or $20 monthly equivalent on a $240 annual commitment; minimum two seats. Automated Help Center requests return HTTP 403.'
    when products.slug = 'sora-api'
      then 'Official API pricing review: Standard $0.10/second and Batch $0.05/second. Sora 2 and Videos API sunset is scheduled for 2026-09-24.'
    when products.slug = 'claude' and plans.slug = 'pro'
      then 'Official pricing review: $20/month or $200/year. The $16.6667 catalog value is the exact $200 divided by 12; the official UI rounds it to $17.'
    when products.slug = 'notion' and plans.slug = 'plus'
      then 'Manual official-source review: $12/member/month or $10/member/month with annual billing. Automated HTML was localized and omitted the monthly USD state.'
    when products.slug = 'notion' and plans.slug = 'business'
      then 'Manual official-source review: $24/member/month or $20/member/month with annual billing. Automated HTML was localized and omitted the monthly USD state.'
    when products.slug = 'slack' and plans.slug = 'pro'
      then 'Official pricing review: $8.75/active user monthly or $7.25/active user monthly with annual billing.'
    when products.slug = 'slack' and plans.slug = 'business-plus'
      then 'Official pricing review: $18/active user monthly or $15/active user monthly with annual billing.'
    else 'Official price page checked for the 2026-07-27 catalog seed.'
  end,
  true
from public.pricing_rates
join public.plans
  on plans.id = pricing_rates.plan_id
join public.products
  on products.id = plans.product_id
where pricing_rates.effective_from = '2026-07-24 00:00:00+00'::timestamptz
  and not exists (
    select 1
    from public.pricing_verifications existing
    where existing.pricing_rate_id = pricing_rates.id
      and existing.verified_at = '2026-07-27 00:00:00+00'::timestamptz
  );

insert into public.pricing_changes (
  product_id,
  plan_id,
  pricing_rate_id,
  change_type,
  summary,
  previous_values,
  new_values,
  effective_at,
  verified_at,
  official_source_url,
  is_published
)
select
  products.id,
  plans.id,
  pricing_rates.id,
  seed.change_type,
  seed.summary,
  seed.previous_values::jsonb,
  seed.new_values::jsonb,
  seed.effective_at::timestamptz,
  '2026-07-27 00:00:00+00'::timestamptz,
  seed.source_url,
  true
from (
  values
    (
      'openai', 'chatgpt', 'business', 'monthly', 'price_decrease',
      '월간·연간 표준 좌석 가격 각각 $5 인하',
      '{"monthly":30,"annual_monthly_equivalent":25}',
      '{"monthly":25,"annual_monthly_equivalent":20}',
      '2026-04-02 00:00:00+00',
      'https://help.openai.com/en/articles/8792536-manage-billing-on-the-chatgpt-business-subscription-plan'
    ),
    (
      'slack', 'slack', 'business-plus', 'monthly', 'price_increase',
      '월 $18 · 연간 결제 시 월 환산 $15로 인상',
      '{"monthly":15,"annual_monthly_equivalent":12.5}',
      '{"monthly":18,"annual_monthly_equivalent":15}',
      '2025-06-17 00:00:00+00',
      'https://slack.com/help/articles/39264531104275-Updates-to-feature-availability-and-pricing-for-Slack-plans'
    ),
    (
      'openai', 'sora-api', 'sora-2-720p', 'standard-second', 'retired',
      'Sora 2·Videos API 종료 예정 · 공식 대체 모델 없음',
      '{"status":"deprecated"}',
      '{"status":"retired","sunset_at":"2026-09-24","replacement":null}',
      '2026-09-24 00:00:00+00',
      'https://developers.openai.com/api/docs/deprecations'
    )
) as seed(
  provider_slug,
  product_slug,
  plan_slug,
  rate_key,
  change_type,
  summary,
  previous_values,
  new_values,
  effective_at,
  source_url
)
join public.providers
  on providers.slug = seed.provider_slug
join public.products
  on products.provider_id = providers.id
 and products.slug = seed.product_slug
join public.plans
  on plans.product_id = products.id
 and plans.slug = seed.plan_slug
join public.pricing_rates
  on pricing_rates.plan_id = plans.id
 and pricing_rates.rate_key = seed.rate_key
 and pricing_rates.effective_from = '2026-07-24 00:00:00+00'::timestamptz
where not exists (
  select 1
  from public.pricing_changes existing
  where existing.product_id = products.id
    and existing.plan_id = plans.id
    and existing.change_type = seed.change_type
    and existing.effective_at = seed.effective_at::timestamptz
);

with change_updates (
  provider_slug,
  product_slug,
  plan_slug,
  rate_key,
  change_type,
  effective_at,
  summary,
  source_url,
  previous_values,
  new_values
) as (
  values
    (
      'openai',
      'chatgpt',
      'business',
      'monthly',
      'price_decrease',
      '2026-04-02 00:00:00+00'::timestamptz,
      '월간·연간 표준 좌석 가격 각각 $5 인하',
      'https://help.openai.com/en/articles/8792536-manage-billing-on-the-chatgpt-business-subscription-plan',
      '{"monthly":30,"annual_monthly_equivalent":25}'::jsonb,
      '{"monthly":25,"annual_monthly_equivalent":20}'::jsonb
    ),
    (
      'slack',
      'slack',
      'business-plus',
      'monthly',
      'price_increase',
      '2025-06-17 00:00:00+00'::timestamptz,
      '월 $18 · 연간 결제 시 월 환산 $15로 인상',
      'https://slack.com/help/articles/39264531104275-Updates-to-feature-availability-and-pricing-for-Slack-plans',
      '{"monthly":15,"annual_monthly_equivalent":12.5}'::jsonb,
      '{"monthly":18,"annual_monthly_equivalent":15}'::jsonb
    ),
    (
      'openai',
      'sora-api',
      'sora-2-720p',
      'standard-second',
      'retired',
      '2026-09-24 00:00:00+00'::timestamptz,
      'Sora 2·Videos API 종료 예정 · 공식 대체 모델 없음',
      'https://developers.openai.com/api/docs/deprecations',
      '{"status":"deprecated"}'::jsonb,
      '{"status":"retired","sunset_at":"2026-09-24","replacement":null}'::jsonb
    )
)
update public.pricing_changes
set
  pricing_rate_id = pricing_rates.id,
  summary = change_updates.summary,
  official_source_url = change_updates.source_url,
  previous_values = change_updates.previous_values,
  new_values = change_updates.new_values,
  verified_at = greatest(
    pricing_changes.verified_at,
    '2026-07-27 00:00:00+00'::timestamptz
  )
from public.providers
join public.products
  on products.provider_id = providers.id
join public.plans
  on plans.product_id = products.id
join public.pricing_rates
  on pricing_rates.plan_id = plans.id
join change_updates
  on change_updates.provider_slug = providers.slug
 and change_updates.product_slug = products.slug
 and change_updates.plan_slug = plans.slug
 and change_updates.rate_key = pricing_rates.rate_key
where pricing_changes.product_id = products.id
  and pricing_changes.plan_id = plans.id
  and pricing_changes.change_type = change_updates.change_type
  and pricing_changes.effective_at = change_updates.effective_at
  and pricing_rates.effective_from = '2026-07-24 00:00:00+00'::timestamptz;
