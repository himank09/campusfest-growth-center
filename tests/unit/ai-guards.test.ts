import { describe, expect, it } from "vitest";
import { calculate } from "@/lib/ai/calculate";
import { checkSql } from "@/lib/ai/sql-guard";

describe("calculate (safe evaluator, no eval)", () => {
  it("does the brief's sums", () => {
    expect(calculate("(93000 + 59000) / 274000 * 100")).toBeCloseTo(55.474, 3); // Q9
    expect(calculate("30000/80.519481 - 30000/273.529412")).toBeCloseTo(262.9, 1); // Q12
    expect(calculate("2050 / 2200")).toBeCloseTo(0.9318, 4);
  });
  it("supports precedence, unary minus, powers, percent, ₹ and commas, functions", () => {
    expect(calculate("2 + 3 * 4")).toBe(14);
    expect(calculate("-(2 + 3) ^ 2")).toBe(-25);
    expect(calculate("2 ^ 3 ^ 2")).toBe(512);
    expect(calculate("50% * 680")).toBe(340);
    expect(calculate("₹2,74,000 - ₹2,40,000")).toBe(34000);
    expect(calculate("round(1925/2800*100, 2)")).toBe(68.75);
    expect(calculate("max(1, 7, 3) + min(4, 2)")).toBe(9);
    expect(calculate("93000 × 2 ÷ 4 − 1")).toBe(46499);
  });
  it("rejects anything that is not arithmetic", () => {
    expect(() => calculate("process.exit()")).toThrow();
    expect(() => calculate("alert(1)")).toThrow(/Unknown function/);
    expect(() => calculate("1/0")).toThrow(/Division by zero/);
    expect(() => calculate("2 +")).toThrow();
    expect(() => calculate("(1 + 2")).toThrow();
    expect(() => calculate("1 2")).toThrow();
    expect(() => calculate("constructor")).toThrow();
  });
});

describe("query_data SQL guard", () => {
  it("allows SELECTs on whitelisted views, incl. CTEs and joins", () => {
    expect(checkSql("select count(*) from v_people where person_type = 'external'").ok).toBe(true);
    expect(checkSql("with x as (select * from v_checkins) select count(*) from x join v_people p using (person_id);").ok).toBe(true);
  });
  it("rejects INSERT, UPDATE, DELETE, DROP", () => {
    for (const s of ["insert into v_tasks values (1)", "update v_tasks set title='x'", "delete from v_tasks", "drop table tasks"]) {
      expect(checkSql(s).ok).toBe(false);
    }
  });
  it("rejects multiple statements and data-modifying CTEs", () => {
    expect(checkSql("select 1 from v_people; drop table people").ok).toBe(false);
    expect(checkSql("with x as (delete from tasks returning *) select * from x").ok).toBe(false);
  });
  it("rejects non-whitelisted tables and system catalogs", () => {
    expect(checkSql("select * from people")).toMatchObject({ ok: false, error: expect.stringMatching(/not queryable/) });
    expect(checkSql("select * from raw_people").ok).toBe(false);
    expect(checkSql("select * from pg_roles").ok).toBe(false);
    expect(checkSql("select * from information_schema.tables").ok).toBe(false);
    expect(checkSql("select fn_reset_working_data(false)").ok).toBe(false);
    expect(checkSql("select * from chat_messages").ok).toBe(false);
  });
});
