import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, History, PawPrint, Plus, ShieldCheck, Syringe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { PageHeader } from '@/components/shared/PageHeader';
import { usePets } from '@/features/pets/hooks';
import type { Pet } from '@/features/pets/types';
import { PetIdentity } from '../components/PetIdentity';
import { PetSwitcher } from '../components/PetSwitcher';
import { VaccinationRow } from '../components/VaccinationRow';
import { usePetHealth } from '../hooks';
import { formatCalendarDate, sortChronologically } from '../status';
import { DEFAULT_REMINDER_WINDOW_DAYS } from '../types';

export function HealthOverviewPage() {
  const pets = usePets();
  const [searchParams, setSearchParams] = useSearchParams();

  if (pets.isPending) return <LoadingState label="Loading your pets…" />;
  if (pets.isError) {
    return (
      <ErrorState
        message="We couldn’t load your pets. Check your connection and try again."
        onRetry={() => void pets.refetch()}
      />
    );
  }

  const list = pets.data ?? [];
  const requested = searchParams.get('pet');
  const pet = list.find((candidate) => candidate.id === requested) ?? list[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health Records"
        description="Vaccinations you’ve recorded, with the due dates your vet gave you."
        actions={
          pet ? (
            <Button asChild>
              <Link to={`/app/health/${pet.id}/vaccinations/new`}>
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Add vaccination
              </Link>
            </Button>
          ) : null
        }
      />

      {!pet ? (
        <EmptyState
          icon={PawPrint}
          title="Add a pet to start their health record"
          description="Once your pet has a profile, you can record vaccinations and keep certificates in one place."
          actionLabel="Add a pet"
          actionTo="/app/pets/new"
        />
      ) : (
        <>
          <PetSwitcher
            pets={list}
            selectedId={pet.id}
            onSelect={(petId) => setSearchParams({ pet: petId }, { replace: true })}
          />
          <PetHealthPanel pet={pet} />
        </>
      )}
    </div>
  );
}

function PetHealthPanel({ pet }: { pet: Pet }) {
  const { evaluated, summary, isPending, isError, refetch } = usePetHealth(pet.id);

  if (isPending) return <LoadingState label={`Loading ${pet.name}’s health records…`} />;
  if (isError) {
    return (
      <ErrorState
        message="We couldn’t load health records. Check your connection and try again."
        onRetry={() => void refetch()}
      />
    );
  }

  const attention = evaluated
    .filter(({ status }) => status === 'overdue' || status === 'due-today' || status === 'upcoming')
    .sort((a, b) => (a.record.next_due_date ?? '').localeCompare(b.record.next_due_date ?? ''));
  const recent = sortChronologically(evaluated).slice(0, 5);

  const stats = [
    { label: 'Total records', value: summary.total, tone: 'text-primary' },
    { label: 'Completed', value: summary.completed, tone: 'text-success' },
    { label: 'Upcoming', value: summary.upcoming, tone: 'text-warning-foreground' },
    { label: 'Overdue', value: summary.overdue, tone: summary.overdue > 0 ? 'text-destructive' : 'text-primary' },
  ];

  return (
    <div className="space-y-6">
      <section
        aria-label={`${pet.name} health summary`}
        className="rounded-[1.25rem] border border-border bg-card p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <PetIdentity pet={pet} size="lg" />
          <div className="text-sm text-muted-foreground sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.13em]">Latest vaccination</p>
            <p className="mt-1 font-medium text-foreground">
              {summary.latestAdministered ? formatCalendarDate(summary.latestAdministered) : 'None recorded'}
            </p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl bg-secondary/10 px-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{stat.label}</dt>
              <dd className={`mt-1 font-display text-2xl font-semibold ${stat.tone}`}>{stat.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          Upcoming means due within {DEFAULT_REMINDER_WINDOW_DAYS} days
          {summary.dueToday > 0 ? ` (${summary.dueToday} due today)` : ''}.
          {summary.noDueDate > 0
            ? ` ${summary.noDueDate} ${summary.noDueDate === 1 ? 'record has' : 'records have'} no next due date.`
            : ''}
        </p>
      </section>

      {summary.total === 0 ? (
        <EmptyState
          icon={Syringe}
          title={`No vaccinations recorded for ${pet.name} yet`}
          description="Add the vaccinations from your vet’s records or certificates, including the next due date they gave you."
          actionLabel="Add first vaccination"
          actionTo={`/app/health/${pet.id}/vaccinations/new`}
        />
      ) : (
        <>
          <section aria-label="Needs attention">
            <h2 className="mb-3 font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
              Needs attention
            </h2>
            {attention.length === 0 ? (
              <p className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-card/60 px-4 py-4 text-sm text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                Nothing overdue or due in the next {DEFAULT_REMINDER_WINDOW_DAYS} days.
              </p>
            ) : (
              <ul className="space-y-2">
                {attention.map((item) => (
                  <VaccinationRow key={item.record.id} item={item} />
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Recent vaccinations">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
                Recent vaccinations
              </h2>
              <Link
                to={`/app/health/${pet.id}/history`}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <History className="h-4 w-4" aria-hidden="true" />
                Full health history
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <ul className="space-y-2">
              {recent.map((item) => (
                <VaccinationRow key={item.record.id} item={item} />
              ))}
            </ul>
          </section>
        </>
      )}

      <p className="text-xs leading-5 text-muted-foreground">
        Pawly shows only the records and dates you enter. It doesn’t recommend vaccines or schedules — your vet is
        the best guide for your pet’s care.
      </p>
    </div>
  );
}
