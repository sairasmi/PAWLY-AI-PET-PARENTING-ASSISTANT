# API_AND_FUNCTION_CONTRACTS.md

Status: Proposed for V1 (implemented in Phase 8)
Last updated: 2026-12-04

> **Phase 9 update (2026-12-06):** `generate-care-plan` and
> `activate-care-plan` are implemented as Vercel Functions at
> `/api/generate-care-plan` and `/api/activate-care-plan` (DECISIONS_LOG
> #26). The request/response shapes below were superseded; the
> implemented contract is in `AI_CARE_PLANNER.md` §3–§9 and
> `src/features/ai-care-planner/contract.ts`. Auth, error envelope and
> status-code conventions below still apply.

## Conventions (all server routes)

- Auth: `Authorization: Bearer <supabase JWT>`, verified with `auth.getUser`.
- Success: HTTP 200 with `Content-Type: application/json`.
- Failure: 400 (bad input), 401 (missing/invalid JWT), 403 (not owner),
  429 (rate limited), 500 (unexpected) with body
  `{ "error": { "code": string, "message": string } }`.
- CORS: preflight handled; explicit origin allowlist; `OPTIONS` returns 204.
- All bodies Zod-validated; unknown fields stripped.

## 1. generate-care-plan

Generates an AI care-routine proposal. Persisted: **nothing**.

**Request**
```json
{ "petId": "uuid" }
```
Schema: `{ petId: z.string().uuid() }`

**200 Response**
```json
{
  "proposal": {
    "summary": "string, ≤ 160 chars",
    "daily":  [ { "title": "string ≤ 80", "category": "feeding|walking|grooming|health|custom",
                  "timeOfDay": "HH:mm | null", "daysOfWeek": "1..7 subset", "notes": "string ≤ 240 | null" } ],
    "weekly": [ "same item shape, max 7" ]
  }
}
```
Limits: daily ≤ 14 items, weekly ≤ 7.

**Errors**
| Code | HTTP | Cause |
| --- | --- | --- |
| `invalid_body` | 400 | Malformed/missing petId |
| `unauthorized` | 401 | JWT missing/invalid |
| `pet_not_found` | 403 | Pet missing or caller not owner |
| `rate_limited` | 429 | > 10 generations per user per hour |
| `upstream_unavailable` | 502 | OpenAI timeout/unreachable |
| `invalid_model_output` | 502 | OpenAI output failed validation after retry |

## 2. activate-care-plan

Persists an edited proposal as care tasks. Idempotent per identical item.

**Request**
```json
{
  "petId": "uuid",
  "summary": "string ≤ 160 | null",
  "items": [
    { "title": "string ≤ 80", "category": "feeding|walking|grooming|health|custom",
      "timeOfDay": "HH:mm | null", "daysOfWeek": [1,7], "notes": "string ≤ 240 | null" }
  ]
}
```
Schema: `items` 1..21, each with `daysOfWeek` non-empty subset of 1..7.

**200 Response**
```json
{ "inserted": 5, "skipped": 1, "careTaskIds": ["uuid", "..."] }
```

**Errors**
| Code | HTTP | Cause |
| --- | --- | --- |
| `invalid_body` | 400 | Schema violation (limits, enums, empty items) |
| `unauthorized` | 401 | JWT missing/invalid |
| `pet_not_found` | 403 | Pet missing or caller not owner |
| `duplicate_limit` | 409 | Every item already exists (nothing to insert) |

## 3. Client-side data access (not server routes)

All other reads/writes go through supabase-js directly against RLS-protected
tables, wrapped in feature services. Table contracts are defined by
`DATABASE_SCHEMA.md`; TanStack Query keys use the convention
`["pets"]`, `["care-tasks", petId, dateISO]`, `["vaccinations", petId]`,
`["appointments", petId]`, `["profile"]`.
