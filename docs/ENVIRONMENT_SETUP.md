# ENVIRONMENT_SETUP.md

Status: Approved
Last updated: 2026-12-06

**Never commit real secrets.** `.env`, `.env.*` (except `.env.example`) and
`*.local` are gitignored and, since Phase 10, `.env` is no longer tracked;
`.env.example` holds placeholders only. The Bolt workspace already provisions Supabase variables
automatically — do not hand-edit `.env` for Supabase values.

## Variables

| Variable | Used by | When needed | Placeholder in `.env.example` |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Client | Phase 3+ | `https://YOUR_PROJECT_REF.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Client | Phase 3+ | `your-anon-key` |
| `OPENAI_API_KEY` | AI Care Planner server routes (Vercel env; locally `.env.local`) | Phase 9 | `your-openai-api-key` |
| `OPENAI_MODEL` (optional) | AI Care Planner server routes | Phase 9 | default `gpt-4o-mini` |
| `OPENAI_MAX_OUTPUT_TOKENS` (optional) | AI Care Planner server routes | Phase 9 | default `1800` (300–4000) |
| `OPENAI_TIMEOUT_MS` (optional) | AI Care Planner server routes | Phase 9 | default `25000` (5000–55000) |

Rules:

- Only `VITE_`-prefixed variables reach the client bundle. Nothing secret
  may be `VITE_`-prefixed.
- No service-role key is used anywhere: every server route acts as the
  signed-in user, so RLS always applies.
- `OPENAI_API_KEY` lives only in the Vercel project's Environment
  Variables (and locally in `.env.local`), never in the repo.
- Because `.env` is no longer committed, the Vercel project must define
  `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` itself (Production and
  Preview) — the build reads them at build time.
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
  git). Local Supabase values go in `.env` (also ignored).
  `npm run dev` serves `/api/*` through a dev-only Vite middleware.
