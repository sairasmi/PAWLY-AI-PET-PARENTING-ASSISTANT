import { z } from 'zod';
import { uuidSchema } from '@/lib/validation';
import { localToday, maxDueDate, parseLocalDate } from './status';

/** Limits mirror the CHECK constraints on `public.vaccinations`. */
export const VACCINE_NAME_MAX = 160;
export const VET_FIELD_MAX = 160;
export const NOTES_MAX = 1000;

const EARLIEST_DATE = '1980-01-01';

const calendarDate = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((value) => parseLocalDate(value) !== null, `Enter a valid ${label.toLowerCase()}`)
    .refine((value) => value >= EARLIEST_DATE, `${label} looks too far in the past`);

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`);

export const vaccinationSchema = z
  .object({
    petId: uuidSchema.or(z.literal('')).refine((value) => value !== '', 'Choose a pet'),
    vaccineName: z
      .string()
      .trim()
      .min(1, 'Vaccination name is required')
      .max(VACCINE_NAME_MAX, `Keep the name under ${VACCINE_NAME_MAX} characters`),
    dateAdministered: calendarDate('Administration date').refine(
      (value) => value <= localToday(),
      'Administration date can’t be in the future',
    ),
    nextDueDate: z.string().trim(),
    veterinarian: optionalText(VET_FIELD_MAX, 'Veterinarian'),
    clinic: optionalText(VET_FIELD_MAX, 'Clinic'),
    notes: optionalText(NOTES_MAX, 'Notes'),
  })
  .superRefine((values, ctx) => {
    if (!values.nextDueDate) return;
    const due = parseLocalDate(values.nextDueDate);
    if (!due) {
      ctx.addIssue({ code: 'custom', path: ['nextDueDate'], message: 'Enter a valid next due date' });
      return;
    }
    const administered = parseLocalDate(values.dateAdministered);
    if (!administered) return;
    if (values.nextDueDate < values.dateAdministered) {
      ctx.addIssue({
        code: 'custom',
        path: ['nextDueDate'],
        message: 'Next due date can’t be before the administration date',
      });
    } else if (due > maxDueDate(administered)) {
      ctx.addIssue({ code: 'custom', path: ['nextDueDate'], message: 'Next due date looks too far away' });
    }
  });

export type VaccinationFormValues = z.input<typeof vaccinationSchema>;

/* ------------------------------------------------------------------ */
/* Documents — limits mirror the `pet-documents` bucket configuration  */
/* ------------------------------------------------------------------ */

export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;

/** Allowed MIME types → canonical extension accepted by the storage policy. */
export const DOCUMENT_MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const DOCUMENT_ACCEPT = Object.keys(DOCUMENT_MIME_EXTENSIONS).join(',');

/** Returns an error message, or null when the file can be uploaded. */
export function validateDocument(file: File): string | null {
  if (!DOCUMENT_MIME_EXTENSIONS[file.type]) {
    return 'Use a PDF, JPG, PNG, WebP or GIF file.';
  }
  if (file.size === 0) return 'That file is empty.';
  if (file.size > DOCUMENT_MAX_BYTES) return 'Files must be 5 MB or smaller.';
  return null;
}
