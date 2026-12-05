import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, PawPrint, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { PageHeader } from '@/components/shared/PageHeader';
import { cn } from '@/lib/utils';
import { usePets } from '@/features/pets/hooks';
import { AppointmentRow } from '../components/AppointmentRow';
import { useAppointments } from '../hooks';
import { appointmentTab, sortAppointments } from '../status';
import { APPOINTMENT_TABS, type AppointmentTab } from '../types';

function isTab(value: string | null): value is AppointmentTab {
  return APPOINTMENT_TABS.some((option) => option.value === value);
}

/** Route: `/app/appointments?tab=upcoming|past&pet=<id>`. */
export function AppointmentsPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab: AppointmentTab = isTab(requested) ? requested : 'upcoming';
  const pets = usePets();
  const appointments = useAppointments();

  if (pets.isPending || appointments.isPending) return <LoadingState label="Loading appointments…" />;
  if (pets.isError || appointments.isError) {
    return (
      <ErrorState
        message="We couldn’t load appointments. Check your connection and try again."
        onRetry={() => {
          void pets.refetch();
          void appointments.refetch();
        }}
      />
    );
  }

  const list = pets.data ?? [];
  const petNames = new Map(list.map((pet) => [pet.id, pet.name]));
  const requestedPet = params.get('pet') ?? '';
  const petFilter = petNames.has(requestedPet) ? requestedPet : '';
  const scoped = appointments.evaluated.filter((item) => !petFilter || item.record.pet_id === petFilter);
  const counts: Record<AppointmentTab, number> = {
    upcoming: scoped.filter((item) => appointmentTab(item.status) === 'upcoming').length,
    past: scoped.filter((item) => appointmentTab(item.status) === 'past').length,
  };
  const items = sortAppointments(
    scoped.filter((item) => appointmentTab(item.status) === tab),
    tab,
  );
  const needsUpdate = scoped.filter((item) => item.status === 'needs-update').length;

  function update(next: { tab?: AppointmentTab; pet?: string }) {
    const nextTab = next.tab ?? tab;
    const nextPet = next.pet ?? petFilter;
    const query: Record<string, string> = {};
    if (nextTab !== 'upcoming') query.tab = nextTab;
    if (nextPet) query.pet = nextPet;
    setParams(query, { replace: true });
  }

  const newHref = petFilter ? `/app/appointments/new?pet=${petFilter}` : '/app/appointments/new';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointments"
        description="Vet visits for your pets — upcoming and past."
        actions={
          list.length > 0 ? (
            <Button asChild>
              <Link to={newHref}>
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Add appointment
              </Link>
            </Button>
          ) : null
        }
      />

      {list.length === 0 ? (
        <EmptyState
          icon={PawPrint}
          title="Add a pet to book appointments"
          description="Once your pet has a profile, you can keep track of their vet visits here."
          actionLabel="Add a pet"
          actionTo="/app/pets/new"
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="tablist" aria-label="Appointment list" className="flex gap-2">
              {APPOINTMENT_TABS.map((option) => {
                const active = option.value === tab;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => update({ tab: option.value })}
                    className={cn(
                      'min-h-[40px] rounded-full px-4 text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                    )}
                  >
                    {option.label}
                    <span
                      className={cn('ml-1.5 text-xs', active ? 'text-primary-foreground/75' : 'text-muted-foreground')}
                    >
                      {counts[option.value]}
                    </span>
                  </button>
                );
              })}
            </div>
            {list.length > 1 ? (
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                Pet
                <select
                  value={petFilter}
                  onChange={(e) => update({ pet: e.target.value })}
                  className="min-h-[40px] rounded-[10px] border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">All pets</option>
                  {list.map((pet) => (
                    <option key={pet.id} value={pet.id}>
                      {pet.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>

          {tab === 'upcoming' && needsUpdate > 0 ? (
            <button
              type="button"
              onClick={() => update({ tab: 'past' })}
              className="w-full rounded-xl bg-honey/20 px-4 py-3 text-left text-sm text-warning-foreground hover:bg-honey/30"
            >
              {needsUpdate} past {needsUpdate === 1 ? 'appointment needs' : 'appointments need'} an update — mark{' '}
              {needsUpdate === 1 ? 'it' : 'them'} completed or cancelled in History.
            </button>
          ) : null}

          {items.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={tab === 'upcoming' ? 'No upcoming appointments' : 'No past appointments yet'}
              description={
                tab === 'upcoming'
                  ? 'Add your next vet visit so it shows up here and on your dashboard.'
                  : 'Completed, cancelled and past appointments will appear here.'
              }
              actionLabel={tab === 'upcoming' ? 'Add appointment' : undefined}
              actionTo={tab === 'upcoming' ? newHref : undefined}
            />
          ) : (
            <ol
              className="space-y-2"
              aria-label={tab === 'upcoming' ? 'Upcoming appointments, soonest first' : 'Past appointments, newest first'}
            >
              {items.map((item) => (
                <AppointmentRow
                  key={item.record.id}
                  item={item}
                  petName={list.length > 1 ? petNames.get(item.record.pet_id) : undefined}
                />
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
