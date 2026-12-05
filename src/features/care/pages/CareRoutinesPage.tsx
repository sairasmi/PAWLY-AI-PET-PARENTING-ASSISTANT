import { Link } from 'react-router-dom';
import { ArrowRight, ListChecks, Sparkles } from 'lucide-react';
import { usePets } from '@/features/pets/hooks';
import { useCareTasks, useDeleteCareTask } from '../hooks';
import { formatDaysLabel } from '../components/formatHelpers';
import { DailyChecklist } from '../components/DailyChecklist';
import { FeedingSection } from '../components/FeedingSection';
import { WalkingSection } from '../components/WalkingSection';
import { CareTaskForm } from '../components/CareTaskForm';
import { isAiTask, isShadowTask } from '../service';

export function CareRoutinesPage() {
  const today = new Date();

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 sm:px-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-foreground">
          Care Routines
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Set up feeding times, walks and custom tasks — they all flow into your daily checklist.
        </p>
      </header>

      <section aria-label="Daily checklist">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-foreground">
            Today's checklist
          </h2>
          <Link
            to="/app/care/history"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            Care history
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <DailyChecklist date={today} />
      </section>

      <section aria-label="Feeding schedule">
        <h2 className="mb-4 font-display text-xl font-semibold tracking-[-0.02em] text-foreground">
          Feeding schedule
        </h2>
        <FeedingSection />
      </section>

      <section aria-label="Walking schedule">
        <h2 className="mb-4 font-display text-xl font-semibold tracking-[-0.02em] text-foreground">
          Walking schedule
        </h2>
        <WalkingSection />
      </section>

      <section aria-label="Custom care tasks">
        <CustomTasksSection />
      </section>
    </div>
  );
}

function CustomTasksSection() {
  const { data: pets, isPending } = usePets();
  const { data: tasks } = useCareTasks();
  const remove = useDeleteCareTask();

  if (isPending) return null;
  if (!pets || pets.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-card/60 p-6 text-sm text-muted-foreground">
        Add a pet first — then custom tasks like “Refill water bowl” will live here.
      </p>
    );
  }

  // Every row is stored with source='manual' (authenticated users cannot set
  // `source`), so feeding/walking helper rows are told apart by their notes marker.
  const manual = (tasks ?? []).filter((task) => !isShadowTask(task));
  const petsById = new Map(pets.map((pet) => [pet.id, pet]));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-foreground">
          Custom care tasks
        </h2>
        <CareTaskForm saving={false} triggerLabel="Add task" />
      </div>
      {manual.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card/60 p-6 text-sm text-muted-foreground">
          No custom tasks yet — add one like “Refill water bowl” or “Brush teeth”.
        </p>
      ) : (
        <ul className="space-y-2">
          {manual.map((task) => (
            <li
              key={task.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {task.title}
                  {isAiTask(task) ? (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-honey/25 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-foreground/80">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      AI
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {petsById.get(task.pet_id)?.name ?? 'Unknown pet'} ·{' '}
                  {task.time_of_day ? `${task.time_of_day.slice(0, 5)} · ` : ''}
                  {formatDaysLabel(task.days_of_week)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <CareTaskForm task={task} saving={false} triggerLabel="Edit" />
                <button
                  type="button"
                  onClick={() => remove.mutate(task.id)}
                  disabled={remove.isPending}
                  className="min-h-[36px] rounded-full px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-60"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
