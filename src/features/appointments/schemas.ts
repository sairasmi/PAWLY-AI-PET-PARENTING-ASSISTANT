import { addYears } from 'date-fns';
import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';
import { toScheduledAt } from './status';

/** Limits mirror the CHECK constraints on `public.appointments` (notes is capped in the UI only). */
export const REASON_MAX = 240;
export const VET_FIELD_MAX = 160;
export const NOTES_MAX = 1000;

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`);

/**
 * `requireFuture`: new appointments, and edits that move a scheduled
 * appointment, must be in the future. Editing other details of a past
 * appointment keeps its original time.
 */
export function appointmentSchema({ requireFuture }: { requireFuture: boolean }) {
  return z
    .object({
      petId: uuidSchema.or(z.literal('')).refine((value) => value !== '', 'Choose a pet'),
      reason: z
        .string()
        .trim()
        .min(1, 'Add what the appointment is for')
        .max(REASON_MAX, `Keep this under ${REASON_MAX} characters`),
      date: z.string().trim().min(1, 'Date is required'),
      time: z.string().trim().min(1, 'Time is required'),
      clinic: optionalText(VET_FIELD_MAX, 'Clinic'),
      veterinarian: optionalText(VET_FIELD_MAX, 'Veterinarian'),
      notes: optionalText(NOTES_MAX, 'Notes'),
    })
    .superRefine((values, ctx) => {
      if (!values.date || !values.time) return;
      const iso = toScheduledAt(values.date, values.time);
      if (!iso) {
        ctx.addIssue({ code: 'custom', path: ['date'], message: 'Enter a valid date and time' });
        return;
      }
      const when = new Date(iso);
      if (requireFuture && when.getTime() <= Date.now()) {
        ctx.addIssue({ code: 'custom', path: ['time'], message: 'Choose a date and time in the future' });
      } else if (when > addYears(new Date(), 5)) {
        ctx.addIssue({ code: 'custom', path: ['date'], message: 'That date looks too far away' });
      }
    });
}

export type AppointmentFormValues = z.input<ReturnType<typeof appointmentSchema>>;
