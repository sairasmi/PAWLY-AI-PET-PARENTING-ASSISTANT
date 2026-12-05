import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePets } from '@/features/pets/hooks';
import { useAppointments } from '../hooks';
import { appointmentTab, sortAppointments } from '../status';
import { AppointmentRow } from './AppointmentRow';

const SHOW = 3;

/** Dashboard: the next upcoming appointments, soonest first (AC-7.2, AC-10.2). */
export function DashboardAppointmentsCard() {
  const pets = usePets();
  const appointments = useAppointments();
  const isPending = pets.isPending || appointments.isPending;
  const isError = pets.isError || appointments.isError;
  const list = pets.data ?? [];
  const names = new Map(list.map((pet) => [pet.id, pet.name]));
  const upcoming = sortAppointments(
    appointments.evaluated.filter((item) => appointmentTab(item.status) === 'upcoming'),
    'upcoming',
  );
  const needsUpdate = appointments.evaluated.filter((item) => item.status === 'needs-update').length;

  return (
    <section aria-label="Upcoming appointments" className="rounded-[1rem] border border-border bg-card p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">Appointments</h2>
        </div>
        <Link
          to="/app/appointments"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isPending ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : isError ? (
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          Appointments couldn’t be loaded.{' '}
          <button
            type="button"
            onClick={() => {
              void pets.refetch();
              void appointments.refetch();
            }}
            className="font-medium text-primary underline"
          >
            Try again
          </button>
        </p>
      ) : upcoming.length === 0 ? (
        <div className="mt-4 flex flex-col gap-4 rounded-xl bg-secondary/10 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {list.length === 0 ? 'Add a pet to start tracking vet visits.' : 'No upcoming vet appointments.'}
          </p>
          <Button asChild size="sm" className="shrink-0">
            <Link to={list.length === 0 ? '/app/pets/new' : '/app/appointments/new'}>
              {list.length === 0 ? 'Add a pet' : 'Add appointment'}
            </Link>
          </Button>
        </div>
      ) : (
        <ol className="mt-4 space-y-2" aria-label="Next appointments, soonest first">
          {upcoming.slice(0, SHOW).map((item) => (
            <AppointmentRow key={item.record.id} item={item} petName={names.get(item.record.pet_id)} />
          ))}
        </ol>
      )}
      {!isPending && !isError && needsUpdate > 0 ? (
        <Link
          to="/app/appointments?tab=past"
          className="mt-3 block text-sm font-medium text-warning-foreground hover:underline"
        >
          {needsUpdate} past {needsUpdate === 1 ? 'appointment needs' : 'appointments need'} an update
        </Link>
      ) : null}
    </section>
  );
}
