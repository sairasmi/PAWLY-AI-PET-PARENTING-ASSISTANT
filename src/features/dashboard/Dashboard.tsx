import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock3, Footprints, Sparkles, Utensils } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/AuthProvider';
import { useDisplayName } from '@/features/auth/useProfile';
import { useChecklist } from '@/features/care/components/DailyChecklist';
import { PetAvatar } from '@/features/care/components/DailyChecklist';
import { useToggleCompletion } from '@/features/care/hooks';
import { localDateString } from '@/features/care/service';
import { BUCKET_LABELS, type ChecklistOccurrence } from '@/features/care/types';
import { WeeklyCompletionCard } from '@/features/care/components/WeeklyCompletionCard';
import { DashboardHealthCard } from '@/features/health/components/DashboardHealthCard';
import { DashboardAppointmentsCard } from '@/features/appointments/components/DashboardAppointmentsCard';
import { DashboardGroomingCard } from '@/features/grooming/components/DashboardGroomingCard';

export function Dashboard() {
  const { initializing } = useAuth();
  const displayName = useDisplayName();
  const today = new Date();
  const { day, isPending } = useChecklist(today);
  const toggle = useToggleCompletion();
  const dueDate = localDateString(today);

  const greeting = getGreeting();
  const summary = day?.summary;
  const upcoming = (day?.occurrences ?? []).filter((occ) => !occ.completed).slice(0, 4);
  const nextFeeding = upcoming.find((occ) => occ.category === 'feeding');
  const nextWalking = upcoming.find((occ) => occ.category === 'walking');

  return (
    <AppShell>
      <div className="space-y-8 pb-8">
        <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {formatFullDate(today)}
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.045em] text-primary sm:text-4xl">
              {initializing ? '\u00A0' : `Good ${greeting}, ${displayName}.`}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              A clear view of today's care, so you can spend more of it together.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Button asChild variant="outline" className="h-11 px-5">
              <Link to="/app/planner">
                <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                Create a Care Plan
              </Link>
            </Button>
            <Button asChild className="h-11 px-5">
              <Link to="/app/pets">
                Add a pet
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>

        <section className="overflow-hidden rounded-[1.25rem] bg-primary text-primary-foreground shadow-card">
          <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-primary-foreground/75">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Today's care checklist
              </div>
              <h2 className="mt-4 font-display text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
                {summary ? `${summary.total} ${summary.total === 1 ? 'task' : 'tasks'} today.` : "Today's care, at a glance."}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-primary-foreground/75">
                Small steps add up. Keep the rhythm going at your own pace.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative h-16 w-16">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
                  <circle cx="20" cy="20" r="16" fill="none" stroke="hsl(var(--primary-foreground) / 0.18)" strokeWidth="3" />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="hsl(var(--honey))"
                    strokeDasharray="100.5"
                    strokeDashoffset={100.5 - (summary?.percent ?? 0) / 100 * 100.5}
                    strokeLinecap="round"
                    strokeWidth="3"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold">
                  {summary?.percent ?? 0}%
                </span>
              </div>
              <div>
                <p className="text-sm font-medium">
                  {summary ? `${summary.completed} of ${summary.total} complete` : 'Loading…'}
                </p>
                <p className="mt-1 text-sm text-primary-foreground/65">
                  {summary && summary.pending > 0 ? `${summary.pending} remaining today` : "You're doing great"}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-primary-foreground/[0.06] px-4 py-2 sm:px-8">
            {isPending ? (
              <div className="space-y-2 py-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-primary-foreground/10" />
                ))}
              </div>
            ) : (day?.occurrences.length ?? 0) === 0 ? (
              <div className="py-6 text-sm text-primary-foreground/75">
                No care tasks scheduled for today.{' '}
                <Link to="/app/care" className="underline">
                  Set up routines
                </Link>
              </div>
            ) : (
              (day?.buckets ?? []).flatMap((group) =>
                group.occurrences.map((occurrence) => (
                  <DashboardTaskRow
                    key={occurrence.key}
                    occurrence={occurrence}
                    bucketLabel={BUCKET_LABELS[group.bucket]}
                    pending={toggle.isPending && toggle.variables?.taskId === occurrence.taskId}
                    onToggle={() =>
                      occurrence.taskId &&
                      toggle.mutate({ taskId: occurrence.taskId, dueDate, completed: occurrence.completed })
                    }
                  />
                )),
              )
            )}
          </div>
          <div className="border-t border-primary-foreground/10 px-4 py-3 sm:px-8">
            <Link
              to="/app/care"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-foreground/85 hover:text-primary-foreground"
            >
              Open full checklist
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0" aria-label="Care overview">
          <div className="rounded-[1rem] border border-border bg-card p-5 shadow-card transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">Today's tasks</p>
              <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
            </div>
            <p className="mt-4 font-display text-3xl font-semibold text-primary">
              {isPending ? '—' : `${summary?.completed ?? 0}/${summary?.total ?? 0}`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">completed so far today</p>
          </div>
          <UpcomingCard
            isPending={isPending}
            icon={Utensils}
            title="Next feeding"
            occurrence={nextFeeding}
            emptyText="No feeding scheduled"
            linkTo="/app/care"
          />
          <UpcomingCard
            isPending={isPending}
            icon={Footprints}
            title="Next walk"
            occurrence={nextWalking}
            emptyText="No walk scheduled"
            linkTo="/app/care"
          />
          <div className="rounded-[1rem] border border-border bg-card p-5 shadow-card transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">Daily progress</p>
              <Clock3 className="h-5 w-5 text-warning" aria-hidden="true" />
            </div>
            <p className="mt-4 font-display text-3xl font-semibold text-primary">{summary?.percent ?? 0}%</p>
            <p className="mt-1 text-xs text-muted-foreground">of today's care completed</p>
          </div>
        </section>

        <WeeklyCompletionCard />

        <DashboardHealthCard />

        <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
          <DashboardAppointmentsCard />
          <DashboardGroomingCard />
        </div>
      </div>
    </AppShell>
  );
}

function DashboardTaskRow({
  occurrence,
  bucketLabel,
  pending,
  onToggle,
}: {
  occurrence: ChecklistOccurrence;
  bucketLabel: string;
  pending: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={!occurrence.taskId || pending}
      className="group flex w-full items-center gap-3 border-b border-primary-foreground/10 py-3 text-left last:border-0 disabled:opacity-60"
    >
      <PetAvatar
        species={occurrence.petSpecies}
        photoPath={occurrence.petPhotoPath}
        name={occurrence.petName}
      />
      <span className="min-w-0 flex-1">
        <span
          className={
            occurrence.completed
              ? 'block truncate text-sm text-primary-foreground/70 line-through'
              : 'block truncate text-sm font-medium text-primary-foreground'
          }
        >
          {occurrence.title}
        </span>
        <span className="mt-0.5 block truncate text-sm text-primary-foreground/65">
          {occurrence.petName} · {bucketLabel}
        </span>
      </span>
      <span
        className={
          occurrence.completed
            ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-honey text-primary'
            : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary-foreground/25 text-primary-foreground/60 transition-colors group-hover:border-honey group-hover:text-honey'
        }
        aria-hidden="true"
      >
        <CheckCircle2 className="h-4 w-4" />
      </span>
    </button>
  );
}

function UpcomingCard({
  isPending,
  icon: Icon,
  title,
  occurrence,
  emptyText,
  linkTo,
}: {
  isPending: boolean;
  icon: typeof Utensils;
  title: string;
  occurrence: ChecklistOccurrence | undefined;
  emptyText: string;
  linkTo: string;
}) {
  return (
    <div className="rounded-[1rem] border border-border bg-card p-5 shadow-card transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.13em] text-muted-foreground">{title}</p>
        <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
      </div>
      {isPending ? (
        <Skeleton className="mt-4 h-9 w-28" />
      ) : occurrence ? (
        <>
          <p className="mt-4 font-display text-2xl font-semibold text-primary">
            {occurrence.timeOfDay ? occurrence.timeOfDay.slice(0, 5) : 'Anytime'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {occurrence.title} · {occurrence.petName}
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 font-display text-2xl font-semibold text-muted-foreground">—</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {emptyText} ·{' '}
            <Link to={linkTo} className="underline hover:text-foreground">
              add one
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

function getGreeting(): 'morning' | 'afternoon' | 'evening' {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function formatFullDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
