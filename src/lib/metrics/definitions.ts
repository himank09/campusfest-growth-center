// Exact metric definitions (brief §4). Shown in UI tooltips and given to the chatbot,
// so every surface describes a number the same way.

export const DEFINITIONS = {
  identified:
    "Identified external people: distinct person_id with person_type = external and first_seen_at at or before the end of the selected day (IST).",
  registered:
    "Registered external people: distinct external person_id with a registration where registered_at is at or before the snapshot.",
  status:
    "Status at the snapshot: for each registration, the status of the latest history row with effective_at at or before the snapshot (ties broken by history_id). External only.",
  confirmed: "Registrations whose status at the snapshot is 'confirmed' (external only).",
  visitors:
    "Verified unique external visitors: distinct external person_id with a check-in that is admitted AND verified, at or before the snapshot. Pending, unverified and denied check-ins are not attendance.",
  admission_events: "Deduplicated admitted + verified check-in events. These are events, not people.",
  spend:
    "Spend to date: sum of net marketing_spend_inr for activity_date on or before the snapshot date. Vendor credits (negative values) are included. Tax is not modelled.",
  budget: "marketing_budget_inr of the target version in effect at the snapshot.",
  cost_per:
    "Spend ÷ the stage count (identified, registrations or visitors). Shown as — when the count is 0.",
  show_up_rate:
    "Show-up rate: registered people who became verified visitors ÷ registered people.",
  ctr: "Click-through rate: clicks ÷ impressions. Both are anonymous event counts, not people.",
  reach:
    "Reported reach (sum of daily, not unique): platform-reported reach per day, added up. Cross-day overlap is unknown, so this is NOT unique people.",
  anonymous_funnel:
    "Anonymous events, not people: impressions → clicks → landing-page sessions → registration starts, as reported by platforms per day.",
  engagement_lift:
    "Visitor rate of registrants who did the action vs those who did not. Association, not causation: interested people may both download and attend.",
  opt_out_rate: "Opted-out events ÷ nurture emails sent, by the interaction's campaign.",
  attainment: "Actual ÷ goal, using the target version in effect at the snapshot.",
  pace:
    "Pace curve (Assumption): the 2025 share of final registrations reached N days before opening, × the registration goal in effect.",
  projection:
    "Projection (Assumption-based): Σ campaigns (registrations so far × assumed show-up rate) ÷ (1 − assumed walk-in share). It does not forecast new sign-ups.",
  attribution:
    "Attribution: registration campaign for registered people, first-touch campaign for identified-but-unregistered people, otherwise 'Unattributed / walk-in'.",
  excluded:
    "Internal, staff and test people are excluded from every goal metric and shown separately.",
} as const;

export type DefinitionKey = keyof typeof DEFINITIONS;
