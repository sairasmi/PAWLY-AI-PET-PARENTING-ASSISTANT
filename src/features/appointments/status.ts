import { differenceInCalendarDays, format, isValid, parse } from 'date-fns';
import type { Appointment, AppointmentStatus, AppointmentTab } from './types';

/** Derived status — see `AppointmentStatus`. */
export function getAppointmentStatus(appointment: Appointment, now: Date = new Date()): AppointmentStatus {
  if (appointment.status === 'completed') return 'completed';
  if (appointment.status === 'cancelled') return 'cancelled';
  const when = new Date(appointment.scheduled_at);
  if (when.getTime() < now.getTime()) return 'needs-update';
  return differenceInCalendarDays(when, now) === 0 ? 'today' : 'upcoming';
}

/** Upcoming tab: scheduled in the future. History: everything else, incl. past-but-not-updated. */
export function appointmentTab(status: AppointmentStatus): AppointmentTab {
  return status === 'today' || status === 'upcoming' ? 'upcoming' : 'past';
}

export interface EvaluatedAppointment {
  record: Appointment;
  status: AppointmentStatus;
}

export function evaluateAppointments(records: Appointment[], now: Date = new Date()): EvaluatedAppointment[] {
  return records.map((record) => ({ record, status: getAppointmentStatus(record, now) }));
}

/** Upcoming soonest first; history newest first. */
export function sortAppointments(items: EvaluatedAppointment[], tab: AppointmentTab): EvaluatedAppointment[] {
  const dir = tab === 'upcoming' ? 1 : -1;
  return [...items].sort((a, b) => dir * a.record.scheduled_at.localeCompare(b.record.scheduled_at));
}

/** Combines a local `yyyy-MM-dd` date and `HH:mm` time into an ISO timestamp (null if invalid). */
export function toScheduledAt(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const local = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date());
  if (!isValid(local) || format(local, 'yyyy-MM-dd HH:mm') !== `${date} ${time}`) return null;
  return local.toISOString();
}

/** Splits a stored timestamp into local date and time form values. */
export function fromScheduledAt(iso: string): { date: string; time: string } {
  const when = new Date(iso);
  return { date: format(when, 'yyyy-MM-dd'), time: format(when, 'HH:mm') };
}

export function formatAppointmentDate(iso: string, pattern = 'EEE, MMM d, yyyy'): string {
  return format(new Date(iso), pattern);
}

export function formatAppointmentTime(iso: string): string {
  return format(new Date(iso), 'h:mm a');
}

export function describeWhen(appointment: Appointment, status: AppointmentStatus, now: Date = new Date()): string {
  const when = new Date(appointment.scheduled_at);
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'completed') return 'Completed';
  if (status === 'needs-update') return 'This time has passed — mark it completed or cancelled';
  const days = differenceInCalendarDays(when, now);
  if (days === 0) return `Today at ${formatAppointmentTime(appointment.scheduled_at)}`;
  if (days === 1) return `Tomorrow at ${formatAppointmentTime(appointment.scheduled_at)}`;
  return `In ${days} days`;
}
