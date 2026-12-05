import { Link } from 'react-router-dom';
import { ArrowRight, History, PawPrint, Plus, Scissors } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { PageHeader } from '@/components/shared/PageHeader';
import { formatCalendarDate } from '@/lib/date/calendar';
import { PetIdentity } from '@/features/health/components/PetIdentity';
import { usePets } from '@/features/pets/hooks';
import type { Pet } from '@/features/pets/types';
import { GroomingRow } from '../components/GroomingRow';
import { useGrooming } from '../hooks';
import { summarizeGrooming, type EvaluatedGrooming } from '../status';
import { GROOMING_UPCOMING_WINDOW_DAYS } from '../types';

export function GroomingOverviewPage() {
  const pets = usePets();
  const grooming = useGrooming();

  if (pets.isPending || grooming.isPending) return <LoadingState label="Loading grooming…" />;
  if (pets.isError || grooming.isError) {
    return (
      <ErrorState
        message="We couldn’t load grooming records. Check your connection and try again."
        onRetry={() => {
          void pets.refetch();
          void grooming.refetch();
        }}
      />
    );
  }

  const list = pets.data ?? [];
  const { summary } = grooming;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grooming"
        description="Baths, nail trims and other grooming — with the next dates you choose."
        actions={
          list.length > 0 ? (
            <Button asChild>
              <Link to="/app/grooming/new">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Add grooming
              </Link>
            </Button>
          ) : null
        }
      />

      {list.length === 0 ? (
        <EmptyState
          icon={PawPrint}
          title="Add a pet to track grooming"
          description="Once your pet has a profile, you can log grooming and keep track of what’s next."
          actionLabel="Add a pet"
          actionTo="/app/pets/new"
        />
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {[
              { label: 'Overdue', value: summary.overdue, tone: summary.overdue ? 'text-destructive' : 'text-primary' },
              { label: 'Due this week', value: summary.upcoming, tone: 'text-warning-foreground' },
              { label: 'Sessions logged', value: summary.total, tone: 'text-primary' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-border bg-card px-4 py-3 shadow-card">
                <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{stat.label}</dt>
                <dd className={`mt-1 font-display text-2xl font-semibold ${stat.tone}`}>{stat.value}</dd>
              </div>
            ))}
          </dl>

          {list.map((pet) => (
            <PetGroomingSection
              key={pet.id}
              pet={pet}
              items={grooming.evaluated.filter((item) => item.record.pet_id === pet.id)}
            />
          ))}

          <p className="text-xs leading-5 text-muted-foreground">
            “Due this week” means within {GROOMING_UPCOMING_WINDOW_DAYS} days. Pawly only uses the dates and repeat
            intervals you enter — it doesn’t prescribe grooming schedules.
          </p>
        </>
      )}
    </div>
  );
}

function PetGroomingSection({ pet, items }: { pet: Pet; items: EvaluatedGrooming[] }) {
  const summary = summarizeGrooming(items);
  const open = items
    .filter((item) => item.status !== 'done')
    .sort((a, b) => a.record.next_due_date.localeCompare(b.record.next_due_date));

  return (
    <section
      aria-label={`${pet.name} grooming`}
      className="rounded-[1.25rem] border border-border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PetIdentity pet={pet} />
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-muted-foreground">
            Last groomed: <span className="font-medium text-foreground">{formatCalendarDate(summary.lastGroomed)}</span>
          </p>
          {items.length > 0 ? (
            <Link
              to={`/app/grooming/pets/${pet.id}/history`}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <History className="h-4 w-4" aria-hidden="true" />
              History
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 flex flex-col gap-3 rounded-xl bg-secondary/10 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Scissors className="h-4 w-4 shrink-0" aria-hidden="true" />
            No grooming logged for {pet.name} yet.
          </p>
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link to={`/app/grooming/new?pet=${pet.id}`}>Add grooming</Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {open.map((item) => (
            <GroomingRow key={item.record.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}
