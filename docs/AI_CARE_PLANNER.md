# AI_CARE_PLANNER.md

Status: Implemented in Phase 9 (see DECISIONS_LOG #26–#29)
Last updated: 2026-12-06

## 1. What it does

On **AI Care Planner** (`/app/planner`, also "Create a Care Plan" on the
dashboard) the owner picks a pet, writes a request in plain language (or
picks an example), optionally adds context, and taps **Generate plan**.
Pawly asks OpenAI — server-side only — for a structured routine, shows it
for review and editing, and writes nothing until the owner taps
**Approve & add N tasks**.

Example requests offered in the UI: "Create a daily routine for my dog",
"Build a weekly grooming and exercise plan", "Help organize feeding and
walking times", "Create a routine for a low-activity indoor cat".

## 2. Where the code lives

| Piece | Path |
| --- | --- |
| Shared contract (Zod schemas, limits, error codes, disclaimer) | `src/features/ai-care-planner/contract.ts` |
| Page (form, review editor, approval) | `src/features/ai-care-planner/AiCarePlannerPage.tsx` |
| Browser client for the two routes | `src/features/ai-care-planner/api.ts` |
| Server handlers (auth, context, OpenAI call, validation, save) | `src/features/ai-care-planner/server/*` |
| Vercel Functions (production) | `api/generate-care-plan.ts`, `api/activate-care-plan.ts` |
| Dev-only route middleware | `vite.config.ts` (`pawly-dev-api-routes`) |

Supabase Edge Functions were the original plan; they cannot be deployed to
the Bolt-managed project, so the same handlers run as Vercel Functions
(DECISIONS_LOG #26).

## 3. Request flow — generate

1. Browser POSTs `{ petId, instruction, extraContext?, today? }` to
   `/api/generate-care-plan` with the user's Supabase access token.
2. Server verifies the JWT with Supabase Auth (`auth.getUser`), validates
   the body (Zod, 8 KB cap, 3–600 char instruction, ≤600 char context),
   and confirms the pet exists, is not archived and belongs to the caller.
   Browser-supplied user ids or pet data are never used.
3. Server loads the context **as the caller** (RLS applies): pet profile
   (species, breed, age derived from birth date, sex, weight, activity
   level, notes ≤300 chars), feeding and walking schedules, active care
   tasks with completions in the last 14 days, latest record per vaccine
   with overdue/upcoming status, grooming activities with status, and up
   to 5 upcoming scheduled appointments (date + reason only). Owner
   identity, vet names, clinics, document and photo paths are not sent.
   Missing data (no birth date, weight, breed, feeding/walking schedule,
   vaccination records) is listed for the model and in the result.
4. One Chat Completions call (`OPENAI_MODEL`, default `gpt-4o-mini`,
   temperature 0.4, strict JSON schema, `max_completion_tokens`
   `OPENAI_MAX_OUTPUT_TOKENS`, `OPENAI_TIMEOUT_MS` timeout). Owner text is
   placed only in the user message between delimiters, marked untrusted.
5. Output is validated and sanitised (section 5) and returned. Nothing is
   persisted.

## 4. Plan contract (returned to the browser)

```json
{
  "pet_id": "uuid",
  "plan_title": "string ≤100",
  "summary": "string ≤600",
  "assumptions": ["string ≤200", "… max 8"],
  "missing_information": ["string ≤200", "… max 8"],
  "tasks": [
    {
      "title": "string ≤80",
      "description": "string ≤200 | null",
      "category": "feeding | walking | grooming | health | custom",
      "scheduled_time": "HH:MM | null (any time)",
      "recurrence": ["Monday", "…", "Sunday"],
      "priority": "low | medium | high",
      "reason": "string ≤200 | null"
    }
  ],
  "professional_review_required": true,
  "disclaimer": "fixed server text",
  "removed_unsafe_count": 0
}
```

## 5. Validation of model output

- Non-JSON, missing fields, wrong types, unknown categories, priorities or
  weekday names → the whole response is rejected (`invalid_model_output`).
- Per task: invalid `HH:MM`, empty recurrence or empty title → task dropped.
  Long text is clipped to the limits; duplicate tasks are removed; at most
  12 tasks are kept; unknown fields are stripped.
- Safety filter: tasks that mention medication, doses/amounts (mg, ml…),
  prescriptions, diagnoses or stopping treatment are removed; tasks that
  mention vaccines are kept only if they name a vaccine on record.
  `removed_unsafe_count` tells the UI how many were removed.
- No usable tasks and no professional-review flag → rejected.
- `finish_reason = length` → `output_truncated`. A refusal → rejected.
- The browser re-validates the response with the same schema before
  rendering. No model output is ever executed or used as SQL.

## 6. Review editor

Shows the plan title (editable), summary, assumptions, missing information,
a vet-review banner when `professional_review_required`, and one editable
card per task: title, description, category, time (empty = any time),
weekday toggles, priority and the AI's reason. Tasks can be removed;
manual tasks can be added (marked "Added by you"). **Regenerate** replaces
the suggestions (asks first if they were edited). The header badge reads
"AI suggestions — not saved yet" until approval.

## 7. Approve & save — `/api/activate-care-plan`

- Body `{ petId, tasks[1..20] }`; every task re-validated with the same
  schema; unknown fields stripped.
- JWT verified, pet ownership re-checked, then one batch insert into the
  existing `care_tasks` as the caller (RLS + `enforce_pet_owner` trigger):
  `pet_id, title, category, time_of_day, days_of_week (ISO 1–7), notes`.
  `user_id` comes from `auth.uid()`.
- Idempotent: tasks whose (title, time, weekdays) already exist for the pet
  are skipped; the response is `{ inserted, skipped, careTaskIds }`, so a
  retried approval never creates duplicates.
- `notes` = `pawly:ai|` + description (DECISIONS_LOG #27). The UI strips
  the prefix and shows an "AI" badge in the checklist and task list;
  editing an AI task keeps the prefix.
- Saved tasks appear in the existing daily checklist on their weekdays and
  behave like any other task (complete, edit, delete, pause).
- Plan title, assumptions, missing information, priority and reason are
  not stored (DECISIONS_LOG #28).

## 8. Safety

The system prompt forbids diagnosis, medication, supplements as treatment,
dosages, starting/stopping treatment, invented history or records,
self-made vaccination schedules, calorie/food-amount targets and strenuous
exercise for young, old, low-activity or unknown-age pets. Requests that
look medical (symptoms, doses, medication…) are flagged server-side; the
plan then carries `professional_review_required = true` and the UI shows a
"talk to your vet" banner. A fixed disclaimer renders under every plan.

## 9. Errors (user-facing copy in `contract.ts` → `ERROR_MESSAGES`)

`unauthorized` (401), `pet_not_found` (403), `invalid_body` (400),
`payload_too_large` (413), `rate_limited` (429), `request_in_progress`
(409), `ai_not_configured` (503: missing or rejected key),
`ai_quota_exceeded` (503: OpenAI quota or credit exhausted),
`upstream_rate_limited` (503), `upstream_timeout` (504),
`upstream_unavailable` (502: network or OpenAI 5xx), `output_truncated`
(502), `invalid_model_output` (502), `save_failed` (500), `internal_error`
(500). Messages never include keys, prompts, stack traces or database
details. Server logs one JSON line per request with code, model, token
counts and duration — no prompt text or pet data.
