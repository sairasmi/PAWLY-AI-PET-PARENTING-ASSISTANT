import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Info, Loader2, Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { usePets } from '@/features/pets/hooks';
import { DocumentPanel } from '../components/DocumentPanel';
import { PetIdentity } from '../components/PetIdentity';
import { useAttachDocument, useSaveVaccination, useVaccination } from '../hooks';
import {
  DOCUMENT_ACCEPT,
  NOTES_MAX,
  vaccinationSchema,
  validateDocument,
  type VaccinationFormValues,
} from '../schemas';
import { localToday } from '../status';
import type { Vaccination } from '../types';

type FieldErrors = Partial<Record<keyof VaccinationFormValues | 'form' | 'document', string>>;

const inputClasses =
  'min-h-[44px] rounded-[10px] border-border bg-background text-foreground focus-visible:ring-2 focus-visible:ring-ring';

function toFormValues(petId: string, record?: Vaccination | null): VaccinationFormValues {
  return {
    petId,
    vaccineName: record?.vaccine_name ?? '',
    dateAdministered: record?.date_administered ?? '',
    nextDueDate: record?.next_due_date ?? '',
    veterinarian: record?.veterinarian ?? '',
    clinic: record?.clinic ?? '',
    notes: record?.notes ?? '',
  };
}

/** Route entry: `/app/health/:petId/vaccinations/new` and `/app/health/vaccinations/:vaccinationId/edit`. */
export function VaccinationFormPage() {
  const { petId: routePetId, vaccinationId } = useParams<{ petId?: string; vaccinationId?: string }>();
  const pets = usePets();
  const existing = useVaccination(vaccinationId ?? '');
  const isEdit = Boolean(vaccinationId);

  if (pets.isPending || (isEdit && existing.isPending)) {
    return <LoadingState label="Loading health record…" />;
  }
  if (pets.isError || (isEdit && existing.isError)) {
    return (
      <ErrorState
        message="We couldn’t load this health record. Check your connection and try again."
        onRetry={() => {
          void pets.refetch();
          if (isEdit) void existing.refetch();
        }}
      />
    );
  }

  const record = isEdit ? existing.data ?? null : null;
  const petId = record?.pet_id ?? routePetId ?? '';
  const pet = (pets.data ?? []).find((candidate) => candidate.id === petId);

  if ((isEdit && !record) || !pet) {
    return (
      <ErrorState
        title="Record not found"
        message="This pet or vaccination record doesn’t exist, or you don’t have access to it."
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to={record ? `/app/health/vaccinations/${record.id}` : `/app/health?pet=${pet.id}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {record ? 'Back to record' : `Back to ${pet.name}’s health`}
      </Link>

      <header className="space-y-4">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-[1.75rem]">
          {record ? 'Edit vaccination' : 'Add vaccination'}
        </h1>
        <PetIdentity pet={pet} />
      </header>

      <VaccinationForm key={record?.id ?? 'new'} petId={pet.id} petName={pet.name} record={record} />

      {record ? <DocumentPanel record={record} /> : null}
    </div>
  );
}

function VaccinationForm({
  petId,
  petName,
  record,
}: {
  petId: string;
  petName: string;
  record: Vaccination | null;
}) {
  const navigate = useNavigate();
  const save = useSaveVaccination();
  const attach = useAttachDocument();
  const [values, setValues] = useState<VaccinationFormValues>(() => toFormValues(petId, record));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [file, setFile] = useState<File | null>(null);
  const submitting = save.isPending || attach.isPending;

  function set<K extends keyof VaccinationFormValues>(key: K, value: VaccinationFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined, form: undefined }));
  }

  function pickFile(next: File | undefined) {
    if (!next) return;
    const invalid = validateDocument(next);
    setErrors((prev) => ({ ...prev, document: invalid ?? undefined }));
    setFile(invalid ? null : next);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = vaccinationSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }

    const data = parsed.data;
    let saved: Vaccination;
    try {
      saved = await save.mutateAsync({
        id: record?.id,
        petId,
        input: {
          vaccine_name: data.vaccineName,
          date_administered: data.dateAdministered,
          next_due_date: data.nextDueDate || null,
          veterinarian: data.veterinarian || null,
          clinic: data.clinic || null,
          notes: data.notes || null,
        },
      });
    } catch (cause) {
      console.error('vaccination save failed', cause);
      setErrors({ form: 'We couldn’t save this record. Please check the details and try again.' });
      return;
    }

    let uploadFailed = false;
    if (file) {
      try {
        await attach.mutateAsync({ record: saved, file });
      } catch (cause) {
        console.error('document upload failed', cause);
        uploadFailed = true;
      }
    }

    navigate(`/app/health/vaccinations/${saved.id}`, {
      replace: true,
      state: uploadFailed
        ? { notice: 'The record was saved, but the document couldn’t be uploaded. You can try again below.' }
        : { notice: record ? 'Changes saved.' : 'Vaccination record added.' },
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <Field id="vaccine-name" label="Vaccination name" error={errors.vaccineName}>
        <Input
          id="vaccine-name"
          value={values.vaccineName}
          onChange={(e) => set('vaccineName', e.target.value)}
          placeholder="As written on the certificate, e.g. Rabies"
          className={inputClasses}
          aria-invalid={Boolean(errors.vaccineName)}
          aria-describedby={errors.vaccineName ? 'vaccine-name-error' : undefined}
          autoComplete="off"
          required
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="date-administered" label="Date administered" error={errors.dateAdministered}>
          <Input
            id="date-administered"
            type="date"
            value={values.dateAdministered}
            max={localToday()}
            onChange={(e) => set('dateAdministered', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.dateAdministered)}
            aria-describedby={errors.dateAdministered ? 'date-administered-error' : undefined}
            required
          />
        </Field>
        <Field id="next-due-date" label="Next due date (optional)" error={errors.nextDueDate}>
          <Input
            id="next-due-date"
            type="date"
            value={values.nextDueDate}
            min={values.dateAdministered || undefined}
            onChange={(e) => set('nextDueDate', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.nextDueDate)}
            aria-describedby={errors.nextDueDate ? 'next-due-date-error' : 'next-due-date-hint'}
          />
        </Field>
      </div>
      <p id="next-due-date-hint" className="-mt-2 flex gap-2 rounded-xl bg-secondary/10 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Enter the next due date your vet gave you. Pawly never calculates or recommends vaccination schedules.
      </p>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="veterinarian" label="Veterinarian (optional)" error={errors.veterinarian}>
          <Input
            id="veterinarian"
            value={values.veterinarian}
            onChange={(e) => set('veterinarian', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.veterinarian)}
          />
        </Field>
        <Field id="clinic" label="Clinic (optional)" error={errors.clinic}>
          <Input
            id="clinic"
            value={values.clinic}
            onChange={(e) => set('clinic', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.clinic)}
          />
        </Field>
      </div>

      <Field id="notes" label="Notes (optional)" error={errors.notes}>
        <Textarea
          id="notes"
          value={values.notes}
          onChange={(e) => set('notes', e.target.value)}
          rows={3}
          maxLength={NOTES_MAX}
          placeholder="Batch number, reactions noticed, reminders from your vet…"
          className="rounded-[10px] border-border bg-background text-foreground"
          aria-invalid={Boolean(errors.notes)}
        />
      </Field>

      {record ? null : (
        <div className="space-y-2">
          <Label htmlFor="vaccination-document">Supporting document (optional)</Label>
          {file ? (
            <div className="flex items-center gap-2 rounded-[10px] border border-border bg-background px-3 py-2.5 text-sm">
              <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="rounded-full p-1 text-muted-foreground hover:bg-secondary/15 hover:text-foreground"
                aria-label="Remove selected document"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Input
              id="vaccination-document"
              type="file"
              accept={DOCUMENT_ACCEPT}
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = '';
              }}
              className="min-h-[44px] cursor-pointer rounded-[10px] border-border bg-background pt-2.5 text-sm text-muted-foreground"
              aria-invalid={Boolean(errors.document)}
            />
          )}
          <p className="text-xs text-muted-foreground">
            Certificate or vet record · PDF, JPG, PNG, WebP or GIF · up to 5 MB
          </p>
          {errors.document ? <p className="text-sm text-destructive">{errors.document}</p> : null}
        </div>
      )}

      {errors.form ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          {errors.form}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={submitting} onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {attach.isPending
            ? 'Uploading document…'
            : save.isPending
              ? 'Saving…'
              : record
                ? 'Save changes'
                : `Add to ${petName}’s records`}
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
