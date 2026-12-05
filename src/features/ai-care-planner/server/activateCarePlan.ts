/**
 * POST /api/activate-care-plan
 * Body: { petId, tasks[] } → 200 { inserted, skipped, careTaskIds }
 *
 * Re-validates every task, then inserts into the existing `care_tasks` table
 * as the calling user (RLS + the enforce_pet_owner trigger apply). Retrying
 * the same approval is idempotent: tasks whose (title, time, weekdays) already
 * exist for the pet are skipped.
 */
import {
  AI_NOTES_PREFIX,
  NOTES_DB_MAX,
  activateRequestSchema,
  weekdayNamesToIso,
} from '../contract.js';
import {
  RouteError,
  assertPetOwned,
  authenticate,
  errorResponse,
  fail,
  json,
  logEvent,
  readJsonBody,
  type ServerEnv,
} from './http.js';

const ROUTE = 'activate-care-plan';

function taskKey(title: string, time: string | null, days: number[]): string {
  return `${title.trim().toLowerCase()}|${time ? time.slice(0, 5) : ''}|${[...days].sort((a, b) => a - b).join(',')}`;
}

export async function handleActivateCarePlan(request: Request, env: ServerEnv): Promise<Response> {
  const started = Date.now();
  if (request.method !== 'POST') return fail('invalid_body', 'Use POST.');

  try {
    const ctx = await authenticate(request, env);
    const body = activateRequestSchema.safeParse(await readJsonBody(request));
    if (!body.success) throw new RouteError('invalid_body', 'schema');
    const { petId, tasks } = body.data;

    await assertPetOwned(ctx, petId);

    const existing = await ctx.db
      .from('care_tasks')
      .select('title, time_of_day, days_of_week')
      .eq('pet_id', petId);
    if (existing.error) throw new RouteError('save_failed', `existing ${existing.error.code}`);
    const seen = new Set(
      (existing.data ?? []).map((row) => taskKey(row.title, row.time_of_day, row.days_of_week)),
    );

    // Only whitelisted columns are written; user_id comes from auth.uid().
    const rows: {
      pet_id: string;
      title: string;
      category: string;
      time_of_day: string | null;
      days_of_week: number[];
      notes: string;
    }[] = [];
    let skipped = 0;
    for (const task of tasks) {
      const days = weekdayNamesToIso(task.recurrence);
      const key = taskKey(task.title, task.scheduled_time, days);
      if (seen.has(key)) {
        skipped += 1;
        continue;
      }
      seen.add(key);
      const description = (task.description ?? '').trim();
      rows.push({
        pet_id: petId,
        title: task.title.trim(),
        category: task.category,
        time_of_day: task.scheduled_time,
        days_of_week: days,
        notes: `${AI_NOTES_PREFIX}${description}`.slice(0, NOTES_DB_MAX),
      });
    }

    let ids: string[] = [];
    if (rows.length) {
      const inserted = await ctx.db.from('care_tasks').insert(rows).select('id');
      if (inserted.error) {
        // 42501 = RLS / privilege refusal → treat as an ownership problem.
        if (inserted.error.code === '42501') throw new RouteError('pet_not_found', 'insert 42501');
        throw new RouteError('save_failed', `insert ${inserted.error.code}`);
      }
      ids = (inserted.data ?? []).map((row) => row.id as string);
    }

    logEvent(ROUTE, { outcome: 'ok', inserted: ids.length, skipped, ms: Date.now() - started });
    return json({ inserted: ids.length, skipped, careTaskIds: ids });
  } catch (cause) {
    return errorResponse(ROUTE, cause, started);
  }
}
