import { addDays, differenceInCalendarDays } from 'date-fns';
import { formatCalendarDate, localToday, parseLocalDate } from '@/lib/date/calendar';
import {
  DEFAULT_REMINDER_WINDOW_DAYS,
  type HistoryFilter,
  type Vaccination,
  type VaccinationStatus,
} from './types';

export { formatCalendarDate, localToday, parseLocalDate };

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * True when the same pet has a later record of the same vaccine, i.e. the
 * owner already recorded the follow-up dose this record was waiting for.
 */
export function hasFollowUpDose(record: Vaccination, all: Vaccination[]): boolean {
  const name = normalizeName(record.vaccine_name);
  return all.some(
    (other) =>
      other.id !== record.id &&
      other.pet_id === record.pet_id &&
      normalizeName(other.vaccine_name) === name &&
      other.date_administered > record.date_administered,
  );
}

/**
 * Derives the status of a record's next dose from persisted dates.
 *
 * - completed:   a follow-up dose is recorded, or the next due date is
 *                further away than the reminder window.
 * - no-due-date: the owner did not enter a next due date.
 * - overdue:     next due date is before today (local calendar).
 * - due-today:   next due date is today.
 * - upcoming:    next due date falls within the reminder window.
 */
export function getVaccinationStatus(
  record: Vaccination,
  all: Vaccination[],
  today: string = localToday(),
  windowDays: number = DEFAULT_REMINDER_WINDOW_DAYS,
): VaccinationStatus {
  if (hasFollowUpDose(record, all)) return 'completed';
  if (!record.next_due_date) return 'no-due-date';

  const due = parseLocalDate(record.next_due_date);
  const now = parseLocalDate(today);
  if (!due || !now) return 'no-due-date';

  const days = differenceInCalendarDays(due, now);
  if (days < 0) return 'overdue';
  if (days === 0) return 'due-today';
  if (days <= windowDays) return 'upcoming';
  return 'completed';
}

/** Human description of how far away the next due date is. */
export function describeDue(
  record: Vaccination,
  status: VaccinationStatus,
  today = localToday(),
  windowDays = DEFAULT_REMINDER_WINDOW_DAYS,
): string {
  if (status === 'no-due-date') return 'No next due date recorded';
  if (!record.next_due_date) return status === 'completed' ? 'Follow-up dose recorded' : '';
  const due = parseLocalDate(record.next_due_date);
  const now = parseLocalDate(today);
  if (!due || !now) return '';
  const days = differenceInCalendarDays(due, now);
  // A completed record whose due date is near or past can only mean a
  // follow-up dose was already recorded.
  if (status === 'completed' && days <= windowDays) return 'Follow-up dose recorded';
  if (days < 0) return `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} overdue`;
  if (days === 0) return 'Due today';
  return `Due in ${days} ${days === 1 ? 'day' : 'days'}`;
}

export interface EvaluatedVaccination {
  record: Vaccination;
  status: VaccinationStatus;
}

export function evaluateAll(records: Vaccination[], today = localToday()): EvaluatedVaccination[] {
  return records.map((record) => ({ record, status: getVaccinationStatus(record, records, today) }));
}

export interface HealthSummary {
  total: number;
  completed: number;
  /** Includes records due today. */
  upcoming: number;
  dueToday: number;
  overdue: number;
  noDueDate: number;
  latestAdministered: string | null;
  /** Earliest due record that is due today or upcoming. */
  nextDue: EvaluatedVaccination | null;
}

export function summarize(evaluated: EvaluatedVaccination[]): HealthSummary {
  let latestAdministered: string | null = null;
  let nextDue: EvaluatedVaccination | null = null;
  const counts = { completed: 0, upcoming: 0, dueToday: 0, overdue: 0, noDueDate: 0 };

  for (const item of evaluated) {
    const { record, status } = item;
    if (!latestAdministered || record.date_administered > latestAdministered) {
      latestAdministered = record.date_administered;
    }
    if (status === 'completed') counts.completed += 1;
    if (status === 'overdue') counts.overdue += 1;
    if (status === 'no-due-date') counts.noDueDate += 1;
    if (status === 'due-today') counts.dueToday += 1;
    if (status === 'upcoming' || status === 'due-today') {
      counts.upcoming += 1;
      if (!nextDue || (record.next_due_date ?? '') < (nextDue.record.next_due_date ?? '')) {
        nextDue = item;
      }
    }
  }

  return { total: evaluated.length, ...counts, latestAdministered, nextDue };
}

export function matchesFilter(status: VaccinationStatus, filter: HistoryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'upcoming') return status === 'upcoming' || status === 'due-today';
  return status === filter;
}

/** Newest administration first; ties broken by creation time. */
export function sortChronologically(records: EvaluatedVaccination[]): EvaluatedVaccination[] {
  return [...records].sort((a, b) =>
    a.record.date_administered === b.record.date_administered
      ? b.record.created_at.localeCompare(a.record.created_at)
      : b.record.date_administered.localeCompare(a.record.date_administered),
  );
}

/** Latest allowed next-due date relative to administration (sanity bound only). */
export function maxDueDate(administered: Date): Date {
  return addDays(administered, 365 * 30);
}
