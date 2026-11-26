-- 0007_writes.sql
-- One audited write path for every edit made in the app.
-- fn_write inserts, updates or deletes a row in a WHITELISTED table, only touching
-- WHITELISTED columns, and records every changed field in change_log in the same
-- transaction. Updates can carry the updated_at the user loaded: if the row has
-- changed since, the write is refused with `conflict` unless p_force is true
-- (then last write wins, and the UI has already warned the user).

create or replace function fn_write_spec(p_table text)
returns jsonb language sql immutable as $$
  select case p_table
    when 'campaigns' then jsonb_build_object('pk', 'campaign_id', 'cols', array[
      'campaign_id', 'campaign_name', 'channel', 'target_audience', 'objective', 'owner_id', 'planned_start_at',
      'planned_end_at', 'status', 'planned_budget_inr', 'archived_at', 'origin'])
    when 'daily_marketing' then jsonb_build_object('pk', 'activity_id', 'cols', array[
      'activity_id', 'campaign_id', 'owner_id', 'activity_date', 'impressions', 'clicks', 'reported_reach',
      'landing_page_sessions', 'registration_starts', 'marketing_spend_inr', 'platform', 'origin'])
    when 'tasks' then jsonb_build_object('pk', 'id', 'cols', array[
      'title', 'description', 'campaign_id', 'owner_id', 'due_date', 'status', 'priority', 'source',
      'linked_insight', 'created_by'])
    when 'targets' then jsonb_build_object('pk', 'id', 'cols', array[
      'effective_at', 'identified_external_people_goal', 'registration_goal', 'unique_external_visitors_goal',
      'marketing_budget_inr', 'target_version', 'origin', 'created_by'])
    when 'assumptions' then jsonb_build_object('pk', 'key', 'cols', array[
      'key', 'value', 'unit', 'description', 'source', 'updated_by'])
    when 'decision_rules' then jsonb_build_object('pk', 'key', 'cols', array[
      'key', 'value', 'description', 'updated_by'])
    when 'registration_history' then jsonb_build_object('pk', 'history_id', 'cols', array[
      'history_id', 'registration_id', 'person_id', 'campaign_id', 'owner_id', 'effective_at', 'status', 'origin'])
    else null
  end
$$;

create or replace function fn_write(
  p_table text,
  p_op text,                       -- 'insert' | 'update' | 'delete'
  p_id text,                       -- primary key value (update/delete)
  p_values jsonb,                  -- column → value (insert/update)
  p_actor text,
  p_expected_updated_at timestamptz default null,
  p_force boolean default false
)
returns jsonb language plpgsql set search_path = public as $$
declare
  spec jsonb := fn_write_spec(p_table);
  pk text;
  allowed text[];
  cols text[];
  has_updated_at boolean;
  old_row jsonb;
  new_row jsonb;
  k text;
begin
  if spec is null then raise exception 'Table % is not editable', p_table; end if;
  pk := spec ->> 'pk';
  allowed := array(select jsonb_array_elements_text(spec -> 'cols'));
  -- only whitelisted columns that were actually sent
  cols := array(select c from unnest(allowed) c where p_values ? c);
  select exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = p_table and column_name = 'updated_at')
    into has_updated_at;

  if p_op = 'insert' then
    if array_length(cols, 1) is null then raise exception 'Nothing to insert'; end if;
    execute format(
      'insert into %I (%s) select %s from jsonb_populate_record(null::%I, $1) returning to_jsonb(%I.*)',
      p_table,
      (select string_agg(format('%I', c), ', ') from unnest(cols) c),
      (select string_agg(format('%I', c), ', ') from unnest(cols) c),
      p_table, p_table)
      using p_values into new_row;
    insert into change_log (table_name, row_id, field, old_value, new_value, actor)
    values (p_table, new_row ->> pk, '(created)', null, new_row::text, p_actor);
    return jsonb_build_object('ok', true, 'row', new_row);

  elsif p_op = 'update' then
    if array_length(cols, 1) is null then raise exception 'Nothing to update'; end if;
    execute format('select to_jsonb(t) from %I t where %I::text = $1 for update', p_table, pk)
      using p_id into old_row;
    if old_row is null then
      return jsonb_build_object('ok', false, 'error', 'not_found');
    end if;
    if has_updated_at and p_expected_updated_at is not null and not p_force
       and (old_row ->> 'updated_at')::timestamptz is distinct from p_expected_updated_at then
      return jsonb_build_object('ok', false, 'conflict', true, 'row', old_row);
    end if;
    execute format(
      'update %I set (%s) = (select %s from jsonb_populate_record(null::%I, $1))%s where %I::text = $2 returning to_jsonb(%I.*)',
      p_table,
      (select string_agg(format('%I', c), ', ') from unnest(cols) c),
      (select string_agg(format('%I', c), ', ') from unnest(cols) c),
      p_table,
      case when has_updated_at then ', updated_at = now()' else '' end,
      pk, p_table)
      using p_values, p_id into new_row;
    -- one change_log row per field whose value actually changed
    foreach k in array cols loop
      if (old_row -> k) is distinct from (new_row -> k) then
        insert into change_log (table_name, row_id, field, old_value, new_value, actor)
        values (p_table, p_id, k, old_row ->> k, new_row ->> k, p_actor);
      end if;
    end loop;
    return jsonb_build_object('ok', true, 'row', new_row, 'previous', old_row);

  elsif p_op = 'delete' then
    execute format('delete from %I where %I::text = $1 returning to_jsonb(%I.*)', p_table, pk, p_table)
      using p_id into old_row;
    if old_row is null then
      return jsonb_build_object('ok', false, 'error', 'not_found');
    end if;
    insert into change_log (table_name, row_id, field, old_value, new_value, actor)
    values (p_table, p_id, '(deleted)', old_row::text, null, p_actor);
    return jsonb_build_object('ok', true, 'row', old_row);
  else
    raise exception 'Unknown operation %', p_op;
  end if;
end;
$$;

-- Assumptions also have updated_at; keep it current on edit through fn_write.
create or replace function fn_touch_assumption() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists trg_touch_assumption on assumptions;
create trigger trg_touch_assumption before update on assumptions for each row execute function fn_touch_assumption();
drop trigger if exists trg_touch_rule on decision_rules;
create trigger trg_touch_rule before update on decision_rules for each row execute function fn_touch_assumption();

-- Tasks keep updated_at current too (also for writes from the AI confirm route later).
-- (fn_write already sets it; this covers any direct update.)
create or replace function fn_touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists trg_touch_tasks on tasks;
create trigger trg_touch_tasks before update on tasks for each row execute function fn_touch_updated_at();

revoke execute on function fn_write(text, text, text, jsonb, text, timestamptz, boolean) from public, anon, authenticated;
revoke execute on function fn_write_spec(text) from public, anon, authenticated;
grant execute on function fn_write(text, text, text, jsonb, text, timestamptz, boolean) to service_role;
grant execute on function fn_write_spec(text) to service_role;
