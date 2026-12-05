import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, History, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { formatCalendarDate } from '@/lib/date/calendar';
import { PetIdentity } from '@/features/health/components/PetIdentity';
import { usePets } from '@/features/pets/hooks';
import { GroomingStatusBadge } from '../components/GroomingRow';
import { useDeleteGrooming, useGroomingActivities, useGroomingActivity } from '../hooks';
import { describeGroomingDue, getGroomingStatus } from '../status';
import { GROOMING_TYPE_LABELS } from '../types';

export function GroomingDetailPage() {
  const { groomingId = '' } = useParams<{ groomingId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const record = useGroomingActivity(groomingId);
  const all = useGroomingActivities();
  const pets = usePets();
  const remove = useDeleteGrooming();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (record.isPending || pets.isPending || all.isPending) return <LoadingState label="Loading grooming…" />;
  if (record.isError || pets.isError || all.isError) {
    return (
      <ErrorState
        message="We couldn’t load this grooming record. Check your connection and try again."
        onRetry={() => {
          void record.refetch();
          void pets.refetch();
          void all.refetch();
        }}
      />
    );
  }

  const session = record.data;
  const pet = session ? (pets.data ?? []).find((p) => p.id === session.pet_id) : undefined;
  if (!session || !pet) {
    return (
      <ErrorState title="Record not found" message="This grooming record doesn’t exist, or you don’t have access to it." />
    );
  }

  const status = getGroomingStatus(session, all.data ?? []);
  const typeLabel = GROOMING_TYPE_LABELS[session.activity_type];

  async function handleDelete() {
    if (!session || !pet) return;
    setDeleteError(null);
    try {
      await remove.mutateAsync(session.id);
      navigate(`/app/grooming?pet=${pet.id}`, { replace: true });
    } catch (cause) {
      console.error('grooming delete failed', cause);
      setDeleteError('We couldn’t delete this record. Please try again.');
    }
  }

  const details = [
    {
      label: 'Date done',
      value: session.last_done_at ? formatCalendarDate(session.last_done_at, 'EEEE, MMM d, yyyy') : 'Planned — not done yet',
    },
    { label: 'Next due date', value: formatCalendarDate(session.next_due_date, 'EEEE, MMM d, yyyy') },
    { label: 'Repeat interval', value: session.frequency_days ? `Every ${session.frequency_days} days` : 'Not set' },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to={`/app/grooming?pet=${pet.id}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to grooming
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
            <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">Grooming session</p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">{typeLabel}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{describeGroomingDue(session, status)}</p>
          </div>
          <GroomingStatusBadge status={status} />
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          {details.map((item) => (
            <div key={item.label} className="rounded-xl bg-secondary/10 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{item.label}</dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{item.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          {status !== 'done' ? (
            <Button asChild>
              <Link to={`/app/grooming/new?from=${session.id}`}>
                <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />
                Mark as done
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link to={`/app/grooming/${session.id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
              Edit
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to={`/app/grooming/pets/${pet.id}/history`}>
              <History className="mr-2 h-4 w-4" aria-hidden="true" />
              History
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
                {remove.isPending ? 'Deleting…' : 'Delete'}
              </Button>
            }
            title={`Delete this ${typeLabel.toLowerCase()} record?`}
            description="This permanently deletes this grooming session from Pawly. This can’t be undone."
            confirmLabel="Delete record"
            onConfirm={handleDelete}
          />
        </div>
        {status !== 'done' ? (
          <p className="mt-3 text-xs text-muted-foreground">
            “Mark as done” logs a new session dated today and asks you to confirm the next due date.
          </p>
        ) : null}
        {deleteError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {deleteError}
          </p>
        ) : null}
      </section>
    </div>
  );
}
