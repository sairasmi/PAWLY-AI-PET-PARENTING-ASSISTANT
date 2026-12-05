/**
 * Validates and sanitises raw model output into a CarePlan. Pure function —
 * no I/O — so it can be exercised without calling OpenAI.
 */
import { z } from 'zod';
import {
  CARE_CATEGORIES,
  FIXED_DISCLAIMER,
  PLAN_LIMITS,
  PRIORITIES,
  WEEKDAY_NAMES,
  carePlanSchema,
  hhmmSchema,
  type CarePlan,
  type PlanTask,
} from '../contract.js';
import { RouteError } from './http.js';

const rawTaskSchema = z
  .object({
    title: z.string(),
    description: z.string().nullable(),
    category: z.enum(CARE_CATEGORIES),
    scheduled_time: z.string().nullable(),
    recurrence: z.array(z.enum(WEEKDAY_NAMES)),
    priority: z.enum(PRIORITIES),
    reason: z.string().nullable(),
  })
  .strip();

const rawPlanSchema = z
  .object({
    plan_title: z.string(),
    summary: z.string(),
    assumptions: z.array(z.string()),
    missing_information: z.array(z.string()),
    tasks: z.array(rawTaskSchema),
    professional_review_required: z.boolean(),
  })
  .strip();

/** Words that indicate medication, dosing or treatment advice. */
const UNSAFE_TASK_PATTERN =
  /\b(\d+(\.\d+)?\s?(mg|mcg|ml|cc|iu)\b|dose|doses|dosage|dosing|medicat\w*|prescri\w*|antibiotic\w*|steroid\w*|pill|pills|tablet\w*|capsule\w*|inject\w*|ibuprofen|paracetamol|acetaminophen|aspirin|benadryl|diphenhydramine|metacam|meloxicam|diagnos\w*|stop (giving|the treatment|treatment|medication)|wean off)\b/i;

const VACCINE_PATTERN = /\b(vaccin\w*|booster|rabies|distemper|parvo\w*|dhpp|fvrcp|leptospirosis|bordetella)\b/i;

/** Words in the owner's request that indicate a medical question. */
const MEDICAL_REQUEST_PATTERN =
  /\b(diagnos\w*|symptom\w*|sick|ill|illness|vomit\w*|diarrh\w*|limp\w*|bleed\w*|seizure\w*|letharg\w*|not eating|stopped eating|dose|dosage|medicat\w*|prescri\w*|antibiotic\w*|infection|infected|pain|rash|lump|cough\w*|wound|injur\w*|treatment|cure)\b/i;

export function looksMedical(text: string): boolean {
  return MEDICAL_REQUEST_PATTERN.test(text);
}

function clip(value: string, max: number): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length > max ? `${trimmed.slice(0, max - 1).trimEnd()}…` : trimmed;
}

function cleanList(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const value = clip(item, PLAN_LIMITS.listItemMax);
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
    if (out.length >= PLAN_LIMITS.listMax) break;
  }
  return out;
}

export interface ValidateOptions {
  petId: string;
  /** Vaccine names that exist in the pet's records (lower-case). */
  recordedVaccines: string[];
  /** Missing-information items detected server-side from the records. */
  serverMissing: string[];
  medicalRequest: boolean;
}

export function validateModelPlan(raw: unknown, options: ValidateOptions): CarePlan {
  const parsed = rawPlanSchema.safeParse(raw);
  if (!parsed.success) throw new RouteError('invalid_model_output', 'schema mismatch');
  const plan = parsed.data;

  const planTitle = clip(plan.plan_title, PLAN_LIMITS.planTitleMax);
  const summary = clip(plan.summary, PLAN_LIMITS.summaryMax);
  if (!planTitle || !summary) throw new RouteError('invalid_model_output', 'empty title/summary');

  let removedUnsafe = 0;
  let droppedInvalid = 0;
  const seen = new Set<string>();
  const tasks: PlanTask[] = [];

  for (const task of plan.tasks) {
    const title = clip(task.title, PLAN_LIMITS.titleMax);
    const description = task.description ? clip(task.description, PLAN_LIMITS.descriptionMax) || null : null;
    const reason = task.reason ? clip(task.reason, PLAN_LIMITS.reasonMax) || null : null;
    const time = task.scheduled_time?.trim() || null;
    const recurrence = [...new Set(task.recurrence)].sort(
      (a, b) => WEEKDAY_NAMES.indexOf(a) - WEEKDAY_NAMES.indexOf(b),
    );

    if (!title || recurrence.length === 0 || (time !== null && !hhmmSchema.safeParse(time).success)) {
      droppedInvalid += 1;
      continue;
    }

    const text = `${title} ${description ?? ''} ${reason ?? ''}`;
    if (UNSAFE_TASK_PATTERN.test(text)) {
      removedUnsafe += 1;
      continue;
    }
    // Vaccination mentions must refer to a vaccine that is actually on record.
    if (VACCINE_PATTERN.test(text)) {
      const lower = text.toLowerCase();
      const grounded = options.recordedVaccines.some((name) => name && lower.includes(name));
      if (!grounded) {
        removedUnsafe += 1;
        continue;
      }
    }

    const key = `${title.toLowerCase()}|${time ?? ''}|${recurrence.join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);

    tasks.push({
      title,
      description,
      category: task.category,
      scheduled_time: time,
      recurrence,
      priority: task.priority,
      reason,
    });
    if (tasks.length >= PLAN_LIMITS.maxGeneratedTasks) break;
  }

  const professionalReview = plan.professional_review_required || options.medicalRequest;
  if (tasks.length === 0 && !professionalReview) {
    throw new RouteError(
      'invalid_model_output',
      `no usable tasks (invalid ${droppedInvalid}, unsafe ${removedUnsafe})`,
    );
  }

  const result = carePlanSchema.safeParse({
    pet_id: options.petId,
    plan_title: planTitle,
    summary,
    assumptions: cleanList(plan.assumptions),
    missing_information: cleanList([...options.serverMissing, ...plan.missing_information]),
    tasks,
    professional_review_required: professionalReview,
    disclaimer: FIXED_DISCLAIMER,
    removed_unsafe_count: removedUnsafe,
  });
  if (!result.success) throw new RouteError('invalid_model_output', 'final schema');
  return result.data;
}
