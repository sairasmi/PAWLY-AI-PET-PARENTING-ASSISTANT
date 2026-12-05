/**
 * Row shape of `public.grooming_activities` (migration 20261204_000001).
 * Pawly stores one row per grooming session: `last_done_at` is the date it
 * was done and `next_due_date` the owner-entered date for the next one
 * (DECISIONS_LOG #23).
 */
export interface GroomingActivity {
  id: string;
  user_id: string;
  pet_id: string;
  activity_type: GroomingType;
  /** Owner-entered repeat interval, only used to pre-fill the next due date. */
  frequency_days: number | null;
  /** Local calendar date (`yyyy-MM-dd`) the grooming was done; null = planned only. */
  last_done_at: string | null;
  /** Local calendar date (`yyyy-MM-dd`); required by the schema. */
  next_due_date: string;
  created_at: string;
  updated_at: string;
}

/** Columns the `authenticated` role may write (column-level grants). */
export interface GroomingInput {
  activity_type: GroomingType;
  frequency_days: number | null;
  last_done_at: string | null;
  next_due_date: string;
}

/** Values allowed by the `activity_type` CHECK constraint. */
export type GroomingType = 'bath' | 'nails' | 'brushing' | 'teeth' | 'other';

export const GROOMING_TYPE_LABELS: Record<GroomingType, string> = {
  bath: 'Bath',
  nails: 'Nail trim',
  brushing: 'Brushing',
  teeth: 'Teeth cleaning',
  other: 'Other grooming',
};

export const GROOMING_TYPE_OPTIONS = Object.entries(GROOMING_TYPE_LABELS) as [GroomingType, string][];

/** Derived at read time from dates — never stored. */
export type GroomingStatus = 'overdue' | 'due-today' | 'upcoming' | 'scheduled' | 'done';

export const GROOMING_STATUS_LABELS: Record<GroomingStatus, string> = {
  overdue: 'Overdue',
  'due-today': 'Due today',
  upcoming: 'Upcoming',
  scheduled: 'Scheduled',
  done: 'Done',
};

export type GroomingFilter = 'all' | 'due' | 'scheduled' | 'done';

export const GROOMING_FILTERS: { value: GroomingFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'due', label: 'Due & overdue' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'done', label: 'Done' },
];

/**
 * Grooming repeats far more often than vaccinations, so "upcoming" uses a
 * one-week window rather than Phase 7's 30 days.
 */
export const GROOMING_UPCOMING_WINDOW_DAYS = 7;
