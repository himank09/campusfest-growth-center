# CampusFest Growth Center

A working analytics dashboard, campaign management tool and embedded AI Growth Analyst for the (fictional) CampusFest 2025 attendee-growth campaign. Built for Part 2 of the RISA Labs Growth APM take-home (Challenge A).

> **Status: work in progress (milestone 6 of 9: Measure, Diagnose, Manage and Decide done; AI analyst next).** This README is written as the product is built. The final version will cover research, assumptions, detailed calculations, data sources, the prioritisation framework, setup, tools used and known limitations.

- **Setup:** see [SETUP.md](SETUP.md)
- **Implementation decisions:** see [DECISIONS.md](DECISIONS.md)

## Tech stack

Next.js (App Router, TypeScript) · Tailwind CSS + shadcn/ui · Recharts · Supabase (Postgres) · Google Gemini (`@google/genai`, function calling) · zod · Vitest · Playwright · Vercel.

## Project layout

```
data/                  Attendee_Dataset.xlsx (the original synthetic dataset)
scripts/               seed script (reads the Excel file into Supabase)
supabase/migrations/   SQL migrations: raw tables, working tables, metric functions
src/app/               pages and API routes
src/components/        UI components (shadcn/ui in components/ui)
src/lib/metrics/       metric functions (the single source of truth for every number)
src/lib/db/            server-side Supabase client
src/lib/ai/            chatbot tools and prompts
tests/unit/            Vitest unit tests (including the golden values)
tests/integration/     API + database tests
tests/e2e/             Playwright browser tests
tests/chatbot/         chatbot evaluation script
```

## Metric definitions (draft; the final README adds worked examples)

For snapshot T = the end of the selected day in IST (D 23:59:59.999 +05:30). Only records timestamped at or before T count, so no later outcome appears in an earlier snapshot. All maths lives in Postgres functions in [`supabase/migrations/0004_metrics.sql`](supabase/migrations/0004_metrics.sql).

| Metric | Definition |
|---|---|
| Identified external people | distinct `person_id`, `person_type = external`, `first_seen_at ≤ T` |
| Registered external people | distinct external `person_id` with a registration where `registered_at ≤ T` |
| Status at T | per registration, the latest history row with `effective_at ≤ T` (ties → highest `history_id`). No row yet → "no status": registered, not confirmed |
| Verified unique external visitors | distinct external `person_id` with a check-in that is `admitted` AND `verified`, `occurred_at ≤ T` |
| Admission events | admitted + verified check-in events (not people) |
| Spend to date | sum of net `marketing_spend_inr` for `activity_date ≤ D`; vendor credits (negative) included |
| Budget / goals | the target version with the latest `effective_at ≤ T` |
| Cost per identified / registration / visitor | spend ÷ count; "—" when the count is 0 |
| Show-up rate | registered people who became verified visitors ÷ registered |
| Reported reach | **sum of daily platform reach, not unique people** |
| Engagement lift | visitor rate of registrants who did X vs did not. **Association, not causation** |
| Opt-out rate | `opted_out` ÷ `nurture_email_sent`, by interaction campaign |

**Attribution (rule 9):** registration campaign for registered people, `first_campaign_id` for identified-but-unregistered people, and "Unattributed / walk-in" otherwise. Campaign rows plus the walk-in row always add up to the total. (In this dataset `first_campaign_id` equals the registration campaign for every registered person; a test checks this.)

## Tests

`npm test` runs 92 tests: formatting and dates, the spreadsheet golden values (dedup, people), the seeded-database checks, **every golden value from the brief** (8 snapshots, 7 campaigns + walk-ins, attendance, engagement, opt-outs, pace, weekly trend), and edge cases (status ties, no status yet, empty campaign, repeat admissions, denied/pending check-ins, the 23:30 IST boundary, credits). Database tests are skipped when `.env.local` has no database credentials (e.g. in CI).

**Changed-data tests (brief 24–28) pass:** editing a C02 spend row updates total spend and C02 ₹/visitor; a new campaign C08 appears with its spend; a new target version changes attainment only from its effective date; a new 'cancelled' status version lowers confirmed only after its effective time; reset restores every golden value. They run against the live project and revert themselves; test 28 does a real reset, so **`npm test` discards manual edits to the data** (tasks are kept).

## Decision framework (draft)

Calls per campaign, using editable thresholds (defaults shown; they are a starting point, not truth):

| Call | Rule (defaults) |
|---|---|
| **Watch** | fewer than 30 registrations or fewer than 7 active days, or no visitors yet at the snapshot; also when no rule fires strongly |
| **Scale** | ₹/visitor ≤ 0.75 × overall ₹/visitor **and** show-up ≥ campaign median |
| **Stop** | ₹/visitor ≥ 2 × overall **and** show-up < median − 15 pts |
| **Change** | cheap (≤ overall) but show-up < median − 10 pts, or show-up ≥ median but ₹/visitor ≥ 1.25 × overall |

With the original data (overall ₹133.7/visitor, median show-up 78.0%): **Scale** Student Referrals, Organic Search, College Partnerships, Community Groups; **Stop** Paid Social (₹273.5, 50.0%) and Creator Partners (₹337.1, 50.0%); **Watch** Campus Ambassadors (₹107.7, 75.0%, borderline).

**Reallocation simulator** (Assumption): moving ₹A loses A ÷ source ₹/visitor and gains A ÷ target ₹/visitor, optionally reduced by a diminishing-returns factor. Example: ₹30,000 Paid Social → College Partnerships ≈ +372.6 − 109.7 = **+263 visitors** at 2025 rates. Plans over budget are blocked.

**Priority score** = expected visitors × confidence ÷ cost in ₹ lakh.
