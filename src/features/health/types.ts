/** Row shape of `public.vaccinations` (see migration 20261204_000001). */
export interface Vaccination {
  id: string;
  user_id: string;
  pet_id: string;
  vaccine_name: string;
  /** Local calendar date, `yyyy-MM-dd`. */
  date_administered: string;
  /** Local calendar date, `yyyy-MM-dd`, entered by the owner. */
  next_due_date: string | null;
  veterinarian: string | null;
  clinic: string | null;
  notes: string | null;
  /** Object path in the private `pet-documents` bucket. */
  document_path: string | null;
  created_at: string;
  updated_at: string;
}

/** Columns the `authenticated` role may write (column-level grants). */
export interface VaccinationInput {
  vaccine_name: string;
  date_administered: string;
  next_due_date: string | null;
  veterinarian: string | null;
  clinic: string | null;
  notes: string | null;
}

/**
 * Status of a record's next dose, always derived from persisted dates at
 * read time — never stored, so it cannot go stale.
 */
export type VaccinationStatus =
  | 'overdue'
  | 'due-today'
  | 'upcoming'
  | 'completed'
  | 'no-due-date';

export const STATUS_LABELS: Record<VaccinationStatus, string> = {
  overdue: 'Overdue',
  'due-today': 'Due today',
  upcoming: 'Upcoming',
  completed: 'Completed',
  'no-due-date': 'No due date',
};

export type HistoryFilter = 'all' | 'upcoming' | 'overdue' | 'completed';

export const HISTORY_FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: 'All records' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'completed', label: 'Completed' },
];

/** Default reminder window, from TEST_PLAN.md ("due-soon (within 30 days)"). */
export const DEFAULT_REMINDER_WINDOW_DAYS = 30;
