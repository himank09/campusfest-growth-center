-- 0004_metrics.sql
-- THE METRICS ENGINE: the single source of truth for every number in the app.
-- The dashboard, the decision page and the chatbot all call these functions,
-- so their numbers cannot disagree.
--
-- Every function takes a snapshot instant p_ts and only looks at records with a
-- timestamp at or before it (snapshot semantics: no later outcome leaks into an
-- earlier snapshot). For a calendar date D, p_ts = fn_snapshot_ts(D) = the end of D in IST.

-- ─────────────────────────────── TIME HELPERS ───────────────────────────────

-- End of calendar day D in IST: D 23:59:59.999 +05:30.
-- `timestamp at time zone 'Asia/Kolkata'` reads a wall-clock time as IST, so this is
-- correct no matter what time zone the server runs in (Vercel runs in UTC).
create or replace function fn_snapshot_ts(p_date date)
returns timestamptz language sql immutable as $$
  select ((p_date + 1)::timestamp at time zone 'Asia/Kolkata') - interval '1 millisecond'
$$;

-- The IST calendar date an instant falls on.
create or replace function fn_ist_date(p_ts timestamptz)
returns date language sql immutable as $$
  select (p_ts at time zone 'Asia/Kolkata')::date
$$;

-- ───────────────────────────── PERSON-LEVEL BASE ─────────────────────────────
-- One row per person identified by p_ts (any type; callers filter to external).
-- Attribution (rule 9): registration campaign if registered by p_ts, otherwise the
-- fixed first-touch campaign, otherwise NULL = "Unattributed / walk-in".
-- Status (versioned state): latest history row with effective_at <= p_ts, ties broken
-- by history_id. A registration with no history yet has status NULL ("no status yet"):
-- it counts as registered but not as confirmed/cancelled/etc.
-- Visitor (rule 5): at least one check-in that is admitted AND verified by p_ts.
-- Each person has at most one registration in this data; if several existed, the
-- earliest by p_ts is used so the person is still counted once.
create or replace function fn_people_at(p_ts timestamptz)
returns table (
  person_id text,
  person_type text,
  first_touch_source text,
  first_seen_at timestamptz,
  attributed_campaign_id text,
  registration_id text,
  registered_at timestamptz,
  status text,
  is_visitor boolean,
  first_visit_at timestamptz
)
language sql stable set search_path = public as $$
  with p as (
    select * from people pp where pp.first_seen_at <= p_ts
  ),
  reg as (
    select distinct on (r.person_id) r.person_id, r.registration_id, r.registered_at, r.campaign_id
    from registrations r
    where r.registered_at <= p_ts
    order by r.person_id, r.registered_at, r.registration_id
  ),
  st as (
    select distinct on (h.registration_id) h.registration_id, h.status
    from registration_history h
    where h.effective_at <= p_ts
    order by h.registration_id, h.effective_at desc, h.history_id desc
  ),
  vis as (
    select c.person_id, min(c.occurred_at) as first_visit_at
    from checkins c
    where c.result = 'admitted' and c.verification = 'verified' and c.occurred_at <= p_ts
    group by c.person_id
  )
  select p.person_id, p.person_type, p.first_touch_source, p.first_seen_at,
         case when reg.registration_id is not null then reg.campaign_id else p.first_campaign_id end,
         reg.registration_id, reg.registered_at, st.status,
         vis.person_id is not null, vis.first_visit_at
  from p
  left join reg on reg.person_id = p.person_id
  left join st on st.registration_id = reg.registration_id
  left join vis on vis.person_id = p.person_id
$$;

-- The target version in effect at p_ts (latest effective_at <= p_ts), or null before the first.
create or replace function fn_target_at(p_ts timestamptz)
returns jsonb language sql stable set search_path = public as $$
  select to_jsonb(t) - 'origin' - 'created_by' - 'created_at'
  from targets t where t.effective_at <= p_ts
  order by t.effective_at desc limit 1
$$;

-- Ratio that is NULL (shown as "—") instead of an error when the denominator is 0.
create or replace function fn_ratio(n numeric, d numeric)
returns numeric language sql immutable as $$
  select case when d is null or d = 0 or n is null then null else round(n / d, 6) end
$$;

-- ─────────────────────────────── PER CAMPAIGN ───────────────────────────────
-- One row per campaign plus an "Unattributed / walk-in" row, and the totals.
-- Campaign rows + the unattributed row always add up to the totals.
-- People metrics are distinct EXTERNAL person_ids only (rule 6).
-- Daily-marketing metrics are anonymous event counts (rule 8); reported reach is a
-- sum of daily platform numbers, NOT unique people.
create or replace function fn_campaign_metrics(p_ts timestamptz)
returns jsonb language sql stable set search_path = public as $$
  with pa as (
    select * from fn_people_at(p_ts) where person_type = 'external'
  ),
  dm as (
    -- Daily rows count once their activity_date (an IST date) is on or before the snapshot date.
    select d.campaign_id,
           sum(d.marketing_spend_inr) as spend,      -- net of credits; negatives kept
           sum(d.impressions) as impressions,
           sum(d.clicks) as clicks,
           sum(d.reported_reach) as reach_sum,
           sum(d.landing_page_sessions) as sessions,
           sum(d.registration_starts) as registration_starts,
           count(distinct d.activity_date) as active_days,
           min(d.activity_date) as first_activity,
           max(d.activity_date) as last_activity
    from daily_marketing d
    where d.activity_date <= fn_ist_date(p_ts)
    group by d.campaign_id
  ),
  pm as (
    select pa.attributed_campaign_id as campaign_id,
           count(*) as identified,
           count(*) filter (where pa.registration_id is not null) as registered,
           count(*) filter (where pa.status = 'confirmed') as confirmed,
           count(*) filter (where pa.status = 'cancelled') as cancelled,
           count(*) filter (where pa.status = 'waitlisted') as waitlisted,
           count(*) filter (where pa.status = 'interested') as interested,
           count(*) filter (where pa.registration_id is not null and pa.status is null) as no_status,
           count(*) filter (where pa.is_visitor) as visitors,
           count(*) filter (where pa.is_visitor and pa.registration_id is not null) as visitors_registered,
           count(*) filter (where pa.is_visitor and pa.registration_id is null) as visitors_unregistered,
           count(*) filter (where pa.is_visitor and pa.status = 'confirmed') as visitors_confirmed
    from pa group by pa.attributed_campaign_id
  ),
  em as (
    -- Email nurture and opt-outs, by the interaction's campaign (its action context).
    select i.campaign_id,
           count(*) filter (where i.event_type = 'nurture_email_sent') as emails_sent,
           count(*) filter (where i.event_type = 'opted_out') as opt_outs
    from interactions i
    join people pp on pp.person_id = i.person_id and pp.person_type = 'external'
    where i.occurred_at <= p_ts
    group by i.campaign_id
  ),
  base as (
    select c.campaign_id, c.campaign_name, c.channel, c.owner_id, tm.name as owner_name,
           c.status as campaign_status, c.archived_at, c.origin,
           coalesce(dm.spend, 0) as spend, coalesce(dm.impressions, 0) as impressions,
           coalesce(dm.clicks, 0) as clicks, coalesce(dm.reach_sum, 0) as reach_sum,
           coalesce(dm.sessions, 0) as sessions, coalesce(dm.registration_starts, 0) as registration_starts,
           coalesce(dm.active_days, 0) as active_days, dm.first_activity, dm.last_activity,
           coalesce(pm.identified, 0) as identified, coalesce(pm.registered, 0) as registered,
           coalesce(pm.confirmed, 0) as confirmed, coalesce(pm.cancelled, 0) as cancelled,
           coalesce(pm.waitlisted, 0) as waitlisted, coalesce(pm.interested, 0) as interested,
           coalesce(pm.no_status, 0) as no_status, coalesce(pm.visitors, 0) as visitors,
           coalesce(pm.visitors_registered, 0) as visitors_registered,
           coalesce(pm.visitors_unregistered, 0) as visitors_unregistered,
           coalesce(pm.visitors_confirmed, 0) as visitors_confirmed,
           coalesce(em.emails_sent, 0) as emails_sent, coalesce(em.opt_outs, 0) as opt_outs,
           false as is_unattributed
    from campaigns c
    left join team_members tm on tm.owner_id = c.owner_id
    left join dm on dm.campaign_id = c.campaign_id
    left join pm on pm.campaign_id = c.campaign_id
    left join em on em.campaign_id = c.campaign_id
    union all
    -- Unattributed / walk-in: people with no campaign. No spend or ad metrics (nulls).
    select null, 'Unattributed / walk-in', null, null, null, null, null, null,
           null, null, null, null, null, null, null, null, null,
           coalesce(pm.identified, 0), coalesce(pm.registered, 0), coalesce(pm.confirmed, 0),
           coalesce(pm.cancelled, 0), coalesce(pm.waitlisted, 0), coalesce(pm.interested, 0),
           coalesce(pm.no_status, 0), coalesce(pm.visitors, 0), coalesce(pm.visitors_registered, 0),
           coalesce(pm.visitors_unregistered, 0), coalesce(pm.visitors_confirmed, 0),
           null, null, true
    from (select 1) one
    left join pm on pm.campaign_id is null
  ),
  totals as (
    select sum(spend) as spend, sum(impressions) as impressions, sum(clicks) as clicks,
           sum(reach_sum) as reach_sum, sum(sessions) as sessions,
           sum(registration_starts) as registration_starts,
           sum(identified) as identified, sum(registered) as registered, sum(confirmed) as confirmed,
           sum(cancelled) as cancelled, sum(waitlisted) as waitlisted, sum(interested) as interested,
           sum(no_status) as no_status, sum(visitors) as visitors,
           sum(visitors_registered) as visitors_registered,
           sum(visitors_unregistered) as visitors_unregistered,
           sum(visitors_confirmed) as visitors_confirmed,
           sum(emails_sent) as emails_sent, sum(opt_outs) as opt_outs
    from base
  ),
  -- Derived rates. Every ratio is NULL when its denominator is 0 (never NaN/Infinity).
  rated as (
    select b.*,
           fn_ratio(b.clicks, b.impressions) as ctr,
           fn_ratio(b.registered, b.identified) as identified_to_registered,
           fn_ratio(b.confirmed, b.registered) as registered_to_confirmed,
           fn_ratio(b.visitors_confirmed, b.confirmed) as confirmed_to_visitor,
           -- show-up rate: registered people who became verified visitors
           fn_ratio(b.visitors_registered, b.registered) as show_up_rate,
           fn_ratio(b.cancelled, b.registered) as cancel_rate,
           fn_ratio(b.opt_outs, b.emails_sent) as opt_out_rate,
           fn_ratio(b.spend, b.identified) as cost_per_identified,
           fn_ratio(b.spend, b.registered) as cost_per_registration,
           fn_ratio(b.spend, b.visitors) as cost_per_visitor,
           fn_ratio(b.spend, (select spend from totals)) as share_of_spend,
           fn_ratio(b.visitors, (select visitors from totals)) as share_of_visitors,
           fn_ratio(b.visitors_registered, (select visitors_registered from totals)) as share_of_registered_visitors
    from base b
  )
  select jsonb_build_object(
    'snapshot_ts', p_ts,
    'snapshot_date', fn_ist_date(p_ts),
    'rows', (select jsonb_agg(to_jsonb(r) order by r.is_unattributed, r.campaign_id) from rated r),
    'totals', (
      select to_jsonb(t) || jsonb_build_object(
        'ctr', fn_ratio(t.clicks, t.impressions),
        'identified_to_registered', fn_ratio(t.registered, t.identified),
        'registered_to_confirmed', fn_ratio(t.confirmed, t.registered),
        'confirmed_to_visitor', fn_ratio(t.visitors_confirmed, t.confirmed),
        -- Two ways to read total "registered → visitor"; the UI labels both:
        'show_up_rate', fn_ratio(t.visitors_registered, t.registered),   -- registered people only
        'visitors_per_registered', fn_ratio(t.visitors, t.registered),    -- all visitors incl. walk-ins
        'cancel_rate', fn_ratio(t.cancelled, t.registered),
        'opt_out_rate', fn_ratio(t.opt_outs, t.emails_sent),
        'cost_per_identified', fn_ratio(t.spend, t.identified),
        'cost_per_registration', fn_ratio(t.spend, t.registered),
        'cost_per_visitor', fn_ratio(t.spend, t.visitors))
      from totals t
    )
  )
$$;

-- ─────────────────────────────── OVERVIEW / KPIs ───────────────────────────────
-- KPI cards: actual, goal, attainment, the target version in effect, and the change
-- vs 7 days earlier (itself a full snapshot at p_ts - 7 days, so nothing leaks).
create or replace function fn_overview(p_ts timestamptz)
returns jsonb language sql stable set search_path = public as $$
  with now_m as (select fn_campaign_metrics(p_ts) -> 'totals' as t),
       prev_m as (select fn_campaign_metrics(p_ts - interval '7 days') -> 'totals' as t),
       tgt as (select fn_target_at(p_ts) as g),
       excl as (
         select coalesce(jsonb_object_agg(person_type, n), '{}') as by_type,
                coalesce(sum(n), 0) as total
         from (select person_type, count(*) as n from people
               where person_type <> 'external' and first_seen_at <= p_ts group by person_type) x
       ),
       excl_vis as (
         select count(distinct c.person_id) as n from checkins c
         join people pp on pp.person_id = c.person_id and pp.person_type <> 'external'
         where c.result = 'admitted' and c.verification = 'verified' and c.occurred_at <= p_ts
       )
  select jsonb_build_object(
    'snapshot_ts', p_ts,
    'snapshot_date', fn_ist_date(p_ts),
    'target', (select g from tgt),
    'totals', (select t from now_m),
    'previous_7d', (select t from prev_m),
    'kpis', jsonb_build_object(
      'identified', jsonb_build_object(
        'actual', (now_m.t ->> 'identified')::int,
        'goal', (tgt.g ->> 'identified_external_people_goal')::int,
        'attainment', fn_ratio((now_m.t ->> 'identified')::numeric, (tgt.g ->> 'identified_external_people_goal')::numeric),
        'change_7d', (now_m.t ->> 'identified')::int - (prev_m.t ->> 'identified')::int),
      'registered', jsonb_build_object(
        'actual', (now_m.t ->> 'registered')::int,
        'goal', (tgt.g ->> 'registration_goal')::int,
        'attainment', fn_ratio((now_m.t ->> 'registered')::numeric, (tgt.g ->> 'registration_goal')::numeric),
        'change_7d', (now_m.t ->> 'registered')::int - (prev_m.t ->> 'registered')::int),
      'visitors', jsonb_build_object(
        'actual', (now_m.t ->> 'visitors')::int,
        'goal', (tgt.g ->> 'unique_external_visitors_goal')::int,
        'attainment', fn_ratio((now_m.t ->> 'visitors')::numeric, (tgt.g ->> 'unique_external_visitors_goal')::numeric),
        'change_7d', (now_m.t ->> 'visitors')::int - (prev_m.t ->> 'visitors')::int),
      'spend', jsonb_build_object(
        'actual', (now_m.t ->> 'spend')::bigint,
        'goal', (tgt.g ->> 'marketing_budget_inr')::bigint,   -- the budget
        'attainment', fn_ratio((now_m.t ->> 'spend')::numeric, (tgt.g ->> 'marketing_budget_inr')::numeric),
        'remaining', (tgt.g ->> 'marketing_budget_inr')::bigint - (now_m.t ->> 'spend')::bigint,
        'change_7d', (now_m.t ->> 'spend')::bigint - (prev_m.t ->> 'spend')::bigint)
    ),
    'excluded', jsonb_build_object(
      'identified_by_type', (select by_type from excl),
      'identified_total', (select total from excl),
      'verified_visitors', (select n from excl_vis)
    )
  )
  from now_m, prev_m, tgt
$$;

-- ─────────────────────────────── ATTENDANCE ───────────────────────────────
-- Verified unique external visitors and everything around them. p_campaign_id filters
-- by attributed campaign; pass 'UNATTRIBUTED' for walk-ins, NULL for everyone.
create or replace function fn_attendance(p_ts timestamptz, p_campaign_id text default null)
returns jsonb language sql stable set search_path = public as $$
  with pa as (
    select * from fn_people_at(p_ts) f
    where f.person_type = 'external'
      and (p_campaign_id is null
           or (p_campaign_id = 'UNATTRIBUTED' and f.attributed_campaign_id is null)
           or f.attributed_campaign_id = p_campaign_id)
  ),
  ev as (
    -- Every check-in event by p_ts for these people (already deduplicated by event_id).
    select c.*, fn_ist_date(c.occurred_at) as ist_day
    from checkins c join pa on pa.person_id = c.person_id
    where c.occurred_at <= p_ts
  ),
  ok as (select * from ev where result = 'admitted' and verification = 'verified'),
  days as (
    -- The event's two days, as IST dates, from the event table.
    select fn_ist_date(e.event_starts_at) as day1, fn_ist_date(e.event_ends_at) as day2 from event e
  ),
  per_person as (
    select person_id,
           bool_or(ist_day = (select day1 from days)) as d1,
           bool_or(ist_day = (select day2 from days)) as d2
    from ok group by person_id
  )
  select jsonb_build_object(
    'snapshot_ts', p_ts,
    'campaign_id', p_campaign_id,
    'event_days', (select jsonb_build_object('day1', day1, 'day2', day2) from days),
    'unique_visitors', (select count(*) from pa where is_visitor),
    'registered_visitors', (select count(*) from pa where is_visitor and registration_id is not null),
    'walk_in_visitors', (select count(*) from pa where is_visitor and registration_id is null),
    'day1_visitors', (select count(*) from per_person where d1),
    'day2_visitors', (select count(*) from per_person where d2),
    'both_days', (select count(*) from per_person where d1 and d2),
    'day1_only', (select count(*) from per_person where d1 and not d2),
    'day2_only', (select count(*) from per_person where d2 and not d1),
    'visitors_by_day', (select coalesce(jsonb_object_agg(ist_day, n), '{}')
                        from (select ist_day, count(distinct person_id) n from ok group by ist_day) x),
    'admission_events', (select count(*) from ok),
    'admission_events_by_source', (select coalesce(jsonb_object_agg(source, n), '{}')
                                   from (select source, count(*) n from ok group by source) x),
    'visitors_by_source', (select coalesce(jsonb_object_agg(source, n), '{}')
                           from (select source, count(distinct person_id) n from ok group by source) x),
    'denied_events', (select count(*) from ev where result = 'denied'),
    'pending_events', (select count(*) from ev where result = 'pending'),
    'unverified_admitted_events', (select count(*) from ev where result = 'admitted' and verification = 'unverified'),
    'people_with_only_unverified_attempts', (
      select count(distinct ev.person_id) from ev
      where not exists (select 1 from ok where ok.person_id = ev.person_id)),
    -- Status at the snapshot vs attendance. Waitlisted / interested showing 0 is a finding.
    'by_status', (
      select jsonb_agg(jsonb_build_object(
               'status', s, 'registrations', regs, 'visitors', vis, 'visit_rate', fn_ratio(vis, regs))
             order by ord)
      from (
        select coalesce(status, case when registration_id is null then 'no_registration' else 'no_status' end) as s,
               case coalesce(status, 'zz') when 'confirmed' then 1 when 'waitlisted' then 2
                    when 'interested' then 3 when 'cancelled' then 4 else 5 end as ord,
               count(*) filter (where registration_id is not null) as regs,
               count(*) filter (where is_visitor) as vis
        from pa group by 1, 2
      ) x
    )
  )
$$;

-- ─────────────────────────────── ENGAGEMENT ───────────────────────────────
-- Visitor rate of registrants who did event X (by p_ts) vs those who did not.
-- This is ASSOCIATION, NOT CAUSATION: people who download a brochure may simply be
-- more interested to begin with. The UI and chatbot must say so.
create or replace function fn_engagement(p_ts timestamptz, p_campaign_id text default null)
returns jsonb language sql stable set search_path = public as $$
  with reg as (
    select * from fn_people_at(p_ts) f
    where f.person_type = 'external' and f.registration_id is not null
      and (p_campaign_id is null or f.attributed_campaign_id = p_campaign_id)
  ),
  types as (
    select unnest(array['brochure_download', 'event_question_submitted', 'nurture_email_opened',
                        'nurture_email_clicked', 'page_visit', 'registration_start']) as event_type
  ),
  did as (
    select distinct i.person_id, i.event_type
    from interactions i join reg on reg.person_id = i.person_id
    where i.occurred_at <= p_ts
  ),
  cells as (
    select t.event_type,
           count(*) filter (where d.person_id is not null) as did_n,
           count(*) filter (where d.person_id is not null and r.is_visitor) as did_visitors,
           count(*) filter (where d.person_id is null) as not_n,
           count(*) filter (where d.person_id is null and r.is_visitor) as not_visitors
    from types t cross join reg r
    left join did d on d.person_id = r.person_id and d.event_type = t.event_type
    group by t.event_type
  )
  select jsonb_build_object(
    'snapshot_ts', p_ts,
    'campaign_id', p_campaign_id,
    'interpretation', 'association, not causation',
    'registrants', (select count(*) from reg),
    'effects', (select jsonb_agg(jsonb_build_object(
        'event_type', event_type,
        'did', did_n, 'did_visitors', did_visitors, 'did_visit_rate', fn_ratio(did_visitors, did_n),
        'did_not', not_n, 'did_not_visitors', not_visitors, 'did_not_visit_rate', fn_ratio(not_visitors, not_n),
        'difference_pts', round(100 * (fn_ratio(did_visitors, did_n) - fn_ratio(not_visitors, not_n)), 2))
      order by event_type) from cells),
    'opt_outs', jsonb_build_object(
      'distinct_people', (
        select count(distinct i.person_id) from interactions i
        join people pp on pp.person_id = i.person_id and pp.person_type = 'external'
        where i.event_type = 'opted_out' and i.occurred_at <= p_ts
          and (p_campaign_id is null or i.campaign_id = p_campaign_id))
    )
  )
$$;

-- ─────────────────────────────── TIME SERIES ───────────────────────────────
-- One row per IST day from p_from to p_to (inclusive). Uses only data up to the end
-- of p_to. "new_*" are first occurrences that day; "cum_*" are running totals.
-- p_campaign_id: NULL = all, 'UNATTRIBUTED' = walk-ins, else one campaign.
create or replace function fn_daily_series(p_from date, p_to date, p_campaign_id text default null)
returns jsonb language sql stable set search_path = public as $$
  with pa as (
    select * from fn_people_at(fn_snapshot_ts(p_to)) f
    where f.person_type = 'external'
      and (p_campaign_id is null
           or (p_campaign_id = 'UNATTRIBUTED' and f.attributed_campaign_id is null)
           or f.attributed_campaign_id = p_campaign_id)
  ),
  days as (select generate_series(p_from, p_to, interval '1 day')::date as d),
  dm as (
    select activity_date as d, sum(marketing_spend_inr) spend, sum(impressions) impressions,
           sum(clicks) clicks, sum(reported_reach) reach_sum, sum(landing_page_sessions) sessions,
           sum(registration_starts) registration_starts
    from daily_marketing
    where activity_date <= p_to and (p_campaign_id is null or campaign_id = p_campaign_id)
    group by activity_date
  ),
  idn as (select fn_ist_date(first_seen_at) d, count(*) n from pa group by 1),
  regn as (select fn_ist_date(registered_at) d, count(*) n from pa where registration_id is not null group by 1),
  visn as (select fn_ist_date(first_visit_at) d, count(*) n from pa where is_visitor group by 1),
  -- running totals start from everything before p_from too, so cum_* are true cumulatives
  pre as (
    select (select count(*) from pa where fn_ist_date(first_seen_at) < p_from) as id0,
           (select count(*) from pa where registration_id is not null and fn_ist_date(registered_at) < p_from) as reg0,
           (select count(*) from pa where is_visitor and fn_ist_date(first_visit_at) < p_from) as vis0,
           (select coalesce(sum(spend), 0) from dm where d < p_from) as spend0
  )
  , rows as (
    select days.d,
           coalesce(dm.spend, 0) spend, coalesce(dm.impressions, 0) impressions,
           coalesce(dm.clicks, 0) clicks, coalesce(dm.reach_sum, 0) reach_sum,
           coalesce(dm.sessions, 0) sessions, coalesce(dm.registration_starts, 0) registration_starts,
           coalesce(idn.n, 0) new_identified, coalesce(regn.n, 0) new_registrations,
           coalesce(visn.n, 0) new_visitors,
           pre.id0 + sum(coalesce(idn.n, 0)) over w as cum_identified,
           pre.reg0 + sum(coalesce(regn.n, 0)) over w as cum_registrations,
           pre.vis0 + sum(coalesce(visn.n, 0)) over w as cum_visitors,
           pre.spend0 + sum(coalesce(dm.spend, 0)) over w as cum_spend,
           (fn_target_at(fn_snapshot_ts(days.d)) ->> 'marketing_budget_inr')::bigint as budget,
           (fn_target_at(fn_snapshot_ts(days.d)) ->> 'registration_goal')::int as registration_goal
    from days cross join pre
    left join dm on dm.d = days.d
    left join idn on idn.d = days.d
    left join regn on regn.d = days.d
    left join visn on visn.d = days.d
    window w as (order by days.d)
  )
  select coalesce(jsonb_agg(to_jsonb(rows) - 'd' || jsonb_build_object('date', rows.d) order by rows.d), '[]')
  from rows
$$;

-- Daily spend by campaign (for the stacked chart): one row per (day, campaign).
create or replace function fn_daily_spend_by_campaign(p_from date, p_to date)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('date', activity_date, 'campaign_id', campaign_id, 'spend', spend)
                            order by activity_date, campaign_id), '[]')
  from (select activity_date, campaign_id, sum(marketing_spend_inr) spend
        from daily_marketing where activity_date between p_from and p_to
        group by 1, 2) x
$$;

-- New external registrations per week (weeks start Monday, IST) per campaign, up to p_ts.
-- Used by the trend explainer ("registrations fell from 249 to 174, driven mostly by X").
create or replace function fn_weekly_registrations(p_ts timestamptz)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('week_start', wk, 'campaign_id', campaign_id, 'registrations', n)
                            order by wk, campaign_id), '[]')
  from (
    select date_trunc('week', fn_ist_date(registered_at))::date as wk,
           attributed_campaign_id as campaign_id, count(*) as n
    from fn_people_at(p_ts)
    where person_type = 'external' and registration_id is not null
    group by 1, 2
  ) x
$$;

-- ─────────────────────────────── PACE ───────────────────────────────
-- Share of the registrations at p_ts that had arrived by the end of each "T-N" day
-- (N days before the event opening date). Computed from the data, so with the
-- original data and a final snapshot it is the 2025 registration curve.
create or replace function fn_registration_pace(p_ts timestamptz, p_offsets int[] default array[56, 42, 28, 21, 14, 7, 0])
returns jsonb language sql stable set search_path = public as $$
  with pa as (
    select registered_at from fn_people_at(p_ts) where person_type = 'external' and registration_id is not null
  ),
  opening as (select fn_ist_date(event_starts_at) as d from event),
  total as (select count(*) as n from pa)
  select jsonb_build_object(
    'snapshot_ts', p_ts,
    'event_opening_date', (select d from opening),
    'total_registrations', (select n from total),
    'points', (
      select jsonb_agg(jsonb_build_object(
               'days_before', o, 'date', (select d from opening) - o,
               'cum_registrations', c, 'share', fn_ratio(c, (select n from total)))
             order by o desc)
      from (
        select o, (select count(*) from pa
                   where pa.registered_at <= fn_snapshot_ts((select d from opening) - o)) as c
        from unnest(p_offsets) o
      ) x
    )
  )
$$;

-- ─────────────────────────────── PERMISSIONS ───────────────────────────────
do $$
declare f text;
begin
  for f in
    select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'fn\_%'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
