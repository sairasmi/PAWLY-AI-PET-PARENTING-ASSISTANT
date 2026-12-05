import { addDays } from 'date-fns';
import { z } from 'zod';
import { localToday, parseLocalDate } from '@/lib/date/calendar';
import { uuidSchema } from '@/lib/validation';

const EARLIEST_DATE = '1980-01-01';
/** Mirrors the `frequency_days` CHECK constraint (1–3650). */
export const FREQUENCY_MAX_DAYS = 3650;

export const groomingSchema = z
  .object({
    petId: uuidSchema.or(z.literal('')).refine((value) => value !== '', 'Choose a pet'),
    activityType: z.enum(['bath', 'nails', 'brushing', 'teeth', 'other'], {
      errorMap: () => ({ message: 'Choose a grooming type' }),
    }),
    lastDoneAt: z.string().trim(),
    nextDueDate: z
      .string()
      .trim()
      .min(1, 'Next due date is required')
      .refine((value) => parseLocalDate(value) !== null, 'Enter a valid next due date'),
    frequencyDays: z
      .string()
      .trim()
      .refine((value) => value === '' || /^\d+$/.test(value), 'Use whole days')
      .refine(
        (value) => value === '' || (Number(value) >= 1 && Number(value) <= FREQUENCY_MAX_DAYS),
        `Use 1 to ${FREQUENCY_MAX_DAYS} days`,
      ),
  })
  .superRefine((values, ctx) => {
    if (values.lastDoneAt) {
      const done = parseLocalDate(values.lastDoneAt);
      if (!done) {
        ctx.addIssue({ code: 'custom', path: ['lastDoneAt'], message: 'Enter a valid date' });
        return;
      }
      if (values.lastDoneAt > localToday()) {
        ctx.addIssue({ code: 'custom', path: ['lastDoneAt'], message: 'Date done can’t be in the future' });
      } else if (values.lastDoneAt < EARLIEST_DATE) {
        ctx.addIssue({ code: 'custom', path: ['lastDoneAt'], message: 'Date done looks too far in the past' });
      }
      if (values.nextDueDate && values.nextDueDate < values.lastDoneAt) {
        ctx.addIssue({ code: 'custom', path: ['nextDueDate'], message: 'Next due date can’t be before the date done' });
      }
    }
    const due = parseLocalDate(values.nextDueDate);
    if (due && due > addDays(new Date(), FREQUENCY_MAX_DAYS)) {
      ctx.addIssue({ code: 'custom', path: ['nextDueDate'], message: 'Next due date looks too far away' });
    }
  });

export type GroomingFormValues = z.input<typeof groomingSchema>;
