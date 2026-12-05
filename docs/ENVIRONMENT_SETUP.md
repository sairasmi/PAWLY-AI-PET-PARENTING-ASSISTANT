# ENVIRONMENT_SETUP.md

Status: Approved
Last updated: 2026-12-04

**Never commit real secrets.** `.env` is gitignored; `.env.example` holds
placeholders only. The Bolt workspace already provisions Supabase variables
automatically — do not hand-edit `.env` for Supabase values.

## Variables

| Variable | Used by | When needed | Placeholder in `.env.example` |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Client | Phase 3+ | `https://YOUR_PROJECT_REF.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Client | Phase 3+ | `your-anon-key` |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Functions only | Phase 8 | `your-service-role-key` |
| `OPENAI_API_KEY` | AI Care Planner server routes (Vercel env; locally `.env.local`) | Phase 9 | `your-openai-api-key` |
| `OPENAI_MODEL` (optional) | AI Care Planner server routes | Phase 9 | default `gpt-4o-mini` |
| `OPENAI_MAX_OUTPUT_TOKENS` (optional) | AI Care Planner server routes | Phase 9 | default `1800` (300–4000) |
| `OPENAI_TIMEOUT_MS` (optional) | AI Care Planner server routes | Phase 9 | default `25000` (5000–55000) |

Rules:

- Only `VITE_`-prefixed variables reach the client bundle. Nothing secret
  may be `VITE_`-prefixed.
- `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` are set as **Edge
  Function secrets** (Supabase dashboard or deploy tooling), never in
  `.env`, never in the repo.
- The anon key is safe to expose only because RLS is enabled on every
  table before any client reads data.

## Setup steps

1. `npm install`
2. `cp .env.example .env` and replace placeholders when the relevant
   phase lands (Phase 3 for client vars).
3. `npm run dev` — development server.
4. `npm run build` — production build; `npm run preview` to serve it.
5. `npm run typecheck` / `npm run lint` — quality gates.

## Phase gating

- Phases 1–2 run with no real credentials (tokens are placeholders).
- Phase 3 requires a Supabase project (provisioned automatically in Bolt).
- Phase 9 (AI Care Planner) requires `OPENAI_API_KEY` in the Vercel
  project's Environment Variables (Production + Preview), without a
  `VITE_` prefix, and an OpenAI account with API credit. The Vercel
  Functions read `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (or
  `SUPABASE_URL` / `SUPABASE_ANON_KEY`) from the same environment.
- Local development: put `OPENAI_API_KEY=...` in `.env.local` (ignored by
  git). **Do not put it in `.env`: `.env` is tracked by git in this repo.**
  `npm run dev` serves `/api/*` through a dev-only Vite middleware.
