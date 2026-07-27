-- Bound private scenario storage so anonymous sign-ins cannot be used as an
-- unmetered JSON store. These limits apply to future inserts and updates;
-- existing rows remain readable, preserving compatibility with earlier builds.
--
-- Limits:
--   * 50 scenarios per user
--   * name: 1..120 characters and no surrounding-only whitespace
--   * description: at most 2,000 characters / 8 KiB
--   * inputs: 128 KiB
--   * results: 256 KiB
--   * price_snapshot: 256 KiB
--   * summary: 32 KiB
--   * all JSON payloads combined: 512 KiB

create or replace function public.enforce_saved_scenario_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  scenario_count integer;
  inputs_bytes integer := pg_catalog.octet_length(new.inputs::text);
  results_bytes integer := pg_catalog.octet_length(new.results::text);
  price_snapshot_bytes integer :=
    pg_catalog.octet_length(new.price_snapshot::text);
  summary_bytes integer := pg_catalog.octet_length(new.summary::text);
  total_json_bytes integer;
begin
  if new.user_id is null then
    raise exception using
      errcode = '23502',
      message = 'A saved scenario must have an owner.';
  end if;

  if new.name <> pg_catalog.btrim(new.name)
    or pg_catalog.char_length(pg_catalog.btrim(new.name)) not between 1 and 120
    or pg_catalog.octet_length(new.name) > 512
  then
    raise exception using
      errcode = '23514',
      message = 'Scenario name must be 1 to 120 characters without surrounding whitespace.';
  end if;

  if new.description is not null
    and (
      pg_catalog.char_length(new.description) > 2000
      or pg_catalog.octet_length(new.description) > 8192
    )
  then
    raise exception using
      errcode = '23514',
      message = 'Scenario description exceeds the storage limit.';
  end if;

  if inputs_bytes > 131072 then
    raise exception using
      errcode = '23514',
      message = 'Scenario inputs exceed the 128 KiB storage limit.';
  end if;

  if results_bytes > 262144 then
    raise exception using
      errcode = '23514',
      message = 'Scenario results exceed the 256 KiB storage limit.';
  end if;

  if price_snapshot_bytes > 262144 then
    raise exception using
      errcode = '23514',
      message = 'Scenario price snapshot exceeds the 256 KiB storage limit.';
  end if;

  if summary_bytes > 32768 then
    raise exception using
      errcode = '23514',
      message = 'Scenario summary exceeds the 32 KiB storage limit.';
  end if;

  total_json_bytes :=
    inputs_bytes
    + results_bytes
    + price_snapshot_bytes
    + summary_bytes;

  if total_json_bytes > 524288 then
    raise exception using
      errcode = '23514',
      message = 'Combined scenario data exceeds the 512 KiB storage limit.';
  end if;

  if tg_op = 'INSERT' then
    -- Serialize inserts for one owner so concurrent requests cannot both pass
    -- the count check. The lock is transaction-scoped and user-specific.
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.user_id::text, 202607270002)
    );

    select pg_catalog.count(*)
    into scenario_count
    from public.saved_scenarios
    where user_id = new.user_id;

    if scenario_count >= 50 then
      raise exception using
        errcode = '54000',
        message = 'A user can save at most 50 scenarios.';
    end if;
  end if;

  return new;
end;
$function$;

drop trigger if exists saved_scenarios_enforce_limits
on public.saved_scenarios;

create trigger saved_scenarios_enforce_limits
before insert or update on public.saved_scenarios
for each row execute function public.enforce_saved_scenario_limits();

revoke all on function public.enforce_saved_scenario_limits()
from public, anon, authenticated;

comment on function public.enforce_saved_scenario_limits() is
  'Trigger-only guard that limits per-user scenario count and text/JSON payload sizes. Existing owner-only RLS policies remain unchanged.';

-- Operations helper ---------------------------------------------------------
--
-- Run manually from the SQL Editor, or from a trusted scheduled job:
--
--   select public.delete_stale_anonymous_users_30d(500);
--
-- It deletes at most the requested batch size and only considers anonymous
-- users whose account and last sign-in are older than 30 days. A user with a
-- scenario updated during the last 30 days is retained. Deleting auth.users
-- cascades to that user's private saved_scenarios through the existing foreign
-- key. Supabase access tokens already issued to a deleted user remain usable
-- until their normal expiry, so keep JWT expiry reasonably short.
--
-- To automate this with Supabase Cron, enable the pg_cron integration first
-- and schedule the SELECT above from the Dashboard. Do not expose this function
-- through a browser client: EXECUTE is restricted to service_role and the
-- database owner (the SQL Editor).

create or replace function public.delete_stale_anonymous_users_30d(
  p_batch_size integer default 500
)
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  deleted_count integer;
begin
  if p_batch_size not between 1 and 1000 then
    raise exception using
      errcode = '22023',
      message = 'Batch size must be between 1 and 1000.';
  end if;

  with stale_users as (
    select users.id
    from auth.users as users
    where users.is_anonymous is true
      and users.created_at < now() - interval '30 days'
      and coalesce(users.last_sign_in_at, users.created_at)
        < now() - interval '30 days'
      and not exists (
        select 1
        from public.saved_scenarios as scenarios
        where scenarios.user_id = users.id
          and scenarios.updated_at >= now() - interval '30 days'
      )
    order by users.created_at
    limit p_batch_size
    for update of users skip locked
  ),
  deleted_users as (
    delete from auth.users as users
    using stale_users
    where users.id = stale_users.id
    returning users.id
  )
  select pg_catalog.count(*)
  into deleted_count
  from deleted_users;

  return deleted_count;
end;
$function$;

revoke all on function public.delete_stale_anonymous_users_30d(integer)
from public, anon, authenticated;

grant execute
on function public.delete_stale_anonymous_users_30d(integer)
to service_role;

comment on function public.delete_stale_anonymous_users_30d(integer) is
  'Service/admin-only bounded cleanup of inactive anonymous Auth users older than 30 days; returns the number deleted.';
