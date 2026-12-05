import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { usePets } from '@/features/pets/hooks';
import { DocumentPanel } from '../components/DocumentPanel';
import { PetIdentity } from '../components/PetIdentity';
import { StatusBadge } from '../components/StatusBadge';
import { useDeleteVaccination, useVaccination, useVaccinations } from '../hooks';
import { describeDue, formatCalendarDate, getVaccinationStatus } from '../status';

export function VaccinationDetailPage() {
  const { vaccinationId = '' } = useParams<{ vaccinationId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const record = useVaccination(vaccinationId);
  const all = useVaccinations();
  const pets = usePets();
  const remove = useDeleteVaccination();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (record.isPending || pets.isPending || all.isPending) {
    return <LoadingState label="Loading vaccination record…" />;
  }
  if (record.isError || pets.isError || all.isError) {
    return (
      <ErrorState
        message="We couldn’t load this vaccination record. Check your connection and try again."
        onRetry={() => {
          void record.refetch();
          void pets.refetch();
          void all.refetch();
        }}
      />
    );
  }

  const vaccination = record.data;
  const pet = vaccination ? (pets.data ?? []).find((p) => p.id === vaccination.pet_id) : undefined;
  if (!vaccination || !pet) {
    return (
      <ErrorState
        title="Record not found"
        message="This vaccination record doesn’t exist, or you don’t have access to it."
      />
    );
  }

  const status = getVaccinationStatus(vaccination, all.data ?? []);

  async function handleDelete() {
    if (!vaccination || !pet) return;
    setDeleteError(null);
    try {
      await remove.mutateAsync(vaccination);
      navigate(`/app/health?pet=${pet.id}`, { replace: true });
    } catch (cause) {
      console.error('vaccination delete failed', cause);
      setDeleteError('We couldn’t delete this record. Please try again.');
    }
  }

  const details: { label: string; value: string }[] = [
    { label: 'Date administered', value: formatCalendarDate(vaccination.date_administered, 'EEEE, MMM d, yyyy') },
    {
      label: 'Next due date',
      value: vaccination.next_due_date
        ? formatCalendarDate(vaccination.next_due_date, 'EEEE, MMM d, yyyy')
        : 'Not recorded',
    },
    { label: 'Veterinarian', value: vaccination.veterinarian || '—' },
    { label: 'Clinic', value: vaccination.clinic || '—' },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to={`/app/health?pet=${pet.id}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to {pet.name}’s health
      </Link>

      {notice ? (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-success/10 px-4 py-3 text-sm text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </p>
      ) : null}

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <PetIdentity pet={pet} />
        <div className="mt-5 flex flex-wrap items-start justify-between gap-3 border-t border-border pt-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">
              Recorded vaccination
            </p>
            <h1 className="mt-1 break-words font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
              {vaccination.vaccine_name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{describeDue(vaccination, status)}</p>
          </div>
          <StatusBadge status={status} />
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {details.map((item) => (
            <div key={item.label} className="rounded-xl bg-secondary/10 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{item.label}</dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">{item.value}</dd>
            </div>
          ))}
        </dl>
        {vaccination.notes ? (
          <div className="mt-3 rounded-xl bg-secondary/10 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{vaccination.notes}</p>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link to={`/app/health/vaccinations/${vaccination.id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
              Edit record
            </Link>
          </Button>
          <ConfirmDialog
            trigger={
              <Button
                variant="ghost"
                disabled={remove.isPending}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                {remove.isPending ? 'Deleting…' : 'Delete record'}
              </Button>
            }
            title={`Delete ${vaccination.vaccine_name}?`}
            description="This permanently deletes the vaccination record and any attached document. This can’t be undone."
            confirmLabel="Delete record"
            onConfirm={handleDelete}
          />
        </div>
        {deleteError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {deleteError}
          </p>
        ) : null}
      </section>

      <DocumentPanel record={vaccination} />
    </div>
  );
}
