-- 0010_decision_rules.sql
-- Default thresholds for the Scale / Change / Stop / Watch calls. These are DEFAULTS
-- (a starting point for the team), not truths; they are editable on the Decide page.

insert into decision_rules (key, value, description, updated_by) values
  ('scale_cost_ratio', 0.75,
   'Scale if ₹/visitor ≤ this × the overall ₹/visitor AND show-up ≥ the campaign median', 'defaults'),
  ('stop_cost_ratio', 2.0,
   'Stop if ₹/visitor ≥ this × the overall ₹/visitor AND show-up < median − stop_showup_gap', 'defaults'),
  ('stop_showup_gap', 0.15,
   'Stop: show-up must be this far below the median (0.15 = 15 percentage points)', 'defaults'),
  ('change_cost_ratio', 1.25,
   'Change if show-up ≥ median but ₹/visitor ≥ this × overall (good attendance, too expensive)', 'defaults'),
  ('change_showup_gap', 0.10,
   'Change if ₹/visitor ≤ overall but show-up < median − this (cheap reach, poor attendance)', 'defaults'),
  ('watch_min_registrations', 30,
   'Watch (too little data) if a campaign has fewer registrations than this', 'defaults'),
  ('watch_min_active_days', 7,
   'Watch (too little data) if a campaign has fewer days of activity than this', 'defaults')
on conflict (key) do nothing;

insert into assumptions (key, value, unit, description, source, updated_by) values
  ('reallocation_diminishing_factor', 0, 'factor',
   'Diminishing returns in the reallocation simulator: 0 = linear (each extra ₹ buys visitors at the current ₹/visitor); higher = each extra ₹ buys fewer',
   'Planning choice (not from data)', 'system defaults')
on conflict (key) do nothing;
