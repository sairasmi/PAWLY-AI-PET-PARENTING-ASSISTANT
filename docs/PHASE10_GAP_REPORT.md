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

Typecheck clean · lint at baseline (13 problems, unchanged) · build OK.

## Proposed fixes (original proposal)

C1, H1 and H2:

- **C1:** move `/reset-password` out of the guard, handle the `PASSWORD_RECOVERY` event and the implicit-flow hash, and keep PKCE support.
- **H1:** a Settings page that updates `profiles.display_name` and signs out. It uses the existing table, so no migration is needed.
- **H2:** `git rm --cached .env`, plus the zip and the build caches.

Then M1, M2, M3 and L1. No new tables or migrations are needed for any of them.
