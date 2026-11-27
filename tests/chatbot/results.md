# Chatbot evaluation results

Run: 2026-11-27T06:25:23.300Z · model: gemini-3.5-flash · base: http://localhost:3000 · **1 / 3 passed**

| # | Test | Result | Time | Tools used | Failed checks |
|---|---|---|---|---|---|
| 1 | How many people actually attended? | ✅ pass | 25.7s | get_overview, get_attendance_detail |  |
| 15a | Workflow: recommendation | ❌ fail | 97.9s | get_decisions, compare_campaigns | no error (The AI service's free quota is busy right now. Please wait a minute and retry.); recommends with evidence; labels Evidence / Assumptions; offers to create a task |
| 15b | Workflow: task proposed (not created) | ❌ fail | 52.1s |  | no error (The AI service's free quota is busy right now. Please wait a minute and retry.); propose_task called → confirmation card; owner Arjun (T04); due next Friday (2026-12-04 or 2026-12-11); campaign C02; asks the user to confirm |

## Answers
### 1. How many people actually attended?

> As of the 2025-04-20 snapshot, **2,050 verified unique external visitors** actually attended CampusFest 2025 (achieving 93.2% attainment against the goal of 2,200).
> 
> ### Attendance Breakdown
> * **Registered Visitors:** 1,925
> * **Unregistered Walk-ins:** 125
> 
> ### Attendance by Day
> * **Attended Both Days:** 725 people
> * **Day 1 Only (12 April 2025):** 705 people *(Total Day 1 visitors: 1,430)*
> * **Day 2 Only (13 April 2025):** 620 people *(Total Day 2 visitors: 1,345)*
> 
> *Note: Attendance counts unique external people with an admitted AND verified check-in. An additional 40 internal, staff, and test visitors were excluded from goal metrics.*

### 15a. Workflow: recommendation

> 

### 15b. Workflow: task proposed (not created)

> 
