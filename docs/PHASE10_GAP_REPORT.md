# Phase 10 — Gap report (audit, before fixes)

Date: 2026-12-06 · Branch audited: `claude/phase9-ai-planner` (= `dev` @ 9748815 content)

"Executed" means the check was actually run. "Code review" means the problem was
found by reading the code and has not been run end to end yet.

## Critical

| # | Gap | Evidence | How found |
|---|-----|----------|-----------|
| C1 | **Password reset cannot complete.** `/reset-password` is wrapped in `RedirectIfAuthenticated`. The Supabase client uses the default *implicit* flow, so opening the email link signs the user in from the URL hash, and the guard sends them to `/app/dashboard` before the "new password" form can render. The page also calls `exchangeCodeForSession`, which only works for PKCE `?code=` links, so even if it rendered it would show "invalid link". | `src/app/router.tsx` (reset route inside the guard), `ResetPasswordPage.tsx` (`exchangeCodeForSession`), auth-js default `flowType: 'implicit'` | Code review. Not executed: it needs a real inbox that receives the reset email. |

## High

| # | Gap | Evidence | How found |
|---|-----|----------|-----------|
| H1 | **Settings page missing (FR-11).** `/app/settings` is a placeholder that says "Profile settings arrive in Phase 9". FR-11 requires updating the display name, plus sign out. | `src/app/router.tsx` | Code review |
| H2 | **Env files tracked in git.** `.env` is committed even though `.gitignore` lists it. It holds only the Supabase URL and the publishable anon key, which are public by design. The risk is what gets added next: the main checkout's `.env` currently also holds `OPENAI_API_KEY` (uncommitted), so one `git add .` would leak it. `project-bolt-sb1-zrsvn2tw.zip` (a full copy of the project, including `.env`) is also tracked. | `git ls-files` | Executed: secret scan of the repo and the zip found no service-role or OpenAI keys committed |

## Medium

| # | Gap | Evidence | How found |
|---|-----|----------|-----------|
| M1 | Sign-up assumes email confirmation is off. If it is turned on, the user sees "Your account is ready" and is then bounced to `/login` with no "check your email" message. The live project has `mailer_autoconfirm = true`, so this does not happen today. | `SignupPage.tsx` ignores `data.session` | Executed: read the public auth settings |
| M2 | Docs are out of date: they still describe Supabase **Edge Functions** and a `SUPABASE_SERVICE_ROLE_KEY` (ENVIRONMENT_SETUP rows 16 and 26, ARCHITECTURE, PROJECT_STRUCTURE, TEST_PLAN, README). The implementation uses Vercel Functions and no service-role key. The IMPLEMENTATION_PLAN phase numbers no longer match what was delivered. | `grep "Edge Function" docs` → 20 hits | Code review |
| M3 | The weekly completion chart (FR-10, Recharts) is not on the dashboard; it shows today's progress only. | `Dashboard.tsx` | Code review |
| M4 | The AI planner's rate limit is held in memory per Vercel instance, so it is not a global cost cap. | `generateCarePlan.ts` | Executed in Phase 9 |
| M5 | The AI planner can re-suggest tasks the pet already has. The save step skips exact duplicates. You chose to leave this as is. | Phase 9 live test | Executed in Phase 9 |

## Low

| # | Gap |
|---|-----|
| L1 | Dead file `src/features/dashboard/DashboardDemo.tsx` (hard-coded sample tasks; not imported anywhere). |
| L2 | `tsconfig.*.tsbuildinfo` build caches are tracked in git. |
| L3 | Lint baseline: 13 problems (4 errors, 9 warnings), pre-existing and unchanged since Phase 7. |
| L4 | The landing page uses illustrative sample content ("Milo", "Willow Vet"). It is labelled "Illustrative demo data shown" and sits on the public page only. |
| L5 | `package.json` name is still `vite-react-typescript-starter`. |
| L6 | The `pet-photos` bucket is not created by any migration (only altered), so the repo alone cannot rebuild it. Its privacy is checked live in QA. |

## Already verified as compliant (executed)

- Supabase is the only backend. One shared browser client (`src/lib/supabase/client.ts`); the server routes create one client per request that carries the user's JWT.
- No service-role key anywhere in code. The OpenAI key is read server-side only, and Phase 9 confirmed it is not in `dist`.
- RLS is enabled on all 9 public tables. `pet-documents` is private. The app uses signed URLs only (`createSignedUrl`), never public URLs.
- Typecheck clean; lint at baseline.
- Logout clears the TanStack Query cache (`queryClient.clear()` on `SIGNED_OUT`).
- Logout is present in the Sidebar, Topbar and MobileNavigation.

## Not yet executed (QA phase, after fixes)

- Auth QA: 12 items.
- End-to-end QA for Pets, Care, Health, Grooming, Appointments and the AI Planner.
- Cross-account A/B isolation, including storage.
- Mobile pass.

## Fix status (branch `claude/phase10-hardening`)

| # | Status | Verification (executed on localhost:5191 against the live Supabase project) |
|---|--------|------|
| C1 | Fixed | A real account-A session delivered as an implicit recovery link (`#access_token…&type=recovery`) now shows "Choose a new password" and the hash is cleared. Before the fix the guard redirected to the dashboard. `/reset-password` opened directly, and with `#error=…otp_expired`, shows "This reset link has expired". The password was **not** submitted (it would change the test account), and the email delivery itself is untested (needs a real inbox). |
| H1 | Fixed | `/app/settings`: a blank name is rejected ("Please enter a name."). A new name saves, survives a reload and shows in the dashboard greeting; the original name was then restored. "Sign out" lands on `/login`, the auth token is removed from localStorage, and Back does not reopen the app. No console errors. |
| H2 | Fixed | `.env`, `project-bolt-sb1-zrsvn2tw.zip` and `tsconfig.*.tsbuildinfo` untracked; `*.tsbuildinfo` and `*.zip` added to `.gitignore`. The files stay on disk. **Before the next production deploy, Vercel must have `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set**, because the build can no longer read them from the repo. |

| M1 | Fixed | Sign-up checks `data.session`; with no session it shows "Check your email to confirm your account" instead of bouncing to `/login`. The live project auto-confirms, so the signed-in path was the one executed. |
| M2 | Fixed | Edge Function / service-role references replaced with Vercel Functions (`api/`) across README and `docs/`. |
| M3 | Fixed | "Weekly care completion" bar chart (Recharts) on the dashboard, last 7 days, with a screen-reader list. Executed: completing a task moved today's bar and the summary line. |
| L1 | Fixed | `DashboardDemo.tsx` deleted. |
| L5 | Fixed | `package.json` name is `pawly`. |
| M4, L6 | Open | Need a new table or migration; not done without approval. |
| M5 | Left as is | Your decision. |

Typecheck clean · lint at baseline (13 problems, unchanged) · build OK.

## QA results (executed on localhost:5191 against the live Supabase project)

A new account was registered through the UI for this pass. Its credentials are kept in a git-ignored local file only.

**Auth**

| Check | Result |
|---|---|
| Home → Get started → Sign up; empty form shows validation | Pass |
| Sign up creates the account and lands on the dashboard | Pass |
| Wrong password shows an error; correct password logs in | Pass |
| Session survives a reload | Pass |
| Signed-in visit to `/login` redirects to the dashboard | Pass |
| Protected route while signed out redirects to `/login` | Pass |
| Expired / tampered session redirects to `/login` and clears the token | Pass |
| Logout (desktop and mobile drawer) clears the session; Back does not reopen the app | Pass |
| Forgot password: empty form shows "Enter a valid email address" | Pass |
| Forgot password: undeliverable address shows a correct message | **Bug found and fixed** (it said "email or password is not correct") |
| Reset link (implicit flow) opens the new-password form; expired link shows the expired message | Pass (C1). Email delivery not tested: no real inbox. |
| Settings: change display name, sign out | Pass (H1) |

**Features (end to end, real data)**

Pet with photo (create, edit) · feeding and walking schedules · custom care task · task completion updates the checklist and weekly chart · vaccination with date validation and a private PDF · grooming with interval pre-fill · vet appointment · AI planner generates tasks, approval adds them with AI badges. All pass after the fixes below.

**Bugs found during QA and fixed**

| Bug | Fix |
|---|---|
| Pet profile showed old values after an edit | `PetFormPage` invalidates the `pets` and `pet-photo` queries before navigating |
| Dialog submit button unreachable on short screens | `DialogContent` is height-capped and scrolls |
| Feeding/walking schedule rows listed under "Custom care tasks" | Custom list filters out schedule shadow tasks |
| Horizontal overflow on the Care page and on the dashboard at 375 px | `min-w-0` on the app column and the dashboard grid items |
| Mobile navigation drawer clipped to the header height | Drawer rendered through a portal (the header's `backdrop-blur` made it the containing block) |
| Forgot password showed the wrong error | `friendlyAuthError` maps invalid-address and unconfirmed-email errors before the generic credentials case |

Mobile (375 × 812): every app page checked, none scrolls horizontally.

**Cross-account isolation (A/B)**

A script signed in as two real accounts with the anon key only (no service-role key). Each tried to read, update and delete the other's rows by id in all 9 tables, to insert a care task and a vaccination on the other's pet, and to download, sign, list, upload into, remove and publicly fetch the other's files in `pet-photos` and `pet-documents`.

- QA account attacked by account A: **47/47 checks pass.** Every read returns 0 rows, every write affects 0 rows or is rejected, the victim's rows and files are unchanged, and public URLs return 400.
- Account A attacked by the QA account: every check that could run passes (pets, vaccinations, profiles, inserts). Account A has no schedules, tasks, grooming, appointments or files, so those 8 checks had nothing to test.
- Anonymous client: 0 rows from all 9 tables.

## Proposed fixes (original proposal)

C1, H1 and H2:

- **C1:** move `/reset-password` out of the guard, handle the `PASSWORD_RECOVERY` event and the implicit-flow hash, and keep PKCE support.
- **H1:** a Settings page that updates `profiles.display_name` and signs out. It uses the existing table, so no migration is needed.
- **H2:** `git rm --cached .env`, plus the zip and the build caches.

Then M1, M2, M3 and L1. No new tables or migrations are needed for any of them.
