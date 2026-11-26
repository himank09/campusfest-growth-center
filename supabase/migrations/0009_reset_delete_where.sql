-- 0009_reset_delete_where.sql
-- Fix "Reset to original data" with "also delete tasks": the API blocks unqualified DELETEs.
-- Keeps SECURITY DEFINER from 0008.

create or replace function fn_reset_working_data(p_keep_tasks boolean default true, p_actor text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_counts jsonb;
begin
  if not p_keep_tasks then
    -- "where true": Supabase's API blocks DELETE without a WHERE clause (safeupdate).
    delete from ai_actions where true;
    delete from tasks where true;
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

  select jsonb_object_agg(t, n) into v_counts from (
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
  return v_counts;
end;
$$;

revoke execute on function fn_reset_working_data(boolean, text) from public, anon, authenticated;
grant execute on function fn_reset_working_data(boolean, text) to service_role;
