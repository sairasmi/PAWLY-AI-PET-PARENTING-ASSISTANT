import { useMemo } from 'react';
import { format, subDays } from 'date-fns';
import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { useChecklistSource } from '../hooks';
import { buildDayChecklist, localDateString, type ChecklistSource } from '../service';

interface DayPoint {
  label: string;
  date: string;
  completed: number;
  total: number;
  percent: number;
}

/** Only routines that already existed on `dateStr` count towards that day. */
function sourceAsOf(source: ChecklistSource, dateStr: string): ChecklistSource {
  const existed = (createdAt: string) => localDateString(new Date(createdAt)) <= dateStr;
  return {
    pets: source.pets.filter((pet) => existed(pet.created_at)),
    feeding: source.feeding.filter((s) => existed(s.created_at)),
    walking: source.walking.filter((s) => existed(s.created_at)),
    tasks: source.tasks,
    completions: source.completions,
  };
}

function buildWeek(source: ChecklistSource, today: Date): DayPoint[] {
  const days: DayPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = subDays(today, offset);
    const dateStr = localDateString(date);
    const day = buildDayChecklist(sourceAsOf(source, dateStr), date);
    // Stand-alone care tasks created after this day are not "missed".
    const occurrences = day.occurrences.filter((occ) => {
      if (occ.scheduleManaged || !occ.taskId) return true;
      const task = source.tasks.find((t) => t.id === occ.taskId);
      return !task || localDateString(new Date(task.created_at)) <= dateStr;
    });
    const total = occurrences.length;
    const completed = occurrences.filter((occ) => occ.completed).length;
    days.push({
      label: offset === 0 ? 'Today' : format(date, 'EEE'),
      date: format(date, 'EEE d MMM'),
      completed,
      total,
      percent: total ? Math.round((completed / total) * 100) : 0,
    });
  }
  return days;
}

function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: DayPoint }[] }) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-card">
      <p className="font-medium text-foreground">{point.date}</p>
      <p className="text-muted-foreground">
        {point.total ? `${point.completed}/${point.total} done (${point.percent}%)` : 'Nothing scheduled'}
      </p>
    </div>
  );
}

export function WeeklyCompletionCard() {
  const source = useChecklistSource();
  const { isPending, isError } = source;
  const week = useMemo(
    () =>
      isPending
        ? []
        : buildWeek(
            {
              pets: source.pets,
              feeding: source.feeding,
              walking: source.walking,
              tasks: source.tasks,
              completions: source.completions,
            },
            new Date(),
          ),
    [isPending, source.pets, source.feeding, source.walking, source.tasks, source.completions],
  );

  const totals = week.reduce(
    (acc, day) => ({ completed: acc.completed + day.completed, total: acc.total + day.total }),
    { completed: 0, total: 0 },
  );
  const weekPercent = totals.total ? Math.round((totals.completed / totals.total) * 100) : 0;

  return (
    <section
      aria-labelledby="weekly-completion-heading"
      className="rounded-[1rem] border border-border bg-card p-5 shadow-card"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="weekly-completion-heading" className="font-display text-lg font-semibold text-foreground">
            Weekly care completion
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isPending
              ? 'Loading the last 7 days…'
              : totals.total
                ? `${totals.completed} of ${totals.total} care items done in the last 7 days (${weekPercent}%).`
                : 'No care was scheduled in the last 7 days yet.'}
          </p>
        </div>
        <BarChart3 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      </div>

      <div className="mt-5 h-48">
        {isPending ? (
          <Skeleton className="h-full w-full" />
        ) : isError ? (
          <p className="text-sm text-destructive">We couldn’t load this week’s progress.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={week} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              />
              <YAxis
                width={40}
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tickFormatter={(v: number) => `${v}%`}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              />
              <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} content={<DayTooltip />} />
              <Bar dataKey="percent" fill="hsl(var(--success))" radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      {!isPending && !isError && (
        <ul className="sr-only">
          {week.map((day) => (
            <li key={day.date}>
              {day.date}: {day.total ? `${day.completed} of ${day.total} done` : 'nothing scheduled'}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
