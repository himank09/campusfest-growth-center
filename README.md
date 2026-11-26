# CampusFest Growth Center

A working analytics dashboard, campaign management tool and embedded AI Growth Analyst for the (fictional) CampusFest 2025 attendee-growth campaign. Built for Part 2 of the RISA Labs Growth APM take-home (Challenge A).

> **Status: work in progress (milestone 1 of 9, scaffold).** This README is written as the product is built. The final version will cover research, assumptions, detailed calculations, data sources, the prioritisation framework, setup, tools used and known limitations.

- **Setup:** see [SETUP.md](SETUP.md)
- **Implementation decisions:** see [DECISIONS.md](DECISIONS.md)

## Tech stack

Next.js (App Router, TypeScript) · Tailwind CSS + shadcn/ui · Recharts · Supabase (Postgres) · Google Gemini (`@google/genai`, function calling) · zod · Vitest · Playwright · Vercel.

## Project layout

```
data/                  Attendee_Dataset.xlsx (the original synthetic dataset)
scripts/               seed script (reads the Excel file into Supabase)
supabase/migrations/   SQL migrations: raw tables, working tables, metric functions
src/app/               pages and API routes
src/components/        UI components (shadcn/ui in components/ui)
src/lib/metrics/       metric functions (the single source of truth for every number)
src/lib/db/            server-side Supabase client
src/lib/ai/            chatbot tools and prompts
tests/unit/            Vitest unit tests (including the golden values)
tests/integration/     API + database tests
tests/e2e/             Playwright browser tests
tests/chatbot/         chatbot evaluation script
```
