# Setup guide (beginner-friendly)

> **Draft.** Steps 1–6 are ready now. The rest is filled in as each milestone lands.

You need about 20 minutes. You will create two free accounts (Supabase, and later Google AI Studio and Vercel) and put their keys into one local file, `.env.local`. **Keys never go into chat, into Git, or into any file other than `.env.local` (and later, Vercel's settings page).**

---

## 1. Install the tools

1. **Node.js LTS**: https://nodejs.org → download the **LTS** installer → run it with the default options.
   (On this laptop it's already installed: Node 26.)
2. **Git**: already installed.
3. **VS Code**: https://code.visualstudio.com (optional but recommended).
4. Open a **new** PowerShell window and check:
   ```powershell
   node -v
   ```
   You should see a version like `v24.x` or `v26.x`.

## 2. Create the Supabase project (the database)

1. Go to https://supabase.com → **Start your project** → **Continue with GitHub**, and approve.
2. If asked, create an **organization** (any name, plan **Free**).
3. Click **New project**:
   - **Name:** `campusfest-growth-center`
   - **Database password:** click **Generate a password**, then **copy it into a password manager or a private note**. You'll need it in step 3 (migrations).
   - **Region:** **South Asia (Mumbai)** / `ap-south-1` if it's offered, otherwise the nearest one.
   - Click **Create new project** and wait 1–2 minutes until the dashboard loads.
4. Create your local env file. In PowerShell, inside the `campusfest-growth-center` folder:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Open `.env.local` in VS Code.
5. In Supabase, click **Project Settings** (gear icon, bottom left) → **API** (it may be under **Data API** / **API Keys**).
   - Copy **Project URL** (looks like `https://abcdefgh.supabase.co`) → paste it after `NEXT_PUBLIC_SUPABASE_URL=` in `.env.local`.
   - Find the **service_role** key (in newer dashboards: **API Keys** → **Legacy API keys** tab → `service_role` → **Reveal**, or a **Secret key** starting `sb_secret_`). Copy it → paste after `SUPABASE_SERVICE_ROLE_KEY=`.
6. Save `.env.local`.

> **Why the service_role key is secret:** it can read and change *everything* in the database, ignoring all permissions. The app only uses it on the server. `.gitignore` already blocks `.env.local` from Git. Never paste it into chat, a screenshot, or GitHub. If it ever leaks, go to the same page and rotate it.

Leave `GEMINI_API_KEY`, `GEMINI_MODEL` and `APP_PASSWORD` empty for now. (`APP_PASSWORD`, if set, puts a shared-password sign-in page in front of the whole app; empty = open.)

> **Check:** the file must be called exactly `.env.local` (not `.env.local.txt`, not `.env.example`) and sit in the `campusfest-growth-center` folder, next to `package.json`. In VS Code, the tab should show no dot (unsaved) marker after you press **Ctrl+S**.

## 3. Connect the setup scripts to the database (`DATABASE_URL`)

The migration and seed scripts need a direct Postgres connection. (The web app itself doesn't; it only uses the two keys above. `DATABASE_URL` is never added to Vercel.)

1. In the Supabase dashboard for your project, click the **Connect** button at the top of the page.
2. Choose the **Connection string** tab, Type **URI**, and under **Session pooler** copy the string. It looks like:
   `postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`
   (Use the **Session pooler**, not "Direct connection": the direct one needs IPv6, which many home networks don't have.)
3. In `.env.local`, add a new line `DATABASE_URL=` and paste the string after it.
4. Replace `[YOUR-PASSWORD]` (including the square brackets) with the database password you saved in step 2.3. If you lost it: Supabase → **Project Settings → Database → Reset database password**.
5. Save the file.

## 4. Create the tables and load the data

In PowerShell, inside the `campusfest-growth-center` folder:

```powershell
npm run db:migrate
```
This applies every file in `supabase/migrations/` that hasn't been applied yet. Expect `Applying 0001_schema.sql ... ok` and so on.

```powershell
npm run seed
```
This reads `data/Attendee_Dataset.xlsx`, copies every sheet into the `raw_*` tables, then builds the cleaned working tables. It prints a table of counts. These must match:

| Table | raw | working |
|---|---|---|
| daily_marketing | 483 | 481 |
| people | 3685 | 3685 |
| interactions | 11650 | 11650 |
| registrations | 2840 | 2840 |
| registration_history | 5911 | 5907 |
| checkins | 3390 | 3370 |

and people by type: external 3625, internal 40, staff 10, test 10.

```powershell
npm test
```
With `DATABASE_URL` set, the database tests run too (none skipped).

> **Heads-up:** the changed-data tests edit the database and then restore it, and one of them runs "Reset to original data". So running `npm test` throws away any manual edits you made to campaigns, daily metrics or targets (tasks are kept). Don't run it in the middle of a demo you've prepared.

Re-running `npm run seed` is safe: it rebuilds the data and keeps your tasks.

**Fallback (if `npm run db:migrate` can't connect):** open Supabase → **SQL Editor** → **New query**, paste the contents of each file in `supabase/migrations/` **in order** (0001, 0002, ...), and click **Run** for each. (The Supabase CLI also works: `npx supabase link` then `npx supabase db push`.) The seed still needs `DATABASE_URL`.

## 5. Gemini API key (the AI analyst)

1. Go to https://aistudio.google.com → sign in with Google → **Get API key** → **Create API key** → copy it.
2. In `.env.local`: paste it after `GEMINI_API_KEY=`.
3. Set the model and fallbacks (these are names, not secrets):
   ```
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_FALLBACK_MODELS=gemini-3.1-flash-lite,gemini-3.5-flash,gemini-3.8-flash,gemini-3.7-flash,gemini-3.6-flash
   ```
   The app tries the main model first and moves to the next one when a model is overloaded or out of quota.
4. **How to check current model names:** Google AI Studio → the model picker shows the names (e.g. "Gemini 3.5 Flash" = `gemini-3.5-flash`), or see https://ai.google.dev/gemini-api/docs/models. Model names change over time; Flash models are fast and cheap.

### Free tier vs billing (important)

On the **free tier, each model allows only about 20 requests per day**, and one chatbot answer uses 2–4 requests (the model calls data tools, then answers). That's enough to try it, not enough to evaluate it or for graders. To lift the limit:

1. https://aistudio.google.com → **Settings** (or the key's project) → **Billing** → **Set up billing** / **Upgrade** to the paid tier, and add a payment method in Google Cloud.
2. Optional but recommended: in Google Cloud Console → **Billing → Budgets & alerts** → create a budget (e.g. ₹500) with email alerts.
3. Nothing changes in the code or `.env.local`: the same key simply gets higher limits.

Cost: Flash models cost a small fraction of a rupee per question; a full evaluation run (~35 questions) costs well under ₹10.

## 6. Run the app locally

```powershell
npm install
```
```powershell
npm run dev
```
Open http://localhost:3000. You should see a header with the page links. **Data** (http://localhost:3000/data) shows row counts, duplicates ignored, excluded people and the searchable field guide. Other links show a 404 page until their milestones are built.

Useful commands:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app at http://localhost:3000 |
| `npm test` | Runs the unit tests |
| `npm run lint` | Checks code style |
| `npm run typecheck` | Checks TypeScript types |
| `npm run db:migrate` | Applies new database migrations |
| `npm run seed` | Reloads the original dataset (keeps tasks) |
| `npm run test:e2e` | Browser tests with a mocked AI (first time: `npx playwright install chromium`) |
| `npm run eval:chat` | Runs the chatbot evaluation against the running app (needs `npm run dev` and a Gemini key) |

## 7. Deploy to Vercel

*Coming in milestone 9.*

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `node` is not recognised | Close and reopen PowerShell after installing Node.js. |
| "Missing or invalid environment variables" | `.env.local` is missing a value or has a typo in the name. Compare it with `.env.example`. |
| `npm run db:migrate` says "DATABASE_URL is not set" | Step 3: the line is missing from `.env.local`, or the file isn't saved. |
| "password authentication failed" | The password in `DATABASE_URL` is wrong, or `[YOUR-PASSWORD]` (with brackets) is still in it. |
| Seed counts don't match the table in step 4 | Don't edit anything. Note the numbers and ask. |
| Analyst says "Today's free Gemini quota is used up" | Free tier is ~20 requests/model/day. Wait until it resets (around 13:30 IST) or enable billing (step 5). Dashboards keep working. |
| Analyst says the model is overloaded | Google's servers are busy; retry. The app already falls back to the other models in `GEMINI_FALLBACK_MODELS`. |
| Supabase project "paused" | Free projects pause after a week of no use. Open the Supabase dashboard and click **Restore project**. |
