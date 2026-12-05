import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Syringe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { usePets } from '@/features/pets/hooks';
import { cn } from '@/lib/utils';
import { PetIdentity } from '../components/PetIdentity';
import { PetSwitcher } from '../components/PetSwitcher';
import { VaccinationRow } from '../components/VaccinationRow';
import { usePetHealth } from '../hooks';
import { matchesFilter, sortChronologically } from '../status';
import { HISTORY_FILTERS, type HistoryFilter } from '../types';

function isFilter(value: string | null): value is HistoryFilter {
  return HISTORY_FILTERS.some((option) => option.value === value);
}

export function HealthHistoryPage() {
  const { petId = '' } = useParams<{ petId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('filter');
  const filter: HistoryFilter = isFilter(requested) ? requested : 'all';

  const pets = usePets();
  const health = usePetHealth(petId);

  if (pets.isPending || health.isPending) return <LoadingState label="Loading health history…" />;
  if (pets.isError || health.isError) {
    return (
      <ErrorState
        message="We couldn’t load health history. Check your connection and try again."
        onRetry={() => {
          void pets.refetch();
          void health.refetch();
        }}
      />
    );
  }

  const list = pets.data ?? [];
  const pet = list.find((candidate) => candidate.id === petId);
  if (!pet) {
    return <ErrorState title="Pet not found" message="This pet doesn’t exist, or you don’t have access to it." />;
  }

  const counts = Object.fromEntries(
    HISTORY_FILTERS.map((option) => [
      option.value,
      health.evaluated.filter((item) => matchesFilter(item.status, option.value)).length,
    ]),
  ) as Record<HistoryFilter, number>;
  const items = sortChronologically(health.evaluated.filter((item) => matchesFilter(item.status, filter)));

  return (
    <div className="space-y-6">
      <Link
        to={`/app/health?pet=${pet.id}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to health overview
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-[1.75rem]">
            Health history
          </h1>
          <PetIdentity pet={pet} />
        </div>
        <Button asChild className="self-start sm:self-auto">
          <Link to={`/app/health/${pet.id}/vaccinations/new`}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add vaccination
          </Link>
        </Button>
      </div>

      <PetSwitcher
        pets={list}
        selectedId={pet.id}
        onSelect={(nextId) => navigate(`/app/health/${nextId}/history${filter === 'all' ? '' : `?filter=${filter}`}`)}
      />

      <div role="tablist" aria-label="Filter records" className="flex flex-wrap gap-2">
        {HISTORY_FILTERS.map((option) => {
          const active = option.value === filter;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() =>
                setSearchParams(option.value === 'all' ? {} : { filter: option.value }, { replace: true })
              }
              className={cn(
                'min-h-[36px] rounded-full px-3.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
              )}
            >
              {option.label}
              <span className={cn('ml-1.5 text-xs', active ? 'text-primary-foreground/75' : 'text-muted-foreground')}>
                {counts[option.value]}
              </span>
            </button>
          );
        })}
      </div>

      {health.evaluated.length === 0 ? (
        <EmptyState
          icon={Syringe}
          title={`No health records for ${pet.name} yet`}
          description="Recorded vaccinations will appear here in date order."
          actionLabel="Add vaccination"
          actionTo={`/app/health/${pet.id}/vaccinations/new`}
        />
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card/60 px-4 py-6 text-center text-sm text-muted-foreground">
          No {HISTORY_FILTERS.find((option) => option.value === filter)?.label.toLowerCase()} records for {pet.name}.
        </p>
      ) : (
        <ol className="space-y-2" aria-label={`${pet.name}'s vaccination history, newest first`}>
          {items.map((item) => (
            <VaccinationRow key={item.record.id} item={item} />
          ))}
        </ol>
      )}
    </div>
  );
}
