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
