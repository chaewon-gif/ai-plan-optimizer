-- Resolve the 2026-07-27 official-source pricing review.
--
-- The eight flagged rates did not change. Four sources need a bounded manual
-- review policy because their official pages block automation or localize
-- server-rendered prices. The remaining sources can be audited automatically
-- after normalizing their official URLs and literal evidence.

begin;

do $migration$
declare
  all_rate_count integer;
  target_count integer;
begin
  select count(*)
  into all_rate_count
  from public.pricing_rates;

  select count(*)
  into target_count
  from public.pricing_rates
  join public.plans
    on plans.id = pricing_rates.plan_id
  join public.products
    on products.id = plans.product_id
  join public.providers
    on providers.id = products.provider_id
  join (
    values
      ('openai', 'chatgpt', 'plus', 'monthly'),
      ('openai', 'chatgpt', 'business', 'monthly'),
      ('openai', 'sora-api', 'sora-2-720p', 'standard-second'),
      ('anthropic', 'claude', 'pro', 'monthly'),
      ('notion', 'notion', 'plus', 'monthly'),
      ('notion', 'notion', 'business', 'monthly'),
      ('slack', 'slack', 'pro', 'monthly'),
      ('slack', 'slack', 'business-plus', 'monthly')
  ) as targets(provider_slug, product_slug, plan_slug, rate_key)
    on targets.provider_slug = providers.slug
   and targets.product_slug = products.slug
   and targets.plan_slug = plans.slug
   and targets.rate_key = pricing_rates.rate_key
  where pricing_rates.effective_from
    = '2026-07-24 00:00:00+00'::timestamptz;

  if (
    target_count = 0
    and all_rate_count = 0
  ) then
    return;
  end if;

  if target_count <> 8 then
    raise exception
      'Expected 8 reviewed pricing targets, found % among % total rates',
      target_count,
      all_rate_count;
  end if;
end;
$migration$;

with reviewed_rates (
  provider_slug,
  product_slug,
  plan_slug,
  rate_key,
  source_url,
  metadata_patch
) as (
  values
    (
      'openai',
      'chatgpt',
      'plus',
      'monthly',
      'https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus',
      '{
        "audit_mode":"manual",
        "manual_review_interval_days":30,
        "audit_notes":"Official Help Center blocks automated requests."
      }'::jsonb
    ),
    (
      'openai',
      'chatgpt',
      'business',
      'monthly',
      'https://help.openai.com/en/articles/8792536-manage-billing-on-the-chatgpt-business-subscription-plan',
      '{
        "annual_total_usd":240,
        "audit_mode":"manual",
        "manual_review_interval_days":30,
        "audit_notes":"Official Help Center blocks automated requests."
      }'::jsonb
    ),
    (
      'openai',
      'sora-api',
      'sora-2-720p',
      'standard-second',
      'https://developers.openai.com/api/docs/pricing',
      '{
        "secondary_amount_usd":0.05,
        "secondary_label":"Batch 초당 단가",
        "deprecated":true,
        "sunset_at":"2026-09-24T00:00:00Z",
        "replacement":null,
        "notes":"Sora 2·Videos API 2026-09-24 종료 예정 · 공식 대체 모델 없음"
      }'::jsonb
    ),
    (
      'anthropic',
      'claude',
      'pro',
      'monthly',
      'https://support.claude.com/en/articles/11049762-choose-a-claude-plan',
      '{
        "annual_total_usd":200,
        "audit_source_url":"https://claude.com/pricing",
        "audit_expected_amounts":[17,20,200],
        "notes":"연간 화면의 $17은 $200 ÷ 12를 반올림한 표시값"
      }'::jsonb
    ),
    (
      'notion',
      'notion',
      'plus',
      'monthly',
      'https://www.notion.com/pricing',
      '{
        "audit_mode":"manual",
        "manual_review_interval_days":30,
        "audit_notes":"Pricing is localized and billing-cycle content is rendered dynamically."
      }'::jsonb
    ),
    (
      'notion',
      'notion',
      'business',
      'monthly',
      'https://www.notion.com/pricing',
      '{
        "audit_mode":"manual",
        "manual_review_interval_days":30,
        "audit_notes":"Pricing is localized and billing-cycle content is rendered dynamically."
      }'::jsonb
    ),
    (
      'slack',
      'slack',
      'pro',
      'monthly',
      'https://slack.com/pricing',
      '{}'::jsonb
    ),
    (
      'slack',
      'slack',
      'business-plus',
      'monthly',
      'https://slack.com/pricing',
      '{}'::jsonb
    )
)
update public.pricing_rates as pricing_rates
set
  official_source_url = reviewed_rates.source_url,
  last_verified_at = greatest(
    pricing_rates.last_verified_at,
    '2026-07-27 00:00:00+00'::timestamptz
  ),
  effective_until = case
    when reviewed_rates.product_slug = 'sora-api'
      then '2026-09-24 00:00:00+00'::timestamptz
    else pricing_rates.effective_until
  end,
  metadata = pricing_rates.metadata || reviewed_rates.metadata_patch
from public.plans
join public.products
  on products.id = plans.product_id
join public.providers
  on providers.id = products.provider_id
join reviewed_rates
  on reviewed_rates.provider_slug = providers.slug
 and reviewed_rates.product_slug = products.slug
 and reviewed_rates.plan_slug = plans.slug
where pricing_rates.plan_id = plans.id
  and pricing_rates.rate_key = reviewed_rates.rate_key
  and pricing_rates.effective_from
    = '2026-07-24 00:00:00+00'::timestamptz;

with product_updates (
  provider_slug,
  product_slug,
  source_url,
  pricing_notes
) as (
  values
    (
      'openai',
      'chatgpt',
      'https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus',
      'ChatGPT 구독과 API 사용료는 별도'
    ),
    (
      'openai',
      'sora-api',
      'https://developers.openai.com/api/docs/pricing',
      'Sora 2·Videos API는 2026-09-24 종료 예정'
    ),
    (
      'anthropic',
      'claude',
      'https://claude.com/pricing',
      'Claude 구독과 API 사용료는 별도'
    ),
    (
      'notion',
      'notion',
      'https://www.notion.com/pricing',
      '사용자당 가격'
    ),
    (
      'slack',
      'slack',
      'https://slack.com/pricing',
      '활성 사용자 기준 과금'
    )
)
update public.products
set
  official_pricing_url = product_updates.source_url,
  pricing_notes = product_updates.pricing_notes,
  last_verified_at = greatest(
    products.last_verified_at,
    '2026-07-27 00:00:00+00'::timestamptz
  )
from public.providers
join product_updates
  on product_updates.provider_slug = providers.slug
where products.provider_id = providers.id
  and products.slug = product_updates.product_slug;

with reviewed_rates (
  provider_slug,
  product_slug,
  plan_slug,
  rate_key,
  verification_notes
) as (
  values
    (
      'openai',
      'chatgpt',
      'plus',
      'monthly',
      'Manual official-source review: $20/month; no annual plan. Automated Help Center requests return HTTP 403.'
    ),
    (
      'openai',
      'chatgpt',
      'business',
      'monthly',
      'Manual official-source review: $25 monthly or $20 monthly equivalent on a $240 annual commitment; minimum two seats. Automated Help Center requests return HTTP 403.'
    ),
    (
      'openai',
      'sora-api',
      'sora-2-720p',
      'standard-second',
      'Official API pricing review: Standard $0.10/second and Batch $0.05/second. Sora 2 and Videos API sunset is scheduled for 2026-09-24.'
    ),
    (
      'anthropic',
      'claude',
      'pro',
      'monthly',
      'Official pricing review: $20/month or $200/year. The $16.6667 catalog value is the exact $200 divided by 12; the official UI rounds it to $17.'
    ),
    (
      'notion',
      'notion',
      'plus',
      'monthly',
      'Manual official-source review: $12/member/month or $10/member/month with annual billing. Automated HTML was localized and omitted the monthly USD state.'
    ),
    (
      'notion',
      'notion',
      'business',
      'monthly',
      'Manual official-source review: $24/member/month or $20/member/month with annual billing. Automated HTML was localized and omitted the monthly USD state.'
    ),
    (
      'slack',
      'slack',
      'pro',
      'monthly',
      'Official pricing review: $8.75/active user monthly or $7.25/active user monthly with annual billing.'
    ),
    (
      'slack',
      'slack',
      'business-plus',
      'monthly',
      'Official pricing review: $18/active user monthly or $15/active user monthly with annual billing.'
    )
),
targets as (
  select
    products.id as product_id,
    plans.id as plan_id,
    pricing_rates.id as pricing_rate_id,
    pricing_rates.official_source_url,
    reviewed_rates.verification_notes
  from reviewed_rates
  join public.providers
    on providers.slug = reviewed_rates.provider_slug
  join public.products
    on products.provider_id = providers.id
   and products.slug = reviewed_rates.product_slug
  join public.plans
    on plans.product_id = products.id
   and plans.slug = reviewed_rates.plan_slug
  join public.pricing_rates
    on pricing_rates.plan_id = plans.id
   and pricing_rates.rate_key = reviewed_rates.rate_key
   and pricing_rates.effective_from
     = '2026-07-24 00:00:00+00'::timestamptz
)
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
  targets.product_id,
  targets.plan_id,
  targets.pricing_rate_id,
  'verified',
  '2026-07-27 00:00:00+00'::timestamptz,
  targets.official_source_url,
  targets.verification_notes,
  true
from targets
where not exists (
  select 1
  from public.pricing_verifications existing
  where existing.pricing_rate_id = targets.pricing_rate_id
    and existing.verified_at = '2026-07-27 00:00:00+00'::timestamptz
);

update public.pricing_verifications
set official_source_url = pricing_rates.official_source_url
from public.pricing_rates
join public.plans
  on plans.id = pricing_rates.plan_id
join public.products
  on products.id = plans.product_id
join public.providers
  on providers.id = products.provider_id
where pricing_verifications.pricing_rate_id = pricing_rates.id
  and pricing_verifications.verified_at
    = '2026-07-27 00:00:00+00'::timestamptz
  and pricing_rates.effective_from
    = '2026-07-24 00:00:00+00'::timestamptz
  and (
    (providers.slug = 'openai' and products.slug = 'chatgpt')
    or (
      providers.slug = 'openai'
      and products.slug = 'sora-api'
    )
    or (
      providers.slug = 'anthropic'
      and products.slug = 'claude'
      and plans.slug = 'pro'
    )
    or (providers.slug = 'notion' and products.slug = 'notion')
    or (providers.slug = 'slack' and products.slug = 'slack')
  );

with reviewed_rates (
  provider_slug,
  product_slug,
  plan_slug,
  rate_key,
  resolution_notes
) as (
  values
    (
      'openai',
      'chatgpt',
      'plus',
      'monthly',
      'Resolved by manual official-source review; price unchanged. Source blocks automated requests.'
    ),
    (
      'openai',
      'chatgpt',
      'business',
      'monthly',
      'Resolved by manual official-source review; price unchanged. Source blocks automated requests.'
    ),
    (
      'openai',
      'sora-api',
      'sora-2-720p',
      'standard-second',
      'Resolved after switching to the official API pricing page that contains both Standard and Batch prices.'
    ),
    (
      'anthropic',
      'claude',
      'pro',
      'monthly',
      'Resolved by validating the $200 annual total and retaining the exact $200/12 monthly equivalent.'
    ),
    (
      'notion',
      'notion',
      'plus',
      'monthly',
      'Resolved by manual USD monthly and annual official-source review; localized HTML caused the mismatch.'
    ),
    (
      'notion',
      'notion',
      'business',
      'monthly',
      'Resolved by manual USD monthly and annual official-source review; localized HTML caused the mismatch.'
    ),
    (
      'slack',
      'slack',
      'pro',
      'monthly',
      'Resolved after replacing the blocked legacy /plans URL with the current official /pricing URL.'
    ),
    (
      'slack',
      'slack',
      'business-plus',
      'monthly',
      'Resolved after replacing the blocked legacy /plans URL with the current official /pricing URL.'
    )
),
targets as (
  select
    pricing_rates.id as pricing_rate_id,
    reviewed_rates.resolution_notes
  from reviewed_rates
  join public.providers
    on providers.slug = reviewed_rates.provider_slug
  join public.products
    on products.provider_id = providers.id
   and products.slug = reviewed_rates.product_slug
  join public.plans
    on plans.product_id = products.id
   and plans.slug = reviewed_rates.plan_slug
  join public.pricing_rates
    on pricing_rates.plan_id = plans.id
   and pricing_rates.rate_key = reviewed_rates.rate_key
   and pricing_rates.effective_from
     = '2026-07-24 00:00:00+00'::timestamptz
)
update public.pricing_review_queue
set
  status = 'resolved',
  reviewed_at = '2026-07-27 02:23:00+00'::timestamptz,
  resolution_notes = targets.resolution_notes
from targets
where pricing_review_queue.pricing_rate_id = targets.pricing_rate_id
  and pricing_review_queue.status in ('pending', 'in_review')
  and pricing_review_queue.last_detected_at
    <= '2026-07-27 02:23:00+00'::timestamptz;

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
  'retired',
  'Sora 2·Videos API 종료 예정 · 공식 대체 모델 없음',
  '{"status":"deprecated"}'::jsonb,
  '{
    "status":"retired",
    "sunset_at":"2026-09-24",
    "replacement":null
  }'::jsonb,
  '2026-09-24 00:00:00+00'::timestamptz,
  '2026-07-27 00:00:00+00'::timestamptz,
  'https://developers.openai.com/api/docs/deprecations',
  true
from public.providers
join public.products
  on products.provider_id = providers.id
join public.plans
  on plans.product_id = products.id
join public.pricing_rates
  on pricing_rates.plan_id = plans.id
where providers.slug = 'openai'
  and products.slug = 'sora-api'
  and plans.slug = 'sora-2-720p'
  and pricing_rates.rate_key = 'standard-second'
  and pricing_rates.effective_from
    = '2026-07-24 00:00:00+00'::timestamptz
  and not exists (
    select 1
    from public.pricing_changes existing
    where existing.product_id = products.id
      and existing.plan_id = plans.id
      and existing.change_type = 'retired'
      and existing.effective_at
        = '2026-09-24 00:00:00+00'::timestamptz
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
  and pricing_rates.effective_from
    = '2026-07-24 00:00:00+00'::timestamptz;

commit;
