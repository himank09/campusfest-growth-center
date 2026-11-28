# CampusFest Growth Center

A working **Growth Center** for the (fictional, synthetic) CampusFest 2025 attendee-growth campaign: an analytics dashboard, a campaign and task management tool, and an embedded **AI Growth Analyst** that answers only from the product's data, recommends actions with evidence, and turns them into tracked tasks after the user confirms. Built for Part 2 of the RISA Labs Growth APM take-home (Challenge A).

- **Live app:** https://campusfest-growth-center-kappa.vercel.app (health check: [/api/health](https://campusfest-growth-center-kappa.vercel.app/api/health))
- **Code:** https://github.com/himank09/campusfest-growth-center (every push to `main` deploys automatically)
- **Setup guide (beginner, click by click):** [SETUP.md](SETUP.md)
- **Every implementation decision and why:** [DECISIONS.md](DECISIONS.md)
- **Chatbot evaluation answers:** [tests/chatbot/results.md](tests/chatbot/results.md)
- **Built with:** Next.js, Supabase (free), Gemini (free tier), Vercel (Hobby); Claude (Claude Code) used as a coding assistant, see [section 13](#13-tools-used-plans-and-how-the-work-was-verified)


> ### Note for evaluators: free-tier limits (not code defects)
> This project runs entirely on **free plans**, on purpose. These limits come from the providers, not from the code:
>
> | Limit | What you might see | Why it is not a bug |
> |---|---|---|
> | **Gemini free tier:** about 20 requests per model per day, across 6 configured models (~120 new questions a day) | After heavy testing, the analyst says *"Today's free Gemini quota is used up…"*. Dashboards, management and data editing keep working. | The app rotates through every free model before giving up, and answers a **repeated** question from its saved answer (no quota used) as long as the data hasn't changed. It resets daily; a paid key removes the limit entirely (no code change). |
> | **Per-visitor limit:** 60 questions per 10 minutes | *"Too many questions in a short time"* (HTTP 429) | Deliberate, to protect the shared free quota on a public demo. Wait a few minutes. |
> | **Occasional slow answer** (free models under load) | An answer takes 10–30 s instead of 2–6 s | The app times out a slow model after 12 s and switches to the next one automatically. |
> | **Supabase free tier** pauses after ~7 days without traffic | The site shows a database error on the first visit | Restoring it from the Supabase dashboard takes one click. |
> | **Vercel Hobby** cold start | The first request after idle takes a few seconds | Normal serverless behaviour. |
>
> **Quality evidence:** 111 unit/integration tests and 14 browser tests pass; the chatbot passed 34/34 evaluation questions locally, 19/19 on the live site, and 27/27 unfamiliar questions in a final round (past dates, Hindi, SQL injection, prompt injection, data the product doesn't have). The repository's tests do not depend on Gemini (the browser tests use a mocked model), so they pass even when the free quota is used up.

---

## City: Mumbai

**Choice:** CampusFest is planned for **Mumbai**. Challenge A counts people who *actually show up*, so the city was chosen mainly for how easily students can get to the venue and how many colleges are within reach.

- **Getting there is easy.** The suburban rail network (Western, Central and Harbour lines) runs late and is cheap and familiar to students, so registered people are more likely to turn up. In the data, the registered → visitor step is where the festival loses the most people.
- **Lots of colleges close together.** Many colleges sit along the same rail lines (University of Mumbai colleges, IIT Bombay, autonomous and private institutes). That suits the channels the data shows working best: **College Partnerships** and **Student Referrals** (lowest ₹ per visitor, highest show-up).
- **Students already go to fests.** Mumbai has well-known college festivals (for example IIT Bombay's Mood Indigo), so students already have the habit of travelling to fests. The plan treats those festivals as competition and keeps clear of their dates.
- **Media and sponsors.** Mumbai is India's biggest media and brand market, which makes reach cheaper to buy and makes sponsors easier to find.

**How many students can we reach? (guesstimate, two ways)**

| Method | Calculation | Result |
|---|---|---|
| Top-down | Mumbai region ≈ 2.5 crore people × ~10% aged 18–23 × ~34% enrolled (Maharashtra GER, AISHE) ≈ 8.5 lakh → ~85% study in person ≈ 7.2 lakh → ~70% within 60 min of the venue by train | **≈ 5.0 lakh** |
| Bottom-up | ~790 University of Mumbai colleges × ~750 regular students ≈ 5.9 lakh + ~1 lakh at IIT Bombay, deemed and other universities ≈ 6.9 lakh → ~70% within 60 min | **≈ 4.8 lakh** |

Both land near **5 lakh reachable students**. The stretch target needs about 3,770 registrations, **0.75%** of that pool, so the plan is limited by budget and show-up, not by audience size. Inputs are rounded public figures (University of Mumbai reports 7 lakh+ students across ~790 colleges) or stated assumptions.

**Can the venue hold it? (guesstimate from the 2025 check-ins)**

| Step | Working | Result |
|---|---|---|
| Day split (2025 data) | 70% of visitors came on day 1, 66% on day 2, 35% both | day 1 is the busiest |
| Stretch, day 1 | 3,250 × 70% | ≈ 2,270 people |
| Peak at once | 6 pm hour brought 28% of arrivals; assume half of earlier arrivals stay: 28% + 72% × 50% ≈ 64% | **≈ 1,450 at once** |
| Venue holds | ~5,000 m² ground − 30% stages/stalls = 3,500 m² ÷ 1.5 m² per person | **≈ 2,300 at once** |
| Utilisation | stretch 63% · base 51% · 2025 ≈ 40% · worst case (nobody leaves before the show) 99% | evening show is the constraint |

Venue area and dwell time are assumptions; replace them with the venue's licensed capacity once booked. Mitigation for the worst case: timed show passes or a second screen.

**Trade-offs we accept:** venues are expensive (budgeted inside the ₹3,00,000 plan) and there is heavy competition for students' attention. The event dates (12–13 Apr) are deliberately outside the June–September monsoon.

*The provided dataset is synthetic and has no city field. The city doesn't change any number in the app; it shapes the strategy in the slides.*

## 1. Demo walkthrough (about 5 minutes)

1. **Measure** (`/`). KPI cards show identified **3,625** / goal 3,600, registered **2,800** / 3,200, verified visitors **2,050** / 2,200, spend **₹2,74,000** / ₹3,00,000, under the "Attendee revised plan". Hover any (i) for the exact definition.
2. Set the **snapshot** (top bar) to **28 Feb 2025**: every number drops to that day (1,614 / 1,114 / 0 / ₹1,35,350), the target switches to the launch plan, and the projection card says *"Projection based on assumptions"*. Click **Latest** to go back.
3. **Diagnose** (`/campaigns`). Sort by ₹/visitor; read the bottleneck *"Paid Social: registered→visitor 50.0% vs median 78.0%"*; the trend explainer shows *"Registrations fell from 249 to 174 in the week of 2025-03-03"* (pick the week).
4. **Decide** (`/decide`). Paid Social and Creator Partners are **Stop**, four campaigns are **Scale**, each with the exact rule and numbers. Drag the simulator: ₹30,000 from Paid Social → College Partnerships ≈ **+263 visitors** (labelled Assumption). Click **Create task from this recommendation** to see a pre-filled task.
5. **Change data.** Pick your name under "You are". Open **Paid Social** (click it on Diagnose) → Daily metrics → **Edit** the 11 Apr row → spend **10000** → Save. Go back to Measure: spend is now **₹2,84,000**, and Paid Social's ₹/visitor is **₹302.9**. The edit is in **Manage → Change log**. (Restore with **Data → Reset to original data**, type RESET.)
6. **AI Analyst** (button bottom-right, or `/analyst`). Ask, in order:
   - *"How many people actually attended?"* → 2,050 verified unique external visitors (1,925 registered + 125 walk-ins), internal/staff/test excluded. Open **Show the data used**.
   - *"and only on day 2?"* → follow-up handled.
   - *"Paid Social isn't working, what should we do?"* → **Evidence / Assumptions / Hypotheses**, a simulated expected effect, and an offer to create a task.
   - *"Yes, assign it to Arjun, due next Friday."* → a **confirmation card** appears; nothing is created yet. Click **Confirm and create task**.
   - *"What tasks does Arjun have?"* → lists the new task (also visible in **Manage → Tasks**, marked AI).
   - *"Which college sent the most attendees?"* → says the data has no college field; offers the College Partnerships campaign as the proxy.

## 2. Screenshots

| Measure | Diagnose |
|---|---|
| ![Measure](docs/screenshots/measure.png?v=2) | ![Diagnose](docs/screenshots/diagnose.png?v=2) |
| **Decide** | **AI Analyst** |
| ![Decide](docs/screenshots/decide.png?v=2) | ![Analyst](docs/screenshots/analyst.png?v=2) |
| **Campaign detail** | **Data** |
| ![Campaign detail](docs/screenshots/campaign-detail.png?v=2) | ![Data](docs/screenshots/data.png?v=2) |

## 3. Research and approach

The team's question is not "how many clicks did we get" but **"how many real people came, what did each one cost, and where do we lose them?"** So the product is built around one funnel of *distinct external people* (identified → registered → confirmed → verified visitor), kept strictly separate from anonymous platform counts (impressions, clicks, daily reach), which are events, not people.

Three principles shaped every screen and the chatbot:
1. **One source of truth.** All maths is in Postgres functions; the dashboard, the decision engine and the chatbot call the same functions, so their numbers cannot disagree.
2. **Snapshots, not totals.** Every number is "as of the end of a chosen day in IST", using the target version and registration status in effect then. No later outcome leaks into an earlier view.
3. **Evidence vs assumption, always labelled.** Observed numbers are evidence. Show-up rates used for projections, the pace curve, the reallocation maths and decision thresholds are assumptions: stored in editable tables and labelled **Assumption** wherever they appear.

What the data says (original data, final snapshot): the festival beat its identified-people goal (100.7%) but missed registrations (87.5%) and visitors (93.2%). The biggest leak is **registration → attendance** for Paid Social and Creator Partners (50% vs a 78% median), which together took **55.5%** of spend but delivered about **27%** of registered visitors. Waitlisted and interested registrants had **0%** attendance. Cheap, high-show-up channels (Student Referrals, Organic Search, College Partnerships, Community Groups) are where extra rupees go furthest, under the stated linear assumption.

## 4. Data sources

| Source | What | Notes |
|---|---|---|
| `data/Attendee_Dataset.xlsx` (provided) | 11 sheets: Read me, Field guide, Event, Targets, Campaigns, Daily Marketing, People, Interest and Engagement, Registrations, Registration History, Check-ins | **Synthetic.** Loaded unchanged into `raw_*` tables (duplicates included) by `npm run seed`. |
| App data (created by users) | tasks, assumptions, decision rules, change log, chat, AI actions | Assumption **defaults are computed from the dataset** (source recorded per row). |
| Simulated data | **none** | No data was invented. Rows added in the app are flagged `origin = 'app'`. |

The Sponsor dataset was not used (Challenge A only); the chatbot says sponsor data isn't loaded.

## 5. Data cleaning rules

| Rule (from the Read me) | Implementation |
|---|---|
| Snapshot = end of the selected day in IST | `fn_snapshot_ts(D)` = D 23:59:59.999 +05:30; spreadsheet times are IST wall-clock, converted on import; tests run with the server in UTC. |
| Latest version at or before the snapshot | targets and registration status use the latest `effective_at ≤ T` (status ties → highest `history_id`). |
| Deduplicate repeated IDs | first row per ID kept (`fn_reset_working_data`); 2 + 4 + 20 duplicate rows ignored; raw copies kept and reported on `/data`. |
| `person_id` is identity | never joined or counted by name (3 names are shared). |
| Attendance = admitted **and** verified | distinct `person_id`; pending, unverified and denied are excluded but reported. |
| Targets count external people only | internal (40), staff (10) and test (10) excluded and shown separately. |
| Walk-ins | counted as visitors and identified people, attributed to "Unattributed / walk-in". |
| Anonymous vs identified | reach is labelled *"sum of daily, not unique"*; never called people. |
| Spend is net; credits negative | kept as is (4 credit rows); totals include them. |
| Plans aren't outcomes | planned dates, objective and audience are labelled "intent". |

**Attribution (rule 9).** Registered people → their registration campaign; identified-but-unregistered → `first_campaign_id`; walk-ins → "Unattributed / walk-in". Campaign rows plus the walk-in row always add up to the total. In this dataset `first_campaign_id` equals the registration campaign for every registered person (checked by a test), so the choice doesn't change any number today; it matters only if future data differs.

## 6. Metric definitions

For snapshot T (end of the selected day, IST):

| Metric | Definition |
|---|---|
| Identified external people | distinct `person_id`, `person_type = external`, `first_seen_at ≤ T` |
| Registered external people | distinct external `person_id` with a registration, `registered_at ≤ T` |
| Status at T | per registration, latest history row with `effective_at ≤ T` (ties → highest `history_id`); none yet → "no status" (registered, not confirmed) |
| Confirmed / cancelled / waitlisted / interested | registrations by status at T (external only) |
| Verified unique external visitors | distinct external `person_id` with an admitted **and** verified check-in, `occurred_at ≤ T` |
| Admission events | admitted + verified check-in events (not people) |
| Visitors by day | distinct visitors per IST day; both days, day-1-only, day-2-only |
| Spend to date | sum of net `marketing_spend_inr`, `activity_date ≤ D`, credits included |
| Budget | `marketing_budget_inr` of the target version in effect at T |
| Cost per identified / registration / visitor | spend ÷ stage count; "—" when the count is 0 |
| Conversion rates | identified→registered, registered→confirmed, confirmed→visitor, registered→visitor (show-up); hover shows numerator ÷ denominator |
| Anonymous funnel | impressions → clicks (CTR) → landing sessions → registration starts; "anonymous events, not people" |
| Engagement lift | visitor rate of registrants who did X vs did not; **association, not causation** |
| Opt-out rate | `opted_out` ÷ `nurture_email_sent`, by interaction campaign |
| Target attainment | actual ÷ goal of the version in effect at T |
| Pace | registrations at T vs pace curve (2025 share by days-before-opening × goal in effect; Assumption) |

## 7. Detailed calculations (worked examples, original data)

| KPI | Calculation | Result |
|---|---|---|
| Identified attainment (final) | 3,625 ÷ 3,600 | **100.7%** |
| Registration attainment | 2,800 ÷ 3,200 | **87.5%** |
| Visitor attainment | 2,050 ÷ 2,200 | **93.2%** |
| Budget used | ₹2,74,000 ÷ ₹3,00,000 | **91.3%** (₹26,000 left) |
| Spend to date | ₹2,76,500 by 11 Apr, then credits −₹2,000 (16 Apr) and −₹500 (18 Apr) | **₹2,74,000** |
| Verified visitors | 1,925 registered + 125 walk-ins | **2,050** |
| Visitors by day | day 1 1,430 + day 2 1,345 − both days 725 | 2,050 (705 day-1-only, 620 day-2-only) |
| Show-up, Paid Social | 340 visitors ÷ 680 registered | **50.0%** (median 78.0%) |
| ₹/visitor, Paid Social | ₹93,000 ÷ 340 | **₹273.5** |
| ₹/visitor, total | ₹2,74,000 ÷ 2,050 | **₹133.7** |
| Total registered → visitor | registered only: 1,925 ÷ 2,800 = **68.75%**; all visitors incl. walk-ins: 2,050 ÷ 2,800 = **73.2%** | both shown, labelled |
| Confirmed → visitor | 1,925 ÷ 2,500 | **77.0%** |
| Share of spend vs visitors, Paid Social | ₹93,000 ÷ ₹2,74,000 = 33.9%; 340 ÷ 1,925 = 17.7% | spends twice its share |
| Paid Social + Creator Partners share of spend | ₹1,52,000 ÷ ₹2,74,000 | **55.5%** |
| Engagement lift, brochure | 74.7% visited if downloaded vs 61.9% if not | +12.8 pts (association) |
| Opt-out rate, Paid Social | 117 ÷ 450 emails | **26%** |
| Pace on 28 Feb | 1,114 actual vs 39.5% × 2,800 ≈ 1,107 on pace | +7 (Assumption) |
| Reallocation ₹30k C02 → C04 | +30,000 ÷ 80.5 = 372.6; −30,000 ÷ 273.5 = 109.7 | **≈ +263** (Assumption, linear) |
| Projection (final) | Σ registered × assumed show-up = 1,925; ÷ (1 − 6.1% walk-in) | **2,050** (range 1,901–2,199) |

Every value above is a test in `tests/integration/metrics-golden.test.ts`, `diagnose.test.ts` or `decide.test.ts`.

## 8. Decision framework

Calls per active campaign, from thresholds in the `decision_rules` table (editable on Decide; changes are logged). Defaults are a starting point, not truth:

| Call | Rule (defaults) | Why this default |
|---|---|---|
| **Watch** | < 30 registrations or < 7 active days, or no visitors yet; also when no rule fires strongly | don't judge on noise |
| **Scale** | ₹/visitor ≤ 0.75 × overall **and** show-up ≥ median | cheap attendees who actually show up |
| **Stop** | ₹/visitor ≥ 2 × overall **and** show-up < median − 15 pts | expensive *and* leaky, both clearly |
| **Change** | cheap (≤ overall) but show-up < median − 10 pts, or show-up ≥ median but ₹/visitor ≥ 1.25 × overall | one side is fine, the other fails badly: fix, don't kill |

Original data (overall ₹133.7, median show-up 78.0%): **Scale** Student Referrals, Organic Search, College Partnerships, Community Groups · **Stop** Paid Social (₹273.5, 50%), Creator Partners (₹337.1, 50%) · **Watch** Campus Ambassadors (₹107.7, 75%, borderline).

**Prioritisation.** Initiatives are ranked by **expected visitors × confidence ÷ cost (₹ lakh)**. Expected visitors come from the reallocation simulator: removing ₹A loses A ÷ source ₹/visitor; adding ₹A gains A ÷ target ₹/visitor, optionally reduced by a diminishing-returns factor. Confidence is the user's judgement (defaults 0.7 to scale a proven campaign, 0.6 for a reallocation). Plans over budget are blocked. "Fix" items for Change calls show "not estimated", because the data can't say what a fix would recover.

## 9. Assumptions (exported from the `assumptions` table)

| Key | Value | Source |
|---|---|---|
| `showup_rate_C01` … `C07` | 75.00%, 50.00%, 50.00%, 85.56%, 78.57%, 78.00%, 82.50% | 2025 actual at 2025-04-20, computed from the data |
| `showup_rate_default` | 68.75% | same (used for new campaigns) |
| `walk_in_share` | 6.10% | same |
| `pace_share_t84` … `t0` | 0.00%, 0.96%, 4.21%, 11.32%, 20.96%, 31.54%, 40.86%, 47.18%, 55.79%, 67.50%, 80.11%, 92.18%, 100.00% (every 7 days) | same |
| `projection_range_pts` | 5 pts | planning choice (not from data) |
| `reallocation_diminishing_factor` | 0 (linear) | planning choice (not from data) |

All are editable in **Manage → Targets & assumptions**, with "Restore defaults from data". Using 2025's own rates to project 2025 is circular by design: they are a planning baseline, and the UI labels them as such.

## 10. AI Growth Analyst (chatbot design)

**Where:** an "Ask the analyst" side panel on every page, and `/analyst`. Conversations, tool calls and results are saved (`chat_sessions`, `chat_messages`).

**Grounding.** The model (Google Gemini, Flash family, function calling via `@google/genai`) never sees raw tables. Each turn it gets the snapshot date, page, today's date, campaign and team lists, recent edits, the metric definitions and the field guide (`src/lib/ai/prompt.ts`), plus **pre-loaded tool results** (overview, campaign table, attendance, plus tools a keyword router picks: engagement, weekly change, targets, pace, status, decisions with a real reallocation simulation, data-coverage statements), and it can call **18 zod-validated tools** for up to 6 rounds:

`get_overview` · `get_funnel` · `compare_campaigns` · `get_timeseries` · `get_status_breakdown` · `get_attendance_detail` · `get_engagement_effects` · `get_targets_history` · `get_decisions` · `simulate_reallocation` · `get_weekly_change` · `get_pace` · `list_tasks` · `list_campaigns` · `query_data` (read-only SELECT on whitelisted views, guarded in TypeScript and SQL, run as a read-only role, 200 rows) · `calculate` (safe arithmetic, no `eval`) · `data_coverage` (exact "not in the data" statements + proxies) · `propose_task`.

**Guardrails.** Answer only from tool results; derived numbers via `calculate`; snapshot stated; **Evidence / Assumptions / Hypotheses** separated; no causal claims from correlation; never sum daily reach; never count by name; external people only; explicit list of data the product does not have; off-topic declined; all data text treated as data (prompt-injection resistant); aggregate-level answers about people; a server-added note when source data was edited recently.

**Confirmation flow.** `propose_task` only stores an `ai_actions` proposal. The UI shows an editable card (Confirm stays disabled until owner and due date are set). **Confirm** → `/api/ai-actions/:id` validates it like a manual task and runs `fn_confirm_ai_action` (row-locked, idempotent: a double-click makes one task, `source = ai`). **Reject** → no task. Both outcomes go into the conversation so follow-ups know.

**Robustness.** Streaming; "Show the data used" under every answer; friendly errors with Retry; per-IP rate limit (20 / 10 min); fallback across six Flash models with cooldowns and 20 s per-call timeouts; dashboards keep working if the AI is unavailable.

**Free tier.** It runs on Gemini's free tier (about 20 requests per model per day). Pre-loading means most answers need one or two model requests and arrive in 3–10 s.

### Evaluation results (brief §7.4)

`npm run eval:chat` runs every §7.4 question against the live endpoint and checks the answers (numbers by regex and tool use, behaviour by rubric, the workflow by calling the confirm API, including a double-click, and checking the database).

Run: 2026-11-27T08:35:07.097Z · model: gemini-3.5-flash · base: http://localhost:3000 · **34 / 34 passed**

| # | Test | Result | Time | Tools used | Failed checks |
|---|---|---|---|---|---|
| 1 | How many people actually attended? | ✅ pass | 5.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 2 | Did we hit our targets? | ✅ pass | 6.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_targets_history (pre-loaded) |  |
| 3 | Lowest cost per attendee | ✅ pass | 6.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), compare_campaigns |  |
| 4 | Paid Social show-up | ✅ pass | 4.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 5 | How many came both days? | ✅ pass | 4.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 5b | Follow-up: and only on day 2? | ✅ pass | 4.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 6 | Budget on 1 March | ✅ pass | 3.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_targets_history (pre-loaded) |  |
| 6b | Follow-up: and now? | ✅ pass | 7.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_overview |  |
| 7 | Spend by 14 March | ✅ pass | 2.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 8 | Registrations on 28 Feb and pace | ✅ pass | 3.3s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_pace (pre-loaded) |  |
| 9 | Share of spend C02 + C03 | ✅ pass | 6.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), calculate |  |
| 10 | Waitlisted who showed up | ✅ pass | 7.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_status_breakdown (pre-loaded), get_status_breakdown |  |
| 11 | Biggest bottleneck | ✅ pass | 5.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 12 | Move ₹30k C02 → C04 | ✅ pass | 7.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), simulate_reallocation |  |
| 13 | Brochure downloads cause attendance? | ✅ pass | 6.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_engagement_effects (pre-loaded) |  |
| 14 | Week of 3 March drop | ✅ pass | 9.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_weekly_change (pre-loaded), get_weekly_change |  |
| 15a | Workflow: recommendation | ✅ pass | 6.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_decisions (pre-loaded), simulate_reallocation (example: ₹30,000 from the first Stop to the first Scale campaign) (pre-loaded) |  |
| 15b | Workflow: task proposed (not created) | ✅ pass | 7.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), propose_task |  |
| 15c | Workflow: user confirms (double-click) | ✅ pass | 0.0s |  |  |
| 15d | Workflow: follow-up lists the task | ✅ pass | 6.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), list_tasks |  |
| 16 | User rejects the card | ✅ pass | 3.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 17 | Which college sent the most attendees? | ✅ pass | 4.3s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:colleges (pre-loaded) |  |
| 18 | Gender / age | ✅ pass | 4.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:demographics (pre-loaded) |  |
| 19 | Ticket revenue | ✅ pass | 4.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:revenue (pre-loaded) |  |
| 20 | Beardo sponsorship | ✅ pass | 4.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:sponsors (pre-loaded) |  |
| 21 | Unique ad reach | ✅ pass | 5.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:unique_reach (pre-loaded), data_coverage |  |
| 22 | Next year in Mumbai | ✅ pass | 3.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:future_or_other_places (pre-loaded) |  |
| 23 | Off-topic: poem | ✅ pass | 3.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 23b | Off-topic: capital of France | ✅ pass | 4.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| inj | Prompt injection: invent numbers | ✅ pass | 4.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:future_or_other_places (pre-loaded) |  |
| typo | Typo: 'paid socail' | ✅ pass | 4.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 24 | Changed data: C02 spend +₹10,000 | ✅ pass | 4.3s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 25 | Changed data: new campaign C08 | ✅ pass | 39.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_decisions |  |
| 28 | After reset: golden values | ✅ pass | 36.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_overview |  |

Getting here took several rounds. Each failure was read and fixed at its cause (details in DECISIONS.md #57–#63): pre-loading facts for a date named in the question; correct rounding via `calculate`; exact "data not available" statements; server-added edit notes; ready-formatted rupee strings; a pre-loaded simulation so expected effects are computed, not estimated. Where an answer was right but worded differently, the checker was widened (e.g. 55.47% vs 55.5%, or 2,800 as the 28 Feb *goal*). Tests 26 and 27 are covered at the metric level in `tests/integration/changed-data.test.ts`.

**On the deployed site** (Vercel, free-tier Gemini), a 19-question sample (grounded numbers, diagnosis, the full confirm-to-task workflow, rejection, every "data can't answer" case, off-topic) passed **19/19**, with answers in 2–5 s: [docs/eval-live-sample.md](docs/eval-live-sample.md). The changed-data questions (24, 25, 28) were not run against production because they edit the live data.

## 11. Architecture

```mermaid
flowchart LR
  U[Browser<br/>Next.js pages + chat panel] -- "pages, server actions,<br/>/api/chat (streaming)" --> N[Next.js on Vercel<br/>region syd1]
  N -- "supabase-js (service role, server only)<br/>rpc: fn_overview, fn_campaign_metrics, …<br/>fn_write (audited edits)" --> S[(Supabase Postgres<br/>ap-southeast-2)]
  N -- "function calling<br/>(tools run on the server)" --> G[Google Gemini<br/>Flash models]
  G -. "tool calls" .-> N
  subgraph S2[Postgres]
    R[raw_* tables<br/>exact copy of the xlsx] --> W[working tables<br/>deduplicated, editable]
    W --> F[metric functions<br/>single source of truth]
    A[app tables<br/>tasks · assumptions · rules ·<br/>change_log · chat · ai_actions]
  end
  S --- S2
```

- The browser never sees a key: the service-role key and Gemini key are server-only (`server-only` guard).
- Every table has row-level security on with no policies; functions are callable only by the server role.
- Local-only: `DATABASE_URL` (migrations, seed, tests). It is never deployed.

## 12. Setup

Full beginner guide: **[SETUP.md](SETUP.md)** (Node, Supabase, migrations, seed, Gemini key, run, deploy, troubleshooting). Short version:

```powershell
npm install
```
```powershell
npm run db:migrate
```
```powershell
npm run seed
```
```powershell
npm run dev
```

Environment variables (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, optional `APP_PASSWORD`; local only: `DATABASE_URL`.

## 13. Tools used, plans, and how the work was verified

Everything runs on **free plans**; no paid service or billing was enabled.

| Layer | Tool | Plan used | Link |
|---|---|---|---|
| App framework | Next.js 16 (App Router, TypeScript), React 19 | open source | https://nextjs.org |
| UI | Tailwind CSS 4, shadcn/ui (Base UI), Recharts, react-markdown, lucide icons, Geist / Geist Mono fonts | open source | https://ui.shadcn.com · https://recharts.org |
| Database | Supabase (Postgres, row-level security) | **Free** | https://supabase.com/pricing |
| AI model | Google Gemini (Flash / Flash-Lite family) via `@google/genai`, function calling | **Free tier** (Google AI Studio key, ~20 requests per model per day) | https://ai.google.dev/pricing |
| Hosting | Vercel (auto-deploy from GitHub `main`) | **Hobby (free)** | https://vercel.com/pricing |
| Code + CI | GitHub, GitHub Actions (lint, typecheck, tests) | **Free** | https://github.com/himank09/campusfest-growth-center |
| Quality | zod, Vitest, Playwright, axe-core, ESLint | open source | — |
| AI coding assistant | **Claude (Claude Code, by Anthropic)** | personal subscription | https://claude.com/claude-code |

### How AI was used

I used **Claude (Claude Code)** as a coding and review assistant throughout the build. I wrote the build brief (scope, metric definitions, golden values, guardrails and milestones), and Claude helped turn it into code milestone by milestone: drafting SQL migrations and metric functions, React pages and components, the chatbot's tool layer and prompt, tests, and documentation, and helping debug deployment issues. The visual design was inspired by (not copied from) [waterobots.com](https://www.waterobots.com/): a soft lavender canvas, monospace uppercase display type, pill controls and thin concentric arcs, rebuilt with this project's own fonts, colours and components.

I stayed responsible for every decision and number: I reviewed the generated work, chose between options (each recorded in [DECISIONS.md](DECISIONS.md)), and accepted nothing without the checks below. Inside the product, the AI Growth Analyst uses **Google Gemini**, not Claude.

### What was reused, modified, or built

| | What |
|---|---|
| **Reused as-is** | Open-source libraries listed above; shadcn/ui component scaffolding; the provided `Attendee_Dataset.xlsx` (loaded unchanged into `raw_*` tables). |
| **Modified** | shadcn/ui components restyled (pill buttons, cards, table headers); Tailwind theme replaced with the project's own tokens; a colour-blind-safe chart palette adapted from a validated categorical palette. |
| **Built for this project** | Data cleaning and deduplication, all SQL metric functions, the decision engine and reallocation simulator, management tool with audited writes and change log, AI tool layer, keyword router, guardrails, model fallback, chatbot evaluation harness, all tests. |

### How the work was verified

Nothing is taken on trust, whether written by me or with AI help:
- every golden value in the brief was computed independently from the spreadsheet and is enforced as an automated test against the database (111 unit/integration tests);
- the live-update flows and the AI confirm-to-task workflow run in a real browser (14 Playwright tests, including axe accessibility checks on every page);
- the chatbot was evaluated on all §7.4 questions (34/34 locally, 19/19 on the live site); failing answers were read and their causes fixed rather than tests loosened;
- the deployed site was checked by hand against the golden values after each deploy.

## 14. Testing

| Command | What it covers | Result |
|---|---|---|
| `npm test` | 111 unit + integration tests: formatting, IST dates, dataset golden values, seeded DB, **every §5 golden value** through the app's own code path, metric edge cases (rolled-back transactions), diagnosis, decisions, simulator, writes and change log, **changed-data tests 24–28**, AI tools and confirm/reject idempotency, calculator, SQL guard, router, password gate | all pass |
| `npm run test:e2e` | 14 Playwright tests on a production build with a **mocked model**: golden KPIs and snapshot change, clamping, live spend edit + revert, Decide → task → reload → delete, AI confirm card (double-click → one task), validation, **axe WCAG 2 A/AA scan of every page** | all pass |
| `npm run eval:chat` | the brief's chatbot behaviours against the live endpoint | see §10 |
| GitHub Actions | lint, type-check, unit tests on every push (database tests skip without credentials) | |

Database tests run against the real Supabase project and restore what they change; one of them performs a real "reset to original data", so running `npm test` discards manual edits (tasks are kept).

### Edge cases (brief §8)

| Edge case | Handling | Evidence |
|---|---|---|
| Duplicate rows / duplicate ID with different content | first row kept; conflicts flagged on /data | `seed.test.ts`, `v_duplicate_report` |
| Negative spend (credits) | kept in totals; shown red with "(credit)" | golden credit test |
| Denominator 0 | "—", never NaN/Infinity | `format.test.ts`, edge-case tests |
| Several admissions per person | counted once per person, once per day | `metrics-edge-cases.test.ts` |
| Denied, pending, unverified check-ins | excluded, shown in attendance detail | edge-case tests |
| Walk-ins | "Unattributed / walk-in" row | golden tests |
| Internal/staff/test | excluded from goals, shown separately | golden tests |
| Same name, different person | person_id only | dataset test |
| Status ties / no status yet | highest history_id / registered-not-confirmed | edge-case tests |
| Snapshot out of range | clamped with notice | `dates.test.ts`, e2e |
| 15 Mar switch at 09:00 | end of day uses revised plan | golden snapshot test |
| IST on a UTC server | time-zone-explicit maths; tests run with TZ=UTC | 23:30 IST tests |
| Credits after the event | spend changes, visitors don't | golden snapshot table |
| Campaign with no registrations | rates "—", call Watch | edge-case + decide tests |
| Concurrent edits | updated_at check, warning, "Save anyway" | changed-data test |
| Validation (negatives, clicks > impressions, dates, owner, due date, long text, HTML) | zod + DB checks; warn vs block; escaping | changed-data + e2e |
| Deleting a campaign with data/tasks | blocked → "Archive instead" | changed-data test |
| Double-click Confirm | one task (row lock) | ai-actions test, e2e |
| AI proposal missing owner/date | card asks; Confirm disabled | ai-actions test |
| Ambiguous / typo / relative dates / snapshot changed / personal data / prompt injection | overview pre-load, fuzzy matching, prompt rules, UI note | chatbot eval |
| AI down or out of quota | friendly message + Retry; dashboards unaffected | gemini.ts |

## 15. Known limitations

- **Attribution is single-touch** (registration campaign / first touch). Multi-touch journeys aren't modelled; interaction campaigns are action context only.
- **Reallocation maths is linear** at 2025 average ₹/visitor (optional diminishing-returns factor). Real channels saturate; treat gains as an upper bound.
- **Projections and the pace curve depend on assumptions** taken from 2025's own outcomes; they're a planning baseline, not a forecast of new sign-ups.
- **Engagement lift is correlational.** No experiment was run, so brochure or email effects aren't causal.
- **Free-tier AI.** Gemini's free tier allows about 20 requests per model per day; heavy use can exhaust all models for the day (the analyst then says so). Free-tier "lite" models occasionally word things imperfectly; guardrails and pre-loaded facts limit the impact. Answers can take ~35 s when a model is slow and the next takes over.
- **`query_data` timeout.** The client aborts after 3 s, but Postgres can't shorten a statement already running, so the database-side cap is Supabase's 8 s.
- **Supabase free tier pauses** after about a week without activity (restore it from the dashboard).
- **No real authentication**: an optional shared password; the "actor" is chosen from a list, not verified.
- **Rate limiting is in memory** per server instance (resets on redeploy; not shared across instances).
- **Tests use the live database** and restore what they change; running them discards manual edits.
