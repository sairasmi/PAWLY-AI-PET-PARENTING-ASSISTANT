# TEST_PLAN.md

Status: Approved
Last updated: 2026-12-04

Testing is manual, criterion-driven (matching the hackathon scope), executed
against the running dev server with a real Supabase project. Each phase's
gate runs the relevant sections; Phase 10 runs everything.

## 1. Functional testing

Derived directly from `SCOPE_AND_ACCEPTANCE_CRITERIA.md`:

- **Auth (AC-1):** sign-up + confirmation, duplicate email error, sign-in,
  wrong-password error, protected-route redirect, sign-out, password reset.
- **Pets (AC-2):** create with and without photo, list isolation (two test
  accounts must not see each other's pets), active pet selection, edit
  persistence across reload, delete with confirmation and cascade.
- **Feeding/Walking (AC-3/4):** create entries with multi-day recurrence,
  verify checklist day filtering, toggle completion, persistence across
  reload and across midnight (set due_date manually if needed), edit/delete.
- **Health (AC-5/6):** vaccination due-soon (within 30 days) and overdue
  flags against manipulated dates; grooming completion advancing next-due
  by frequency.
- **Appointments (AC-7):** scheduling, status transitions, dashboard ordering.
- **AI planner (AC-8/9):** generate for a dog and a cat, verify proposal
  renders within 30s, edit every field type, save & activate, confirm
  tasks appear and behave like manual ones, discard leaves no rows,
  invalid/unreachable OpenAI shows retryable error.
- **Dashboard (AC-10):** today checklist across multiple pets, weekly chart
  matches real completions, empty states for brand-new accounts.
- **Settings (AC-11):** display-name change persists; sign-out.

Error-state testing: force failures (stop network, revoke grant) and verify
visible error states, not blank screens.

## 2. Security testing

- **RLS isolation (critical):** with two accounts, attempt cross-account
  reads/updates/deletes by URL manipulation and direct queries with a
  second session's token — every attempt must fail or return empty.
- Confirm no table is readable by `anon`.
- Verify `user_id` cannot be set to another user on insert/update.
- Verify the `api/` routes: no JWT → 401; valid JWT + other user's petId → 403;
  oversized/malformed body → 400 with generic message.
- Verify no OpenAI key or service-role key appears in the client bundle
  (`dist/` inspection) or in network responses.
- Storage: signed-in user cannot read another user's objects by path
  manipulation.

## 3. Integration testing

- Supabase Auth ↔ profile trigger: new signup gets a `profiles` row.
- Storage ↔ pets: photo path round-trips (upload → display after reload).
- AI planner ↔ care tasks: activated items appear in checklist and chart.
- TanStack Query cache coherence: completing a task updates checklist,
  chart, and pet stats without reload.
- date-fns recurrence logic: week boundaries (Sunday/Monday), timezone
  consistency between `due_date` and display.

## 4. Responsive & accessibility testing

- Viewports: 360, 414, 768, 1024, 1440 px. Navigation, dashboard grid, and
  the AI review editor must remain usable at every width.
- Touch targets ≥ 44px on mobile.
- Keyboard-only walkthrough of every flow (tab order, visible focus,
  Escape closes dialogs, no focus traps).
- Screen-reader smoke test: landmarks, labels on icon-only buttons, form
  errors announced.
- Contrast check on all text/token pairs (AA minimum), including badge
  tints and text over coral/honey accents.
- `prefers-reduced-motion` disables transitions.

## 5. Exit criteria

- Every AC in `SCOPE_AND_ACCEPTANCE_CRITERIA.md` demonstrated.
- Zero known security findings from section 2.
- No console errors during a full happy-path walkthrough.
