import { describe, expect, it } from "vitest";
import { coverageTopics, dateInQuestion, pickPreloads } from "@/lib/ai/router";

describe("question router", () => {
  it("finds a date named in the question (2025, IST calendar dates)", () => {
    expect(dateInQuestion("As of 28 Feb, how many registrations did we have?")).toBe("2025-02-28");
    expect(dateInQuestion("What was the budget on 1 March?")).toBe("2025-03-01");
    expect(dateInQuestion("How much did we spend by 14th March?")).toBe("2025-03-14");
    expect(dateInQuestion("registrations on March 3")).toBe("2025-03-03");
    expect(dateInQuestion("visitors as of 2025-04-12 please")).toBe("2025-04-12");
    // periods are not snapshots
    expect(dateInQuestion("Why did registrations drop in the week of 3 March?")).toBeNull();
    expect(dateInQuestion("registrations since 1 March")).toBeNull();
    expect(dateInQuestion("How many people attended?")).toBeNull();
    expect(dateInQuestion("on 31 Feb")).toBeNull(); // not a real date
    expect(dateInQuestion("we had 3 campaigns")).toBeNull();
  });

  it("routes questions about missing data to the coverage statement", () => {
    expect(coverageTopics("Did the Beardo sponsorship increase attendance?")).toEqual(["sponsors"]);
    expect(coverageTopics("How much ticket revenue did we make?")).toEqual(["revenue"]);
    expect(coverageTopics("What was the gender split / age of attendees?")).toEqual(["demographics"]);
    expect(coverageTopics("Which college sent the most attendees?")).toEqual(["colleges"]);
    expect(coverageTopics("How many unique people did our ads reach?")).toEqual(["unique_reach"]);
    expect(coverageTopics("What will attendance be next year in Mumbai?")).toEqual(["future_or_other_places"]);
    expect(coverageTopics("How many people attended?")).toEqual([]);
  });

  it("always pre-loads the core tools, plus what the keywords call for", () => {
    expect(pickPreloads("How many came?")).toEqual(["get_overview", "compare_campaigns", "get_attendance_detail"]);
    expect(pickPreloads("Do brochure downloads cause attendance?")).toContain("get_engagement_effects");
    expect(pickPreloads("Why did registrations drop in the week of 3 March?")).toContain("get_weekly_change");
    expect(pickPreloads("How many waitlisted people showed up?")).toContain("get_status_breakdown");
    expect(pickPreloads("Paid Social isn't working, what should we do?")).toContain("get_decisions");
    expect(pickPreloads("Were we on pace?")).toContain("get_pace");
  });
});
