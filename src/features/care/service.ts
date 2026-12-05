import { supabase } from '@/lib/supabase';
import { format } from 'date-fns';
import { isoWeekday } from '@/lib/date';
import type { Pet } from '@/features/pets/types';
import { AI_NOTES_PREFIX } from '@/features/ai-care-planner/contract';
import type {
  CareTask,
  CareTaskInput,
  ChecklistOccurrence,
  DayBucket,
  FeedingSchedule,
  FeedingScheduleInput,
  TaskCompletion,
  WalkingSchedule,
  WalkingScheduleInput,
} from './types';
import { BUCKET_ORDER as BUCKETS, INTENSITY_LABELS } from './types';

/** Paired checklist tasks for feeding/walking schedules carry their schedule
 * reference in `notes` so completions (which only FK care_tasks) can attach. */
const SHADOW_PREFIX = 'pawly:schedule:';

export function shadowMarker(type: 'feeding' | 'walking', scheduleId: string): string {
  return `${SHADOW_PREFIX}${type}:${scheduleId}`;
}

export function isShadowTask(task: CareTask): boolean {
  return task.notes?.startsWith(SHADOW_PREFIX) ?? false;
}

/** True for tasks approved from the AI Care Planner (see DECISIONS_LOG #19). */
export function isAiTask(task: Pick<CareTask, 'source' | 'notes'>): boolean {
  return task.source === 'ai' || (task.notes?.startsWith(AI_NOTES_PREFIX) ?? false);
}

/** Task notes as the user should see them (internal markers removed). */
export function visibleTaskNotes(notes: string | null): string | null {
  if (!notes) return null;
  const text = notes.startsWith(AI_NOTES_PREFIX) ? notes.slice(AI_NOTES_PREFIX.length) : notes;
  return text.trim() ? text : null;
}

/** Re-applies the AI marker when an AI task's notes are edited. */
export function notesForSave(notes: string | null, aiTagged: boolean): string | null {
  const text = notes?.trim() ? notes.trim() : '';
  if (aiTagged) return `${AI_NOTES_PREFIX}${text}`;
  return text || null;
}

export function localDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function formatTimeLabel(timeOfDay: string | null): string {
  if (!timeOfDay) return '—';
  const [h, m] = timeOfDay.split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('You need to sign in first.');
  return data.user.id;
}

/* ------------------------------------------------------------------ */
/* Queries                                                             */
/* ------------------------------------------------------------------ */

export async function fetchFeedingSchedules(): Promise<FeedingSchedule[]> {
  const { data, error } = await supabase
    .from('feeding_schedules')
    .select('*')
    .order('time_of_day');
  if (error) throw error;
  return (data ?? []) as FeedingSchedule[];
}

export async function fetchWalkingSchedules(): Promise<WalkingSchedule[]> {
  const { data, error } = await supabase
    .from('walking_schedules')
    .select('*')
    .order('time_of_day');
  if (error) throw error;
  return (data ?? []) as WalkingSchedule[];
}

export async function fetchCareTasks(): Promise<CareTask[]> {
  const { data, error } = await supabase.from('care_tasks').select('*').order('sort_order');
  if (error) throw error;
  return (data ?? []) as CareTask[];
}

export async function fetchRecentCompletions(daysBack = 6): Promise<TaskCompletion[]> {
  const from = localDateString(new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000));
  const { data, error } = await supabase
    .from('care_task_completions')
    .select('*')
    .gte('due_date', from)
    .order('completed_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as TaskCompletion[];
}

/* ------------------------------------------------------------------ */
/* Mutations — feeding schedules                                       */
/* ------------------------------------------------------------------ */

function feedingTaskTitle(schedule: FeedingScheduleInput): string {
  return schedule.foodName;
}

export async function createFeedingSchedule(input: FeedingScheduleInput): Promise<FeedingSchedule> {
  await currentUserId();
  const { data, error } = await supabase
    .from('feeding_schedules')
    .insert({
      pet_id: input.petId,
      food_name: input.foodName,
      portion: input.portion || null,
      time_of_day: input.timeOfDay,
      days_of_week: input.daysOfWeek,
    })
    .select()
    .single();
  if (error) throw error;
  const schedule = data as FeedingSchedule;

  const { error: taskError } = await supabase.from('care_tasks').insert({
    pet_id: input.petId,
    title: feedingTaskTitle(input),
    category: 'feeding',
    time_of_day: input.timeOfDay,
    days_of_week: input.daysOfWeek,
    notes: shadowMarker('feeding', schedule.id),
  });
  if (taskError) throw taskError;
  return schedule;
}

export async function updateFeedingSchedule(
  scheduleId: string,
  input: FeedingScheduleInput,
): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('feeding_schedules')
    .update({
      food_name: input.foodName,
      portion: input.portion || null,
      time_of_day: input.timeOfDay,
      days_of_week: input.daysOfWeek,
    })
    .eq('id', scheduleId);
  if (error) throw error;

  const marker = shadowMarker('feeding', scheduleId);
  const { data: existing, error: findError } = await supabase
    .from('care_tasks')
    .select('id')
    .eq('notes', marker)
    .maybeSingle();
  if (findError) throw findError;

  const taskPayload = {
    title: feedingTaskTitle(input),
    time_of_day: input.timeOfDay,
    days_of_week: input.daysOfWeek,
  };
  const { error: taskError } = existing
    ? await supabase.from('care_tasks').update(taskPayload).eq('id', existing.id)
    : await supabase.from('care_tasks').insert({
        pet_id: input.petId,
        category: 'feeding',
        notes: marker,
        ...taskPayload,
      });
  if (taskError) throw taskError;
}

export async function deleteFeedingSchedule(scheduleId: string): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('feeding_schedules')
    .delete()
    .eq('id', scheduleId);
  if (error) throw error;
  const { error: taskError } = await supabase
    .from('care_tasks')
    .delete()
    .eq('notes', shadowMarker('feeding', scheduleId));
  if (taskError) throw taskError;
}

/* ------------------------------------------------------------------ */
/* Mutations — walking schedules                                       */
/* ------------------------------------------------------------------ */

function walkingTaskTitle(schedule: WalkingScheduleInput): string {
  return `Walk (${schedule.durationMinutes} min)`;
}

export async function createWalkingSchedule(input: WalkingScheduleInput): Promise<void> {
  await currentUserId();
  const { data, error } = await supabase
    .from('walking_schedules')
    .insert({
      pet_id: input.petId,
      time_of_day: input.timeOfDay,
      duration_minutes: input.durationMinutes,
      intensity: input.intensity,
      days_of_week: input.daysOfWeek,
    })
    .select()
    .single();
  if (error) throw error;
  const schedule = data as WalkingSchedule;

  const { error: taskError } = await supabase.from('care_tasks').insert({
    pet_id: input.petId,
    title: walkingTaskTitle(input),
    category: 'walking',
    time_of_day: input.timeOfDay,
    days_of_week: input.daysOfWeek,
    notes: shadowMarker('walking', schedule.id),
  });
  if (taskError) throw taskError;
}

export async function updateWalkingSchedule(
  scheduleId: string,
  input: WalkingScheduleInput,
): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('walking_schedules')
    .update({
      time_of_day: input.timeOfDay,
      duration_minutes: input.durationMinutes,
      intensity: input.intensity,
      days_of_week: input.daysOfWeek,
    })
    .eq('id', scheduleId);
  if (error) throw error;

  const marker = shadowMarker('walking', scheduleId);
  const { data: existing, error: findError } = await supabase
    .from('care_tasks')
    .select('id')
    .eq('notes', marker)
    .maybeSingle();
  if (findError) throw findError;

  const taskPayload = {
    title: walkingTaskTitle(input),
    time_of_day: input.timeOfDay,
    days_of_week: input.daysOfWeek,
  };
  const { error: taskError } = existing
    ? await supabase.from('care_tasks').update(taskPayload).eq('id', existing.id)
    : await supabase.from('care_tasks').insert({
        pet_id: input.petId,
        category: 'walking',
        notes: marker,
        ...taskPayload,
      });
  if (taskError) throw taskError;
}

export async function deleteWalkingSchedule(scheduleId: string): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('walking_schedules')
    .delete()
    .eq('id', scheduleId);
  if (error) throw error;
  const { error: taskError } = await supabase
    .from('care_tasks')
    .delete()
    .eq('notes', shadowMarker('walking', scheduleId));
  if (taskError) throw taskError;
}

/* ------------------------------------------------------------------ */
/* Mutations — custom care tasks                                       */
/* ------------------------------------------------------------------ */

export async function createCareTask(input: CareTaskInput): Promise<void> {
  await currentUserId();
  const { error } = await supabase.from('care_tasks').insert({
    pet_id: input.petId,
    title: input.title,
    notes: input.notes || null,
    time_of_day: input.timeOfDay || null,
    days_of_week: input.daysOfWeek,
    category: 'custom',
    // `source` is not writable by authenticated users; the DB default is 'manual'.
  });
  if (error) throw error;
}

export async function updateCareTask(taskId: string, input: CareTaskInput): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('care_tasks')
    .update({
      title: input.title,
      notes: notesForSave(input.notes, input.aiTagged ?? false),
      time_of_day: input.timeOfDay || null,
      days_of_week: input.daysOfWeek,
    })
    .eq('id', taskId);
  if (error) throw error;
}

export async function deleteCareTask(taskId: string): Promise<void> {
  await currentUserId();
  const { error } = await supabase.from('care_tasks').delete().eq('id', taskId);
  if (error) throw error;
}

export async function setCareTaskActive(taskId: string, active: boolean): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('care_tasks')
    .update({ active })
    .eq('id', taskId);
  if (error) throw error;
}

export async function setScheduleActive(
  type: 'feeding' | 'walking',
  scheduleId: string,
  active: boolean,
): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('care_tasks')
    .update({ active })
    .eq('notes', shadowMarker(type, scheduleId));
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Mutations — completions                                             */
/* ------------------------------------------------------------------ */

export async function completeTaskOccurrence(taskId: string, dueDate: string): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('care_task_completions')
    .upsert(
      { care_task_id: taskId, due_date: dueDate },
      { onConflict: 'care_task_id,due_date', ignoreDuplicates: true },
    );
  if (error) throw error;
}

export async function undoTaskOccurrence(taskId: string, dueDate: string): Promise<void> {
  await currentUserId();
  const { error } = await supabase
    .from('care_task_completions')
    .delete()
    .eq('care_task_id', taskId)
    .eq('due_date', dueDate);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Day occurrence builder (pure, local wall-clock)                     */
/* ------------------------------------------------------------------ */

export interface ChecklistSource {
  pets: Pet[];
  feeding: FeedingSchedule[];
  walking: WalkingSchedule[];
  tasks: CareTask[];
  completions: TaskCompletion[];
}

export interface ChecklistBucket {
  bucket: DayBucket;
  occurrences: ChecklistOccurrence[];
}

export interface ChecklistSummary {
  total: number;
  completed: number;
  pending: number;
  percent: number;
}

export interface DayChecklist {
  date: string;
  occurrences: ChecklistOccurrence[];
  buckets: ChecklistBucket[];
  summary: ChecklistSummary;
}

function buildShadowLookup(tasks: CareTask[]): Map<string, CareTask> {
  const map = new Map<string, CareTask>();
  for (const task of tasks) {
    if (isShadowTask(task) && task.notes) map.set(task.notes, task);
  }
  return map;
}

export function buildDayChecklist(source: ChecklistSource, date: Date): DayChecklist {
  const dateStr = localDateString(date);
  const weekday = isoWeekday(date);
  const completedByTask = new Map<string, TaskCompletion>();
  for (const completion of source.completions) {
    if (completion.due_date === dateStr) completedByTask.set(completion.care_task_id, completion);
  }
  const shadows = buildShadowLookup(source.tasks);
  const petsById = new Map(source.pets.map((pet) => [pet.id, pet]));

  const occurrences: ChecklistOccurrence[] = [];

  function push(
    key: string,
    pet: Pet | undefined,
    item: {
      taskId: string | null;
      title: string;
      detail: string | null;
      category: ChecklistOccurrence['category'];
      timeOfDay: string | null;
      scheduleManaged: boolean;
      aiSuggested?: boolean;
    },
  ) {
    if (!pet) return;
    const completion = item.taskId ? completedByTask.get(item.taskId) : undefined;
    occurrences.push({
      key,
      taskId: item.taskId,
      title: item.title,
      detail: item.detail,
      category: item.category,
      timeOfDay: item.timeOfDay,
      petId: pet.id,
      petName: pet.name,
      petSpecies: pet.species,
      petPhotoPath: pet.photo_path,
      completed: Boolean(completion),
      completedAt: completion?.completed_at ?? null,
      scheduleManaged: item.scheduleManaged,
      aiSuggested: item.aiSuggested ?? false,
    });
  }

  for (const schedule of source.feeding) {
    if (!schedule.days_of_week.includes(weekday)) continue;
    const shadow = shadows.get(shadowMarker('feeding', schedule.id));
    if (shadow && !shadow.active) continue;
    const pet = petsById.get(schedule.pet_id);
    push(`feeding:${schedule.id}`, pet, {
      taskId: shadow?.id ?? null,
      title: schedule.food_name,
      detail: schedule.portion,
      category: 'feeding',
      timeOfDay: schedule.time_of_day,
      scheduleManaged: true,
    });
  }

  for (const schedule of source.walking) {
    if (!schedule.days_of_week.includes(weekday)) continue;
    const shadow = shadows.get(shadowMarker('walking', schedule.id));
    if (shadow && !shadow.active) continue;
    const pet = petsById.get(schedule.pet_id);
    push(`walking:${schedule.id}`, pet, {
      taskId: shadow?.id ?? null,
      title: 'Walk',
      detail: `${schedule.duration_minutes} min · ${INTENSITY_LABELS[schedule.intensity]}`,
      category: 'walking',
      timeOfDay: schedule.time_of_day,
      scheduleManaged: true,
    });
  }

  for (const task of source.tasks) {
    if (isShadowTask(task) || !task.active) continue;
    if (!task.days_of_week.includes(weekday)) continue;
    const pet = petsById.get(task.pet_id);
    push(`task:${task.id}`, pet, {
      taskId: task.id,
      title: task.title,
      detail: visibleTaskNotes(task.notes),
      category: task.category,
      timeOfDay: task.time_of_day,
      scheduleManaged: false,
      aiSuggested: isAiTask(task),
    });
  }

  occurrences.sort((a, b) => {
    if (a.timeOfDay && b.timeOfDay) return a.timeOfDay.localeCompare(b.timeOfDay);
    if (a.timeOfDay) return -1;
    if (b.timeOfDay) return 1;
    return a.petName.localeCompare(b.petName);
  });

  const buckets = BUCKETS.map((bucket) => ({
    bucket,
    occurrences: occurrences.filter((occ) => bucketForTimeOf(occ.timeOfDay) === bucket),
  })).filter((group) => group.occurrences.length > 0);

  const completed = occurrences.filter((occ) => occ.completed).length;
  return {
    date: dateStr,
    occurrences,
    buckets,
    summary: {
      total: occurrences.length,
      completed,
      pending: occurrences.length - completed,
      percent: occurrences.length ? Math.round((completed / occurrences.length) * 100) : 0,
    },
  };
}

function bucketForTimeOf(timeOfDay: string | null): DayBucket {
  if (!timeOfDay) return 'anytime';
  const hour = Number(timeOfDay.slice(0, 2));
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}
