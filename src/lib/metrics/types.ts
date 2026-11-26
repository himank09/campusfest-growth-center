// Shapes returned by the Postgres metric functions (supabase/migrations/0004_metrics.sql).
// Ratios are numbers between 0 and 1, or null when the denominator is 0 (shown as "—").

export type Ratio = number | null;

export type CampaignRow = {
  campaign_id: string | null; // null = "Unattributed / walk-in"
  campaign_name: string;
  channel: string | null;
  owner_id: string | null;
  owner_name: string | null;
  campaign_status: string | null;
  archived_at: string | null;
  origin: string | null;
  is_unattributed: boolean;
  // anonymous daily-marketing counts (null on the unattributed row)
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  reach_sum: number | null; // sum of daily reported reach, NOT unique people
  sessions: number | null;
  registration_starts: number | null;
  active_days: number | null;
  first_activity: string | null;
  last_activity: string | null;
  // identified (distinct external person) counts
  identified: number;
  registered: number;
  confirmed: number;
  cancelled: number;
  waitlisted: number;
  interested: number;
  no_status: number;
  visitors: number;
  visitors_registered: number;
  visitors_unregistered: number;
  visitors_confirmed: number;
  emails_sent: number | null;
  opt_outs: number | null;
  // derived
  ctr: Ratio;
  identified_to_registered: Ratio;
  registered_to_confirmed: Ratio;
  confirmed_to_visitor: Ratio;
  show_up_rate: Ratio; // visitors_registered / registered
  cancel_rate: Ratio;
  opt_out_rate: Ratio;
  cost_per_identified: Ratio;
  cost_per_registration: Ratio;
  cost_per_visitor: Ratio;
  share_of_spend: Ratio;
  share_of_visitors: Ratio;
  share_of_registered_visitors: Ratio;
};

export type CampaignTotals = {
  spend: number;
  impressions: number;
  clicks: number;
  reach_sum: number;
  sessions: number;
  registration_starts: number;
  identified: number;
  registered: number;
  confirmed: number;
  cancelled: number;
  waitlisted: number;
  interested: number;
  no_status: number;
  visitors: number;
  visitors_registered: number;
  visitors_unregistered: number;
  visitors_confirmed: number;
  emails_sent: number;
  opt_outs: number;
  ctr: Ratio;
  identified_to_registered: Ratio;
  registered_to_confirmed: Ratio;
  confirmed_to_visitor: Ratio;
  show_up_rate: Ratio; // registered people only: visitors_registered / registered
  visitors_per_registered: Ratio; // all visitors incl. walk-ins / registered
  cancel_rate: Ratio;
  opt_out_rate: Ratio;
  cost_per_identified: Ratio;
  cost_per_registration: Ratio;
  cost_per_visitor: Ratio;
};

export type CampaignMetrics = {
  snapshot_ts: string;
  snapshot_date: string;
  rows: CampaignRow[];
  totals: CampaignTotals;
};

export type Target = {
  id: number;
  effective_at: string;
  identified_external_people_goal: number;
  registration_goal: number;
  unique_external_visitors_goal: number;
  marketing_budget_inr: number;
  target_version: string;
};

export type Kpi = { actual: number; goal: number | null; attainment: Ratio; change_7d: number };

export type Overview = {
  snapshot_ts: string;
  snapshot_date: string;
  target: Target | null;
  totals: CampaignTotals;
  previous_7d: CampaignTotals;
  kpis: {
    identified: Kpi;
    registered: Kpi;
    visitors: Kpi;
    spend: Kpi & { remaining: number | null };
  };
  excluded: {
    identified_by_type: Record<string, number>;
    identified_total: number;
    verified_visitors: number;
  };
};

export type Attendance = {
  snapshot_ts: string;
  campaign_id: string | null;
  event_days: { day1: string; day2: string };
  unique_visitors: number;
  registered_visitors: number;
  walk_in_visitors: number;
  day1_visitors: number;
  day2_visitors: number;
  both_days: number;
  day1_only: number;
  day2_only: number;
  visitors_by_day: Record<string, number>;
  admission_events: number;
  admission_events_by_source: Record<string, number>;
  visitors_by_source: Record<string, number>;
  denied_events: number;
  pending_events: number;
  unverified_admitted_events: number;
  people_without_verified_admission: number;
  by_status: { status: string; registrations: number; visitors: number; visit_rate: Ratio }[];
};

export type EngagementEffect = {
  event_type: string;
  did: number;
  did_visitors: number;
  did_visit_rate: Ratio;
  did_not: number;
  did_not_visitors: number;
  did_not_visit_rate: Ratio;
  difference_pts: number | null;
};

export type Engagement = {
  snapshot_ts: string;
  campaign_id: string | null;
  interpretation: "association, not causation";
  registrants: number;
  effects: EngagementEffect[];
  opt_outs: { distinct_people: number };
};

export type DailyPoint = {
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  reach_sum: number;
  sessions: number;
  registration_starts: number;
  new_identified: number;
  new_registrations: number;
  new_visitors: number;
  cum_identified: number;
  cum_registrations: number;
  cum_visitors: number;
  cum_spend: number;
  budget: number | null;
  registration_goal: number | null;
};

export type WeeklyRegistration = { week_start: string; campaign_id: string | null; registrations: number };

export type Pace = {
  snapshot_ts: string;
  event_opening_date: string;
  total_registrations: number;
  points: { days_before: number; date: string; cum_registrations: number; share: Ratio }[];
};

export type Assumption = {
  key: string;
  value: number;
  unit: string | null;
  description: string;
  source: string | null;
  updated_by: string | null;
  updated_at: string;
};

export type Projection = {
  snapshot_ts: string;
  event_started: boolean;
  event_over: boolean;
  actual_visitors: number;
  registered: number;
  walk_in_share: number;
  range_pts: number;
  by_campaign: {
    campaign_id: string;
    campaign_name: string;
    registered: number;
    assumed_show_up_rate: number;
    uses_default_rate: boolean;
    projected_registered_visitors: number;
  }[];
  projected: { low: number; base: number; high: number; registered_visitors_base: number; walk_ins_base: number };
  assumptions: Assumption[];
};
