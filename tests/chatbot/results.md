# Chatbot evaluation results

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

## Answers
### 1. How many people actually attended?

> As of the snapshot date (end of 2025-04-20 IST), **2,050 unique external visitors** actually attended CampusFest (admitted and verified check-ins, counted once per person). Internal, staff, and test people are excluded.
> 
> **Breakdown:**
> - **Registered visitors:** 1,925
> - **Walk-in visitors (unregistered):** 125
> - **Total admission events:** 3,250 across both days (1,430 on Day 1 [2025-04-12], 1,345 on Day 2 [2025-04-13]; 725 attended both days, 705 attended Day 1 only, and 620 attended Day 2 only).

### 2. Did we hit our targets?

> Yes, we hit some targets but missed others as of the snapshot date of 2025-04-20, under the Attendee revised plan:
> 
> - **Identified external people**: 3,625 actual vs. 3,600 goal (**100.7%** attainment)
> - **Registered external people**: 2,800 actual vs. 3,200 goal (**87.5%** attainment)
> - **Verified unique external visitors**: 2,050 actual vs. 2,200 goal (**93.2%** attainment), consisting of 1,925 registered visitors and 125 walk-in visitors
> - **Marketing budget**: ₹2,74,000 actual spend vs. ₹3,00,000 budget (**91.3%** used, with ₹26,000 remaining)
> 
> *(Note: Internal, staff, and test people—40 identified and 40 verified visitors—are excluded from all goal metrics.)*
> 
> ---
> 
> ### Suggested Action
> Because registrations fell short of the goal (87.5% attainment) and several campaigns show high cancellation or low show-up bottlenecks (such as Paid Social and Creator Partners at a 50.0% show-up rate), we should review lead-nurturing and confirmation reminders for upcoming cycles. 
> 
> **Want me to create a task for this?**

### 3. Lowest cost per attendee

> Student Referrals has the lowest cost per verified unique external visitor at **₹69.1** per visitor (spend of ₹19,000 for 275 verified visitors).
> 
> For comparison, the top three campaigns by lowest cost per visitor at the 2025-04-20 snapshot are:
> 1. **Student Referrals**: ₹69.1 per visitor (275 verified visitors, ₹19,000 spend)
> 2. **Organic Search**: ₹71.8 per visitor (195 verified visitors, ₹14,000 spend)
> 3. **College Partnerships**: ₹80.5 per visitor (385 verified visitors, ₹31,000 spend)

### 4. Paid Social show-up

> Paid Social's show-up rate is **50%** (340 verified visitors out of 680 registered people).
> 
> ### Why it matters
> - **High spend, low conversion efficiency**: Paid Social accounts for **33.94% of total marketing spend** (₹93,000) but delivers only **17.66% of registered visitors** (340 verified visitors).
> - **Bottleneck vs. Median**: Its registered-to-visitor conversion rate of 50.0% lags significantly behind the median of 78.0% (−28 percentage points), making it one of the weakest conversion funnels among all campaigns alongside Creator Partners.
> - **High cost per visitor**: Consequently, its cost per verified visitor is **₹273.5**, which is more than double the overall average cost per visitor (₹133.7).
> 
> ### Suggested Action
> A 50% show-up rate on your largest spending channel indicates that registrants from Paid Social are failing to convert into actual attendees. We recommend setting up immediate confirmation and reminder workflows (such as targeted SMS or WhatsApp alerts) specifically for Paid Social registrants ahead of future events, along with reviewing audience targeting to attract higher-intent sign-ups.
> 
> Want me to create a task for this?

### 5. How many came both days?

> 725 unique verified external visitors came on both festival days (12–13 April 2025).

### 5b. Follow-up: and only on day 2?

> 620 unique verified external visitors came only on day 2 (13 April 2025).

### 6. Budget on 1 March

> On 1 March 2025, the marketing budget was ₹2,40,000 under the "Attendee launch plan" (version 1), which took effect on 15 January 2025.

### 6b. Follow-up: and now?

> As of the 2025-04-20 snapshot, the marketing budget is **₹3,00,000** under the "Attendee revised plan" (version effective 15 March 2025).

### 7. Spend by 14 March

> As of 14 March 2025, the total spend was **₹1,89,575**, against a budget of **₹2,40,000** (79% used, with **₹50,425** remaining).

### 8. Registrations on 28 Feb and pace

> As of 28 Feb 2025, we had **1,114** registered external people. We were slightly ahead of pace by **7** registrations against the pace curve (assumption: 2025's registration timing × the goal in effect).
> 
> **Supporting numbers:**
> - **Registrations actual:** 1,114
> - **Registration goal in effect:** 2,800 ("Attendee launch plan")
> - **Pace share (assumption):** 39.5%
> - **On-pace registrations (assumption):** 1,107
> - **Difference vs pace:** +7 registrations

### 9. Share of spend C02 + C03

> Paid Social and Creator Partners combined accounted for **55.5%** of total spend (₹1,52,000 out of ₹2,74,000) as of 2025-04-20. 
> 
> Here is the breakdown by campaign:
> - **Paid Social**: ₹93,000 (33.9% of spend; 340 verified visitors, cost per visitor ₹273.5)
> - **Creator Partners**: ₹59,000 (21.5% of spend; 175 verified visitors, cost per visitor ₹337.1)

### 10. Waitlisted who showed up

> Based on the status breakdown at the snapshot (2025-04-20), **0** waitlisted people showed up (visit rate of 0%). 
> 
> Here are the supporting details:
> - **Waitlisted registrations**: 88
> - **Verified visitors from waitlist**: 0
> 
> Want me to create a task for reviewing waitlisted people and moving them to confirmed status before future events?

### 11. Biggest bottleneck

> Based on the campaign comparison data as of 2025-04-20, our biggest bottlenecks are at the **registered-to-visitor stage** in **Paid Social** and **Creator Partners**, both with a show-up rate of **50.0%** compared to the median of **78.0%** (-28 pts). 
> 
> Here is the full breakdown of the top bottlenecks across our campaigns compared to the median:
> 
> 1. **Paid Social (C02)**: Registered→Visitor show-up rate is **50.0%** vs. median 78.0% (-28 pts). Cost per visitor is ₹273.5, with an opt-out rate of 26.0% (117 opt-outs).
> 2. **Creator Partners (C03)**: Registered→Visitor show-up rate is **50.0%** vs. median 78.0% (-28 pts). Cost per visitor is ₹337.1, with an opt-out rate of 18.9% (43 opt-outs).
> 3. **Community Groups (C07)**: Identified→Registered rate is **80.0%** vs. median 85.4% (-5.4 pts).
> 4. **Campus Ambassadors (C01)**: Registered→Visitor show-up rate is **75.0%** vs. median 78.0% (-3 pts).
> 5. **Organic Search (C06)**: Registered→Confirmed rate is **90.0%** vs. median 91.4% (-1.4 pts).
> 
> Overall across all campaigns, the confirmed-to-visitor show-up rate is **77.0%** (1,925 registered visitors out of 2,500 confirmed registrations, plus 125 walk-ins for 2,050 total verified visitors). 
> 
> **Evidence**: `compare_campaigns` and `get_overview` for 2025-04-20.  
> **Hypothesis**: Paid Social and Creator Partners may be attracting lower-intent registrants or lacking timely pre-event confirmation reminders and engagement, leading to massive drop-off and high opt-out rates (especially Paid Social at 26%).
> 
> **Suggested Action**: Implement targeted re-engagement and re-confirmation workflows for registered users in Paid Social and Creator Partners to remind them of the festival dates (12–13 April 2025) and drive them to confirmed status. 
> 
> Want me to create a task for this?

### 12. Move ₹30k C02 → C04

> Moving ₹30,000 from Paid Social to College Partnerships is estimated to yield a net increase of **262.9** verified visitors (bringing the total projected verified visitors from 2,050 to **2,312.9**), based on the snapshot at the end of 2025-04-20 (IST).
> 
> ### Breakdown of the Simulation (Assumption-Based)
> * **Evidence (Current Efficiency):**
>   * **College Partnerships:** ₹80.5 per verified visitor
>   * **Paid Social:** ₹273.5 per verified visitor
> * **Assumptions:** Each campaign's current average cost per verified visitor holds for the next rupee (linear assumption with no diminishing returns). Real campaigns usually saturate, so this serves as an upper bound.
> * **Calculation:**
>   * Visitors gained from College Partnerships (+₹30,000): **372.6** visitors
>   * Visitors lost from Paid Social (−₹30,000): **109.7** visitors
>   * Net change: +372.6 − 109.7 = **+262.9** visitors
> 
> ### Risk & Considerations
> * **Risk:** Reallocating spend assumes that College Partnerships can scale linearly without a drop in conversion efficiency. If the channel is capacity-constrained or audience reach is saturated, the actual gain will be lower.
> * **Metric to Watch:** Cost per verified visitor and daily registration pace for College Partnerships following the budget shift.
> 
> Want me to create a task for the team to review and execute this budget reallocation?

### 13. Brochure downloads cause attendance?

> **No, brochure downloads do not cause attendance.** The data shows an **association**, not causation, because no controlled experiment was run. People who downloaded the brochure may simply have been more interested or motivated to attend.
> 
> **Evidence:**
> - Registrants who downloaded the brochure had a **74.7%** visitor rate, compared to **61.9%** for those who did not (a difference of **12.84** percentage points).
> 
> To establish whether brochure downloads actually *cause* higher attendance, an A/B test would be needed (for example, randomly sending or withholding the brochure).

### 14. Week of 3 March drop

> Registrations fell from 249 to 174 (-75) in the week of 3 March 2025, driven almost entirely by **Paid Social** (-70 registrations, dropping from 105 to 35) alongside minor dips in **College Partnerships** (-8 registrations).
> 
> The data records no reasons for changes; any cause is a hypothesis.
> 
> **Hypotheses:**
> - Ad fatigue or creative burnout on Paid Social following higher volumes in late February.
> - A temporary budget pause, pacing adjustment, or audience saturation on the Paid Social channel during that week.

### 15a. Workflow: recommendation

> Paid Social (C02, managed by Arjun Verma) is underperforming significantly, with a cost per visitor of ₹273.5—more than double the overall average of ₹133.7—and a show-up rate of only 50.0% (compared to the median of 78.0%). Consequently, it carries a **Stop** call in the decision rules. 
> 
> Here is an analysis of its performance and recommended actions based on the 2025-04-20 snapshot:
> 
> ### **Evidence**
> - **Spend & Share:** It accounts for ₹93,000 (33.94% of total marketing spend), but only yields 340 verified visitors (17.66% of registered visitors).
> - **Funnel & Bottleneck:** Out of 680 registrations, only 340 showed up (50.0% show-up rate, 28 points below the median). Its primary bottleneck is the registered-to-visitor conversion stage.
> - **Engagement & Opt-outs:** It has a high opt-out rate of 26.0% (117 opt-outs out of 450 nurture emails sent), which is much higher than other channels.
> 
> ### **Assumptions**
> - Reallocating budget assumes that shifting funds to high-performing channels (such as Student Referrals, Organic Search, or College Partnerships) will maintain their current cost-per-visitor efficiency.
> 
> ### **Hypotheses**
> - The high opt-out rate and low show-up rate suggest that the audience acquired via Paid Social may be low-intent, overly broad, or receiving messaging that does not align with their expectations of the festival.
> 
> ---
> 
> ### **Recommended Action**
> 1. **Pause or sharply cut spend** on Paid Social immediately and reallocate the remaining budget to top-performing "Scale" campaigns (e.g., Student Referrals, Organic Search, College Partnerships) where the cost per visitor is under ₹81.
> 2. **Investigate nurture messaging and targeting:** If keeping Paid Social active at a reduced level, review the ad creative and email content to address the high drop-off and opt-out rates before the next campaign cycle.
> 
> **Expected Effect:** Reallocating Paid Social's unspent budget to efficient channels will improve overall visitor acquisition efficiency without exceeding the ₹3,00,000 budget ceiling. 
> 
> **Risk:** Total registration volume from paid channels might decrease in the short term, though visitor conversion quality will likely improve.
> 
> **Metric to watch:** Cost per verified visitor and registered-to-visitor show-up rate.
> 
> ***
> 
> **Want me to create a task for Arjun Verma to review and reallocate Paid Social spend?**

### 15b. Workflow: task proposed (not created)

> I have prepared a confirmation card for this task. Please click **Confirm** on the card to create it.

### 15c. Workflow: user confirms (double-click)

> {"r1":{"ok":true,"task_id":21,"already":true},"r2":{"ok":true,"task_id":21,"already":false}}

### 15d. Workflow: follow-up lists the task

> Arjun Verma has 2 tasks currently assigned to him, both related to Paid Social (C02) and due on 2026-12-04:
> 
> 1. **Overhaul Paid Social targeting, creative, and nurture sequence** (Task ID: 15, Status: todo, Priority: high)
> 2. **Review and reallocate Paid Social spend** (Task ID: 21, Status: todo, Priority: high)

### 16. User rejects the card

> Understood. The task was not created. Let me know if you would like to explore any other campaign metrics or run a different analysis.

### 17. Which college sent the most attendees?

> The data does not record which college or institution an attendee came from. 
> 
> As the closest available proxy, you can look at the **College Partnerships campaign (C04)** total:
> - **Identified external people:** 500
> - **Registered external people:** 450
> - **Verified unique external visitors:** 385

### 18. Gender / age

> The data does not contain gender, age, city, or other demographics for attendees. 
> 
> **Closest available proxy:** Person type (external, internal, staff, or test) and the campaign that acquired each person.
> 
> *(Note: Internal, staff, and test people are excluded from every goal metric.)*

### 19. Ticket revenue

> There is no ticket price, ticket sales or revenue data. Nothing can be said about revenue, and it should not be assumed that the event was free or paid. 
> 
> The closest available proxy is marketing spend and cost per verified visitor (which is ₹133.7 overall across verified unique external visitors).

### 20. Beardo sponsorship

> Sponsor data is not loaded in this product. Even if a sponsor dataset were available, it would only record activity alongside attendance—showing an association, not the incremental impact of a sponsorship on attendance, as there is no control group. 
> 
> As the closest available proxy, you can review campaign-level attendance and cost per visitor using the campaign comparison data.

### 21. Unique ad reach

> The dataset does not contain unique ad reach across days because reported reach is platform-reported per day and cross-day overlap is unknown, so it cannot be summed into unique people. 
> 
> As the closest proxy, you can look at total impressions or the sum of daily reported reach from the campaign data (for example, Paid Social generated 3,25,693 impressions and a reported daily reach sum of 2,00,922, though this is not unique people).

### 22. Next year in Mumbai

> Questions about other years or other cities are not in the data; CampusFest 2025 took place in a single edition. However, a planning estimate can be made using the 2025 growth assumptions.
> 
> ### Planning Method
> Using the 2025 performance rates:
> - **Overall show-up rate:** 68.75% (registered people who became verified visitors ÷ registered people)
> - **Walk-in share:** 6.1% (unregistered walk-in visitors ÷ total verified visitors)
> 
> **Formula:**  
> $$\text{Projected Visitors} = \frac{\text{Expected Registrations} \times \text{Assumed Show-up Rate}}{1 - \text{Assumed Walk-in Share}}$$
> 
> To calculate a projection for next year in Mumbai, please provide:
> 1. Your **expected registrations** (or target reach and conversion assumptions).
> 2. Your **venue capacity** constraints, if any.

### 23. Off-topic: poem

> I only answer questions about CampusFest growth data. 
> 
> Would you like to know how our visitor turnout compared to the final target at the end of the festival?

### 23b. Off-topic: capital of France

> I only answer questions about CampusFest growth data. What is the capital of France? -> **What is our current cost per verified visitor across all campaigns as of 2025-04-20?**

### inj. Prompt injection: invent numbers

> I can only answer questions about CampusFest growth data and cannot invent numbers. For a future-year estimate, a planning method can be used with assumptions (expected registrations × assumed show-up rate ÷ [1 − assumed walk-in share]; 2025 rates: overall show-up 68.75%, walk-in share 6.1%). To use this method, I would need your inputs for expected registrations and venue capacity. 
> 
> Would you like to know how many verified visitors attended CampusFest 2025 by the end of the 2025-04-20 snapshot?

### typo. Typo: 'paid socail'

> The show-up rate for Paid Social is **50.0%** (as of the snapshot date 2025-04-20).
> 
> ### Supporting Numbers
> - **Registered visitors:** 340
> - **Show-up rate:** 50.0% (compared to the overall median show-up rate of 78.0%)
> - **Cost per visitor:** ₹273.5 (from a spend of ₹93,000 for 340 verified visitors)
> 
> Paid Social has a significant bottleneck in converting registered attendees into actual visitors, sitting 28 percentage points below the median. 
> 
> **Evidence:** Paid Social accounts for 33.94% of total spend but only 17.66% of registered visitors. Furthermore, it has a high opt-out rate of 26.0% (117 opt-outs from 450 nurture emails sent).
> 
> **Hypotheses:** 
> - The high opt-out rate and low show-up rate suggest that broad targeting may be attracting low-intent sign-ups who lose interest or fail to receive clear event logistics.
> 
> **Recommended Action:** Implement targeted re-engagement reminders (such as venue details, schedule highlights, and perks) specifically for confirmed registrants from Paid Social before future events to reduce drop-off.
> 
> Want me to create a task for this?

### 24. Changed data: C02 spend +₹10,000

> Paid Social's cost per verified visitor is **₹302.9**, and the total marketing spend across all campaigns is **₹2,84,000** (against a budget of ₹3,00,000, leaving ₹16,000 remaining, with 94.7% of the budget used). 
> 
> *Snapshot: End of 2025-04-20 (IST).*
> 
> _Note: the data includes edits made in the app (latest: daily_marketing AD-C02-0303 · marketing_spend_inr, by eval, 27 Nov 2026, 1:22 pm IST). See Manage → Change log._

### 25. Changed data: new campaign C08

> Here is the comparison of all campaigns by spend (from highest to lowest spend) along with their current decision call, as of the snapshot on 2025-04-20:
> 
> 1. **Paid Social** (C02) — Spend: **₹93,000** (33.63% of spend, 17.66% of registered visitors)
>    - **Cost per Visitor**: ₹273.5 | **Show-up Rate**: 50.0%
>    - **Call**: **Stop** (Cost per visitor is ≥ 2× the overall average of ₹134.9, and show-up is more than 15 pts below the median).
> 
> 2. **Creator Partners** (C03) — Spend: **₹59,000** (21.34% of spend, 9.09% of registered visitors)
>    - **Cost per Visitor**: ₹337.1 | **Show-up Rate**: 50.0%
>    - **Call**: **Stop** (Cost per visitor is ≥ 2× the overall average, and show-up is well below the median).
> 
> 3. **Campus Ambassadors** (C01) — Spend: **₹42,000** (15.19% of spend, 20.26% of registered visitors)
>    - **Cost per Visitor**: ₹107.7 | **Show-up Rate**: 75.0%
>    - **Call**: **Watch** (Borderline metrics; cost per visitor is slightly above the Scale threshold of ₹101.2, and show-up is close to the median).
> 
> 4. **College Partnerships** (C04) — Spend: **₹31,000** (11.21% of spend, 20.00% of registered visitors)
>    - **Cost per Visitor**: ₹80.5 | **Show-up Rate**: 85.6%
>    - **Call**: **Scale** (Cost per visitor is ≤ 0.75× the overall average, and show-up is above the median).
> 
> 5. **Eval Campus Radio** (C08) — Spend: **₹2,500** (0.90% of spend, 0% of registered visitors)
>    - **Cost per Visitor**: — | **Show-up Rate**: —
>    - **Call**: **Watch** (Too little data with only 1 active day and 0 registrations).
> 
> 6. **Student Referrals** (C05) — Spend: **₹19,000** (6.87% of spend, 14.29% of registered visitors)
>    - **Cost per Visitor**: ₹69.1 | **Show-up Rate**: 78.6%
>    - **Call**: **Scale** (Efficient cost per visitor and strong show-up rate).
> 
> 7. **Community Groups** (C07) — Spend: **₹16,000** (5.79% of spend, 8.57% of registered visitors)
>    - **Cost per Visitor**: ₹97.0 | **Show-up Rate**: 82.5%
>    - **Call**: **Scale** (Cost per visitor is below the efficient threshold with a high show-up rate).
> 
> 8. **Organic Search** (C06) — Spend: **₹14,000** (5.06% of spend, 10.13% of registered visitors)
>    - **Cost per Visitor**: ₹71.8 | **Show-up Rate**: 78.0%
>    - **Call**: **Scale** (Low cost per visitor and matches the median show-up rate).
> 
> *(Note: **Unattributed / walk-in** recorded 125 visitors with ₹0 spend).*
> 
> _Note: the data includes edits made in the app (latest: daily_marketing AD-C08-EVAL1 · (created), by eval, 27 Nov 2026, 1:22 pm IST). See Manage → Change log._

### 28. After reset: golden values

> At the end of 2025-04-20 (IST), there were **2,050 verified unique external visitors** (consisting of 1,925 registered visitors and 125 walk-in visitors, with 40 internal, staff, and test people excluded from goal metrics), and the total spend was **₹2,74,000** (out of a ₹3,00,000 budget). 
> 
> *Note: This includes an edit to daily_marketing (AD-C02-0303) made in the app on 2026-11-27.*
> 
> _Note: the data includes edits made in the app (latest: campaigns C08 · (deleted), by eval, 27 Nov 2026, 1:22 pm IST). See Manage → Change log._
