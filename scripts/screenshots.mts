// npm run screenshots  (with `npm run dev` running) → docs/screenshots/*.png for the README.
import { chromium } from "@playwright/test";

const BASE = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3000";
const shots: [string, string, (p: import("@playwright/test").Page) => Promise<void>][] = [
  ["measure", "/", async () => {}],
  ["diagnose", "/campaigns", async () => {}],
  ["campaign-detail", "/campaigns/C02", async () => {}],
  ["decide", "/decide", async () => {}],
  ["manage-tasks", "/manage?tab=tasks", async () => {}],
  ["data", "/data", async () => {}],
  ["analyst", "/analyst", async (p) => {
    await p.getByRole("button", { name: "New chat" }).click();
    const box = p.getByRole("textbox", { name: "Ask the analyst" });
    await box.fill("Paid Social isn't working, what should we do?");
    await box.press("Enter");
    await p.getByText(/Show the data used/).last().waitFor({ timeout: 120_000 });
  }],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
const only = process.env.ONLY?.split(",");
for (const [name, path, act] of shots.filter(([n]) => !only || only.includes(n))) {
  await page.goto(BASE + path);
  await page.waitForLoadState("networkidle");
  await act(page);
  await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: name !== "analyst" });
  console.log("saved", name);
}
await browser.close();
