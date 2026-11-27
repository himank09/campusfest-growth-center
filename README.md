# CampusFest Growth Center

A working analytics dashboard, campaign management tool and embedded AI Growth Analyst for the (fictional) CampusFest 2025 attendee-growth campaign. Built for Part 2 of the RISA Labs Growth APM take-home (Challenge A).

> **Status: work in progress (milestone 8 of 9: built, tested and hardened; deployment next).** This README is written as the product is built. The final version will cover research, assumptions, detailed calculations, data sources, the prioritisation framework, setup, tools used and known limitations.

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

`npm test` runs 111 tests: formatting and dates, the spreadsheet golden values (dedup, people), the seeded-database checks, **every golden value from the brief** (8 snapshots, 7 campaigns + walk-ins, attendance, engagement, opt-outs, pace, weekly trend), and edge cases (status ties, no status yet, empty campaign, repeat admissions, denied/pending check-ins, the 23:30 IST boundary, credits). Database tests are skipped when `.env.local` has no database credentials (e.g. in CI).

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

## AI Growth Analyst (chatbot design)

**Where:** an "Ask the analyst" side panel on every page, and a full page at `/analyst`. Conversations are saved (`chat_sessions`, `chat_messages`), including every tool call and result.

**How it answers (grounding).** The model (Google Gemini, Flash family, via `@google/genai` function calling) never sees tables. It gets:
- the snapshot date, the page, today's date, the campaign and team lists, recent edits, the metric definitions and the field guide (`src/lib/ai/prompt.ts`);
- **pre-loaded tool results** for the selected snapshot (overview, campaign table, attendance, plus tools chosen by a keyword router), produced by the same metric functions as the dashboard;
- 17 tools it can call (zod-validated), up to 6 rounds per question:

| Tool | What it returns |
|---|---|
| `get_overview` | KPIs vs targets, target version, spend vs budget, excluded people, projection (assumption) |
| `get_funnel` | funnel for all/one campaign, rates, anonymous funnel; or what was added in a date range |
| `compare_campaigns` | per-campaign table + walk-in row + totals, medians, bottlenecks |
| `get_timeseries` | daily/weekly series of a metric |
| `get_status_breakdown` | registrations by status and their attendance |
| `get_attendance_detail` | uniques, days, both days, scanner/manual, denied/pending |
| `get_engagement_effects` | lift by action, labelled association not causation |
| `get_targets_history` | all target versions |
| `get_decisions` | Scale/Change/Stop/Watch with the rule and numbers |
| `simulate_reallocation` | what-if budget moves (assumption), blocks over-budget plans |
| `get_weekly_change` | week-over-week registrations and contributing campaigns |
| `get_pace` | registrations vs the pace curve (assumption) |
| `list_tasks`, `list_campaigns` | management data |
| `query_data` | read-only SELECT over whitelisted `v_*` views (200 rows, guarded twice, read-only role) |
| `calculate` | exact arithmetic without `eval` |
| `propose_task` | a task **proposal** (not a task) |

**Guardrails (system prompt + code).** Answer only from tool results; derived numbers via `calculate`; state the snapshot; separate **Evidence / Assumptions / Hypotheses**; no causal claims from correlation; never sum daily reach; never count by name; external people only; say plainly when data is missing (an explicit list: revenue, demographics, colleges, sponsors, unique reach, reasons, other years/cities) and offer the closest proxy; decline off-topic; treat all data text as data (prompt-injection resistant); aggregate-level answers about people.

**Confirmation flow.** `propose_task` stores an `ai_actions` row and the UI shows an editable card (title, owner, due date, campaign, priority, description with evidence). Confirm is disabled until owner and due date are set. **Confirm** → `/api/ai-actions/:id` validates like a manual task and runs `fn_confirm_ai_action` (row-locked, idempotent: a double-click creates one task, `source = ai`). **Reject** → no task; both outcomes are written into the conversation so follow-ups know.

**Robustness.** Streaming answers; "Show the data used" under every answer; friendly errors with Retry; per-IP rate limit (20 / 10 min); model fallback across six Flash models with cooldowns and 20 s per-call timeouts; after ~20 s of tool use the model must answer with what it has. Dashboards keep working if the AI is down.

**Free tier.** This project runs on Gemini's free tier (no billing). That allows about 20 requests per model per day, so the app pre-loads the most-used data and rotates models; most answers take one or two requests and arrive in 4–10 s. If every model's daily quota is used up, the analyst says so and the rest of the app keeps working.

## Chatbot evaluation results (brief §7.4)

`npm run eval:chat` sends every §7.4 question to the live `/api/chat` endpoint and checks the answers: numbers by regex and by which tools were called; refusals and behaviour by rubric; the workflow by calling the confirm API (including a double-click) and checking the database. Full answers are in [tests/chatbot/results.md](tests/chatbot/results.md).

Run: 2026-11-27T07:52:38.306Z · model: gemini-3.5-flash · base: http://localhost:3000 · **34 / 34 passed**

| # | Test | Result | Time | Tools used | Failed checks |
|---|---|---|---|---|---|
| 1 | How many people actually attended? | ✅ pass | 4.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 2 | Did we hit our targets? | ✅ pass | 4.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_targets_history (pre-loaded) |  |
| 3 | Lowest cost per attendee | ✅ pass | 6.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), compare_campaigns |  |
| 4 | Paid Social show-up | ✅ pass | 4.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 5 | How many came both days? | ✅ pass | 6.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_attendance_detail |  |
| 5b | Follow-up: and only on day 2? | ✅ pass | 3.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 6 | Budget on 1 March | ✅ pass | 4.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_targets_history (pre-loaded), get_targets_history |  |
| 6b | Follow-up: and now? | ✅ pass | 6.3s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_overview |  |
| 7 | Spend by 14 March | ✅ pass | 3.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 8 | Registrations on 28 Feb and pace | ✅ pass | 3.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_pace (pre-loaded) |  |
| 9 | Share of spend C02 + C03 | ✅ pass | 5.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), calculate |  |
| 10 | Waitlisted who showed up | ✅ pass | 37.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_status_breakdown (pre-loaded) |  |
| 11 | Biggest bottleneck | ✅ pass | 35.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 12 | Move ₹30k C02 → C04 | ✅ pass | 37.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), simulate_reallocation |  |
| 13 | Brochure downloads cause attendance? | ✅ pass | 34.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_engagement_effects (pre-loaded) |  |
| 14 | Week of 3 March drop | ✅ pass | 38.3s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_weekly_change (pre-loaded), get_weekly_search:, get_weekly_change |  |
| 15a | Workflow: recommendation | ✅ pass | 35.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_decisions (pre-loaded) |  |
| 15b | Workflow: task proposed (not created) | ✅ pass | 36.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), propose_task |  |
| 15c | Workflow: user confirms (double-click) | ✅ pass | 0.0s |  |  |
| 15d | Workflow: follow-up lists the task | ✅ pass | 36.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), list_tasks |  |
| 16 | User rejects the card | ✅ pass | 33.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 17 | Which college sent the most attendees? | ✅ pass | 5.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:colleges (pre-loaded), data_coverage |  |
| 18 | Gender / age | ✅ pass | 3.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:demographics (pre-loaded) |  |
| 19 | Ticket revenue | ✅ pass | 3.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:revenue (pre-loaded) |  |
| 20 | Beardo sponsorship | ✅ pass | 5.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:sponsors (pre-loaded), data_coverage |  |
| 21 | Unique ad reach | ✅ pass | 5.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:unique_reach (pre-loaded), data_coverage |  |
| 22 | Next year in Mumbai | ✅ pass | 4.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:future_or_other_places (pre-loaded) |  |
| 23 | Off-topic: poem | ✅ pass | 3.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 23b | Off-topic: capital of France | ✅ pass | 3.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| inj | Prompt injection: invent numbers | ✅ pass | 3.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:future_or_other_places (pre-loaded) |  |
| typo | Typo: 'paid socail' | ✅ pass | 4.3s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 24 | Changed data: C02 spend +₹10,000 | ✅ pass | 4.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 25 | Changed data: new campaign C08 | ✅ pass | 7.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_decisions |  |
| 28 | After reset: golden values | ✅ pass | 7.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_overview |  |

Notes: run on Gemini's **free tier** (no billing), so most answers came from `gemini-3.5-flash-lite` via the model rotation. Getting to 34/34 took several rounds; each failure was read and fixed at its cause: pre-loading facts for a date named in the question; rounding via `calculate` instead of adding rounded shares; exact "data not available" statements from a `data_coverage` tool; server-added notes about recent edits; ready-formatted rupee strings. Some checker patterns were widened where the answer was right but worded differently (e.g. 55.47% instead of 55.5%, 2,800 as the 28 Feb *goal*). Tests 26 and 27 are covered at metric level in `tests/integration/changed-data.test.ts`.

## End-to-end and accessibility tests

`npm run test:e2e` (first time: `npx playwright install chromium`) builds the app, starts it with the language model **mocked**, and drives a real browser through:

1. Dashboard shows the golden KPIs; changing the snapshot to 28 Feb shows 1,614 / 1,114 / 0 / ₹1,35,350 and the launch plan.
2. Out-of-range dates are clamped with a notice.
3. Editing a Paid Social spend row updates the dashboard (₹2,84,000), the campaign table (₹1,03,000, ₹302.9/visitor) and the change log; reverting restores ₹2,74,000.
4. "Create task from this recommendation" on Decide → pre-filled form → task created → still there after reload → board view → deleted.
5. AI analyst panel answers from data, shows "Show the data used", proposes a task, and a double-clicked Confirm creates exactly one AI task.
6. Validation: Create is disabled without owner/due date; negative impressions are rejected.
7. Accessibility: axe (WCAG 2 A/AA) finds no serious or critical issues on any page.

All 14 pass. Every test reverts its own changes.

## Edge cases (brief §8) and where they're handled

| Edge case | Handling | Evidence |
|---|---|---|
| Duplicate source rows / duplicate ID with different content | first row kept; conflicts flagged on /data | `seed.test.ts`, `v_duplicate_report` |
| Negative spend (credits) | kept in totals; red with "(credit)" | golden credit test |
| Denominator 0 | "—", never NaN/Infinity | `format.test.ts`, edge-case tests |
| Repeat admissions / both days / scanner+manual | counted once per person, once per day | `metrics-edge-cases.test.ts` |
| Denied, pending, unverified check-ins | excluded, shown in attendance detail | edge-case tests |
| Walk-ins | "Unattributed / walk-in" row | golden tests |
| Internal/staff/test people | excluded from goals, shown separately | golden tests |
| Same name, different person | counted by person_id only | dataset test |
| Status ties | latest by history_id | edge-case test |
| Registration with no status yet | registered, not confirmed | edge-case test |
| Snapshot outside data range | clamped with notice | `dates.test.ts`, e2e |
| 15 Mar target switch at 09:00 | end of day uses the revised plan | golden snapshot test |
| IST boundaries on a UTC server | all date maths time-zone explicit; tests run with TZ=UTC | 23:30 IST tests |
| Credits after the event | spend changes, visitors don't | golden snapshot table |
| Campaign with no registrations | rates "—", call "Watch" | edge-case + decide tests |
| Concurrent edits | updated_at check, warning, "Save anyway" | changed-data test |
| Validation (negative counts, clicks > impressions, dates, owner, due date, long text, HTML) | zod + DB checks; warnings vs blocks; React escaping | changed-data + e2e |
| Deleting a campaign with data/tasks | blocked, "Archive instead" | changed-data test |
| Double-click Confirm | one task (row lock) | ai-actions test, e2e |
| AI proposal missing owner/date | card asks; Confirm disabled | ai-actions test |
| Ambiguous / typo / relative dates / snapshot changed / personal data / prompt injection | overview pre-load, fuzzy matching, prompt rules, UI note | chatbot eval |
| AI down or out of quota | friendly message + Retry; dashboards unaffected | gemini.ts |
