-- 0001_schema.sql
-- Three layers:
--   raw_*      exact copy of every sheet, duplicates included. Never edited by the app.
--   working    deduplicated by ID, editable through the app. All analytics read these.
--   app        tasks, assumptions, rules, change log, chat, AI actions.
-- All timestamps are timestamptz. Spreadsheet times are IST wall-clock and are
-- converted to real instants (+05:30) by the seed script before they get here.

-- ─────────────────────────────── RAW LAYER ───────────────────────────────
-- No primary key on the source ID: duplicates must be kept so we can report them.
-- _row_number is the row's position in its sheet (1 = first data row).

create table raw_readme (
  _row_number int primary key,
  topic text,
  description text
);

create table raw_field_guide (
  _row_number int primary key,
  source_table text,
  field text,
  data_type text,
  meaning text
);

create table raw_event (
  _row_number int primary key,
  event_name text,
  history_start date,
  history_end date,
  event_starts_at timestamptz,
  event_ends_at timestamptz,
  timezone text,
  currency text,
  fictional boolean
);

create table raw_targets (
  _row_number int primary key,
  effective_at timestamptz,
  identified_external_people_goal int,
  registration_goal int,
  unique_external_visitors_goal int,
  marketing_budget_inr bigint,
  target_version text
);

create table raw_campaigns (
  _row_number int primary key,
  campaign_name text,
  channel text,
  target_audience text,
  objective text,
  owner_name text,
  created_at timestamptz,
  planned_start_at timestamptz,
  planned_end_at timestamptz,
  campaign_id text,
  owner_id text
);

create table raw_daily_marketing (
  _row_number int primary key,
  campaign_name text,
  owner_name text,
  activity_date date,
  impressions int,
  clicks int,
  reported_reach int,
  landing_page_sessions int,
  registration_starts int,
  marketing_spend_inr bigint,
  platform text,
  activity_id text,
  campaign_id text,
  owner_id text
);

create table raw_people (
  _row_number int primary key,
  person_name text,
  person_type text,
  first_seen_at timestamptz,
  first_touch_source text,
  first_campaign_name text,
  owner_name text,
  person_id text,
  first_campaign_id text,
  owner_id text
);

create table raw_interactions (
  _row_number int primary key,
  person_name text,
  campaign_name text,
  owner_name text,
  occurred_at timestamptz,
  event_type text,
  detail text,
  interaction_id text,
  person_id text,
  campaign_id text,
  owner_id text
);

create table raw_registrations (
  _row_number int primary key,
  person_name text,
  campaign_name text,
  owner_name text,
  registered_at timestamptz,
  registration_id text,
  person_id text,
  campaign_id text,
  owner_id text
);

create table raw_registration_history (
  _row_number int primary key,
  person_name text,
  campaign_name text,
  owner_name text,
  effective_at timestamptz,
  status text,
  history_id text,
  registration_id text,
  person_id text,
  campaign_id text,
  owner_id text
);

create table raw_checkins (
  _row_number int primary key,
  person_name text,
  campaign_name text,
  owner_name text,
  occurred_at timestamptz,
  result text,
  verification text,
  source text,
  event_id text,
  person_id text,
  registration_id text,
  campaign_id text,
  owner_id text
);

-- ───────────────────────────── WORKING LAYER ─────────────────────────────
-- One row per source ID. Denormalised display names (campaign_name, owner_name)
-- are dropped: they are looked up by ID, so renaming a campaign updates everywhere.
-- `origin` = 'seed' for rows rebuilt from raw data, 'app' for rows added in the app.

create table team_members (
  owner_id text primary key,
  name text not null,
  active boolean not null default true,
  origin text not null default 'seed' check (origin in ('seed', 'app'))
);

create table event (
  id int primary key default 1 check (id = 1),  -- exactly one event
  event_name text not null,
  history_start date not null,
  history_end date not null,
  event_starts_at timestamptz not null,
  event_ends_at timestamptz not null,
  timezone text not null,
  currency text not null,
  fictional boolean not null
);

create table targets (
  id bigint generated always as identity primary key,
  effective_at timestamptz not null unique,
  identified_external_people_goal int not null check (identified_external_people_goal >= 0),
  registration_goal int not null check (registration_goal >= 0),
  unique_external_visitors_goal int not null check (unique_external_visitors_goal >= 0),
  marketing_budget_inr bigint not null check (marketing_budget_inr >= 0),
  target_version text not null,
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  created_by text,
  created_at timestamptz not null default now()
);

create table campaigns (
  campaign_id text primary key,
  campaign_name text not null,
  channel text not null,
  target_audience text,
  objective text,
  owner_id text not null references team_members (owner_id),
  created_at timestamptz not null default now(),
  planned_start_at timestamptz,
  planned_end_at timestamptz,
  -- Management fields that are not in the source data:
  status text not null default 'planned' check (status in ('planned', 'active', 'paused', 'ended')),
  planned_budget_inr bigint check (planned_budget_inr >= 0),  -- null = not set (source has none)
  archived_at timestamptz,                                    -- soft delete
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  updated_at timestamptz not null default now()
);

create table daily_marketing (
  activity_id text primary key,
  campaign_id text not null references campaigns (campaign_id),
  owner_id text not null references team_members (owner_id),
  activity_date date not null,
  impressions int not null default 0 check (impressions >= 0),
  clicks int not null default 0 check (clicks >= 0),
  reported_reach int not null default 0 check (reported_reach >= 0),
  landing_page_sessions int not null default 0 check (landing_page_sessions >= 0),
  registration_starts int not null default 0 check (registration_starts >= 0),
  marketing_spend_inr bigint not null default 0,  -- may be negative: vendor credits
  platform text,
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  updated_at timestamptz not null default now()
);
create index on daily_marketing (campaign_id, activity_date);

create table people (
  person_id text primary key,
  person_name text not null,  -- display label only; names repeat, never join on it
  person_type text not null check (person_type in ('external', 'internal', 'staff', 'test')),
  first_seen_at timestamptz not null,
  first_touch_source text not null,
  first_campaign_id text references campaigns (campaign_id),
  owner_id text references team_members (owner_id),
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  updated_at timestamptz not null default now()
);
create index on people (person_type, first_seen_at);

create table interactions (
  interaction_id text primary key,
  person_id text not null references people (person_id),
  campaign_id text references campaigns (campaign_id),
  owner_id text references team_members (owner_id),
  occurred_at timestamptz not null,
  event_type text not null,
  detail text,
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  updated_at timestamptz not null default now()
);
create index on interactions (person_id, event_type);
create index on interactions (campaign_id, event_type, occurred_at);

create table registrations (
  registration_id text primary key,
  person_id text not null references people (person_id),
  campaign_id text references campaigns (campaign_id),
  owner_id text references team_members (owner_id),
  registered_at timestamptz not null,
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  updated_at timestamptz not null default now()
);
create index on registrations (person_id);
create index on registrations (campaign_id, registered_at);

create table registration_history (
  history_id text primary key,
  registration_id text not null references registrations (registration_id),
  person_id text not null references people (person_id),
  campaign_id text references campaigns (campaign_id),
  owner_id text references team_members (owner_id),
  effective_at timestamptz not null,
  status text not null check (status in ('interested', 'confirmed', 'cancelled', 'waitlisted')),
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  updated_at timestamptz not null default now()
);
create index on registration_history (registration_id, effective_at desc, history_id desc);

create table checkins (
  event_id text primary key,
  person_id text not null references people (person_id),
  registration_id text references registrations (registration_id),  -- null = walk-in
  campaign_id text references campaigns (campaign_id),              -- null = unattributed
  owner_id text references team_members (owner_id),
  occurred_at timestamptz not null,
  result text not null check (result in ('admitted', 'denied', 'pending')),
  verification text not null check (verification in ('verified', 'unverified')),
  source text not null check (source in ('scanner', 'manual')),
  origin text not null default 'seed' check (origin in ('seed', 'app')),
  updated_at timestamptz not null default now()
);
create index on checkins (person_id, occurred_at);

-- Field guide: given to the chatbot as context and shown (searchable) on /data.
create table field_guide (
  id int primary key,
  source_table text not null,
  field text not null,
  data_type text,
  meaning text
);

-- ─────────────────────────────── APP LAYER ───────────────────────────────

create table tasks (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 4000),
  -- set null so an app-added campaign removed by "reset to original data" doesn't delete tasks
  campaign_id text references campaigns (campaign_id) on delete set null,
  owner_id text not null references team_members (owner_id),
  due_date date not null,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'blocked', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  source text not null default 'manual' check (source in ('manual', 'ai')),
  linked_insight jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on tasks (owner_id, status);
create index on tasks (campaign_id);

-- Editable planning inputs (show-up rates, walk-in share, capacity...).
-- Anything here is an ASSUMPTION, not an observed outcome, and the UI labels it so.
create table assumptions (
  key text primary key,
  value numeric not null,
  unit text,
  description text not null,
  source text,
  updated_by text,
  updated_at timestamptz not null default now()
);

-- Configurable thresholds for the Scale / Change / Stop / Watch calls (defaults added in milestone 6).
create table decision_rules (
  key text primary key,
  value numeric not null,
  description text not null,
  updated_by text,
  updated_at timestamptz not null default now()
);

-- Every edit made through the app, field by field.
create table change_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  field text,
  old_value text,
  new_value text,
  actor text,
  at timestamptz not null default now()
);
create index on change_log (at desc);
create index on change_log (table_name, row_id);

create table chat_sessions (
  id uuid primary key default gen_random_uuid(),
  title text,
  actor text,
  created_at timestamptz not null default now()
);

create table chat_messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references chat_sessions (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool_call', 'tool_result', 'system')),
  content text,
  tool_name text,
  payload jsonb,          -- tool arguments or tool result, for the "Show the data used" view
  snapshot_date date,
  created_at timestamptz not null default now()
);
create index on chat_messages (session_id, id);

-- AI proposals. A task is only created when a user confirms the proposal.
create table ai_actions (
  id bigint generated always as identity primary key,
  session_id uuid references chat_sessions (id) on delete set null,
  kind text not null default 'create_task',
  proposed jsonb not null,
  status text not null default 'proposed' check (status in ('proposed', 'confirmed', 'rejected')),
  confirmed_by text,
  decided_at timestamptz,
  resulting_task_id bigint references tasks (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────── SECURITY ───────────────────────────────
-- The app talks to the database only from the server with the service role key,
-- which bypasses row-level security. Turning RLS on with no policies means the
-- public "anon" key (if it ever leaked) can read or change nothing.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Explicit grants, so the app works whether or not "Grant API access to new tables
-- automatically" was ticked when the Supabase project was created:
-- the server role (service_role) gets full access; the public roles get none.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
