import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Pencil, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { PetIdentity } from '@/features/health/components/PetIdentity';
import { usePets } from '@/features/pets/hooks';
import { AppointmentStatusBadge } from '../components/AppointmentRow';
import { useAppointment, useDeleteAppointment, useSetAppointmentStatus } from '../hooks';
import { describeWhen, formatAppointmentDate, formatAppointmentTime, getAppointmentStatus } from '../status';
import type { AppointmentStoredStatus } from '../types';

export function AppointmentDetailPage() {
  const { appointmentId = '' } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [notice, setNotice] = useState<string | undefined>(
    () => (location.state as { notice?: string } | null)?.notice,
  );
  const record = useAppointment(appointmentId);
  const pets = usePets();
  const setStatus = useSetAppointmentStatus();
  const remove = useDeleteAppointment();
  const [actionError, setActionError] = useState<string | null>(null);

  if (record.isPending || pets.isPending) return <LoadingState label="Loading appointment…" />;
  if (record.isError || pets.isError) {
    return (
      <ErrorState
        message="We couldn’t load this appointment. Check your connection and try again."
        onRetry={() => {
          void record.refetch();
          void pets.refetch();
        }}
      />
    );
  }

  const appointment = record.data;
  const pet = appointment ? (pets.data ?? []).find((p) => p.id === appointment.pet_id) : undefined;
  if (!appointment || !pet) {
    return (
      <ErrorState title="Appointment not found" message="This appointment doesn’t exist, or you don’t have access to it." />
    );
  }

  const status = getAppointmentStatus(appointment);
  const hasPassed = new Date(appointment.scheduled_at).getTime() <= Date.now();
  const title = appointment.reason || 'Vet appointment';

  async function changeStatus(next: AppointmentStoredStatus, message: string) {
    if (!appointment) return;
    setActionError(null);
    try {
      await setStatus.mutateAsync({ id: appointment.id, status: next });
      setNotice(message);
    } catch (cause) {
      console.error('appointment status update failed', cause);
      setActionError('We couldn’t update this appointment. Please try again.');
    }
  }

  async function handleDelete() {
    if (!appointment) return;
    setActionError(null);
    try {
      await remove.mutateAsync(appointment.id);
      navigate('/app/appointments', { replace: true });
    } catch (cause) {
      console.error('appointment delete failed', cause);
      setActionError('We couldn’t delete this appointment. Please try again.');
    }
  }

  const details = [
    { label: 'Date', value: formatAppointmentDate(appointment.scheduled_at, 'EEEE, MMM d, yyyy') },
    { label: 'Time', value: formatAppointmentTime(appointment.scheduled_at) },
    { label: 'Clinic', value: appointment.clinic || '—' },
    { label: 'Veterinarian', value: appointment.veterinarian || '—' },
  ];
  const busy = setStatus.isPending || remove.isPending;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to="/app/appointments"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to appointments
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
            <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">Vet appointment</p>
            <h1 className="mt-1 break-words font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">
              {title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{describeWhen(appointment, status)}</p>
          </div>
          <AppointmentStatusBadge status={status} />
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {details.map((item) => (
            <div key={item.label} className="rounded-xl bg-secondary/10 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{item.label}</dt>
              <dd className="mt-1 break-words text-sm font-medium text-foreground">{item.value}</dd>
            </div>
          ))}
        </dl>
        {appointment.notes ? (
          <div className="mt-3 rounded-xl bg-secondary/10 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{appointment.notes}</p>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          {appointment.status === 'scheduled' && hasPassed ? (
            <Button disabled={busy} onClick={() => void changeStatus('completed', 'Marked as completed.')}>
              <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Mark completed
            </Button>
          ) : null}
          {appointment.status === 'scheduled' ? (
            <ConfirmDialog
              trigger={
                <Button variant="outline" disabled={busy}>
                  <XCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                  Cancel appointment
                </Button>
              }
              title="Cancel this appointment?"
              description="It moves to History as cancelled. Pawly doesn’t contact the clinic — let them know yourself."
              confirmLabel="Cancel appointment"
              onConfirm={() => void changeStatus('cancelled', 'Appointment cancelled.')}
            />
          ) : (
            <Button variant="outline" disabled={busy} onClick={() => void changeStatus('scheduled', 'Appointment reopened.')}>
              <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
              Reopen
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to={`/app/appointments/${appointment.id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
              {appointment.status === 'scheduled' ? 'Edit or reschedule' : 'Edit'}
            </Link>
          </Button>
          <ConfirmDialog
            trigger={
              <Button
                variant="ghost"
                disabled={busy}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                {remove.isPending ? 'Deleting…' : 'Delete'}
              </Button>
            }
            title={`Delete “${title}”?`}
            description="This permanently deletes the appointment from Pawly. This can’t be undone."
            confirmLabel="Delete appointment"
            onConfirm={() => void handleDelete()}
          />
        </div>
        {appointment.status === 'scheduled' && !hasPassed ? (
          <p className="mt-3 text-xs text-muted-foreground">You can mark it completed once the appointment time has passed.</p>
        ) : null}
        {actionError ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {actionError}
          </p>
        ) : null}
      </section>
    </div>
  );
}
