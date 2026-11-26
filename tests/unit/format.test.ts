import { describe, expect, it } from "vitest";
import {
  formatIndianNumber,
  formatINR,
  formatINRShort,
  formatPercent,
  safeDivide,
} from "@/lib/format";

describe("Indian number formatting", () => {
  it("groups digits the Indian way", () => {
    expect(formatIndianNumber(274000)).toBe("2,74,000");
    expect(formatIndianNumber(3625)).toBe("3,625");
    expect(formatIndianNumber(189575)).toBe("1,89,575");
  });

  it("formats rupees, including negative vendor credits", () => {
    expect(formatINR(274000)).toBe("₹2,74,000");
    expect(formatINR(-1000)).toBe("−₹1,000");
  });

  it("uses the L / Cr short form on cards", () => {
    expect(formatINRShort(274000)).toBe("₹2.74L");
    expect(formatINRShort(300000)).toBe("₹3L");
    expect(formatINRShort(950)).toBe("₹950");
  });

  it("formats ratios as percentages", () => {
    expect(formatPercent(0.875)).toBe("87.5%");
    expect(formatPercent(2050 / 2200)).toBe("93.2%");
  });
});

describe("division safety (never NaN or Infinity in the UI)", () => {
  it("returns null for a zero denominator", () => {
    expect(safeDivide(42000, 0)).toBeNull();
  });

  it("shows an em dash for missing values", () => {
    expect(formatINR(safeDivide(42000, 0))).toBe("—");
    expect(formatPercent(NaN)).toBe("—");
    expect(formatIndianNumber(Infinity)).toBe("—");
  });

  it("divides normally otherwise", () => {
    expect(safeDivide(42000, 390)).toBeCloseTo(107.69, 2);
  });
});
