/**
 * AI Care Planner contract — shared by the browser and the server routes
 * (`api/generate-care-plan`, `api/activate-care-plan`).
 *
 * Keep this file free of `@/` imports: the server routes import it with a
 * relative path.
 */
import { z } from 'zod';

/* ------------------------------------------------------------------ */
/* Limits (cost + safety controls)                                     */
/* ------------------------------------------------------------------ */

export const PLAN_LIMITS = {
  /** Max raw request body accepted by either route, in bytes. */
  maxBodyBytes: 8_000,
  instructionMin: 3,
  instructionMax: 600,
  contextMax: 600,
  /** Max tasks kept from one AI generation. */
  maxGeneratedTasks: 12,
  /** Max tasks accepted on approval (AI + manually added). */
  maxApprovedTasks: 20,
  titleMax: 80,
  descriptionMax: 200,
  reasonMax: 200,
  planTitleMax: 100,
  summaryMax: 600,
  listItemMax: 200,
  listMax: 8,
} as const;

export const CARE_CATEGORIES = ['feeding', 'walking', 'grooming', 'health', 'custom'] as const;
export type PlanCategory = (typeof CARE_CATEGORIES)[number];

export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type PlanPriority = (typeof PRIORITIES)[number];

/** ISO weekday order: Monday = 1 … Sunday = 7 (matches care_tasks.days_of_week). */
export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;
export type WeekdayName = (typeof WEEKDAY_NAMES)[number];

export function weekdayNamesToIso(names: readonly WeekdayName[]): number[] {
  return [...new Set(names.map((name) => WEEKDAY_NAMES.indexOf(name) + 1))].sort((a, b) => a - b);
}

export function isoToWeekdayNames(days: readonly number[]): WeekdayName[] {
  return [...new Set(days)]
    .filter((d) => d >= 1 && d <= 7)
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_NAMES[d - 1]);
}

/**
 * care_tasks has no `description` column and authenticated users cannot
 * write `source` (verified 2026-12-06: insert with source='ai' → 42501).
 * Approved AI tasks therefore store their description in `notes` behind this
 * marker; the UI strips it and shows an "AI" badge. See DECISIONS_LOG #19.
 */
export const AI_NOTES_PREFIX = 'pawly:ai|';
/** care_tasks.notes is limited to 240 chars. */
export const NOTES_DB_MAX = 240;

export const FIXED_DISCLAIMER =
  'Suggestions are general care guidance, not veterinary advice. Pawly cannot diagnose conditions or recommend medication or dosages. For any health concern, ask your vet.';

/* ------------------------------------------------------------------ */
/* Field schemas                                                       */
/* ------------------------------------------------------------------ */

export const hhmmSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a HH:MM time');

const recurrenceSchema = z
  .array(z.enum(WEEKDAY_NAMES))
  .min(1, 'Pick at least one day')
  .max(7)
  .refine((days) => new Set(days).size === days.length, 'Duplicate weekdays');

function text(max: number) {
  return z.string().trim().min(1).max(max);
}

/** A task as shown in the review screen and sent for approval. */
export const planTaskSchema = z
  .object({
    title: text(PLAN_LIMITS.titleMax),
    description: z.string().trim().max(PLAN_LIMITS.descriptionMax).nullable(),
    category: z.enum(CARE_CATEGORIES),
    scheduled_time: hhmmSchema.nullable(),
    recurrence: recurrenceSchema,
    priority: z.enum(PRIORITIES),
    reason: z.string().trim().max(PLAN_LIMITS.reasonMax).nullable(),
  })
  .strip();
export type PlanTask = z.infer<typeof planTaskSchema>;

/** The generated plan returned by `POST /api/generate-care-plan`. */
export const carePlanSchema = z
  .object({
    pet_id: z.string().uuid(),
    plan_title: text(PLAN_LIMITS.planTitleMax),
    summary: text(PLAN_LIMITS.summaryMax),
    assumptions: z.array(text(PLAN_LIMITS.listItemMax)).max(PLAN_LIMITS.listMax),
    missing_information: z.array(text(PLAN_LIMITS.listItemMax)).max(PLAN_LIMITS.listMax),
    tasks: z.array(planTaskSchema).max(PLAN_LIMITS.maxGeneratedTasks),
    professional_review_required: z.boolean(),
    disclaimer: z.string(),
    /** How many AI suggestions the server removed by its safety filter. */
    removed_unsafe_count: z.number().int().min(0),
  })
  .strip();
export type CarePlan = z.infer<typeof carePlanSchema>;

/* ------------------------------------------------------------------ */
/* Requests                                                            */
/* ------------------------------------------------------------------ */

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const generateRequestSchema = z
  .object({
    petId: z.string().uuid(),
    instruction: z
      .string()
      .trim()
      .min(PLAN_LIMITS.instructionMin, 'Tell the planner what you need')
      .max(PLAN_LIMITS.instructionMax, `Keep it under ${PLAN_LIMITS.instructionMax} characters`),
    extraContext: z
      .string()
      .trim()
      .max(PLAN_LIMITS.contextMax, `Keep it under ${PLAN_LIMITS.contextMax} characters`)
      .optional()
      .default(''),
    /** The user's local calendar date, used for "upcoming/overdue" maths. */
    today: isoDateSchema.optional(),
  })
  .strip();
export type GenerateRequest = z.input<typeof generateRequestSchema>;

export const approvedTaskSchema = planTaskSchema;

export const activateRequestSchema = z
  .object({
    petId: z.string().uuid(),
    tasks: z.array(approvedTaskSchema).min(1, 'Keep at least one task').max(PLAN_LIMITS.maxApprovedTasks),
  })
  .strip();
export type ActivateRequest = z.infer<typeof activateRequestSchema>;

export const activateResponseSchema = z.object({
  inserted: z.number().int().min(0),
  skipped: z.number().int().min(0),
  careTaskIds: z.array(z.string().uuid()),
});
export type ActivateResponse = z.infer<typeof activateResponseSchema>;

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export type PlannerErrorCode =
  | 'invalid_body'
  | 'payload_too_large'
  | 'unauthorized'
  | 'pet_not_found'
  | 'rate_limited'
  | 'request_in_progress'
  | 'ai_not_configured'
  | 'ai_quota_exceeded'
  | 'upstream_rate_limited'
  | 'upstream_timeout'
  | 'upstream_unavailable'
  | 'output_truncated'
  | 'invalid_model_output'
  | 'save_failed'
  | 'internal_error';

export interface PlannerErrorBody {
  error: { code: PlannerErrorCode; message: string };
}

/** User-facing copy for each error code. Never includes internal details. */
export const ERROR_MESSAGES: Record<PlannerErrorCode, string> = {
  invalid_body: 'Please check your request and try again.',
  payload_too_large: 'That request is too long. Please shorten it and try again.',
  unauthorized: 'Your session has expired. Please sign in again.',
  pet_not_found: "We couldn't find that pet in your account.",
  rate_limited: "You've generated several plans recently. Please wait a little before trying again.",
  request_in_progress: 'A plan is already being generated. Please wait for it to finish.',
  ai_not_configured: 'The AI Care Planner is not set up yet. Please try again later.',
  ai_quota_exceeded: 'The AI service is unavailable right now (usage limit reached). Please try again later.',
  upstream_rate_limited: 'The AI service is busy right now. Please try again in a minute.',
  upstream_timeout: 'The AI service took too long to respond. Please try again.',
  upstream_unavailable: "We couldn't reach the AI service. Please try again.",
  output_truncated: 'The plan came back incomplete. Try a shorter, more focused request.',
  invalid_model_output: "The AI returned a plan we couldn't use. Please try again.",
  save_failed: "We couldn't save your tasks. Nothing was changed — please try again.",
  internal_error: 'Something went wrong. Please try again.',
};
