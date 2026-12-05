# ARCHITECTURE.md

Status: Approved for hackathon V1
Last updated: 2026-12-04

## 1. Overview

Pawly is a single-page React application talking directly to a Supabase
backend (PostgreSQL, Auth, Storage) through TanStack Query. Privileged or
secret-bearing operations — the OpenAI care-plan generation and routine
activation — run in Vercel Functions (`api/*.ts`, DECISIONS_LOG #26) that
act as the signed-in user, so RLS still applies.

```
Browser (React SPA)
  │  supabase-js (auth + postgres + storage, RLS enforced)
  │  TanStack Query (cache, mutations, optimistic updates)
  ▼
Supabase
  ├── Auth (email/password)
  ├── Postgres + RLS (owner-scoped rows)
  ├── Storage (pet photos, vaccination attachments)
  └── (no Edge Functions — Bolt-managed project)

Vercel Functions (api/*.ts, same origin as the SPA)
  ├── generate-care-plan  → OpenAI chat completion, returns validated JSON proposal
  └── activate-care-plan  → re-validates + writes care_tasks with the user's JWT
```

## 2. Frontend architecture

- **React Router** defines route groups: public (landing, sign-in,
  sign-up, reset) and protected (dashboard, pets, care, health,
  appointments, AI planner, settings) inside an `AppShell` layout with the
  auth guard.
- **TanStack Query** is the single data-access layer. Each feature exposes
  query hooks (`usePets`, `useCareTasks`, …) and mutation hooks. No raw
  `supabase.from()` calls inside components — components call hooks.
- **React Hook Form + Zod**: every form is defined with a Zod schema in the
  feature's `schemas/` folder; the same schema types drive form and API
  payloads.
- **Feature modules** own their components, hooks, services, schemas and
  types (see `PROJECT_STRUCTURE.md`). Cross-feature sharing happens through
  `components/shared` and `lib`.
- **Providers** (`app/providers.tsx`): QueryClient, router, toaster.

### State strategy

| State | Where it lives |
| --- | --- |
| Server data | TanStack Query cache |
| Auth session | Supabase session + a lightweight `useSession` hook |
| Active pet | Router context (`/pets/:petId/...` routes), not global state |
| Forms | React Hook Form |
| UI (dialogs, drawers) | Local component state |

## 3. Supabase backend architecture

- **Auth:** Supabase email/password. Email confirmation enabled. Session
  tokens held by supabase-js; the app never inspects or trusts
  `user_metadata` for authorization decisions.
- **Database:** PostgreSQL with Row Level Security enabled on every table.
  Every user-owned table carries `user_id uuid not null default auth.uid()`
  and policies scope all verbs to `user_id = auth.uid()`. Details in
  `DATABASE_SCHEMA.md` and `SECURITY_AND_RLS.md`.
- **Storage:** buckets `pet-photos` and `pet-documents`, both private.
  Object paths are prefixed with the user's id; storage policies mirror
  RLS ownership. Client uploads use a presigned-free direct upload through
  supabase-js with server-validated MIME types and size limits.
- **Server routes:** Vercel Functions in `api/` (handlers in
  `src/features/ai-care-planner/server/`). They verify the caller's JWT,
  query Supabase *as that user* (no service-role key exists anywhere),
  validate all input with Zod, and return generic errors. The OpenAI key
  lives only in Vercel environment variables, never in client code.

## 4. Database layer

Tables (full definitions in `DATABASE_SCHEMA.md`):

`profiles` → `pets` → (`feeding_schedules`, `walking_schedules`,
`care_tasks`, `vaccinations`, `grooming_activities`, `appointments`) →
`care_task_completions` (per-day completion ledger for care tasks).

Design rules:

- Every table: `id uuid primary key default gen_random_uuid()`,
  `created_at timestamptz not null default now()`, `updated_at`.
- Ownership through `user_id` FK to `auth.users`; pets additionally
  referenced by child rows through `pet_id` for query convenience, with a
  trigger keeping `user_id` consistent.
- Completion state is a ledger (`care_task_completions` with unique
  `(care_task_id, due_date)`), not a boolean on the task, so history is
  preserved.
- Soft delete (`deleted_at`) on `pets` only; child rows of a deleted pet
  are filtered by join.

## 5. Authentication flow

1. Sign-up: client calls `supabase.auth.signUp`; Supabase sends a
   confirmation email.
2. Confirmation link returns the user to the app; `onAuthStateChange`
   updates the session.
3. Protected routes are wrapped by an `AuthGuard` that reads the session
   state and redirects unauthenticated users to `/signin`, preserving the
   intended location.
4. `profiles` rows are created by a database trigger on
   `auth.users` insert (idempotent), so a profile always exists after
   confirmation.
5. Sign-out clears the session and the QueryClient cache.

## 6. Storage

- Private buckets only; no public URLs.
- Path convention: `{user_id}/{pet_id}/{filename}` for pet photos,
  `{user_id}/{vaccination_id}/{filename}` for documents.
- Uploads happen after the owning row exists, so policies can validate
  ownership from the path prefix.

## 7. OpenAI integration

- Model: `gpt-4o-mini` (cost-effective, JSON mode capable). Configured as
  the `OPENAI_MODEL` Vercel environment variable.
- Request flow: client POSTs a minimal, validated payload (pet id) to
  `generate-care-plan` → function fetches the pet server-side with the
  service role (after verifying the caller owns the pet) → builds the
  prompt → calls OpenAI with JSON response format → validates the response
  with Zod → returns the proposal. The client never talks to OpenAI
  directly.
- Full contract in `API_AND_FUNCTION_CONTRACTS.md`; safety rules in
  `AI_CARE_PLANNER.md`.

## 8. Data flow (example: completing a care task)

1. Dashboard renders today's checklist from `useCareTasks(petId, date)`
   (TanStack Query cache).
2. Toggle calls mutation → optimistic cache update →
   upsert/delete row in `care_task_completions`.
3. On error, cache rolls back and a toast explains the failure.
4. Weekly chart reads the same cache — one source of truth.

## 9. Error handling

- Services throw typed errors; mutations surface a single toast via a
  shared error handler. Server routes always return
  `{ error: { code, message } }` with generic messages; detailed logging
  stays server-side.
