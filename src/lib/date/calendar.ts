import { format, isValid, parse } from 'date-fns';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a `yyyy-MM-dd` calendar date as a *local* date at midnight.
 * `new Date('2026-12-06')` would parse as UTC midnight and can land on the
 * previous day west of Greenwich, so it is never used for these values.
 */
export function parseLocalDate(value: string): Date | null {
  if (!DATE_ONLY.test(value)) return null;
  const parsed = parse(value, 'yyyy-MM-dd', new Date());
  // Reject roll-overs such as 2026-02-31 → March 3rd.
  if (!isValid(parsed) || format(parsed, 'yyyy-MM-dd') !== value) return null;
  return parsed;
}

/** Today's date in the user's local calendar, as `yyyy-MM-dd`. */
export function localToday(now: Date = new Date()): string {
  return format(now, 'yyyy-MM-dd');
}

export function formatCalendarDate(value: string | null, pattern = 'MMM d, yyyy'): string {
  if (!value) return '—';
  const date = parseLocalDate(value);
  return date ? format(date, pattern) : '—';
}
