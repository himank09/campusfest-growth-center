-- 0011_ai_analyst.sql
-- 1) query_data: a READ-ONLY fallback the chatbot can use for unusual questions.
--    It runs as role analyst_ro, which can SELECT from a whitelist of views and nothing else.
-- 2) Confirm / reject AI-proposed tasks. Confirm is idempotent: one task per proposal.

-- ─────────────────────────────── WHITELISTED VIEWS ───────────────────────────────
-- Views run with their owner's rights, so analyst_ro needs no access to the tables.
create or replace view v_campaigns as
  select campaign_id, campaign_name, channel, target_audience, objective, owner_id, created_at,
         planned_start_at, planned_end_at, status, planned_budget_inr, archived_at, origin
  from campaigns;
create or replace view v_daily_marketing as
  select activity_id, campaign_id, owner_id, activity_date, impressions, clicks, reported_reach,
         landing_page_sessions, registration_starts, marketing_spend_inr, platform, origin
  from daily_marketing;
create or replace view v_people as
  select person_id, person_name, person_type, first_seen_at, first_touch_source, first_campaign_id, owner_id
  from people;
create or replace view v_interactions as
  select interaction_id, person_id, campaign_id, owner_id, occurred_at, event_type, detail from interactions;
create or replace view v_registrations as
  select registration_id, person_id, campaign_id, owner_id, registered_at from registrations;
create or replace view v_registration_history as
  select history_id, registration_id, person_id, campaign_id, owner_id, effective_at, status from registration_history;
create or replace view v_checkins as
  select event_id, person_id, registration_id, campaign_id, owner_id, occurred_at, result, verification, source
  from checkins;
create or replace view v_targets as
  select effective_at, target_version, identified_external_people_goal, registration_goal,
         unique_external_visitors_goal, marketing_budget_inr
  from targets;
create or replace view v_tasks as
  select id, title, description, campaign_id, owner_id, due_date, status, priority, source, created_by, created_at
  from tasks;
create or replace view v_team_members as select owner_id, name, active from team_members;
create or replace view v_assumptions as select key, value, unit, description, source from assumptions;
create or replace view v_change_log as
  select table_name, row_id, field, old_value, new_value, actor, at from change_log;

do $$
declare v text;
begin
  foreach v in array array['v_campaigns','v_daily_marketing','v_people','v_interactions','v_registrations',
    'v_registration_history','v_checkins','v_targets','v_tasks','v_team_members','v_assumptions','v_change_log'] loop
    execute format('revoke all on %I from public, anon, authenticated', v);
  end loop;
end $$;

-- ─────────────────────────────── READ-ONLY ROLE ───────────────────────────────
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'analyst_ro') then
    create role analyst_ro nologin;
  end if;
end $$;
grant usage on schema public to analyst_ro;
grant select on v_campaigns, v_daily_marketing, v_people, v_interactions, v_registrations,
  v_registration_history, v_checkins, v_targets, v_tasks, v_team_members, v_assumptions, v_change_log
  to analyst_ro;
-- The server role may switch into analyst_ro (and only uses it inside fn_query_data).
grant analyst_ro to service_role;

create or replace function fn_query_data(p_sql text)
returns jsonb language plpgsql set search_path = public as $$
declare
  q text := btrim(p_sql);
  result jsonb;
begin
  -- Layer 1: text guard (a second, independent guard runs in TypeScript too).
  q := regexp_replace(q, ';\s*$', '');                      -- allow one trailing semicolon
  if q ~ ';' then return jsonb_build_object('error', 'Only one statement is allowed.'); end if;
  if q !~* '^\s*(select|with)\s' then return jsonb_build_object('error', 'Only SELECT queries are allowed.'); end if;
  if q ~* '\m(insert|update|delete|merge|drop|alter|create|grant|revoke|truncate|copy|call|do|execute|prepare|set|reset|vacuum|analyze|comment|lock|listen|notify|refresh|reindex|cluster|security|pg_sleep|dblink|lo_import|lo_export)\M'
    then return jsonb_build_object('error', 'Statement contains a disallowed keyword.'); end if;
  if q ~* '(pg_|information_schema|\mraw_|\mfn_|\mauth\.|\mstorage\.|\mchat_|\mai_actions|\mrole\M)'
    then return jsonb_build_object('error', 'Only the whitelisted v_* views can be queried.'); end if;

  -- Layer 2: privileges. analyst_ro can only SELECT from the v_* views.
  set local role analyst_ro;
  set local statement_timeout = '3s';
  begin
    execute format('select coalesce(jsonb_agg(to_jsonb(q)), ''[]''::jsonb) from (select * from (%s) sub limit 200) q', q)
      into result;
  exception when others then
    return jsonb_build_object('error', sqlerrm);
  end;
  reset role;
  return jsonb_build_object('rows', result, 'row_count', jsonb_array_length(result), 'limit', 200);
end;
$$;

revoke execute on function fn_query_data(text) from public, anon, authenticated;
grant execute on function fn_query_data(text) to service_role;

-- ─────────────────────────────── AI ACTIONS ───────────────────────────────
-- Confirm: creates the task (through fn_write, so it is logged) exactly once.
-- A second confirm of the same proposal returns the same task (double-click safe).
create or replace function fn_confirm_ai_action(p_id bigint, p_task jsonb, p_actor text)
returns jsonb language plpgsql set search_path = public as $$
declare
  a ai_actions%rowtype;
  w jsonb;
  task_id bigint;
begin
  select * into a from ai_actions where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Proposal not found.'); end if;
  if a.status = 'confirmed' then
    return jsonb_build_object('ok', true, 'task_id', a.resulting_task_id, 'already', true);
  end if;
  if a.status = 'rejected' then
    return jsonb_build_object('ok', false, 'error', 'This proposal was rejected.');
  end if;
  w := fn_write('tasks', 'insert', null,
        p_task || jsonb_build_object('source', 'ai', 'created_by', p_actor,
                                     'linked_insight', jsonb_build_object('ai_action_id', a.id, 'proposal', a.proposed)),
        p_actor);
  task_id := (w -> 'row' ->> 'id')::bigint;
  update ai_actions set status = 'confirmed', confirmed_by = p_actor, decided_at = now(), resulting_task_id = task_id
  where id = p_id;
  return jsonb_build_object('ok', true, 'task_id', task_id, 'already', false);
end;
$$;

create or replace function fn_reject_ai_action(p_id bigint, p_actor text)
returns jsonb language plpgsql set search_path = public as $$
declare a ai_actions%rowtype;
begin
  select * into a from ai_actions where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Proposal not found.'); end if;
  if a.status = 'confirmed' then return jsonb_build_object('ok', false, 'error', 'Already confirmed; delete the task instead.'); end if;
  update ai_actions set status = 'rejected', confirmed_by = p_actor, decided_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function fn_confirm_ai_action(bigint, jsonb, text) from public, anon, authenticated;
revoke execute on function fn_reject_ai_action(bigint, text) from public, anon, authenticated;
grant execute on function fn_confirm_ai_action(bigint, jsonb, text) to service_role;
grant execute on function fn_reject_ai_action(bigint, text) to service_role;
