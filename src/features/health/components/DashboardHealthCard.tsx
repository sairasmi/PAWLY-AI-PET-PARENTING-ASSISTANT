import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Clock3, Syringe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useHealthOverview } from '../hooks';
import { describeDue, formatCalendarDate } from '../status';
import { DEFAULT_REMINDER_WINDOW_DAYS } from '../types';
import { HealthPetPhoto } from './PetIdentity';

/** Dashboard summary of recorded vaccinations across all active pets. */
export function DashboardHealthCard() {
  const { summary, pets, isPending, isError, refetch } = useHealthOverview();
  const petsById = new Map(pets.map((pet) => [pet.id, pet]));
  const next = summary.nextDue;
  const nextPet = next ? petsById.get(next.record.pet_id) : undefined;

  return (
    <section
      aria-label="Health summary"
      className="rounded-[1rem] border border-border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Syringe className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">Health</h2>
        </div>
        <Link
          to="/app/health"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          View health records
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isPending ? (
        <div className="mt-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : isError ? (
        <p role="alert" className="mt-4 text-sm text-muted-foreground">
          Health records couldn’t be loaded.{' '}
          <button type="button" onClick={refetch} className="font-medium text-primary underline">
            Try again
          </button>
        </p>
      ) : summary.total === 0 ? (
        <div className="mt-4 flex flex-col gap-4 rounded-xl bg-secondary/10 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {pets.length === 0
              ? 'Add a pet, then record their vaccinations to see what’s coming up.'
              : 'No vaccinations recorded yet. Add them from your vet’s records to track due dates.'}
          </p>
          <Button asChild size="sm" className="shrink-0">
            <Link to={pets.length === 0 ? '/app/pets/new' : '/app/health'}>
              {pets.length === 0 ? 'Add a pet' : 'Add health record'}
            </Link>
          </Button>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
          <div className="rounded-xl bg-secondary/10 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">
              Next upcoming vaccination
            </p>
            {next && nextPet ? (
              <Link
                to={`/app/health/vaccinations/${next.record.id}`}
                className="mt-2 flex items-center gap-3 rounded-lg hover:opacity-90"
              >
                <HealthPetPhoto pet={nextPet} className="h-10 w-10 rounded-full" />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-foreground">
                    {next.record.vaccine_name} · {nextPet.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {formatCalendarDate(next.record.next_due_date)} · {describeDue(next.record, next.status)}
                  </span>
                </span>
              </Link>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Nothing due in the next {DEFAULT_REMINDER_WINDOW_DAYS} days.
              </p>
            )}
          </div>
          <div className="rounded-xl bg-secondary/10 px-4 py-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">Upcoming</p>
              <Clock3 className="h-4 w-4 text-warning" aria-hidden="true" />
            </div>
            <p className="mt-1 font-display text-3xl font-semibold text-primary">{summary.upcoming}</p>
            <p className="text-xs text-muted-foreground">due within {DEFAULT_REMINDER_WINDOW_DAYS} days</p>
          </div>
          <div className="rounded-xl bg-secondary/10 px-4 py-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">Overdue</p>
              <AlertTriangle
                className={summary.overdue > 0 ? 'h-4 w-4 text-destructive' : 'h-4 w-4 text-muted-foreground'}
                aria-hidden="true"
              />
            </div>
            <p
              className={`mt-1 font-display text-3xl font-semibold ${
                summary.overdue > 0 ? 'text-destructive' : 'text-primary'
              }`}
            >
              {summary.overdue}
            </p>
            <p className="text-xs text-muted-foreground">
              {summary.overdue > 0 ? 'past their due date' : 'nothing overdue'}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
