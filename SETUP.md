# Setup guide (beginner-friendly)

> **Draft.** Steps 1, 2 and 6 are ready now. The rest is filled in as each milestone lands.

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

Leave `GEMINI_API_KEY`, `GEMINI_MODEL` and `APP_PASSWORD` empty for now.

## 3. Run the database migrations

*Coming in milestone 2.*

## 4. Load the data (seed)

*Coming in milestone 2.* `npm run seed` reads `data/Attendee_Dataset.xlsx` and prints row counts.

## 5. Gemini API key (the AI analyst)

*Coming in milestone 7.*

## 6. Run the app locally

```powershell
npm install
```
```powershell
npm run dev
```
Open http://localhost:3000. Right now you should see a header with the page links and a card that says **"Scaffold is running"**. (The other links show a 404 page until their milestones are built.)

Useful commands:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app at http://localhost:3000 |
| `npm test` | Runs the unit tests |
| `npm run lint` | Checks code style |
| `npm run typecheck` | Checks TypeScript types |

## 7. Deploy to Vercel

*Coming in milestone 9.*

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `node` is not recognised | Close and reopen PowerShell after installing Node.js. |
| "Missing or invalid environment variables" | `.env.local` is missing a value or has a typo in the name. Compare it with `.env.example`. |
| Supabase project "paused" | Free projects pause after a week of no use. Open the Supabase dashboard and click **Restore project**. |
