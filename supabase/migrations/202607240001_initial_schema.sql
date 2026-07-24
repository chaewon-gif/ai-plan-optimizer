-- AI Plan Optimizer - initial Supabase schema
-- Monetary amounts are stored in major currency units as numeric values.
-- Example: USD 3.00 per 1,000,000 input tokens is represented as
-- price_amount = 3, unit_quantity = 1000000, usage_unit = 'input_token'.

create extension if not exists pgcrypto with schema extensions;

create table public.providers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  homepage_url text,
  description text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null
    references public.providers (id) on delete cascade,
  slug text not null
    check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  service_kind text not null default 'saas',
  description text,
  official_pricing_url text,
  pricing_notes text,
  last_verified_at timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_provider_slug_key unique (provider_id, slug),
  constraint published_products_require_verification
    check (
      not is_published
      or (
        official_pricing_url is not null
        and last_verified_at is not null
      )
    )
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null
    references public.products (id) on delete cascade,
  slug text not null
    check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null,
  summary text,
  audience text,
  minimum_seats integer not null default 1
    check (minimum_seats > 0),
  maximum_seats integer
    check (maximum_seats is null or maximum_seats >= minimum_seats),
  features jsonb not null default '[]'::jsonb
    check (jsonb_typeof(features) = 'array'),
  display_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plans_product_slug_key unique (product_id, slug)
);

create table public.pricing_rates (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null
    references public.plans (id) on delete cascade,
  rate_key text not null
    check (rate_key ~ '^[a-z0-9]+(?:[_-][a-z0-9]+)*$'),
  label text not null,
  meter_key text not null
    check (meter_key ~ '^[a-z0-9]+(?:[_-][a-z0-9]+)*$'),
  pricing_model text not null
    check (
      pricing_model in (
        'flat',
        'per_unit',
        'package',
        'volume',
        'graduated'
      )
    ),
  billing_period text not null
    check (
      billing_period in (
        'day',
        'week',
        'month',
        'year',
        'usage',
        'project',
        'one_time'
      )
    ),
  currency text not null default 'USD'
    check (currency ~ '^[A-Z]{3}$'),
  market text not null default 'GLOBAL',
  price_amount numeric(24, 10) not null
    check (price_amount >= 0),
  unit_quantity numeric(24, 8) not null default 1
    check (unit_quantity > 0),
  usage_unit text not null,
  included_quantity numeric(24, 8) not null default 0
    check (included_quantity >= 0),
  tier_start numeric(24, 8) not null default 0
    check (tier_start >= 0),
  tier_end numeric(24, 8),
  tax_included boolean not null default false,
  effective_from timestamptz not null default now(),
  effective_until timestamptz,
  official_source_url text not null,
  last_verified_at timestamptz not null,
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pricing_rates_valid_tier
    check (tier_end is null or tier_end > tier_start),
  constraint pricing_rates_valid_window
    check (
      effective_until is null
      or effective_until > effective_from
    ),
  constraint pricing_rates_version_key
    unique (
      plan_id,
      rate_key,
      currency,
      market,
      effective_from,
      tier_start
    )
);

create table public.pricing_verifications (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null
    references public.products (id) on delete cascade,
  plan_id uuid
    references public.plans (id) on delete cascade,
  pricing_rate_id uuid
    references public.pricing_rates (id) on delete cascade,
  status text not null
    check (
      status in (
        'verified',
        'changed',
        'unavailable',
        'needs_review'
      )
    ),
  verified_at timestamptz not null default now(),
  official_source_url text not null,
  snapshot_checksum text,
  notes text,
  verified_by uuid
    references auth.users (id) on delete set null,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  constraint pricing_verifications_target_present
    check (
      pricing_rate_id is null
      or plan_id is not null
    )
);

create table public.pricing_changes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null
    references public.products (id) on delete cascade,
  plan_id uuid
    references public.plans (id) on delete cascade,
  pricing_rate_id uuid
    references public.pricing_rates (id) on delete set null,
  change_type text not null
    check (
      change_type in (
        'new',
        'price_increase',
        'price_decrease',
        'allowance_change',
        'billing_change',
        'retired',
        'restored',
        'correction',
        'other'
      )
    ),
  summary text not null,
  previous_values jsonb not null default '{}'::jsonb
    check (jsonb_typeof(previous_values) = 'object'),
  new_values jsonb not null default '{}'::jsonb
    check (jsonb_typeof(new_values) = 'object'),
  effective_at timestamptz,
  detected_at timestamptz not null default now(),
  verified_at timestamptz,
  official_source_url text not null,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.saved_scenarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null
    check (char_length(name) between 1 and 120),
  description text,
  calculator_type text not null default 'plan_comparison',
  inputs jsonb not null default '{}'::jsonb
    check (jsonb_typeof(inputs) = 'object'),
  results jsonb not null default '{}'::jsonb
    check (jsonb_typeof(results) = 'object'),
  selected_plan_id uuid
    references public.plans (id) on delete set null,
  currency text not null default 'USD'
    check (currency ~ '^[A-Z]{3}$'),
  is_favorite boolean not null default false,
  calculated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

create trigger providers_set_updated_at
before update on public.providers
for each row execute function public.set_updated_at();

create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create trigger plans_set_updated_at
before update on public.plans
for each row execute function public.set_updated_at();

create trigger pricing_rates_set_updated_at
before update on public.pricing_rates
for each row execute function public.set_updated_at();

create trigger saved_scenarios_set_updated_at
before update on public.saved_scenarios
for each row execute function public.set_updated_at();

create index products_provider_published_idx
  on public.products (provider_id, is_published);

create index plans_product_published_order_idx
  on public.plans (product_id, is_published, display_order);

create index pricing_rates_plan_meter_idx
  on public.pricing_rates (plan_id, meter_key);

create index pricing_rates_current_lookup_idx
  on public.pricing_rates (
    plan_id,
    is_published,
    effective_from desc,
    effective_until
  );

create index pricing_verifications_rate_verified_idx
  on public.pricing_verifications (pricing_rate_id, verified_at desc);

create index pricing_verifications_product_verified_idx
  on public.pricing_verifications (product_id, verified_at desc);

create index pricing_changes_product_detected_idx
  on public.pricing_changes (product_id, detected_at desc);

create index pricing_changes_rate_detected_idx
  on public.pricing_changes (pricing_rate_id, detected_at desc);

create index saved_scenarios_user_updated_idx
  on public.saved_scenarios (user_id, updated_at desc);

create index saved_scenarios_user_favorites_idx
  on public.saved_scenarios (user_id, updated_at desc)
  where is_favorite;

alter table public.providers enable row level security;
alter table public.products enable row level security;
alter table public.plans enable row level security;
alter table public.pricing_rates enable row level security;
alter table public.pricing_verifications enable row level security;
alter table public.pricing_changes enable row level security;
alter table public.saved_scenarios enable row level security;

create policy "Published providers are publicly readable"
on public.providers
for select
to anon, authenticated
using (is_published);

create policy "Published products are publicly readable"
on public.products
for select
to anon, authenticated
using (
  is_published
  and exists (
    select 1
    from public.providers
    where providers.id = products.provider_id
      and providers.is_published
  )
);

create policy "Published plans are publicly readable"
on public.plans
for select
to anon, authenticated
using (
  is_published
  and exists (
    select 1
    from public.products
    join public.providers
      on providers.id = products.provider_id
    where products.id = plans.product_id
      and products.is_published
      and providers.is_published
  )
);

create policy "Published rates are publicly readable"
on public.pricing_rates
for select
to anon, authenticated
using (
  is_published
  and exists (
    select 1
    from public.plans
    join public.products
      on products.id = plans.product_id
    join public.providers
      on providers.id = products.provider_id
    where plans.id = pricing_rates.plan_id
      and plans.is_published
      and products.is_published
      and providers.is_published
  )
);

create policy "Published verifications are publicly readable"
on public.pricing_verifications
for select
to anon, authenticated
using (
  is_published
  and exists (
    select 1
    from public.products
    join public.providers
      on providers.id = products.provider_id
    where products.id = pricing_verifications.product_id
      and products.is_published
      and providers.is_published
  )
  and (
    plan_id is null
    or exists (
      select 1
      from public.plans
      where plans.id = pricing_verifications.plan_id
        and plans.product_id = pricing_verifications.product_id
        and plans.is_published
    )
  )
  and (
    pricing_rate_id is null
    or exists (
      select 1
      from public.pricing_rates
      join public.plans
        on plans.id = pricing_rates.plan_id
      where pricing_rates.id = pricing_verifications.pricing_rate_id
        and plans.product_id = pricing_verifications.product_id
        and pricing_rates.is_published
        and plans.is_published
    )
  )
);

create policy "Published changes are publicly readable"
on public.pricing_changes
for select
to anon, authenticated
using (
  is_published
  and exists (
    select 1
    from public.products
    join public.providers
      on providers.id = products.provider_id
    where products.id = pricing_changes.product_id
      and products.is_published
      and providers.is_published
  )
  and (
    plan_id is null
    or exists (
      select 1
      from public.plans
      where plans.id = pricing_changes.plan_id
        and plans.product_id = pricing_changes.product_id
        and plans.is_published
    )
  )
);

create policy "Owners can read saved scenarios"
on public.saved_scenarios
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Owners can create saved scenarios"
on public.saved_scenarios
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Owners can update saved scenarios"
on public.saved_scenarios
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Owners can delete saved scenarios"
on public.saved_scenarios
for delete
to authenticated
using ((select auth.uid()) = user_id);

create view public.pricing_catalog_view
with (security_invoker = true)
as
select
  pricing_rates.id as id,
  providers.id as provider_id,
  providers.slug as provider_slug,
  providers.name as provider_name,
  products.id as product_id,
  products.slug as product_slug,
  concat_ws(' · ', products.name, plans.name) as product_name,
  products.service_kind as category,
  products.official_pricing_url as product_pricing_url,
  plans.id as plan_id,
  plans.slug as plan_slug,
  plans.name as plan_name,
  plans.audience,
  plans.minimum_seats,
  plans.maximum_seats,
  plans.features,
  pricing_rates.id as pricing_rate_id,
  pricing_rates.rate_key,
  pricing_rates.label as rate_label,
  pricing_rates.meter_key,
  pricing_rates.pricing_model,
  pricing_rates.billing_period,
  case
    when pricing_rates.billing_period = 'month'
      then concat(pricing_rates.usage_unit, ' / 월')
    when pricing_rates.billing_period = 'year'
      then concat(pricing_rates.usage_unit, ' / 년')
    else pricing_rates.usage_unit
  end as billing_unit,
  pricing_rates.currency,
  pricing_rates.market,
  pricing_rates.price_amount as amount_usd,
  nullif(
    pricing_rates.metadata ->> 'secondary_amount_usd',
    ''
  )::numeric as secondary_amount_usd,
  pricing_rates.metadata ->> 'secondary_label' as secondary_label,
  pricing_rates.unit_quantity,
  pricing_rates.usage_unit,
  pricing_rates.included_quantity,
  pricing_rates.tier_start,
  pricing_rates.tier_end,
  pricing_rates.tax_included,
  pricing_rates.effective_from,
  pricing_rates.effective_until,
  coalesce(
    latest_verification.official_source_url,
    pricing_rates.official_source_url
  ) as source_url,
  greatest(
    pricing_rates.last_verified_at,
    coalesce(
      latest_verification.verified_at,
      pricing_rates.last_verified_at
    )
  ) as last_verified_at,
  coalesce(latest_verification.status, 'verified') as verification_status,
  coalesce(
    pricing_rates.metadata ->> 'notes',
    products.pricing_notes
  ) as notes,
  true as is_published,
  pricing_rates.metadata
from public.pricing_rates
join public.plans
  on plans.id = pricing_rates.plan_id
join public.products
  on products.id = plans.product_id
join public.providers
  on providers.id = products.provider_id
left join lateral (
  select
    pricing_verifications.status,
    pricing_verifications.verified_at,
    pricing_verifications.official_source_url
  from public.pricing_verifications
  where pricing_verifications.pricing_rate_id = pricing_rates.id
    and pricing_verifications.is_published
  order by pricing_verifications.verified_at desc
  limit 1
) as latest_verification on true
where providers.is_published
  and products.is_published
  and plans.is_published
  and pricing_rates.is_published
  and pricing_rates.effective_from <= now()
  and (
    pricing_rates.effective_until is null
    or pricing_rates.effective_until > now()
  );

create view public.published_price_change_feed
with (security_invoker = true)
as
select
  pricing_changes.id,
  providers.slug as provider_slug,
  providers.name as provider_name,
  products.slug as product_slug,
  products.name as product_name,
  plans.slug as plan_slug,
  plans.name as plan_name,
  pricing_changes.pricing_rate_id,
  pricing_changes.change_type,
  pricing_changes.summary,
  pricing_changes.previous_values,
  pricing_changes.new_values,
  pricing_changes.effective_at,
  pricing_changes.detected_at,
  pricing_changes.verified_at,
  pricing_changes.official_source_url
from public.pricing_changes
join public.products
  on products.id = pricing_changes.product_id
join public.providers
  on providers.id = products.provider_id
left join public.plans
  on plans.id = pricing_changes.plan_id
where pricing_changes.is_published
  and providers.is_published
  and products.is_published
  and (
    pricing_changes.plan_id is null
    or plans.is_published
  );

revoke all on table
  public.providers,
  public.products,
  public.plans,
  public.pricing_rates,
  public.pricing_verifications,
  public.pricing_changes,
  public.saved_scenarios
from public, anon, authenticated;

grant select on table
  public.providers,
  public.products,
  public.plans,
  public.pricing_rates,
  public.pricing_verifications,
  public.pricing_changes
to anon, authenticated;

grant select, insert, update, delete
on table public.saved_scenarios
to authenticated;

revoke all on table
  public.pricing_catalog_view,
  public.published_price_change_feed
from public, anon, authenticated;

grant select on table
  public.pricing_catalog_view,
  public.published_price_change_feed
to anon, authenticated;

revoke all on function public.set_updated_at() from public;

comment on table public.pricing_rates is
  'Versioned pricing components used by break-even and usage-cost calculations.';

comment on column public.pricing_rates.price_amount is
  'Price in major currency units for unit_quantity of usage_unit.';

comment on table public.pricing_verifications is
  'Audit trail of checks against an official pricing source.';

comment on table public.pricing_changes is
  'Human-readable, source-backed history of published pricing changes.';

comment on table public.saved_scenarios is
  'Private calculation inputs and results, isolated by auth.uid() through RLS.';
