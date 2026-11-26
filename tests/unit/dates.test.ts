import { describe, expect, it } from "vitest";
import { addDays, clampSnapshot, istDate, snapshotTs } from "@/lib/metrics/dates";

describe("snapshot dates (IST, time-zone explicit)", () => {
  it("a snapshot date means the end of that day in IST", () => {
    expect(snapshotTs("2025-04-12")).toBe("2025-04-12T23:59:59.999+05:30");
    expect(new Date(snapshotTs("2025-04-12")).toISOString()).toBe("2025-04-12T18:29:59.999Z");
  });

  it("23:30 IST belongs to that IST day even though the server runs in UTC", () => {
    expect(process.env.TZ).toBe("UTC");
    expect(istDate("2025-04-12T23:30:00+05:30")).toBe("2025-04-12");
    expect(istDate("2025-04-12T18:00:00Z")).toBe("2025-04-12"); // same instant
    expect(istDate("2025-04-12T18:30:00Z")).toBe("2025-04-13"); // 00:00 IST next day
  });

  it("adds calendar days across month ends", () => {
    expect(addDays("2025-03-01", -1)).toBe("2025-02-28");
    expect(addDays("2025-04-12", -56)).toBe("2025-02-15");
  });

  it("clamps outside the covered range with a notice", () => {
    expect(clampSnapshot("2025-01-01")).toMatchObject({ date: "2025-01-15", clamped: true });
    expect(clampSnapshot("2026-01-01")).toMatchObject({ date: "2025-04-20", clamped: true });
    expect(clampSnapshot("2025-03-15")).toEqual({ date: "2025-03-15", clamped: false, notice: null });
  });

  it("defaults to the latest data date for missing or invalid input", () => {
    expect(clampSnapshot(undefined)).toEqual({ date: "2025-04-20", clamped: false, notice: null });
    expect(clampSnapshot("2025-02-30").date).toBe("2025-04-20");
    expect(clampSnapshot("not a date").notice).toMatch(/not a valid date/);
    expect(() => snapshotTs("2025-13-01")).toThrow();
  });
});
