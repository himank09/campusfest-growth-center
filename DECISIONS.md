# Decisions log

Small implementation choices made while building, with the reason. Anything that changes scope is asked first, not logged here.

| # | Date | Decision | Why |
|---|---|---|---|
| 1 | 2026-11-26 | The app lives in `campusfest-growth-center/`, a subfolder next to the assignment PDF and the original `Datasets/` folder. | Keeps the assignment PDF and the Sponsor dataset out of the Git repo. |
| 2 | 2026-11-26 | The dataset is copied to `data/Attendee_Dataset.xlsx` (underscore, not space) and committed. | The brief's path; the data is synthetic, and the seed script and graders need it. |
| 3 | 2026-11-26 | Next.js **16.4** (the current `create-next-app` default) with Cache Components on. | Current stable version. Note that in Next 16, "middleware" is renamed **proxy** (`src/proxy.ts`); the password gate will use it. |
| 4 | 2026-11-26 | shadcn/ui "base-nova" style (built on Base UI), the current shadcn default. | Default from `shadcn init`; no custom theming. |
| 5 | 2026-11-26 | `@types/node` pinned to `^24`. | Vitest 5 requires Node types ≥ 22; Node 24 is the LTS that Vercel and CI use. |
| 6 | 2026-11-26 | Vitest runs with `TZ=UTC`. | Vercel runs in UTC. Running tests in UTC catches any date maths that silently relies on the laptop being in IST. |
| 7 | 2026-11-26 | Env vars are validated with zod in `src/lib/env.ts`, which imports `server-only`. | A missing key gives a clear error, and the build fails if a browser component ever tries to import a secret. |
| 8 | 2026-11-26 | npm 11's install-script prompt for `esbuild` and `protobufjs` is left unapproved. | Both work without their postinstall step (esbuild ships its binary as an optional dependency). Revisit if a build breaks. |
| 9 | 2026-11-26 | Metric maths will live in **Postgres functions** taking `snapshot_ts` (milestone 3), called by the dashboard, the decision page and the chatbot via `supabase.rpc`. | One source of truth, and the database does the counting instead of shipping ~30k rows to the server on every request. |
| 10 | 2026-11-26 | Local scripts use a direct Postgres connection (`DATABASE_URL`, Session pooler) through `pg`; the app never does. `npm run db:migrate` applies `supabase/migrations/*.sql` in order and records them in `_migrations`. | SQL migrations and functions need a real SQL connection. Keeping it out of Vercel means the database password never leaves the laptop. |
| 11 | 2026-11-26 | The seed script is TypeScript (`exceljs`), not Python. | One toolchain (`npm run seed`); no pandas install. The same parser is used by the tests. |
| 12 | 2026-11-26 | Deduplication lives in one SQL function, `fn_reset_working_data`, which keeps the **first** row (lowest `_row_number`) per source ID. The seed and the "Reset to original data" button both call it. | One definition of cleaning. Raw tables keep every copy, so `/data` can show "N duplicate rows ignored". |
| 13 | 2026-11-26 | Working tables drop the denormalised `campaign_name` / `owner_name` columns and look names up by ID. | Renaming a campaign or owner then updates everywhere at once. |
| 14 | 2026-11-26 | Seeded campaigns get `status = 'ended'` and `planned_budget_inr = null`. | Both are management fields that don't exist in the source; every planned end (13 Apr 2025) has passed, and no planned budget is given, so none is invented. |
| 15 | 2026-11-26 | Reset upserts campaigns C01–C07 (so linked tasks keep their link) and deletes campaigns added in the app (their tasks stay, with no campaign). Assumptions and decision rules are **not** reset. | Tasks survive a reset as the brief requires. Assumptions and rules are planning configuration, not source data. |
| 16 | 2026-11-26 | Row-level security is on for every table with no policies; functions have `execute` revoked from `anon`/`authenticated`; views use `security_invoker`. | The app only uses the service role on the server. If the public anon key ever leaked, it could read or change nothing. |
| 17 | 2026-11-26 | Pages read data at request time (`connection()` + `<Suspense>`), not from a build-time cache. | Edits must show up immediately. Caching can be added later with tag revalidation if speed needs it. |
| 18 | 2026-11-27 | The Supabase project is in **Sydney (`ap-southeast-2`)**, not Mumbai. Kept rather than recreated. | Mumbai wasn't offered at creation. Metrics run inside Postgres, so the extra ~0.1–0.2 s per request is acceptable. Vercel functions will be set to Sydney (`syd1`) at deploy so the app sits next to the database. |
| 19 | 2026-11-27 | `/data` shows both the covered snapshot range (15 Jan–20 Apr, from the Event sheet) and the first/last dated record (20 Jan–18 Apr). | They differ: the first campaign activity is 20 Jan and the last record is a credit on 18 Apr. Showing one alone would mislead. |
