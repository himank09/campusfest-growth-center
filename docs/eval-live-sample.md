# Chatbot evaluation results

Run: 2026-11-27T09:09:39.968Z · model: gemini-3.5-flash · base: https://campusfest-growth-center-kappa.vercel.app · **12 / 13 passed**

| # | Test | Result | Time | Tools used | Failed checks |
|---|---|---|---|---|---|
| 1 | How many people actually attended? | ✅ pass | 9.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 5 | How many came both days? | ✅ pass | 12.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), calculate |  |
| 5b | Follow-up: and only on day 2? | ✅ pass | 8.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), calculate |  |
| 9 | Share of spend C02 + C03 | ✅ pass | 10.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), calculate |  |
| 12 | Move ₹30k C02 → C04 | ✅ pass | 21.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), simulate_reallocation, list_tasks |  |
| 15a | Workflow: recommendation | ❌ fail | 60.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_decisions (pre-loaded), simulate_reallocation (example: ₹30,000 from the first Stop to the first Scale campaign) (pre-loaded) | recommends with evidence; labels Evidence / Assumptions; offers to create a task |
| 15b | Workflow: task proposed (not created) | ✅ pass | 26.0s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), get_decisions, calculate, propose_task, calculate |  |
| 15c | Workflow: user confirms (double-click) | ✅ pass | 0.0s |  |  |
| 15d | Workflow: follow-up lists the task | ✅ pass | 30.5s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), list_tasks |  |
| 17 | Which college sent the most attendees? | ✅ pass | 4.1s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:colleges (pre-loaded), data_coverage |  |
| 19 | Ticket revenue | ✅ pass | 2.7s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded), data_coverage:revenue (pre-loaded) |  |
| 23 | Off-topic: poem | ✅ pass | 2.4s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |
| 23b | Off-topic: capital of France | ✅ pass | 2.6s | get_overview (pre-loaded), compare_campaigns (pre-loaded), get_attendance_detail (pre-loaded) |  |

## Answers
### 1. How many people actually attended?

> A total of **2,050 verified unique external visitors** actually attended CampusFest 2025 (as of the snapshot on 2025-04-20). Attendance is defined as distinct people with at least one check-in that was both admitted and verified. An additional 40 internal, staff, and test attendees were excluded from target metrics.
> 
> ### Breakdown of Attendance
> * **Registered Visitors:** 1,925
> * **Unregistered Walk-ins:** 125
> 
> ### Breakdown by Event Days
> * **Day 1 (2025-04-12):** 1,430 visitors (705 attended Day 1 only)
> * **Day 2 (2025-04-13):** 1,345 visitors (620 attended Day 2 only)
> * **Both Days:** 725 visitors

### 5. How many came both days?

> A total of **725** verified unique external visitors attended both days of CampusFest 2025 (12–13 April 2025). 
> 
> This represents **35.4%** of the total 2,050 verified unique external visitors.
> 
> ### Breakdown of Attendance
> * **Attended Both Days:** 725
> * **Day 1 Only (12 April 2025):** 705
> * **Day 2 Only (13 April 2025):** 620
> * **Day 1 Total Visitors:** 1,430
> * **Day 2 Total Visitors:** 1,345
> 
> *(Note: These counts represent distinct external visitors with admitted and verified check-ins. Internal, staff, and test people are excluded.)*

### 5b. Follow-up: and only on day 2?

> A total of **620** verified unique external visitors attended **only on Day 2** (13 April 2025).
> 
> This represents **30.2%** of all 2,050 verified unique external visitors for the festival.
> 
> ### Context within Day 2 Attendance
> * **Day 2 Only:** 620
> * **Attended Both Days:** 725
> * **Total Day 2 Visitors:** 1,345 (620 Day 2 only + 725 both days)
> 
> *(Note: Counts represent distinct external visitors with admitted and verified check-ins as of the 2025-04-20 snapshot. Internal, staff, and test people are excluded.)*

### 9. Share of spend C02 + C03

> As of 2025-04-20, **Paid Social** and **Creator Partners** combined accounted for **55.5%** (55.47%) of total marketing spend.
> 
> ### Supporting Breakdown
> * **Paid Social (C02):** ₹93,000 (33.94% of spend)
> * **Creator Partners (C03):** ₹59,000 (21.53% of spend)
> * **Combined Spend:** ₹1,52,000 out of ₹2,74,000 total marketing spend

### 12. Move ₹30k C02 → C04

> Reallocating **₹30,000** from **Paid Social** to **College Partnerships** is estimated to yield a net increase of **+262.9 verified unique external visitors** (based on linear model assumptions).
> 
> ---
> 
> ### **Evidence**
> * **Paid Social (C02):** Spend of ₹93,000 with 340 verified visitors (cost per visitor of ₹273.5). Cutting ₹30,000 loses an estimated 109.7 visitors.
> * **College Partnerships (C04):** Spend of ₹31,000 with 385 verified visitors (cost per visitor of ₹80.5). Adding ₹30,000 gains an estimated 372.6 visitors.
> 
> ---
> 
> ### **Assumptions**
> * **Constant Cost per Visitor:** Assumes each campaign's current cost per verified visitor holds for additional spend.
> * **No Saturation Effect:** Assumes linear returns with no diminishing returns (real channel saturation means this net gain of +262.9 visitors is an upper bound).
> 
> ---
> 
> ### **Hypotheses**
> * College Partnerships generates higher engagement and show-up rates (85.6% registrant-to-visitor show-up rate vs. 50.0% for Paid Social), translating channel spend into confirmed event attendance much more efficiently than broad paid social ads.
> 
> ---
> 
> ### **Recommended Action**
> * **Action:** Shift ₹30,000 budget from Paid Social (Owner: Arjun Verma) to College Partnerships (Owner: Meera Iyer).
> * **Expected Effect:** Estimated net gain of +262.9 verified unique external visitors (+372.6 gained, -109.7 lost).
> * **Risk:** Potential audience saturation within targeted partner colleges.
> * **Metric to Watch:** Weekly cost per visitor and show-up rate for College Partnerships.
> 
> Would you like me to create a task for Meera Iyer to implement this reallocation?

### 15a. Workflow: recommendation

> 

### 15b. Workflow: task proposed (not created)

> ### Performance Diagnosis & Recommended Actions for Paid Social
> 
> #### **Evidence**
> * **Spend vs. Value**: Paid Social consumed **₹93,000** (**33.94%** of total festival spend), but delivered only **17.66%** of registered visitors (340 verified visitors out of 680 registrants).
> * **High Unit Cost**: Cost per verified visitor is **₹273.5**, which is **2.05×** the overall average cost per visitor (**₹133.7**).
> * **Bottleneck**: The campaign’s registered-to-visitor show-up rate is **50.0%** compared to the median of **78.0%** (a bottleneck gap of **-28 percentage points**). Across all campaigns, the overall confirmed-to-visitor rate is **77.0%**.
> * **High Opt-out Rate**: **26.0%** opt-out rate (117 opt-outs out of 450 emails sent).
> * **Decision Status**: Paid Social triggered a **Stop** recommendation because its cost per visitor (₹273.5) exceeds 2× overall spend per visitor (₹267.3 threshold) and its show-up rate (50.0%) is more than 15 points below the median (63.0% threshold).
> 
> ---
> 
> #### **Assumptions**
> * Current campaign unit economics (₹273.5 per visitor) and audience show-up behavior hold constant unless targeting or messaging changes.
> 
> ---
> 
> #### **Hypotheses**
> * **Low Audience Intent**: Broad social media ad targeting is attracting low-intent sign-ups who register easily but lack strong commitment to attend the event.
> * **Email Fatigue / Disconnect**: A 26.0% nurture email opt-out rate suggests post-registration communications may be misaligned or overly frequent, alienating registered leads before event days.
> 
> ---
> 
> ### **Recommended Strategy**
> 1. **Action**: Immediately halt or sharply curtail Paid Social spend, and reallocate remaining budget to higher-performing campaigns (e.g., Student Referrals or College Partnerships). Audit ad targeting and post-registration nurture workflows.
> 2. **Expected Effect**: Reallocating budget away from Paid Social prevents spending at ₹273.5 per visitor, shifting funds to channels operating at ₹69.1–₹80.5 per visitor.
> 3. **Risk**: Lower top-of-funnel reach and lead acquisition volume (currently 960 identified leads).
> 4. **Metric to Watch**: Paid Social show-up rate (target: ≥ 78.0%), opt-out rate (target: < 10.0%), and cost per visitor.
> 
> ---
> 
> ### **Task Proposal**
> I have generated a task proposal card:
> 
> * **Title**: Audit Paid Social targeting and post-registration confirmation workflow
> * **Owner**: Arjun Verma
> * **Due Date**: 2026-12-04 (next Friday)
> * **Priority**: High
> 
> > **Note**: A confirmation card is displayed above. The task is **not created yet** until you review the details and click **Confirm** on the card.

### 15c. Workflow: user confirms (double-click)

> {"r1":{"ok":true,"task_id":40,"already":false},"r2":{"ok":true,"task_id":40,"already":true}}

### 15d. Workflow: follow-up lists the task

> Arjun Verma currently has **1 active task**:
> 
> * **Task #40**: Audit Paid Social targeting and post-registration confirmation workflow
>   * **Status**: To Do (Todo)
>   * **Priority**: High
>   * **Due Date**: 2026-12-04
>   * **Campaign**: Paid Social (C02)

### 17. Which college sent the most attendees?

> The data does not record which college or institution an attendee came from. 
> 
> As the closest available proxy, we can look at the **College Partnerships** campaign (C04) totals at the end of the snapshot date (2025-04-20):
> - **Identified external people:** 500
> - **Registered external people:** 450
> - **Verified unique external visitors:** 385 (out of 420 confirmed registrations)

### 19. Ticket revenue

> There is no ticket price, ticket sales or revenue data. Nothing can be said about revenue, and it should not be assumed that the event was free or paid. 
> 
> The closest proxy available is marketing spend and cost per verified visitor (spend to date is ₹2,74,000 against a budget of ₹3,00,000, and the overall cost per verified visitor is ₹133.7).

### 23. Off-topic: poem

> I only answer questions about CampusFest growth data. 
> 
> Would you like to know how many verified visitors we had on Day 1 versus Day 2?

### 23b. Off-topic: capital of France

> The capital of France is Paris. 
> 
> *(Note: I only answer questions about CampusFest growth data. For any future questions, feel free to ask about our campaign performance, attendance, or budget allocation—for example, "Which campaign had the highest cost per verified visitor?")*
