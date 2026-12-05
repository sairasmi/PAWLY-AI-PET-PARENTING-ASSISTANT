/**
 * Loads the authoritative pet context for a planner request from Supabase,
 * as the calling user (RLS applies). Only fields the planner needs are kept:
 * no owner identity, vet names, clinics, document paths or photo paths.
 */
import { isoToWeekdayNames, AI_NOTES_PREFIX } from '../contract.js';
import { RouteError, type AuthedContext } from './http.js';

const SHADOW_PREFIX = 'pawly:schedule:';
const UPCOMING_WINDOW_DAYS = 30;

export interface PetPlannerContext {
  today: string;
  pet: {
    name: string;
    species: string;
    breed: string | null;
    age: string | null;
    sex: string | null;
    weight_kg: number | null;
    activity_level: string;
    owner_notes: string | null;
  };
  feeding_schedules: { food: string; portion: string | null; time: string; days: string[] }[];
  walking_schedules: { time: string; duration_minutes: number; intensity: string; days: string[] }[];
  existing_care_tasks: {
    title: string;
    category: string;
    time: string | null;
    days: string[];
    completions_last_14_days: number;
  }[];
  vaccinations: { vaccine: string; last_given: string; next_due: string | null; status: string }[];
  grooming: { activity: string; every_days: number | null; last_done: string | null; next_due: string; status: string }[];
  upcoming_appointments: { date: string; reason: string | null }[];
  missing_information: string[];
}

function clip(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (!trimmed) return null;
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

function addDays(iso: string, days: number): string {
  const date = new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

function ageLabel(birthDate: string | null, today: string): string | null {
  if (!birthDate) return null;
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  let months = (ty - by) * 12 + (tm - bm);
  if (td < bd) months -= 1;
  if (!Number.isFinite(months) || months < 0) return null;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} month${rest === 1 ? '' : 's'}`;
  return rest ? `${years} year${years === 1 ? '' : 's'} ${rest} month${rest === 1 ? '' : 's'}` : `${years} year${years === 1 ? '' : 's'}`;
}

function dueStatus(nextDue: string | null, today: string): string {
  if (!nextDue) return 'no due date recorded';
  const diff = daysBetween(today, nextDue);
  if (diff < 0) return `overdue by ${-diff} day${diff === -1 ? '' : 's'}`;
  if (diff <= UPCOMING_WINDOW_DAYS) return `due in ${diff} day${diff === 1 ? '' : 's'}`;
  return 'up to date';
}

/** Picks the user's local date if plausible, else the server's UTC date. */
export function resolveToday(clientToday: string | undefined): string {
  const serverToday = new Date().toISOString().slice(0, 10);
  if (clientToday && Math.abs(daysBetween(serverToday, clientToday)) <= 1) return clientToday;
  return serverToday;
}

export async function loadPetContext(
  ctx: AuthedContext,
  petId: string,
  today: string,
): Promise<PetPlannerContext> {
  const { db } = ctx;
  const petQuery = await db
    .from('pets')
    .select('id, user_id, name, species, breed, birth_date, sex, weight_kg, activity_level, notes')
    .eq('id', petId)
    .is('deleted_at', null)
    .maybeSingle();
  if (petQuery.error) throw new RouteError('internal_error', `pet ${petQuery.error.code}`);
  const pet = petQuery.data;
  if (!pet || pet.user_id !== ctx.userId) throw new RouteError('pet_not_found');

  const since = addDays(today, -14);
  const [feeding, walking, tasks, vaccinations, grooming, appointments] = await Promise.all([
    db.from('feeding_schedules').select('food_name, portion, time_of_day, days_of_week').eq('pet_id', petId).order('time_of_day'),
    db.from('walking_schedules').select('time_of_day, duration_minutes, intensity, days_of_week').eq('pet_id', petId).order('time_of_day'),
    db.from('care_tasks').select('id, title, category, time_of_day, days_of_week, notes, active').eq('pet_id', petId).eq('active', true).order('sort_order').limit(40),
    db.from('vaccinations').select('vaccine_name, date_administered, next_due_date').eq('pet_id', petId).order('date_administered', { ascending: false }).limit(20),
    db.from('grooming_activities').select('activity_type, frequency_days, last_done_at, next_due_date').eq('pet_id', petId).order('next_due_date').limit(20),
    db
      .from('appointments')
      .select('scheduled_at, reason, status')
      .eq('pet_id', petId)
      .eq('status', 'scheduled')
      .gte('scheduled_at', `${today}T00:00:00Z`)
      .order('scheduled_at')
      .limit(5),
  ]);
  for (const result of [feeding, walking, tasks, vaccinations, grooming, appointments]) {
    if (result.error) throw new RouteError('internal_error', `context ${result.error.code}`);
  }

  const visibleTasks = (tasks.data ?? []).filter((t) => !(t.notes ?? '').startsWith(SHADOW_PREFIX));
  const completionCounts = new Map<string, number>();
  if (visibleTasks.length) {
    const completions = await db
      .from('care_task_completions')
      .select('care_task_id')
      .in('care_task_id', visibleTasks.map((t) => t.id))
      .gte('due_date', since);
    if (completions.error) throw new RouteError('internal_error', `completions ${completions.error.code}`);
    for (const row of completions.data ?? []) {
      completionCounts.set(row.care_task_id, (completionCounts.get(row.care_task_id) ?? 0) + 1);
    }
  }

  // Latest record per vaccine name — that is the one whose next due date matters.
  const latestVaccines = new Map<string, { vaccine_name: string; date_administered: string; next_due_date: string | null }>();
  for (const row of vaccinations.data ?? []) {
    const key = row.vaccine_name.trim().toLowerCase();
    if (!latestVaccines.has(key)) latestVaccines.set(key, row);
  }

  const missing: string[] = [];
  if (!pet.birth_date) missing.push("Pet's age (no birth date recorded)");
  if (pet.weight_kg == null) missing.push("Pet's weight");
  if (!pet.breed || !String(pet.breed).trim()) missing.push("Pet's breed");
  if (!(feeding.data ?? []).length) missing.push('Feeding schedule (none recorded)');
  if (pet.species === 'dog' && !(walking.data ?? []).length) missing.push('Walking schedule (none recorded)');
  if (!(vaccinations.data ?? []).length) missing.push('Vaccination records (none recorded)');

  return {
    today,
    pet: {
      name: clip(pet.name, 60) ?? 'your pet',
      species: pet.species,
      breed: clip(pet.breed, 60),
      age: ageLabel(pet.birth_date, today),
      sex: pet.sex && pet.sex !== 'unknown' ? pet.sex : null,
      weight_kg: pet.weight_kg == null ? null : Number(pet.weight_kg),
      activity_level: pet.activity_level,
      owner_notes: clip(pet.notes, 300),
    },
    feeding_schedules: (feeding.data ?? []).map((f) => ({
      food: clip(f.food_name, 60) ?? 'food',
      portion: clip(f.portion, 40),
      time: String(f.time_of_day).slice(0, 5),
      days: isoToWeekdayNames(f.days_of_week),
    })),
    walking_schedules: (walking.data ?? []).map((w) => ({
      time: String(w.time_of_day).slice(0, 5),
      duration_minutes: w.duration_minutes,
      intensity: w.intensity,
      days: isoToWeekdayNames(w.days_of_week),
    })),
    existing_care_tasks: visibleTasks.slice(0, 20).map((t) => ({
      title: clip(t.title, 80) ?? 'task',
      category: t.category,
      time: t.time_of_day ? String(t.time_of_day).slice(0, 5) : null,
      days: isoToWeekdayNames(t.days_of_week),
      completions_last_14_days: completionCounts.get(t.id) ?? 0,
      ...((t.notes ?? '').startsWith(AI_NOTES_PREFIX) ? { from_previous_ai_plan: true } : {}),
    })),
    vaccinations: [...latestVaccines.values()].slice(0, 10).map((v) => ({
      vaccine: clip(v.vaccine_name, 60) ?? 'vaccine',
      last_given: v.date_administered,
      next_due: v.next_due_date,
      status: dueStatus(v.next_due_date, today),
    })),
    grooming: (grooming.data ?? []).map((g) => ({
      activity: g.activity_type,
      every_days: g.frequency_days,
      last_done: g.last_done_at,
      next_due: g.next_due_date,
      status: dueStatus(g.next_due_date, today),
    })),
    upcoming_appointments: (appointments.data ?? []).map((a) => ({
      date: String(a.scheduled_at).slice(0, 10),
      reason: clip(a.reason, 80),
    })),
    missing_information: missing,
  };
}
