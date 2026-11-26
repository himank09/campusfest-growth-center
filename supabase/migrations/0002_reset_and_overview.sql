-- 0002_reset_and_overview.sql
-- fn_reset_working_data: (re)builds every working table from the raw_* tables.
-- The seed script calls it after loading raw data, and the "Reset to original data"
-- button calls it later. One function = one definition of deduplication.

create or replace function fn_reset_working_data(p_keep_tasks boolean default true, p_actor text default null)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  result jsonb;
begin
  if not p_keep_tasks then
    delete from ai_actions;
    delete from tasks;
  end if;

  -- Fact tables have no inbound references from app tables, so they can be emptied wholesale.
  truncate checkins, registration_history, registrations, interactions, people,
           daily_marketing, targets, event, field_guide restart identity;

  -- Team members: every distinct (owner_id, owner_name) pair in the source.
  insert into team_members (owner_id, name, origin)
  select distinct on (owner_id) owner_id, owner_name, 'seed'
  from (
    select owner_id, owner_name, 1 as src, _row_number from raw_campaigns
    union all select owner_id, owner_name, 2, _row_number from raw_daily_marketing
    union all select owner_id, owner_name, 3, _row_number from raw_people
    union all select owner_id, owner_name, 4, _row_number from raw_interactions
    union all select owner_id, owner_name, 5, _row_number from raw_registrations
    union all select owner_id, owner_name, 6, _row_number from raw_registration_history
    union all select owner_id, owner_name, 7, _row_number from raw_checkins
  ) o
  where owner_id is not null and owner_name is not null
  order by owner_id, src, _row_number
  on conflict (owner_id) do update set name = excluded.name, active = true, origin = 'seed';

  -- Campaigns: upsert (not truncate) so tasks linked to C01–C07 keep their link.
  -- Campaigns added in the app are removed; their tasks keep existing with no campaign.
  delete from campaigns where campaign_id not in (select campaign_id from raw_campaigns where campaign_id is not null);
  insert into campaigns (campaign_id, campaign_name, channel, target_audience, objective, owner_id,
                         created_at, planned_start_at, planned_end_at, status, planned_budget_inr,
                         archived_at, origin, updated_at)
  select distinct on (campaign_id)
         campaign_id, campaign_name, channel, target_audience, objective, owner_id,
         created_at, planned_start_at, planned_end_at,
         'ended',  -- every source campaign's planned end (13 Apr 2025) has passed
         null, null, 'seed', now()
  from raw_campaigns where campaign_id is not null
  order by campaign_id, _row_number
  on conflict (campaign_id) do update set
    campaign_name = excluded.campaign_name, channel = excluded.channel,
    target_audience = excluded.target_audience, objective = excluded.objective,
    owner_id = excluded.owner_id, created_at = excluded.created_at,
    planned_start_at = excluded.planned_start_at, planned_end_at = excluded.planned_end_at,
    status = excluded.status, planned_budget_inr = null, archived_at = null,
    origin = 'seed', updated_at = now();

  insert into event (id, event_name, history_start, history_end, event_starts_at, event_ends_at, timezone, currency, fictional)
  select 1, event_name, history_start, history_end, event_starts_at, event_ends_at, timezone, currency, fictional
  from raw_event order by _row_number limit 1;

  insert into targets (effective_at, identified_external_people_goal, registration_goal,
                       unique_external_visitors_goal, marketing_budget_inr, target_version, origin)
  select distinct on (effective_at) effective_at, identified_external_people_goal, registration_goal,
         unique_external_visitors_goal, marketing_budget_inr, target_version, 'seed'
  from raw_targets where effective_at is not null
  order by effective_at, _row_number;

  -- DEDUPLICATION: `distinct on (id) ... order by id, _row_number` keeps the FIRST row
  -- for each source ID. Import-retry copies (same ID) are dropped here, never counted twice.
  insert into daily_marketing (activity_id, campaign_id, owner_id, activity_date, impressions, clicks,
                               reported_reach, landing_page_sessions, registration_starts,
                               marketing_spend_inr, platform, origin)
  select distinct on (activity_id) activity_id, campaign_id, owner_id, activity_date,
         coalesce(impressions, 0), coalesce(clicks, 0), coalesce(reported_reach, 0),
         coalesce(landing_page_sessions, 0), coalesce(registration_starts, 0),
         coalesce(marketing_spend_inr, 0),  -- negative = vendor credit; kept as is
         platform, 'seed'
  from raw_daily_marketing where activity_id is not null
  order by activity_id, _row_number;

  insert into people (person_id, person_name, person_type, first_seen_at, first_touch_source,
                      first_campaign_id, owner_id, origin)
  select distinct on (person_id) person_id, person_name, person_type, first_seen_at, first_touch_source,
         first_campaign_id, owner_id, 'seed'
  from raw_people where person_id is not null
  order by person_id, _row_number;

  insert into interactions (interaction_id, person_id, campaign_id, owner_id, occurred_at, event_type, detail, origin)
  select distinct on (interaction_id) interaction_id, person_id, campaign_id, owner_id, occurred_at,
         event_type, detail, 'seed'
  from raw_interactions where interaction_id is not null
  order by interaction_id, _row_number;

  insert into registrations (registration_id, person_id, campaign_id, owner_id, registered_at, origin)
  select distinct on (registration_id) registration_id, person_id, campaign_id, owner_id, registered_at, 'seed'
  from raw_registrations where registration_id is not null
  order by registration_id, _row_number;

  insert into registration_history (history_id, registration_id, person_id, campaign_id, owner_id,
                                    effective_at, status, origin)
  select distinct on (history_id) history_id, registration_id, person_id, campaign_id, owner_id,
         effective_at, status, 'seed'
  from raw_registration_history where history_id is not null
  order by history_id, _row_number;

  insert into checkins (event_id, person_id, registration_id, campaign_id, owner_id, occurred_at,
                        result, verification, source, origin)
  select distinct on (event_id) event_id, person_id, registration_id, campaign_id, owner_id, occurred_at,
         result, verification, source, 'seed'
  from raw_checkins where event_id is not null
  order by event_id, _row_number;

  insert into field_guide (id, source_table, field, data_type, meaning)
  select _row_number, source_table, field, data_type, meaning
  from raw_field_guide where field is not null;

  insert into change_log (table_name, row_id, field, old_value, new_value, actor)
  values ('*', '*', 'reset_to_original', null,
          case when p_keep_tasks then 'tasks kept' else 'tasks deleted' end, p_actor);

  select jsonb_object_agg(t, n) into result from (
    select 'campaigns' t, count(*) n from campaigns
    union all select 'daily_marketing', count(*) from daily_marketing
    union all select 'people', count(*) from people
    union all select 'interactions', count(*) from interactions
    union all select 'registrations', count(*) from registrations
    union all select 'registration_history', count(*) from registration_history
    union all select 'checkins', count(*) from checkins
    union all select 'targets', count(*) from targets
    union all select 'team_members', count(*) from team_members
    union all select 'field_guide', count(*) from field_guide
    union all select 'tasks', count(*) from tasks
  ) c;
  return result;
end;
$$;

-- Duplicate report for /data: rows ignored per table, and IDs whose repeated rows
-- DIFFER in content (the first row is kept; these are flagged as warnings).
create or replace view v_duplicate_report with (security_invoker = true) as
with rows_by_table as (
  select 'daily_marketing' as table_name, activity_id as source_id, to_jsonb(r) - '_row_number' as content from raw_daily_marketing r
  union all select 'people', person_id, to_jsonb(r) - '_row_number' from raw_people r
  union all select 'interactions', interaction_id, to_jsonb(r) - '_row_number' from raw_interactions r
  union all select 'registrations', registration_id, to_jsonb(r) - '_row_number' from raw_registrations r
  union all select 'registration_history', history_id, to_jsonb(r) - '_row_number' from raw_registration_history r
  union all select 'checkins', event_id, to_jsonb(r) - '_row_number' from raw_checkins r
  union all select 'campaigns', campaign_id, to_jsonb(r) - '_row_number' from raw_campaigns r
),
per_id as (
  select table_name, source_id, count(*) as copies, count(distinct content) as versions
  from rows_by_table group by table_name, source_id
)
select table_name,
       sum(copies)::int as raw_rows,
       count(*)::int as unique_ids,
       (sum(copies) - count(*))::int as duplicate_rows_ignored,
       count(*) filter (where versions > 1)::int as conflicting_ids,
       coalesce(array_agg(source_id order by source_id) filter (where copies > 1), '{}') as duplicated_ids
from per_id
group by table_name;

-- Everything the /data page needs in one call.
create or replace function fn_data_overview()
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'tables', (
      select jsonb_agg(jsonb_build_object('table', t, 'raw', raw_n, 'working', work_n) order by ord)
      from (
        select 1 ord, 'campaigns' t, (select count(*) from raw_campaigns) raw_n, (select count(*) from campaigns) work_n
        union all select 2, 'daily_marketing', (select count(*) from raw_daily_marketing), (select count(*) from daily_marketing)
        union all select 3, 'people', (select count(*) from raw_people), (select count(*) from people)
        union all select 4, 'interactions', (select count(*) from raw_interactions), (select count(*) from interactions)
        union all select 5, 'registrations', (select count(*) from raw_registrations), (select count(*) from registrations)
        union all select 6, 'registration_history', (select count(*) from raw_registration_history), (select count(*) from registration_history)
        union all select 7, 'checkins', (select count(*) from raw_checkins), (select count(*) from checkins)
        union all select 8, 'targets', (select count(*) from raw_targets), (select count(*) from targets)
        union all select 9, 'event', (select count(*) from raw_event), (select count(*) from event)
        union all select 10, 'field_guide', (select count(*) from raw_field_guide), (select count(*) from field_guide)
      ) x
    ),
    'duplicates', (select coalesce(jsonb_agg(to_jsonb(d) order by table_name), '[]') from v_duplicate_report d),
    'people_by_type', (
      select coalesce(jsonb_object_agg(person_type, n), '{}')
      from (select person_type, count(*) n from people group by person_type) p
    ),
    'team_members', (select coalesce(jsonb_agg(to_jsonb(m) order by owner_id), '[]') from team_members m),
    'event', (select to_jsonb(e) from event e),
    'date_range', jsonb_build_object(
      -- Calendar dates in IST, the event's time zone.
      'first', (select min(d) from (
          select activity_date d from daily_marketing
          union all select (first_seen_at at time zone 'Asia/Kolkata')::date from people
          union all select (occurred_at at time zone 'Asia/Kolkata')::date from interactions) a),
      'last', (select max(d) from (
          select activity_date d from daily_marketing
          union all select (occurred_at at time zone 'Asia/Kolkata')::date from interactions
          union all select (occurred_at at time zone 'Asia/Kolkata')::date from checkins
          union all select (effective_at at time zone 'Asia/Kolkata')::date from registration_history) b)
    ),
    'last_changed_at', (select max(at) from change_log)
  );
$$;

-- Functions in the public schema are callable through the API by default.
-- Only the server (service role) may call ours.
revoke execute on function fn_reset_working_data(boolean, text) from public, anon, authenticated;
revoke execute on function fn_data_overview() from public, anon, authenticated;
revoke all on v_duplicate_report from anon, authenticated;
grant execute on function fn_reset_working_data(boolean, text) to service_role;
grant execute on function fn_data_overview() to service_role;
grant select on v_duplicate_report to service_role;
