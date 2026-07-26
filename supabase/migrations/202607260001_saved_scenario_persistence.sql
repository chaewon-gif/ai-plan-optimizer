-- Persist complete, reproducible calculator scenarios without changing the
-- ownership model or invalidating rows created by the initial schema.
--
-- price_snapshot intentionally has no foreign keys. A saved scenario must keep
-- the exact rates and source metadata used at calculation time even if a live
-- pricing row is superseded or removed later.

alter table public.saved_scenarios
  add column if not exists price_snapshot jsonb
    not null default '{}'::jsonb,
  add column if not exists calculation_engine_version text
    not null default 'legacy-v1',
  add column if not exists scenario_schema_version integer
    not null default 1,
  add column if not exists summary jsonb
    not null default '{}'::jsonb,
  add column if not exists price_snapshot_captured_at timestamptz;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.saved_scenarios'::regclass
      and conname = 'saved_scenarios_price_snapshot_is_object'
  ) then
    alter table public.saved_scenarios
      add constraint saved_scenarios_price_snapshot_is_object
      check (jsonb_typeof(price_snapshot) = 'object');
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.saved_scenarios'::regclass
      and conname = 'saved_scenarios_summary_is_object'
  ) then
    alter table public.saved_scenarios
      add constraint saved_scenarios_summary_is_object
      check (jsonb_typeof(summary) = 'object');
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.saved_scenarios'::regclass
      and conname = 'saved_scenarios_engine_version_length'
  ) then
    alter table public.saved_scenarios
      add constraint saved_scenarios_engine_version_length
      check (
        char_length(calculation_engine_version) between 1 and 100
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.saved_scenarios'::regclass
      and conname = 'saved_scenarios_schema_version_positive'
  ) then
    alter table public.saved_scenarios
      add constraint saved_scenarios_schema_version_positive
      check (scenario_schema_version > 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.saved_scenarios'::regclass
      and conname = 'saved_scenarios_snapshot_timestamp_consistent'
  ) then
    alter table public.saved_scenarios
      add constraint saved_scenarios_snapshot_timestamp_consistent
      check (
        price_snapshot = '{}'::jsonb
        or price_snapshot_captured_at is not null
      );
  end if;
end;
$migration$;

-- Early application builds stored the extended metadata inside `results` so
-- they could remain compatible with the initial table shape. Promote those
-- embedded values when this migration is applied later.
update public.saved_scenarios
set summary = results -> 'summary'
where summary = '{}'::jsonb
  and jsonb_typeof(results -> 'summary') = 'object'
  and results -> 'summary' <> '{}'::jsonb;

update public.saved_scenarios
set
  price_snapshot = results -> 'priceSnapshot',
  price_snapshot_captured_at = coalesce(
    calculated_at,
    updated_at,
    created_at,
    now()
  )
where price_snapshot = '{}'::jsonb
  and jsonb_typeof(results -> 'priceSnapshot') = 'object'
  and results -> 'priceSnapshot' <> '{}'::jsonb;

update public.saved_scenarios
set calculation_engine_version = left(
  btrim(results ->> 'calculationEngineVersion'),
  100
)
where calculation_engine_version = 'legacy-v1'
  and nullif(
    btrim(results ->> 'calculationEngineVersion'),
    ''
  ) is not null;

update public.saved_scenarios
set scenario_schema_version =
  (results ->> 'scenarioSchemaVersion')::integer
where scenario_schema_version = 1
  and (results ->> 'scenarioSchemaVersion') ~ '^[1-9][0-9]*$'
  and char_length(results ->> 'scenarioSchemaVersion') <= 10
  and (
    char_length(results ->> 'scenarioSchemaVersion') < 10
    or (results ->> 'scenarioSchemaVersion') <= '2147483647'
  );

-- Supports the primary scenario library view: a user's scenarios filtered by
-- calculator, newest first.
create index if not exists saved_scenarios_user_calculator_updated_idx
  on public.saved_scenarios (
    user_id,
    calculator_type,
    updated_at desc
  );

-- Supports finding saved scenarios affected by a pricing-rate change with a
-- containment query against immutable snapshot metadata.
create index if not exists saved_scenarios_price_snapshot_gin_idx
  on public.saved_scenarios
  using gin (price_snapshot jsonb_path_ops);

comment on column public.saved_scenarios.price_snapshot is
  'Immutable object containing manual prices, exact model rates, related catalog rates, verification timestamps, and official sources captured for this calculation.';

comment on column public.saved_scenarios.calculation_engine_version is
  'Version identifier of the calculation rules that produced results.';

comment on column public.saved_scenarios.scenario_schema_version is
  'Positive version of the inputs, results, summary, and snapshot payload contract.';

comment on column public.saved_scenarios.summary is
  'Compact derived metrics for list and comparison views, such as monthly cost, annual cost, savings, break-even point, and recommendation.';

comment on column public.saved_scenarios.price_snapshot_captured_at is
  'Time at which the immutable price_snapshot was assembled.';

-- Existing owner-only RLS policies and table-wide authenticated grants already
-- apply to these columns, so no policy replacement or privilege broadening is
-- required.
