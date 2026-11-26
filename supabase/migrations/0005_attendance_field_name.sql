-- 0005_attendance_field_name.sql
-- Rename a misleading output field of fn_attendance (it counts people whose attempts were
-- denied or pending, not 'unverified'). No change to any number.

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
    -- people with check-in attempts (denied / pending / unverified) but no verified admission
    'people_without_verified_admission', (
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

revoke execute on function fn_attendance(timestamptz, text) from public, anon, authenticated;
grant execute on function fn_attendance(timestamptz, text) to service_role;
