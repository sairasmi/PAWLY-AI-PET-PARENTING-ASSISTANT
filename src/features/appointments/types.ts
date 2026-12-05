/**
 * Row shape of `public.appointments` (migration 20261204_000001).
 * `reason` is used as the appointment's title/purpose; the schema has no
 * location or contact column (DECISIONS_LOG #24, #25).
 */
export interface Appointment {
  id: string;
  user_id: string;
  pet_id: string;
  /** ISO timestamp (timestamptz); entered and shown in the owner's local time. */
  scheduled_at: string;
  clinic: string | null;
  veterinarian: string | null;
  reason: string | null;
  notes: string | null;
  status: AppointmentStoredStatus;
  created_at: string;
  updated_at: string;
}

/** Values allowed by the `status` CHECK constraint. */
export type AppointmentStoredStatus = 'scheduled' | 'completed' | 'cancelled';

/** Columns the `authenticated` role may write (column-level grants). */
export interface AppointmentInput {
  scheduled_at: string;
  clinic: string | null;
  veterinarian: string | null;
  reason: string | null;
  notes: string | null;
  status: AppointmentStoredStatus;
}

/**
 * What the owner sees, derived from the stored status and the clock:
 * a scheduled appointment whose time has passed "needs an update"
 * (mark it completed or cancelled). Never stored.
 */
export type AppointmentStatus = 'today' | 'upcoming' | 'needs-update' | 'completed' | 'cancelled';

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  today: 'Today',
  upcoming: 'Upcoming',
  'needs-update': 'Needs update',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export type AppointmentTab = 'upcoming' | 'past';

export const APPOINTMENT_TABS: { value: AppointmentTab; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'History' },
];
