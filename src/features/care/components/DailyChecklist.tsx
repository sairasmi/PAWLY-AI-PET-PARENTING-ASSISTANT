import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Cat, Check, Clock3, Dog, PawPrint, Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/shared/ErrorState';
import { usePetPhotoUrl } from '@/features/pets/hooks';
import { useToggleCompletion, useChecklistSource } from '../hooks';
import { buildDayChecklist, localDateString } from '../service';
import { BUCKET_LABELS, type ChecklistOccurrence } from '../types';
import type { PetSpecies } from '@/features/pets/types';
import { cn } from '@/lib/utils';

export function PetAvatar({
  species,
  photoPath,
  name,
}: {
  species: PetSpecies;
  photoPath: string | null;
  name: string;
}) {
  const { data: photoUrl } = usePetPhotoUrl(photoPath);
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary/25">
      {photoUrl ? (
        <img src={photoUrl} alt={`Photo of ${name}`} className="h-full w-full object-cover" />
      ) : species === 'cat' ? (
        <Cat className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      ) : species === 'dog' ? (
        <Dog className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      ) : (
        <PawPrint className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      )}
    </div>
  );
}

export function useChecklist(date: Date) {
  const { pets, feeding, walking, tasks, completions, isPending, isError, refetch } = useChecklistSource();

  const day = useMemo(
    () =>
      isPending
        ? null
        : buildDayChecklist({ pets, feeding, walking, tasks, completions }, date),
    [pets, feeding, walking, tasks, completions, isPending, date],
  );

  return {
    day,
    isPending,
    isError,
    hasRoutines: feeding.length > 0 || walking.length > 0 || tasks.length > 0,
    refetch,
  };
}

export function DailyChecklist({ date }: { date: Date }) {
  const { day, isPending, isError, hasRoutines, refetch } = useChecklist(date);

  if (isPending) {
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 rounded-2xl" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        message="We couldn't load today's checklist. Please try again in a moment."
        onRetry={refetch}
      />
    );
  }
  if (!day || day.occurrences.length === 0) {
    const weekday = date.toLocaleDateString(undefined, { weekday: 'long' });
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/20">
          <Check className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        </div>
        <p className="mt-4 text-sm font-medium text-foreground">
          No care tasks scheduled for {weekday}.
        </p>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {hasRoutines
            ? 'Your care routines are set up for other days. Update the schedule if you need something here.'
            : "Add feeding times, walks or custom tasks and they'll show up here."}
        </p>
        <Button asChild className="mt-5 rounded-full">
          <Link to="/app/care">
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            {hasRoutines ? 'Manage care routines' : 'Set up care routines'}
          </Link>
        </Button>
      </div>
    );
  }

  const { summary, buckets } = day;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-border bg-card px-5 py-4 shadow-card">
        <p className="font-display text-lg font-semibold text-primary">Today's Care</p>
        <p className="text-sm text-muted-foreground">
          {summary.total} {summary.total === 1 ? 'task' : 'tasks'}
        </p>
        <p className="text-sm font-medium text-success">{summary.completed} completed</p>
        <p className="text-sm text-muted-foreground">{summary.pending} remaining</p>
        <div className="ml-auto flex min-w-[140px] items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary/30">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${summary.percent}%` }}
            />
          </div>
          <span className="text-sm font-semibold text-primary">{summary.percent}%</span>
        </div>
      </div>

      {buckets.map((group) => (
        <section key={group.bucket}>
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {BUCKET_LABELS[group.bucket]}
          </h3>
          <ul className="mt-3 space-y-2">
            {group.occurrences.map((occurrence) => (
              <ChecklistRow key={occurrence.key} occurrence={occurrence} date={date} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ChecklistRow({ occurrence, date }: { occurrence: ChecklistOccurrence; date: Date }) {
  const toggle = useToggleCompletion();
  const dueDate = localDateString(date);
  const pending = toggle.isPending && toggle.variables?.taskId === occurrence.taskId;

  return (
    <li
      className={cn(
        'flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-card transition-opacity',
        occurrence.completed && 'opacity-70',
      )}
    >
      <PetAvatar
        species={occurrence.petSpecies}
        photoPath={occurrence.petPhotoPath}
        name={occurrence.petName}
      />
      <button
        type="button"
        onClick={() =>
          occurrence.taskId &&
          toggle.mutate({ taskId: occurrence.taskId, dueDate, completed: occurrence.completed })
        }
        disabled={!occurrence.taskId || pending}
        aria-pressed={occurrence.completed}
        aria-label={occurrence.completed ? `Undo ${occurrence.title}` : `Complete ${occurrence.title}`}
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
          occurrence.completed
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border text-muted-foreground hover:border-primary hover:text-primary',
          (!occurrence.taskId || pending) && 'cursor-wait opacity-60',
        )}
      >
        <Check className={cn('h-4 w-4', occurrence.completed ? 'opacity-100' : 'opacity-0')} aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'truncate text-sm font-medium text-foreground',
            occurrence.completed && 'line-through',
          )}
        >
          {occurrence.title}
          {occurrence.aiSuggested ? (
            <span
              className="ml-2 inline-flex items-center gap-1 rounded-full bg-honey/25 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-foreground/80"
              title="Added from an AI care plan you approved"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              AI
            </span>
          ) : null}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {occurrence.petName} · {occurrence.category}
          {occurrence.detail ? ` · ${occurrence.detail}` : ''}
        </p>
      </div>
      {occurrence.timeOfDay ? (
        <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
          {occurrence.timeOfDay.slice(0, 5)}
        </span>
      ) : null}
    </li>
  );
}
