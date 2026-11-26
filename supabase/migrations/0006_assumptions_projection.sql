-- 0006_assumptions_projection.sql
-- Planning ASSUMPTIONS (editable in the app) and the visitor projection built on them.
-- Assumptions are not observed outcomes. Their defaults are computed from the 2025 data
-- at the final snapshot, and each row says so in `source`.

create or replace function fn_seed_default_assumptions(p_overwrite boolean default false, p_actor text default null)
returns int language plpgsql set search_path = public as $$
declare
  v_final timestamptz := fn_snapshot_ts((select history_end from event));
  v_m jsonb := fn_campaign_metrics(v_final);
  v_pace jsonb := fn_registration_pace(v_final, array[84, 77, 70, 63, 56, 49, 42, 35, 28, 21, 14, 7, 0]);
  v_src text := '2025 actual at ' || (select history_end from event) || ', computed from the data';
  v_n int := 0;
  r jsonb;
begin
  create temp table _defaults (key text, value numeric, unit text, description text, source text) on commit drop;

  -- Show-up rate per campaign = registered people who became verified visitors ÷ registered.
  for r in select * from jsonb_array_elements(v_m -> 'rows') loop
    if (r ->> 'is_unattributed')::boolean = false and (r ->> 'show_up_rate') is not null then
      insert into _defaults values (
        'showup_rate_' || (r ->> 'campaign_id'), (r ->> 'show_up_rate')::numeric, 'ratio',
        'Assumed share of ' || (r ->> 'campaign_name') || ' registrants who attend (used by the projection)',
        v_src);
    end if;
  end loop;

  insert into _defaults values
    ('showup_rate_default', (v_m -> 'totals' ->> 'show_up_rate')::numeric, 'ratio',
     'Assumed show-up rate for campaigns without their own rate (e.g. new campaigns)', v_src),
    ('walk_in_share', fn_ratio((v_m -> 'totals' ->> 'visitors_unregistered')::numeric,
                               (v_m -> 'totals' ->> 'visitors')::numeric), 'ratio',
     'Assumed share of all verified visitors who are unregistered walk-ins', v_src),
    ('projection_range_pts', 0.05, 'ratio',
     'Low/high projection = each show-up rate minus/plus this many points (0.05 = 5 pts)',
     'Planning choice (not from data)');

  -- Pace curve: share of final registrations reached by the end of each T−N day.
  for r in select * from jsonb_array_elements(v_pace -> 'points') loop
    insert into _defaults values (
      'pace_share_t' || (r ->> 'days_before'), (r ->> 'share')::numeric, 'ratio',
      'Assumed share of final registrations reached ' || (r ->> 'days_before') || ' days before opening (pace curve)',
      v_src);
  end loop;

  if p_overwrite then
    insert into assumptions (key, value, unit, description, source, updated_by, updated_at)
    select key, value, unit, description, source, coalesce(p_actor, 'system defaults'), now() from _defaults
    on conflict (key) do update set value = excluded.value, unit = excluded.unit,
      description = excluded.description, source = excluded.source,
      updated_by = excluded.updated_by, updated_at = now();
  else
    insert into assumptions (key, value, unit, description, source, updated_by, updated_at)
    select key, value, unit, description, source, 'system defaults', now() from _defaults
    on conflict (key) do nothing;
  end if;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

select fn_seed_default_assumptions(false);

-- Projected final verified visitors at snapshot p_ts:
--   registered-visitor projection = Σ over campaigns (registered so far × assumed show-up rate)
--   total = registered-visitor projection ÷ (1 − assumed walk-in share)
-- Low/high: show-up rates ∓ projection_range_pts (kept within 0–1).
-- This projects from registrations made SO FAR; it does not forecast future sign-ups.
create or replace function fn_projection(p_ts timestamptz)
returns jsonb language sql stable set search_path = public as $$
  with m as (select fn_campaign_metrics(p_ts) as j),
  a as (select key, value from assumptions),
  def as (select value from a where key = 'showup_rate_default'),
  rng as (select coalesce((select value from a where key = 'projection_range_pts'), 0) as v),
  ws as (select coalesce((select value from a where key = 'walk_in_share'), 0) as v),
  rows as (
    select r ->> 'campaign_id' as campaign_id, r ->> 'campaign_name' as campaign_name,
           (r ->> 'registered')::int as registered,
           coalesce((select value from a where key = 'showup_rate_' || (r ->> 'campaign_id')), (select value from def)) as rate,
           (select value from a where key = 'showup_rate_' || (r ->> 'campaign_id')) is null as uses_default
    from m, jsonb_array_elements(m.j -> 'rows') r
    where (r ->> 'is_unattributed')::boolean = false and (r ->> 'registered')::int > 0
  ),
  calc as (
    select *, registered * rate as base,
           registered * greatest(rate - (select v from rng), 0) as low,
           registered * least(rate + (select v from rng), 1) as high
    from rows
  ),
  ev as (select event_starts_at, event_ends_at from event)
  select jsonb_build_object(
    'snapshot_ts', p_ts,
    'event_started', p_ts >= (select event_starts_at from ev),
    'event_over', p_ts >= (select event_ends_at from ev),
    'actual_visitors', (m.j -> 'totals' ->> 'visitors')::int,
    'registered', (m.j -> 'totals' ->> 'registered')::int,
    'walk_in_share', (select v from ws),
    'range_pts', (select v from rng),
    'by_campaign', (select coalesce(jsonb_agg(jsonb_build_object(
        'campaign_id', campaign_id, 'campaign_name', campaign_name, 'registered', registered,
        'assumed_show_up_rate', rate, 'uses_default_rate', uses_default,
        'projected_registered_visitors', round(base, 1)) order by campaign_id), '[]') from calc),
    'projected', jsonb_build_object(
      'low', round(coalesce((select sum(low) from calc), 0) / nullif(1 - (select v from ws), 0)),
      'base', round(coalesce((select sum(base) from calc), 0) / nullif(1 - (select v from ws), 0)),
      'high', round(coalesce((select sum(high) from calc), 0) / nullif(1 - (select v from ws), 0)),
      'registered_visitors_base', round(coalesce((select sum(base) from calc), 0)),
      'walk_ins_base', round(coalesce((select sum(base) from calc), 0) / nullif(1 - (select v from ws), 0))
                       - round(coalesce((select sum(base) from calc), 0))
    ),
    'assumptions', (select coalesce(jsonb_agg(to_jsonb(x) order by x.key), '[]')
                    from assumptions x
                    where x.key like 'showup_rate_%' or x.key in ('walk_in_share', 'projection_range_pts'))
  )
  from m
$$;

revoke execute on function fn_seed_default_assumptions(boolean, text) from public, anon, authenticated;
revoke execute on function fn_projection(timestamptz) from public, anon, authenticated;
grant execute on function fn_seed_default_assumptions(boolean, text) to service_role;
grant execute on function fn_projection(timestamptz) to service_role;
