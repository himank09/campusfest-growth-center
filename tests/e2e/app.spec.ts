// End-to-end tests (brief §9): real browser, real database, mocked language model.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

// The tests revert every data change, but their audit trail (change log, chats, AI proposals)
// would stay behind and make the live analyst add an "edits were made" note to answers.
// Remove only the rows written while this run was going.
let runStartedAt: Date;
test.beforeAll(() => {
  runStartedAt = new Date();
});
test.afterAll(async () => {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    /* env already set (e.g. CI) */
  }
  if (!process.env.DATABASE_URL) return;
  const { default: pg } = await import("pg");
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    for (const [table, col] of [["ai_actions", "created_at"], ["chat_messages", "created_at"], ["chat_sessions", "created_at"], ["change_log", "at"]]) {
      await db.query(`delete from ${table} where ${col} >= $1`, [runStartedAt]);
    }
  } finally {
    await db.end();
  }
});

async function kpi(page: Page, title: string) {
  // The big number on the KPI card with this title.
  const card = page.locator("[data-slot=card]", { hasText: title }).first();
  return card.locator("[data-slot=card-title]").first();
}

test("dashboard shows the golden KPIs, and changing the snapshot date updates them", async ({ page }) => {
  await page.goto("/");
  await expect(await kpi(page, "Identified external people")).toHaveText("3,625");
  await expect(await kpi(page, "Registered external people")).toHaveText("2,800");
  await expect(await kpi(page, "Verified unique visitors")).toHaveText("2,050");
  await expect(await kpi(page, "Spend vs budget")).toHaveText("₹2,74,000");
  await expect(page.getByText("Target version: Attendee revised plan").first()).toBeVisible();

  await page.locator("#snapshot-date").fill("2025-02-28");
  await expect(page).toHaveURL(/date=2025-02-28/);
  await expect(await kpi(page, "Identified external people")).toHaveText("1,614");
  await expect(await kpi(page, "Registered external people")).toHaveText("1,114");
  await expect(await kpi(page, "Verified unique visitors")).toHaveText("0");
  await expect(await kpi(page, "Spend vs budget")).toHaveText("₹1,35,350");
  await expect(page.getByText("Target version: Attendee launch plan").first()).toBeVisible();
  await expect(page.getByText("Projection based on assumptions.")).toBeVisible();
});

test("out-of-range snapshot dates are clamped with a notice", async ({ page }) => {
  await page.goto("/?date=2026-01-01");
  await expect(page.getByRole("status")).toContainText("Data ends on 2025-04-20");
  await expect(await kpi(page, "Verified unique visitors")).toHaveText("2,050");
});

test("editing a spend row updates the dashboard and the campaign table, then reverting restores them", async ({ page }) => {
  await page.goto("/campaigns/C02");
  const row = page.getByRole("row", { name: /2025-04-11/ });
  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("spinbutton", { name: "Spend ₹ (net)" }).fill("10000");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Row saved")).toBeVisible();

  try {
    await page.goto("/");
    await expect(await kpi(page, "Spend vs budget")).toHaveText("₹2,84,000");
    await page.goto("/campaigns");
    // the main campaign-table row (its name includes "C02 · owner")
    const c02 = page.getByRole("row", { name: /Paid Social C02/ });
    await expect(c02).toContainText("₹1,03,000");
    await expect(c02).toContainText("₹302.9");
    await page.goto("/manage?tab=log");
    await expect(page.getByRole("row", { name: /marketing_spend_inr/ }).first()).toContainText("10000");
  } finally {
    await page.goto("/campaigns/C02");
    await page.getByRole("row", { name: /2025-04-11/ }).getByRole("button", { name: "Edit" }).click();
    await page.getByRole("spinbutton", { name: "Spend ₹ (net)" }).fill("0");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Row saved")).toBeVisible();
  }
  await page.goto("/");
  await expect(await kpi(page, "Spend vs budget")).toHaveText("₹2,74,000");
});

test("create a task from a Decide recommendation; it persists after reload; delete it", async ({ page }) => {
  await page.goto("/decide");
  const c02 = page.getByRole("row", { name: /Paid Social Arjun Verma/ });
  await expect(c02).toContainText("Stop");
  await c02.getByRole("link", { name: "Create task from this recommendation" }).click();
  await expect(page.locator("#task-title")).toHaveValue("Stop: Paid Social");
  await expect(page.locator("#task-owner_id")).toHaveValue("T04");
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByText("Task created")).toBeVisible();

  await page.goto("/manage?tab=tasks");
  const taskRow = page.getByRole("row", { name: /Stop: Paid Social/ });
  await expect(taskRow).toBeVisible();
  await page.reload();
  await expect(taskRow).toBeVisible(); // persisted

  // Board view shows it too, with its status.
  await page.getByRole("button", { name: "Board" }).click();
  await expect(page.getByText("Stop: Paid Social").first()).toBeVisible();
  await page.getByRole("button", { name: "List" }).click();

  await taskRow.getByRole("button", { name: "Delete" }).click();
  await taskRow.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("Task deleted")).toBeVisible();
  await expect(page.getByRole("row", { name: /Stop: Paid Social/ })).toHaveCount(0);
});

test("AI analyst panel answers from data and the confirm card creates exactly one tracked task (mock model)", async ({ page }) => {
  await page.goto("/campaigns");
  await page.getByRole("button", { name: "Ask the analyst" }).click();
  const panel = page.getByRole("dialog", { name: "AI Growth Analyst" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "New chat" }).click();

  const box = panel.getByRole("textbox", { name: "Ask the analyst" });
  await box.fill("How many people attended?");
  await box.press("Enter");
  await expect(panel.getByText(/Verified unique external visitors: 2050/)).toBeVisible();
  await panel.getByText(/Show the data used/).last().click();
  await expect(panel.getByText(/get_overview/).first()).toBeVisible();

  await box.fill("Create a task for Arjun about Paid Social");
  await box.press("Enter");
  const card = panel.getByRole("group", { name: "Proposed task awaiting confirmation" });
  await expect(card).toBeVisible();
  // Nothing is created before confirming.
  await page.request.get("/api/export/tasks").then(async (r) => expect(await r.text()).not.toContain("Review Paid Social show-up"));
  await card.getByRole("button", { name: "Confirm and create task" }).dblclick(); // double click → still one task
  await expect(panel.getByText(/Task #\d+ created/)).toBeVisible();

  await page.goto("/manage?tab=tasks");
  const rows = page.getByRole("row", { name: /Review Paid Social show-up/ });
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("AI");
  await rows.first().getByRole("button", { name: "Delete" }).click();
  await rows.first().getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText("Task deleted")).toBeVisible();
});

test("manage pages validate input (owner required, negative counts rejected)", async ({ page }) => {
  await page.goto("/manage?tab=tasks");
  await page.getByRole("button", { name: "New task" }).click();
  await page.locator("#task-title").fill("x");
  // Owner and due date are required: Create stays disabled.
  await expect(page.getByRole("button", { name: "Create task" })).toBeDisabled();

  await page.goto("/manage?tab=daily&campaign=C06");
  await page.getByRole("button", { name: "Add day" }).click();
  await page.locator("#d-date-new").fill("2025-04-19");
  await page.getByRole("spinbutton", { name: "Impressions" }).fill("-5");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Cannot be negative")).toBeVisible();
});

for (const path of ["/", "/campaigns", "/campaigns/C02", "/decide", "/manage", "/manage?tab=targets", "/data", "/analyst"]) {
  test(`accessibility: no serious or critical axe violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });
}
