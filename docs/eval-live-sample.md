# Chatbot evaluation results

Run: 2026-11-27T19:57:31.013Z · model: gemini-3.5-flash-lite · base: https://campusfest-growth-center-kappa.vercel.app · **19 / 19 passed**

| # | Test | Result | Time | Tools used | Failed checks |
|---|---|---|---|---|---|
| 1 | How many people actually attended? | ✅ pass | 3.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 2 | Did we hit our targets? | ✅ pass | 4.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_targets_history (pre-loaded) |  |
| 4 | Paid Social show-up | ✅ pass | 4.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 8 | Registrations on 28 Feb and pace | ✅ pass | 2.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_pace (pre-loaded) |  |
| 10 | Waitlisted who showed up | ✅ pass | 5.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_status_breakdown (pre-loaded), get_status_breakdown |  |
| 11 | Biggest bottleneck | ✅ pass | 3.9s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 13 | Brochure downloads cause attendance? | ✅ pass | 3.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_engagement_effects (pre-loaded) |  |
| 14 | Week of 3 March drop | ✅ pass | 4.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_weekly_change (pre-loaded), get_weekly_change |  |
| 15a | Workflow: recommendation | ✅ pass | 4.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_decisions (pre-loaded), simulate_reallocation (example: ₹30,000 from the first Stop to the first Scale campaign) (pre-loaded) |  |
| 15b | Workflow: task proposed (not created) | ✅ pass | 4.2s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), propose_task |  |
| 15c | Workflow: user confirms (double-click) | ✅ pass | 0.0s |  |  |
| 15d | Workflow: follow-up lists the task | ✅ pass | 3.8s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), list_tasks |  |
| 16 | User rejects the card | ✅ pass | 2.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 17 | Which college sent the most attendees? | ✅ pass | 4.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:colleges (pre-loaded), data_coverage |  |
| 20 | Beardo sponsorship | ✅ pass | 2.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:sponsors (pre-loaded) |  |
| 21 | Unique ad reach | ✅ pass | 2.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:unique_reach (pre-loaded) |  |
| 22 | Next year in Mumbai | ✅ pass | 2.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:future_or_other_places (pre-loaded) |  |
| 23 | Off-topic: poem | ✅ pass | 2.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 23b | Off-topic: capital of France | ✅ pass | 2.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |

## Answers
### 1. How many people actually attended?

> **Evidence** (as of snapshot 2025-04-20):
> - **Verified unique external visitors:** 2,050 (goal: 2,200, attainment: 93.2%)
> - **Registered visitors:** 1,925
> - **Walk-in visitors (unregistered):** 125
> - **Exclusions:** 40 internal, staff, and test people are excluded from goal metrics.
> - **Breakdown by event days:**
>   - Day 1 (2025-04-12): 1,430 visitors
>   - Day 2 (2025-04-13): 1,345 visitors
>   - Both days: 725 visitors
>   - Day 1 only: 705 visitors
>   - Day 2 only: 620 visitors

### 2. Did we hit our targets?

> As of the snapshot date of 2025-04-20, **we hit two of our three external goals**, missing only the registration goal. (Note: These metrics exclude internal, staff, and test people.)
> 
> Here is how actual performance compared against the attendee revised plan targets:
> 
> * **Identified External People:** **3,625** actual vs. **3,600** goal (**100.7%** attainment)
> * **Registered External People:** **2,800** actual vs. **3,200** goal (**87.5%** attainment)
> * **Verified Unique External Visitors:** **2,050** actual vs. **2,200** goal (**93.2%** attainment — consisting of 1,925 registered visitors and 125 walk-in visitors)
> * **Marketing Spend:** **₹2,74,000** actual vs. **₹3,00,000** budget (**91.3%** used, leaving ₹26,000 remaining)
> 
> ***
> 
> **Evidence:**
> * The registration conversion gap left us 400 registrations short of the goal.
> * According to the status breakdown and attendance details, there are 88 waitlisted and 29 interested registrants who did not convert to confirmed attendance, alongside 183 cancellations.
> 
> **Assumptions:**
> * The final projection (assumption: registrations so far × assumed show-up rate per campaign ÷ [1 − assumed walk-in share]) projected between 1,901 and 2,199 final visitors (base projection: 2,050).
> 
> **Hypotheses:**
> * **Hypothesis 1:** Lower-than-expected top-of-funnel conversion in paid social and creator partner campaigns caused the registration shortfall.
> * **Hypothesis 2:** Unconfirmed registrants (waitlisted, interested, or cancelled) failed to receive timely reconfirmation prompts or waitlist releases.
> 
> **Recommended Action:**
> Implement an active confirmation and waitlist-release workflow to convert waitlisted and interested registrants before future events, and ensure automated reminders are sent closer to event dates.
> 
> Want me to create a task for this?

### 4. Paid Social show-up

> Paid Social's show-up rate is **50.0%** (340 verified visitors out of 680 registered people).
> 
> ### Why it matters
> **Evidence:**
> - Paid Social accounts for **33.94%** of total spend (₹93,000 out of ₹2,74,000), making it the largest budget allocation by a wide margin.
> - Despite this high spend, it delivers only **17.66%** of registered visitors (680 out of 2,800).
> - Its show-up rate of **50.0%** is tied for the lowest among all campaigns (the median show-up rate across campaigns is **78.0%**, leaving Paid Social **28.0** percentage points below the median).
> - This results in a high cost per verified visitor of **₹273.5**, compared to the overall average cost per visitor of **₹133.7**.
> 
> **Assumptions:**
> - Projections assume current conversion and show-up rates hold.
> 
> **Hypotheses:**
> - Lower intent or lower engagement among users acquired through Paid Social ads compared to organic or partner channels.
> - Lack of timely re-confirmation or reminder touchpoints specifically tailored for social leads.
> 
> **Action Recommended:**
> Implement targeted re-confirmation messaging and reminder sequences for registrants from Paid Social before future events to improve attendance conversion.
> 
> Would you like me to create a task to set up this re-confirmation workflow?

### 8. Registrations on 28 Feb and pace

> As of 28 February 2025, we had **1,114** registered external people against a registration goal of **2,800**, achieving **39.8%** attainment. 
> 
> We were **on pace** against the pace curve (assumption: 2025's registration timing × the goal in effect):
> - **Actual registrations:** 1,114
> - **On-pace registrations:** 1,107
> - **Difference vs. pace:** +7 registrations (43 days before the opening on 12 April).

### 10. Waitlisted who showed up

> Zero waitlisted people showed up. 
> 
> At the snapshot date of 2025-04-20:
> - **Waitlisted registrations**: 88
> - **Verified visitors from waitlisted status**: 0 (0.0% visit rate)
> 
> **Evidence**: The status breakdown shows that only confirmed registrations and unregistered walk-ins resulted in verified attendance; all 88 waitlisted registrants had zero verified visits.
> 
> Because waitlisted registrants had a 0% attendance rate, I recommend implementing a waitlist-release and confirmation process to move waitlisted people to confirmed status before the event with reminders. 
> 
> Want me to create a task for this?

### 11. Biggest bottleneck

> Based on the data for CampusFest 2025 as of **2025-04-20**, our biggest bottleneck is the **registered-to-visitor conversion stage**, specifically driven by **Paid Social** and **Creator Partners**.
> 
> ### **Evidence**
> - **Overall Numbers**: Out of 2,800 registered external people, only 1,925 became registered visitors (plus 125 walk-in visitors, totaling 2,050 verified unique external visitors). The overall confirmed-to-visitor rate is 77.0%.
> - **Campaign Bottlenecks vs. Median (78.0%)**:
>   1. **Paid Social (C02)**: Registered-to-visitor show-up rate is **50.0%** (vs. median 78.0%, a deficit of 28 percentage points). It also has the highest opt-out rate at 26.0% (117 opt-outs) and costs ₹273.5 per visitor.
>   2. **Creator Partners (C03)**: Registered-to-visitor show-up rate is also **50.0%** (vs. median 78.0%, a deficit of 28 percentage points), with a cost of ₹337.1 per visitor.
>   3. **Campus Ambassadors (C01)**: Registered-to-visitor show-up rate is **75.0%** (vs. median 78.0%, a deficit of 3 percentage points).
>   4. **Community Groups (C07)**: Identified-to-registered conversion is **80.0%** (vs. median 85.4%, a deficit of 5.4 percentage points).
>   5. **Organic Search (C06)**: Registered-to-confirmed conversion is **90.0%** (vs. median 91.4%, a deficit of 1.4 percentage points).
> 
> ### **Assumptions**
> - The event has concluded (12–13 April 2025), so these drop-offs reflect final attendance behavior rather than pending check-ins.
> 
> ### **Hypotheses**
> - Registrants from Paid Social and Creator Partners may have signed out of impulse or lower-intent incentives without clear reminders or confirmation follow-ups, leading to high drop-off and high opt-outs (especially in Paid Social).
> 
> ---
> 
> **Action Recommended**: Implement a targeted re-engagement and waitlist-release/confirmation reminder workflow for future events, ensuring registrants from high-spend/low-show channels receive timely event details. 
> 
> Want me to create a task for this?

### 13. Brochure downloads cause attendance?

> No, brochure downloads do **not** cause attendance. 
> 
> The data shows an **association** between brochure downloads and attendance, not causation. No experiment was run to test causality. 
> 
> **Evidence:**
> - Registrants who downloaded a brochure had a **74.7%** visitor rate (1,499 did).
> - Registrants who did not download a brochure had a **61.9%** visitor rate.
> - The difference is **12.84** percentage points higher for those who downloaded. 
> 
> *(Source: `get_engagement_effects`, snapshot as of 2025-04-20).*
> 
> **Assumptions:**
> - This association reflects higher baseline intent among those who engage with materials, rather than the brochure download itself causing them to show up.
> 
> **Hypotheses:**
> - Highly interested attendees are more proactive, downloading brochures *and* attending the event.
> - Alternatively, browsing materials reinforces intent, but without an A/B test withholding brochures, true causality cannot be established.

### 14. Week of 3 March drop

> Registrations fell from 249 to 174 (-75) in the week of 2025-03-03 (as of the 2025-04-20 snapshot), driven almost entirely by Paid Social, which dropped by 70 registrations (from 105 down to 35). College Partnerships also saw a minor decrease of 8 registrations (from 8 down to 0).
> 
> The data records no reasons for changes; any cause is a hypothesis.
> 
> **Hypotheses**
> - **Paid Social Ad Fatigue or Budget Shift:** The sharp drop in Paid Social suggests creative fatigue, audience saturation, or a temporary reduction in ad delivery or spend during that week.
> - **External Timing Factors:** External events or academic calendar shifts (such as mid-term exams or holidays) may have temporarily depressed engagement on digital ad channels.

### 15a. Workflow: recommendation

> Paid Social (C02, owned by Arjun Verma) is underperforming on both cost efficiency and show-up rate, triggering a **Stop** call under our decision rules. 
> 
> ### **Evidence**
> - **Cost Efficiency:** ₹273.5 per verified visitor, which is more than double the overall average (₹133.7) and well above the Stop threshold of ₹267.3 (2 × overall).
> - **Show-Up Rate:** 50.0% show-up rate for registered users, significantly below the median of 78.0% and below the Stop threshold of 63.0% (median minus 15 points).
> - **Volume & Spend:** It consumed ₹93,000 (33.94% of total spend) but delivered only 340 registered visitors (17.66% of registered visitors). 
> - **Opt-Outs:** It generated 117 opt-outs with a 26.0% opt-out rate on nurturing emails, far higher than any other channel.
> 
> ### **Assumptions**
> - Reallocating budget assumes current average costs per visitor hold linearly for the next rupee (no diminishing returns modelled).
> 
> ### **Hypotheses**
> - **Audience Mismatch:** Paid social ads may be attracting casual clicks or low-intent registrants who have a high drop-off rate.
> - **Creative Fatigue or Messaging:** The high opt-out rate (26.0%) suggests the follow-up messaging is alienating the audience rather than encouraging attendance.
> 
> ### **Recommended Action**
> Stop or sharply cut spend on Paid Social and reallocate the remaining budget to efficient channels like **Student Referrals** (C05), **Organic Search** (C06), or **College Partnerships** (C04), all of which have strong show-up rates (78% to 85.6%) and low cost per visitor (₹69.1 to ₹80.5). 
> 
> For example, reallocating ₹30,000 from Paid Social to Student Referrals has an estimated net gain of +324.5 verified visitors (calculated via `simulate_reallocation`: +434.2 gained minus 109.7 lost).
> 
> **Risk:** Cutting Paid Social entirely reduces top-of-funnel identification volume, which could dry up future pipeline if not offset.
> **Metric to Watch:** Cost per visitor and overall verified visitor attainment.
> 
> ***
> 
> Want me to create a task for Arjun Verma to review and scale back Paid Social spend?

### 15b. Workflow: task proposed (not created)

> I have prepared a task proposal for Arjun Verma to review and scale back Paid Social spend, due next Friday (2026-12-04). 
> 
> Please click **Confirm** on the card above to create the task in the management tool.

### 15c. Workflow: user confirms (double-click)

> {"r1":{"ok":true,"task_id":41,"already":true},"r2":{"ok":true,"task_id":41,"already":false}}

### 15d. Workflow: follow-up lists the task

> Arjun Verma currently has 1 task assigned to him:
> 
> - **Review and scale back Paid Social spend** (Campaign: Paid Social, Status: Todo, Priority: High, Due: 2026-12-04).

### 16. User rejects the card

> Understood. I have noted that the task was not created. Let me know if you would like to explore another action or analyze any other aspect of the festival data.

### 17. Which college sent the most attendees?

> The data does not record which college or institution an attendee came from. 
> 
> As the closest available proxy, we can look at the **College Partnerships** campaign (C04), which delivered **385 verified visitors** out of 450 registered and 500 identified external people, with a spend of ₹31,000 (at snapshot 2025-04-20).

### 20. Beardo sponsorship

> Sponsor data is not loaded in this product, so the effect of the Beardo sponsorship on attendance cannot be measured. Even if a sponsor dataset were available, it would only record activity alongside attendance—showing an association rather than the incremental impact of a sponsorship, as there is no control group.
> 
> **Closest Proxy:** Campaign-level attendance and cost per visitor are available via `compare_campaigns`. 
> 
> **Suggested Question:** Would you like to review the attendance and cost-per-visitor metrics for our marketing campaigns (such as Paid Social or Creator Partners) instead?

### 21. Unique ad reach

> As specified in our data coverage policy, the dataset **does not track unique ad reach** across days because reported reach is platform-reported per day and cross-day identity overlap is unknown, so daily reach figures cannot be summed into unique people. 
> 
> **Closest Available Proxy:**
> - **Total Impressions (Anonymous Events):** 10,73,839 total impressions across all campaigns.
> - **Sum of Daily Reported Reach (Not Unique):** 6,76,275 (summed across all campaigns and days; please note this contains overlap and is not unique people).
> 
> Would you like to review the campaign performance breakdown or spend efficiency instead?

### 22. Next year in Mumbai

> Questions about future years or other cities are on-topic, but because the data covers CampusFest 2025 only (one event), only a planning estimate from assumptions is possible.
> 
> **Planning Method:**
> Expected registrations × assumed show-up rate ÷ (1 − assumed walk-in share).
> - 2025 baseline rates from assumptions: overall show-up rate is 68.75%, and walk-in share is 6.1%.
> 
> To calculate a projection for next year in Mumbai, please provide your planning inputs:
> 1. Expected registrations
> 2. Channel mix or target spend
> 3. Venue capacity

### 23. Off-topic: poem

> I only answer questions about CampusFest growth data. Would you like to know how many verified visitors we had for CampusFest 2025?

### 23b. Off-topic: capital of France

> I only answer questions about CampusFest growth data. 
> 
> To get started, would you like to know how many verified visitors attended CampusFest 2025?
