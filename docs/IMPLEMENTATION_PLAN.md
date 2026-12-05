# IMPLEMENTATION_PLAN.md

Status: Approved
Last updated: 2026-12-04

Controlled phases; each phase has entry criteria, deliverables and a
completion gate. A phase starts only after the previous gate passes.

## Phase 1 — Foundation (current)

- **Scope:** documentation, skill research, folder structure, design
  tokens in `theme.css`, app wiring skeleton, `.env.example`.
- **Deliverables:** `docs/` complete, source tree scaffolded, Botanical
  Calm tokens configured, build green.
- **Gate:** all 15 docs populated; no feature code; build passes.

## Phase 2 — Design system & app shell

- **Depends on:** Phase 1.
- **Scope:** fonts loaded, shared components (EmptyState, ConfirmDialog,
  StatCard), `AppShell` layout with responsive navigation, public landing
  page, route scaffolding with placeholder protected pages.
- **Gate:** shell renders on mobile/desktop; tokens used everywhere; no
  hardcoded hex in components.

## Phase 3 — Database schema & RLS

- **Depends on:** Phase 1.
- **Scope:** apply all migrations from `DATABASE_SCHEMA.md` (tables,
  triggers, indexes, RLS, grants), generated `types/database.ts`.
- **Gate:** advisors clean; policies verified per `SECURITY_AND_RLS.md`.

## Phase 4 — Authentication

- **Depends on:** Phases 2, 3.
- **Scope:** sign-up/sign-in/reset screens, `AuthGuard`, `useSession`,
  profiles trigger, sign-out.
- **Gate:** AC-1.1–AC-1.6 pass.

## Phase 5 — Pet profiles

- **Depends on:** Phase 4.
- **Scope:** pet CRUD, photo upload to `pet-photos`, active-pet routing.
- **Gate:** AC-2.1–AC-2.5 pass.

## Phase 6 — Care management (feeding, walking, daily checklist)

- **Depends on:** Phase 5.
- **Scope:** feeding/walking schedule CRUD, `care_tasks` + completions,
  daily checklist with optimistic toggles.
- **Gate:** AC-3.*, AC-4.* pass.

## Phase 7 — Health & appointments

- **Depends on:** Phase 5.
- **Scope:** vaccinations (due-soon/overdue flags, attachments),
  grooming (auto next-due), appointments CRUD.
- **Gate:** AC-5.*, AC-6.*, AC-7.* pass.
- **Status (2026-12-06):** vaccinations delivered — health overview, record
  CRUD, derived due-date status, private documents, health history and the
  dashboard health card. Grooming and appointments were out of scope for the
  Phase 7 brief and remain open (DECISIONS_LOG #18).
- **Status (2026-12-06, "Phase 8" brief):** grooming (sessions, history,
  owner-confirmed next due dates, mark as done) and vet appointments (CRUD,
  upcoming/history, completed/cancelled/reopen) delivered with dashboard cards
  (DECISIONS_LOG #22–25). Grooming's next date is pre-filled from the owner's
  own interval and confirmed, not generated automatically.

## Phase 8 — AI Care Planner

- **Depends on:** Phases 3, 6.
- **Scope:** `generate-care-plan` + `activate-care-plan` server routes (delivered as Vercel Functions, DECISIONS_LOG #26),
  review editor, activation into `care_tasks`.
- **Gate:** AC-8.*, AC-9.* pass; key only in function secrets.

## Phase 9 — Dashboard & polish

- **Depends on:** Phases 6, 7, 8.
- **Scope:** dashboard widgets (today checklist, upcoming appointment,
  vaccination badges, Recharts weekly completion), settings page, empty
  states, motion polish.
- **Gate:** AC-10.*, AC-11.* pass.

## Phase 10 — Test hardening & demo readiness

- **Depends on:** Phase 9.
- **Scope:** run `TEST_PLAN.md` end-to-end, responsive pass at 360px–1440px,
  accessibility pass, seed demo data, final security review.
- **Gate:** all acceptance criteria demonstrated; no console errors.

## Dependency graph

```
P1 → P2 → P4 → P5 → P6 → P9 → P10
P1 → P3 ──────↗ P5   P7 ↗   P8 ↗ (P8 also needs P3+P6)
```

## Working agreements

- Documentation is updated in the phase that changes it — requirements
  stay in one place.
- New dependencies require a `DECISIONS_LOG.md` entry first.
- No phase ships half of a feature; acceptance criteria are all-or-nothing.
