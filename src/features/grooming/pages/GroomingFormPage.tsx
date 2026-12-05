import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Info, Loader2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { localToday } from '@/lib/date/calendar';
import { PetSelect } from '@/features/care/components/ScheduleFormControls';
import { PetIdentity } from '@/features/health/components/PetIdentity';
import { usePets } from '@/features/pets/hooks';
import { useGroomingActivity, useSaveGrooming } from '../hooks';
import { FREQUENCY_MAX_DAYS, groomingSchema, type GroomingFormValues } from '../schemas';
import { suggestNextDue } from '../status';
import { GROOMING_TYPE_LABELS, GROOMING_TYPE_OPTIONS, type GroomingActivity, type GroomingType } from '../types';

type FieldErrors = Partial<Record<keyof GroomingFormValues | 'form', string>>;

const inputClasses =
  'min-h-[44px] rounded-[10px] border-border bg-background text-foreground focus-visible:ring-2 focus-visible:ring-ring';

function initialValues(petId: string, record: GroomingActivity | null, source: GroomingActivity | null): GroomingFormValues {
  if (record) {
    return {
      petId: record.pet_id,
      activityType: record.activity_type,
      lastDoneAt: record.last_done_at ?? '',
      nextDueDate: record.next_due_date,
      frequencyDays: record.frequency_days ? String(record.frequency_days) : '',
    };
  }
  if (source) {
    // "Mark as done": a new session done today, next date pre-filled from the
    // owner's own repeat interval (if any) for them to confirm.
    const today = localToday();
    return {
      petId: source.pet_id,
      activityType: source.activity_type,
      lastDoneAt: today,
      nextDueDate: suggestNextDue(today, source.frequency_days),
      frequencyDays: source.frequency_days ? String(source.frequency_days) : '',
    };
  }
  return { petId, activityType: '' as GroomingType, lastDoneAt: '', nextDueDate: '', frequencyDays: '' };
}

/**
 * Routes: `/app/grooming/new` (`?pet=` preselects, `?from=<id>` marks that
 * session done) and `/app/grooming/:groomingId/edit`.
 */
export function GroomingFormPage() {
  const { groomingId } = useParams<{ groomingId?: string }>();
  const [params] = useSearchParams();
  const fromId = params.get('from') ?? '';
  const pets = usePets();
  const existing = useGroomingActivity(groomingId ?? '');
  const source = useGroomingActivity(fromId);
  const isEdit = Boolean(groomingId);
  const isMarkDone = !isEdit && Boolean(fromId);

  if (pets.isPending || (isEdit && existing.isPending) || (isMarkDone && source.isPending)) {
    return <LoadingState label="Loading grooming…" />;
  }
  if (pets.isError || (isEdit && existing.isError) || (isMarkDone && source.isError)) {
    return (
      <ErrorState
        message="We couldn’t load this grooming record. Check your connection and try again."
        onRetry={() => {
          void pets.refetch();
          if (isEdit) void existing.refetch();
          if (isMarkDone) void source.refetch();
        }}
      />
    );
  }

  const record = isEdit ? existing.data ?? null : null;
  const from = isMarkDone ? source.data ?? null : null;
  const list = pets.data ?? [];
  const fixedPetId = record?.pet_id ?? from?.pet_id;
  const fixedPet = fixedPetId ? list.find((p) => p.id === fixedPetId) : undefined;

  if ((isEdit && (!record || !fixedPet)) || (isMarkDone && (!from || !fixedPet))) {
    return (
      <ErrorState
        title="Record not found"
        message="This grooming record doesn’t exist, or you don’t have access to it."
      />
    );
  }
  if (list.length === 0) {
    return (
      <ErrorState title="No pets yet" message="Add a pet first, then you can log grooming for them." />
    );
  }

  const queryPet = params.get('pet') ?? '';
  const defaultPet = list.some((p) => p.id === queryPet) ? queryPet : list.length === 1 ? list[0].id : '';
  const title = record ? 'Edit grooming' : from ? `Log ${GROOMING_TYPE_LABELS[from.activity_type].toLowerCase()} as done` : 'Add grooming';
  const backTo = record ? `/app/grooming/${record.id}` : from ? `/app/grooming/${from.id}` : '/app/grooming';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to={backTo}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {record || from ? 'Back to session' : 'Back to grooming'}
      </Link>

      <header className="space-y-4">
        <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-[1.75rem]">
          {title}
        </h1>
        {fixedPet ? <PetIdentity pet={fixedPet} /> : null}
      </header>

      <GroomingForm
        key={record?.id ?? from?.id ?? 'new'}
        record={record}
        petFixed={Boolean(fixedPet)}
        initial={initialValues(defaultPet, record, from)}
        markDone={Boolean(from)}
      />
    </div>
  );
}

function GroomingForm({
  record,
  petFixed,
  initial,
  markDone,
}: {
  record: GroomingActivity | null;
  petFixed: boolean;
  initial: GroomingFormValues;
  markDone: boolean;
}) {
  const navigate = useNavigate();
  const save = useSaveGrooming();
  const [values, setValues] = useState<GroomingFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});

  function set<K extends keyof GroomingFormValues>(key: K, value: GroomingFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined, form: undefined }));
  }

  const frequency = /^\d+$/.test(values.frequencyDays) ? Number(values.frequencyDays) : null;
  const suggestion =
    values.lastDoneAt && frequency && frequency <= FREQUENCY_MAX_DAYS ? suggestNextDue(values.lastDoneAt, frequency) : '';

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = groomingSchema.safeParse(values);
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
    try {
      const saved = await save.mutateAsync({
        id: record?.id,
        petId: data.petId,
        input: {
          activity_type: data.activityType,
          frequency_days: data.frequencyDays ? Number(data.frequencyDays) : null,
          last_done_at: data.lastDoneAt || null,
          next_due_date: data.nextDueDate,
        },
      });
      navigate(`/app/grooming/${saved.id}`, {
        replace: true,
        state: { notice: record ? 'Changes saved.' : markDone ? 'Grooming logged as done.' : 'Grooming added.' },
      });
    } catch (cause) {
      console.error('grooming save failed', cause);
      setErrors({ form: 'We couldn’t save this grooming record. Please check the details and try again.' });
    }
  }

  const submitting = save.isPending;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6"
    >
      {petFixed ? null : <PetSelect value={values.petId} onChange={(id) => set('petId', id)} error={errors.petId} />}

      <Field id="grooming-type" label="Grooming type" error={errors.activityType}>
        <Select value={values.activityType || undefined} onValueChange={(v) => set('activityType', v as GroomingType)}>
          <SelectTrigger
            id="grooming-type"
            className={inputClasses}
            aria-invalid={Boolean(errors.activityType)}
            aria-describedby={errors.activityType ? 'grooming-type-error' : undefined}
          >
            <SelectValue placeholder="Choose a grooming type" />
          </SelectTrigger>
          <SelectContent>
            {GROOMING_TYPE_OPTIONS.map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="last-done-at" label="Date done (leave empty if planned)" error={errors.lastDoneAt}>
          <Input
            id="last-done-at"
            type="date"
            value={values.lastDoneAt}
            max={localToday()}
            onChange={(e) => set('lastDoneAt', e.target.value)}
            className={inputClasses}
            aria-invalid={Boolean(errors.lastDoneAt)}
            aria-describedby={errors.lastDoneAt ? 'last-done-at-error' : undefined}
          />
        </Field>
        <Field id="frequency-days" label="Repeat every (days, optional)" error={errors.frequencyDays}>
          <Input
            id="frequency-days"
            inputMode="numeric"
            value={values.frequencyDays}
            onChange={(e) => set('frequencyDays', e.target.value)}
            placeholder="Your own interval, e.g. 30"
            className={inputClasses}
            aria-invalid={Boolean(errors.frequencyDays)}
            aria-describedby={errors.frequencyDays ? 'frequency-days-error' : undefined}
          />
        </Field>
      </div>

      <Field id="next-due-date" label="Next due date" error={errors.nextDueDate}>
        <Input
          id="next-due-date"
          type="date"
          value={values.nextDueDate}
          min={values.lastDoneAt || undefined}
          onChange={(e) => set('nextDueDate', e.target.value)}
          className={inputClasses}
          aria-invalid={Boolean(errors.nextDueDate)}
          aria-describedby={errors.nextDueDate ? 'next-due-date-error' : 'next-due-date-hint'}
          required
        />
      </Field>
      {suggestion && suggestion !== values.nextDueDate ? (
        <Button type="button" variant="outline" size="sm" className="-mt-2" onClick={() => set('nextDueDate', suggestion)}>
          <Wand2 className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
          Use {frequency} days after the date done
        </Button>
      ) : null}
      <p
        id="next-due-date-hint"
        className="-mt-2 flex gap-2 rounded-xl bg-secondary/10 px-3 py-2.5 text-xs leading-5 text-muted-foreground"
      >
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        You choose the next date. Pawly can only pre-fill it from the repeat interval you entered — it doesn’t
        recommend grooming schedules. Ask your vet or groomer if you’re unsure.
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
          {submitting ? 'Saving…' : record ? 'Save changes' : markDone ? 'Log as done' : 'Add grooming'}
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
