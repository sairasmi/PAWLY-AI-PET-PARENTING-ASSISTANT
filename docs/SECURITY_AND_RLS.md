# SECURITY_AND_RLS.md

Status: Approved for V1 (enforced from Phase 3 — live as of migration `20261204175747_20261204_000001_create_pawly_schema`)
Last updated: 2026-12-04

> **Phase 3 implementation notes (deviations from the original sketch):**
> - Email confirmation is **OFF** during the hackathon build (per platform default
>   and project decision); flip it on before any real users sign up.
> - `pets_insert` additionally requires `deleted_at IS NULL` so a pet can never be
>   created pre-deleted.
> - `pets_delete` (and the DELETE policies of child tables) deliberately ignore
>   `deleted_at` so an owner can hard-delete a soft-deleted pet and its orphans.
> - Ownership is double-locked: RLS policies plus `SECURITY DEFINER` triggers
>   (`enforce_pet_owner`, `enforce_care_task_owner`) reject any child row whose
>   `user_id` does not match the parent pet's owner. Trigger functions are revoked
>   from client roles.
> - Column-level grants: clients cannot write `id`, `user_id`, `created_at`,
>   `updated_at`, `source` or `sort_order` defaults; `profiles` is SELECT plus
>   UPDATE on `(display_name, avatar_url)` only.
> - Storage policies additionally pin the second path segment to an owned pet id
>   (`{user_id}/{pet_id}/{filename}` for photos) and validate file extensions;
>   `pet-photos` allows jpeg/png/webp/gif, `pet-documents` allows pdf plus images,
>   both capped at 5 MB by the bucket.

## 1. Supabase Auth

- Email/password with email confirmation enabled; minimum 8 characters
  enforced in the Zod schema client-side and never trusted server-side.

  > Phase 4 build note: email confirmation is currently **OFF** (hackathon
  > setting) so signups get a session immediately. Enable it in the Supabase
  > dashboard before real users sign up; the app already handles the
  > "confirm your email" flow via `onAuthStateChange`.
- Sessions are managed by supabase-js; the app reacts to
  `onAuthStateChange` in a single hook to avoid duplicate-event bugs.
- Authorization decisions are never based on client-accessible
  `user_metadata` or app_metadata.

## 2. User ownership model

- Every user-owned table carries `user_id uuid not null default
  auth.uid()`; RLS policies compare `user_id = auth.uid()` — never
  `current_user`.
- Child rows (schedules, tasks, vaccinations, …) are additionally scoped
  by `pet_id`; ownership is guaranteed by the `user_id` column and by
  triggers/derivation so a user can never attach a child row to another
  user's pet.
- `USING (true)` is never used as a shortcut; public data does not exist
  in V1 (the landing page is fully static).

## 3. RLS policies

Per table, four separate policies (never `FOR ALL`):

```sql
ALTER TABLE pets ENABLE ROW LEVEL SECURITY;

CREATE POLICY pets_select ON pets FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL);
CREATE POLICY pets_insert ON pets FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY pets_update ON pets FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());  -- user_id immutable
CREATE POLICY pets_delete ON pets FOR DELETE TO authenticated
  USING (user_id = auth.uid());
```

The same pattern applies to `feeding_schedules`, `walking_schedules`,
`care_tasks`, `care_task_completions`, `vaccinations`,
`grooming_activities`, `appointments`. `profiles` uses `id = auth.uid()`.

Grants: each table is granted only the verbs the app uses, only to
`authenticated` (plus `service_role`), in the same migration as the table.
Column-level grants protect any column users must not control.

## 4. Storage access

- Buckets `pet-photos` and `pet-documents` are **private**.
- Object path convention `{user_id}/...`; storage policies verify
  `(storage.foldername(name))[1] = auth.uid()` for read and write.
- Upload MIME types restricted to `image/*` (photos) and `application/pdf,
  image/*` (documents); 5 MB size limit validated client-side and
  re-checked on display.

## 5. Server-side secret management

- The only secret, the OpenAI key, lives in Vercel environment variables
  (locally `.env.local`) — never in a `VITE_` variable, never in the repo.
  No service-role key is used anywhere.
- `.env.example` contains placeholders only. `.env` is gitignored and,
  since Phase 10, untracked.
- Public env exposure is limited to `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY` (safe by design — RLS is the gate).

## 6. API security (Vercel Functions)

- Every route verifies the caller's JWT (`auth.getUser`) and checks
  ownership of the referenced pet; all queries run as that user, so RLS
  applies.
- All request bodies validated with Zod; unknown fields stripped.
- Responses are generic on failure: `{ "error": { "code": "...",
  "message": "..." } }` — no stack traces, no key material, no model
  internals.
- CORS: explicit origin allowlist; credentials not required (bearer JWT).
- OpenAI prompts/system messages are assembled server-side; user content
  is interpolated only into user-role messages, never into system prompts.
- Outbound calls limited to `https://api.openai.com` (allowlisted).

## 7. Client hardening

- No `dangerouslySetInnerHTML` anywhere; all user content renders as text.
- Route guards are UX, not security — actual protection is RLS. The client
  treats "row not found" and "row forbidden" identically.
- Error toasts show generic messages; details go to the console in dev
  only.
