import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { localToday, parseLocalDate } from '@/lib/date/calendar';
import {
  GROOMING_UPCOMING_WINDOW_DAYS,
  type GroomingActivity,
  type GroomingFilter,
  type GroomingStatus,
} from './types';

/** Local calendar date a record "counts from": done date, else when it was planned. */
function anchorDate(record: GroomingActivity): string {
  return record.last_done_at ?? format(new Date(record.created_at), 'yyyy-MM-dd');
}

/**
 * True when the same pet has a later *completed* session of the same type,
 * i.e. the grooming this record was waiting for has been logged.
 */
export function hasFollowUpSession(record: GroomingActivity, all: GroomingActivity[]): boolean {
  const anchor = anchorDate(record);
  return all.some((other) => {
    if (other.id === record.id || other.pet_id !== record.pet_id) return false;
    if (other.activity_type !== record.activity_type || !other.last_done_at) return false;
    if (other.last_done_at > anchor) return true;
    // Same day: the session logged afterwards wins (covers "planned, then
    // marked done the same day" as well as two sessions done on one date).
    return other.last_done_at === anchor && other.created_at > record.created_at;
  });
}

/**
 * Derives the status from persisted dates and the local calendar:
 * done (follow-up logged) → overdue → due today → upcoming (≤ 7 days) → scheduled.
 */
export function getGroomingStatus(
  record: GroomingActivity,
  all: GroomingActivity[],
  today: string = localToday(),
  windowDays: number = GROOMING_UPCOMING_WINDOW_DAYS,
): GroomingStatus {
  if (hasFollowUpSession(record, all)) return 'done';
  const due = parseLocalDate(record.next_due_date);
  const now = parseLocalDate(today);
  if (!due || !now) return 'scheduled';
  const days = differenceInCalendarDays(due, now);
  if (days < 0) return 'overdue';
  if (days === 0) return 'due-today';
  if (days <= windowDays) return 'upcoming';
  return 'scheduled';
}

export function describeGroomingDue(record: GroomingActivity, status: GroomingStatus, today = localToday()): string {
  if (status === 'done') return 'Next session logged';
  const due = parseLocalDate(record.next_due_date);
  const now = parseLocalDate(today);
  if (!due || !now) return '';
  const days = differenceInCalendarDays(due, now);
  if (days < 0) return `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} overdue`;
  if (days === 0) return 'Due today';
  return `Due in ${days} ${days === 1 ? 'day' : 'days'}`;
}

export interface EvaluatedGrooming {
  record: GroomingActivity;
  status: GroomingStatus;
}

export function evaluateGrooming(records: GroomingActivity[], today = localToday()): EvaluatedGrooming[] {
  return records.map((record) => ({ record, status: getGroomingStatus(record, records, today) }));
}

export interface GroomingSummary {
  total: number;
  overdue: number;
  dueToday: number;
  /** Includes due today. */
  upcoming: number;
  lastGroomed: string | null;
  /** Earliest open (not done) item that is overdue, due today or upcoming. */
  nextDue: EvaluatedGrooming | null;
}

export function summarizeGrooming(items: EvaluatedGrooming[]): GroomingSummary {
  let lastGroomed: string | null = null;
  let nextDue: EvaluatedGrooming | null = null;
  let overdue = 0;
  let dueToday = 0;
  let upcoming = 0;
  for (const item of items) {
    const { record, status } = item;
    if (record.last_done_at && (!lastGroomed || record.last_done_at > lastGroomed)) lastGroomed = record.last_done_at;
    if (status === 'overdue') overdue += 1;
    if (status === 'due-today') dueToday += 1;
    if (status === 'upcoming' || status === 'due-today') upcoming += 1;
    if (status !== 'done' && status !== 'scheduled') {
      if (!nextDue || record.next_due_date < nextDue.record.next_due_date) nextDue = item;
    }
  }
  return { total: items.length, overdue, dueToday, upcoming, lastGroomed, nextDue };
}

export function matchesGroomingFilter(status: GroomingStatus, filter: GroomingFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'due') return status === 'overdue' || status === 'due-today' || status === 'upcoming';
  return status === filter;
}

/** Newest first, by done date (planned-only sessions use their due date). */
export function sortGroomingHistory(items: EvaluatedGrooming[]): EvaluatedGrooming[] {
  const key = (r: GroomingActivity) => r.last_done_at ?? r.next_due_date;
  return [...items].sort((a, b) =>
    key(a.record) === key(b.record)
      ? b.record.created_at.localeCompare(a.record.created_at)
      : key(b.record).localeCompare(key(a.record)),
  );
}

/** Suggestion from the owner's *own* repeat interval; the owner confirms it. */
export function suggestNextDue(doneOn: string, frequencyDays: number | null): string {
  const done = parseLocalDate(doneOn);
  if (!done || !frequencyDays) return '';
  return format(addDays(done, frequencyDays), 'yyyy-MM-dd');
}
