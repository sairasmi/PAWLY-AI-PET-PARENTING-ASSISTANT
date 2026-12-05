import { Link } from 'react-router-dom';
import { ArrowRight, Scissors } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePets } from '@/features/pets/hooks';
import { useGrooming } from '../hooks';
import { GROOMING_UPCOMING_WINDOW_DAYS } from '../types';
import { GroomingRow } from './GroomingRow';

const SHOW = 3;

/** Dashboard: overdue and due-this-week grooming, most urgent first. */
export function DashboardGroomingCard() {
  const pets = usePets();
  const grooming = useGrooming();
  const isPending = pets.isPending || grooming.isPending;
  const isError = pets.isError || grooming.isError;
  const list = pets.data ?? [];
  const names = new Map(list.map((pet) => [pet.id, pet.name]));
  const due = grooming.evaluated
    .filter((item) => item.status === 'overdue' || item.status === 'due-today' || item.status === 'upcoming')
    .sort((a, b) => a.record.next_due_date.localeCompare(b.record.next_due_date));

  return (
    <section aria-label="Grooming due" className="rounded-[1rem] border border-border bg-card p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Scissors className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">Grooming</h2>
        </div>
        <Link
          to="/app/grooming"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          View grooming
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
          Grooming couldn’t be loaded.{' '}
          <button
            type="button"
            onClick={() => {
              void pets.refetch();
              void grooming.refetch();
            }}
            className="font-medium text-primary underline"
          >
            Try again
          </button>
        </p>
      ) : due.length === 0 ? (
        <div className="mt-4 flex flex-col gap-4 rounded-xl bg-secondary/10 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {list.length === 0
              ? 'Add a pet to start tracking grooming.'
              : grooming.summary.total === 0
                ? 'No grooming logged yet.'
                : `Nothing due in the next ${GROOMING_UPCOMING_WINDOW_DAYS} days.`}
          </p>
          <Button asChild size="sm" className="shrink-0">
            <Link to={list.length === 0 ? '/app/pets/new' : '/app/grooming/new'}>
              {list.length === 0 ? 'Add a pet' : 'Add grooming'}
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="mt-4 space-y-2" aria-label="Grooming due, most urgent first">
          {due.slice(0, SHOW).map((item) => (
            <GroomingRow key={item.record.id} item={item} petName={names.get(item.record.pet_id)} />
          ))}
        </ul>
      )}
      {!isPending && !isError && due.length > SHOW ? (
        <p className="mt-3 text-sm text-muted-foreground">+{due.length - SHOW} more due</p>
      ) : null}
    </section>
  );
}
