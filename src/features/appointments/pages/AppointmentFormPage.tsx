import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Info, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { localToday } from '@/lib/date/calendar';
import { PetSelect } from '@/features/care/components/ScheduleFormControls';
import { PetIdentity } from '@/features/health/components/PetIdentity';
import { usePets } from '@/features/pets/hooks';
import { useAppointment, useSaveAppointment } from '../hooks';
import { NOTES_MAX, REASON_MAX, appointmentSchema, type AppointmentFormValues } from '../schemas';
import { fromScheduledAt, toScheduledAt } from '../status';
import type { Appointment } from '../types';

type FieldErrors = Partial<Record<keyof AppointmentFormValues | 'form', string>>;

const inputClasses =
  'min-h-[44px] rounded-[10px] border-border bg-background text-foreground focus-visible:ring-2 focus-visible:ring-ring';

function initialValues(petId: string, record: Appointment | null): AppointmentFormValues {
  const when = record ? fromScheduledAt(record.scheduled_at) : { date: '', time: '' };
  return {
    petId: record?.pet_id ?? petId,
    reason: record?.reason ?? '',
    date: when.date,
    time: when.time,
    clinic: record?.clinic ?? '',
    veterinarian: record?.veterinarian ?? '',
    notes: record?.notes ?? '',
  };
}

/** Routes: `/app/appointments/new` (`?pet=` preselects) and `/app/appointments/:appointmentId/edit`. */
export function AppointmentFormPage() {
  const { appointmentId } = useParams<{ appointmentId?: string }>();
  const [params] = useSearchParams();
  const pets = usePets();
  const existing = useAppointment(appointmentId ?? '');
  const isEdit = Boolean(appointmentId);

  if (pets.isPending || (isEdit && existing.isPending)) return <LoadingState label="Loading appointment…" />;
  if (pets.isError || (isEdit && existing.isError)) {
    return (
      <ErrorState
        message="We couldn’t load this appointment. Check your connection and try again."
        onRetry={() => {
          void pets.refetch();
          if (isEdit) void existing.refetch();
        }}
      />
    );
  }

  const list = pets.data ?? [];
  const record = isEdit ? existing.data ?? null : null;
  const pet = record ? list.find((p) => p.id === record.pet_id) : undefined;
  if (isEdit && (!record || !pet)) {
    return (
      <ErrorState title="Appointment not found" message="This appointment doesn’t exist, or you don’t have access to it." />
    );
  }
  if (list.length === 0) {
    return <ErrorState title="No pets yet" message="Add a pet first, then you can add their vet appointments." />;
  }

  const queryPet = params.get('pet') ?? '';
  const defaultPet = list.some((p) => p.id === queryPet) ? queryPet : list.length === 1 ? list[0].id : '';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to={record ? `/app/appointments/${record.id}` : '/app/appointments'}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {record ? 'Back to appointment' : 'Back to appointments'}
      </Link>

      <header className="space-y-4">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-[1.75rem]">
          {record ? 'Edit appointment' : 'Add appointment'}
        </h1>
        {pet ? <PetIdentity pet={pet} /> : null}
      </header>

      <AppointmentForm key={record?.id ?? 'new'} record={record} initial={initialValues(defaultPet, record)} />
    </div>
  );
}

function AppointmentForm({ record, initial }: { record: Appointment | null; initial: AppointmentFormValues }) {
  const navigate = useNavigate();
  const save = useSaveAppointment();
  const [values, setValues] = useState<AppointmentFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});

  function set<K extends keyof AppointmentFormValues>(key: K, value: AppointmentFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined, form: undefined }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const moved = !record || values.date !== initial.date || values.time !== initial.time;
    // Moving a completed/cancelled appointment's time doesn't reopen it, so only
    // scheduled ones (and new ones) must be in the future.
    const requireFuture = moved && (!record || record.status === 'scheduled');
    const parsed = appointmentSchema({ requireFuture }).safeParse(values);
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
    const scheduledAt = moved ? toScheduledAt(data.date, data.time) : record!.scheduled_at;
    if (!scheduledAt) {
      setErrors({ date: 'Enter a valid date and time' });
      return;
    }
    try {
      const saved = await save.mutateAsync({
        id: record?.id,
        petId: data.petId,
        input: {
          scheduled_at: scheduledAt,
          reason: data.reason,
          clinic: data.clinic || null,
          veterinarian: data.veterinarian || null,
          notes: data.notes || null,
          status: record?.status ?? 'scheduled',
        },
      });
      navigate(`/app/appointments/${saved.id}`, {
        replace: true,
        state: { notice: record ? 'Changes saved.' : 'Appointment added.' },
      });
    } catch (cause) {
      console.error('appointment save failed', cause);
      setErrors({ form: 'We couldn’t save this appointment. Please check the details and try again.' });
    }
  }

  const submitting = save.isPending;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6"
    >
      {record ? null : <PetSelect value={values.petId} onChange={(id) => set('petId', id)} error={errors.petId} />}

      <Field id="reason" label="What’s it for?" error={errors.reason}>
        <Input
          id="reason"
          value={values.reason}
          onChange={(e) => set('reason', e.target.value)}
          maxLength={REASON_MAX}
          placeholder="e.g. Annual check-up, vaccination visit, follow-up"
          className={inputClasses}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby={errors.reason ? 'reason-error' : undefined}
          autoComplete="off"
          required
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="date" label="Date" error={errors.date}>
          <Input
            id="date"
            type="date"
            value={values.date}
            min={record ? undefined : localToday()}
            onChange={(e) => set('date', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? 'date-error' : undefined}
            required
          />
        </Field>
        <Field id="time" label="Time" error={errors.time}>
          <Input
            id="time"
            type="time"
            value={values.time}
            onChange={(e) => set('time', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.time)}
            aria-describedby={errors.time ? 'time-error' : undefined}
            required
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="clinic" label="Clinic (optional)" error={errors.clinic}>
          <Input
            id="clinic"
            value={values.clinic}
            onChange={(e) => set('clinic', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.clinic)}
          />
        </Field>
        <Field id="veterinarian" label="Veterinarian (optional)" error={errors.veterinarian}>
          <Input
            id="veterinarian"
            value={values.veterinarian}
            onChange={(e) => set('veterinarian', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.veterinarian)}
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
          placeholder="Address or phone number, what to bring, questions to ask…"
          className="rounded-[10px] border-border bg-background text-foreground"
          aria-invalid={Boolean(errors.notes)}
        />
      </Field>
      <p className="-mt-2 flex gap-2 rounded-xl bg-secondary/10 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Times use this device’s time zone. Pawly keeps your notes as written; it doesn’t book or confirm visits with
        the clinic.
      </p>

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
          {submitting ? 'Saving…' : record ? 'Save changes' : 'Add appointment'}
        </Button>
      </div>
    </form>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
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
