-- Pricing verification operations
--
-- Operational audit data is intentionally service-role only. Public clients can
-- only inspect stale rows that are already visible through pricing_catalog_view.

create table if not exists public.pricing_verification_runs (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'running'
    check (
      status in (
        'running',
        'completed',
        'completed_with_issues',
        'failed'
      )
    ),
  trigger_kind text not null default 'manual'
    check (trigger_kind in ('manual', 'scheduled', 'ci')),
  auditor_version text not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  checked_count integer not null default 0
    check (checked_count >= 0),
  verified_count integer not null default 0
    check (verified_count >= 0),
  changed_count integer not null default 0
    check (changed_count >= 0),
  unavailable_count integer not null default 0
    check (unavailable_count >= 0),
  needs_review_count integer not null default 0
    check (needs_review_count >= 0),
  error_count integer not null default 0
    check (error_count >= 0),
  initiated_by uuid
    references auth.users (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pricing_verification_runs_completion_state
    check (
      (status = 'running' and completed_at is null)
      or (status <> 'running' and completed_at is not null)
    )
);

create table if not exists public.pricing_review_queue (
  id uuid primary key default gen_random_uuid(),
  verification_run_id uuid not null
    references public.pricing_verification_runs (id) on delete cascade,
  product_id uuid not null
    references public.products (id) on delete cascade,
  plan_id uuid not null
    references public.plans (id) on delete cascade,
  pricing_rate_id uuid not null
    references public.pricing_rates (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'in_review', 'resolved', 'dismissed')),
  severity text not null default 'medium'
    check (severity in ('low', 'medium', 'high')),
  reason_code text not null
    check (
      reason_code in (
        'amount_mismatch',
        'amount_not_found',
        'source_unavailable',
        'non_text_response',
        'invalid_source_url',
        'fetch_error',
        'other'
      )
    ),
  dedupe_key text not null unique
    check (char_length(dedupe_key) between 16 and 160),
  expected_values jsonb not null default '[]'::jsonb
    check (jsonb_typeof(expected_values) = 'array'),
  observed_values jsonb not null default '[]'::jsonb
    check (jsonb_typeof(observed_values) = 'array'),
  evidence jsonb not null default '{}'::jsonb
    check (jsonb_typeof(evidence) = 'object'),
  official_source_url text not null,
  source_checksum text,
  first_detected_at timestamptz not null default now(),
  last_detected_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
    references auth.users (id) on delete set null,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pricing_review_queue_review_state
    check (
      status in ('pending', 'in_review')
      or reviewed_at is not null
    )
);

alter table public.pricing_verifications
  add column if not exists verification_run_id uuid;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.pricing_verifications'::regclass
      and conname = 'pricing_verifications_run_id_fkey'
  ) then
    alter table public.pricing_verifications
      add constraint pricing_verifications_run_id_fkey
      foreign key (verification_run_id)
      references public.pricing_verification_runs (id)
      on delete set null;
  end if;
end;
$migration$;

do $migration$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.pricing_verification_runs'::regclass
      and tgname = 'pricing_verification_runs_set_updated_at'
      and not tgisinternal
  ) then
    create trigger pricing_verification_runs_set_updated_at
    before update on public.pricing_verification_runs
    for each row execute function public.set_updated_at();
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.pricing_review_queue'::regclass
      and tgname = 'pricing_review_queue_set_updated_at'
      and not tgisinternal
  ) then
    create trigger pricing_review_queue_set_updated_at
    before update on public.pricing_review_queue
    for each row execute function public.set_updated_at();
  end if;
end;
$migration$;

create index if not exists pricing_verification_runs_started_idx
  on public.pricing_verification_runs (started_at desc);

create index if not exists pricing_review_queue_status_detected_idx
  on public.pricing_review_queue (status, last_detected_at desc);

create index if not exists pricing_review_queue_rate_status_idx
  on public.pricing_review_queue (pricing_rate_id, status);

create index if not exists pricing_verifications_run_idx
  on public.pricing_verifications (verification_run_id);

alter table public.pricing_verification_runs enable row level security;
alter table public.pricing_review_queue enable row level security;

-- No client-facing policies are created: these tables contain operational
-- evidence and are only writable/readable with the server-side service role.
revoke all on table
  public.pricing_verification_runs,
  public.pricing_review_queue
from public, anon, authenticated;

grant select, insert, update, delete on table
  public.pricing_verification_runs,
  public.pricing_review_queue
to service_role;

create or replace function public.get_stale_published_pricing_rates(
  max_age_days integer default 30
)
returns table (
  pricing_rate_id uuid,
  provider_slug text,
  provider_name text,
  product_slug text,
  product_name text,
  plan_slug text,
  plan_name text,
  rate_key text,
  rate_label text,
  currency text,
  price_amount numeric,
  official_source_url text,
  last_verified_at timestamptz,
  verification_status text,
  days_since_verified integer,
  stale_reason text
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select
    catalog.pricing_rate_id,
    catalog.provider_slug,
    catalog.provider_name,
    catalog.product_slug,
    catalog.product_name,
    catalog.plan_slug,
    catalog.plan_name,
    catalog.rate_key,
    catalog.rate_label,
    catalog.currency,
    catalog.amount_usd,
    catalog.source_url,
    catalog.last_verified_at,
    catalog.verification_status,
    greatest(
      0,
      floor(
        extract(epoch from (now() - catalog.last_verified_at)) / 86400
      )::integer
    ),
    case
      when catalog.verification_status <> 'verified'
        then concat('verification_status:', catalog.verification_status)
      else 'verification_expired'
    end
  from public.pricing_catalog_view as catalog
  where
    catalog.verification_status <> 'verified'
    or catalog.last_verified_at
      < now() - make_interval(
          days => greatest(1, least(coalesce(max_age_days, 30), 3650))
        );
$function$;

create or replace view public.stale_published_pricing_rates
with (security_invoker = true)
as
select *
from public.get_stale_published_pricing_rates(30);

revoke all on function
  public.get_stale_published_pricing_rates(integer)
from public;

grant execute on function
  public.get_stale_published_pricing_rates(integer)
to anon, authenticated, service_role;

revoke all on table public.stale_published_pricing_rates
from public, anon, authenticated;

grant select on table public.stale_published_pricing_rates
to anon, authenticated, service_role;

comment on table public.pricing_verification_runs is
  'One operational run of the official pricing source auditor.';

comment on table public.pricing_review_queue is
  'Service-role-only queue for pricing evidence that requires human review.';

comment on function public.get_stale_published_pricing_rates(integer) is
  'Returns published prices whose latest public verification is old or not verified.';
