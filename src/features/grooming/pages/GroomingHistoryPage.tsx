import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Scissors } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingState } from '@/components/shared/LoadingState';
import { cn } from '@/lib/utils';
import { PetIdentity } from '@/features/health/components/PetIdentity';
import { PetSwitcher } from '@/features/health/components/PetSwitcher';
import { usePets } from '@/features/pets/hooks';
import { GroomingRow } from '../components/GroomingRow';
import { useGrooming } from '../hooks';
import { matchesGroomingFilter, sortGroomingHistory } from '../status';
import { GROOMING_FILTERS, type GroomingFilter } from '../types';

function isFilter(value: string | null): value is GroomingFilter {
  return GROOMING_FILTERS.some((option) => option.value === value);
}

/** Route: `/app/grooming/pets/:petId/history?filter=`. */
export function GroomingHistoryPage() {
  const { petId = '' } = useParams<{ petId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('filter');
  const filter: GroomingFilter = isFilter(requested) ? requested : 'all';

  const pets = usePets();
  const grooming = useGrooming(petId);

  if (pets.isPending || grooming.isPending) return <LoadingState label="Loading grooming history…" />;
  if (pets.isError || grooming.isError) {
    return (
      <ErrorState
        message="We couldn’t load grooming history. Check your connection and try again."
        onRetry={() => {
          void pets.refetch();
          void grooming.refetch();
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
    GROOMING_FILTERS.map((option) => [
      option.value,
      grooming.evaluated.filter((item) => matchesGroomingFilter(item.status, option.value)).length,
    ]),
  ) as Record<GroomingFilter, number>;
  const items = sortGroomingHistory(grooming.evaluated.filter((item) => matchesGroomingFilter(item.status, filter)));

  return (
    <div className="space-y-6">
      <Link
        to={`/app/grooming?pet=${pet.id}`}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to grooming
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-3">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground md:text-[1.75rem]">
            Grooming history
          </h1>
          <PetIdentity pet={pet} />
        </div>
        <Button asChild className="self-start sm:self-auto">
          <Link to={`/app/grooming/new?pet=${pet.id}`}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add grooming
          </Link>
        </Button>
      </div>

      <PetSwitcher
        pets={list}
        selectedId={pet.id}
        onSelect={(nextId) =>
          navigate(`/app/grooming/pets/${nextId}/history${filter === 'all' ? '' : `?filter=${filter}`}`)
        }
      />

      <div role="tablist" aria-label="Filter grooming" className="flex flex-wrap gap-2">
        {GROOMING_FILTERS.map((option) => {
          const active = option.value === filter;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSearchParams(option.value === 'all' ? {} : { filter: option.value }, { replace: true })}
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

      {grooming.evaluated.length === 0 ? (
        <EmptyState
          icon={Scissors}
          title={`No grooming logged for ${pet.name} yet`}
          description="Grooming sessions will appear here, newest first."
          actionLabel="Add grooming"
          actionTo={`/app/grooming/new?pet=${pet.id}`}
        />
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card/60 px-4 py-6 text-center text-sm text-muted-foreground">
          No {GROOMING_FILTERS.find((option) => option.value === filter)?.label.toLowerCase()} grooming for {pet.name}.
        </p>
      ) : (
        <ol className="space-y-2" aria-label={`${pet.name}'s grooming history, newest first`}>
          {items.map((item) => (
            <GroomingRow key={item.record.id} item={item} />
          ))}
        </ol>
      )}
    </div>
  );
}
