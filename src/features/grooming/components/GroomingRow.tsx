import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarCheck2, CalendarClock, CheckCircle2, ChevronRight, Clock3 } from 'lucide-react';
import { formatCalendarDate } from '@/lib/date/calendar';
import { cn } from '@/lib/utils';
import { describeGroomingDue, type EvaluatedGrooming } from '../status';
import { GROOMING_STATUS_LABELS, GROOMING_TYPE_LABELS, type GroomingStatus } from '../types';

const STYLES: Record<GroomingStatus, { className: string; icon: typeof Clock3 }> = {
  overdue: { className: 'bg-destructive/10 text-destructive', icon: AlertTriangle },
  'due-today': { className: 'bg-accent/20 text-[hsl(13_60%_38%)]', icon: CalendarClock },
  upcoming: { className: 'bg-honey/30 text-warning-foreground', icon: Clock3 },
  scheduled: { className: 'bg-secondary/20 text-primary', icon: CalendarCheck2 },
  done: { className: 'bg-success/10 text-success', icon: CheckCircle2 },
};

export function GroomingStatusBadge({ status, className }: { status: GroomingStatus; className?: string }) {
  const { className: tone, icon: Icon } = STYLES[status];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
        tone,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {GROOMING_STATUS_LABELS[status]}
    </span>
  );
}

export function GroomingRow({ item, petName }: { item: EvaluatedGrooming; petName?: string }) {
  const { record, status } = item;
  return (
    <li>
      <Link
        to={`/app/grooming/${record.id}`}
        className="group flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/30 hover:bg-secondary/5"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-foreground">
            {GROOMING_TYPE_LABELS[record.activity_type]}
            {petName ? <span className="font-normal text-muted-foreground"> · {petName}</span> : null}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {record.last_done_at ? `Done ${formatCalendarDate(record.last_done_at)}` : 'Planned'} · Next due{' '}
            {formatCalendarDate(record.next_due_date)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {describeGroomingDue(record, status)}
            {record.frequency_days ? ` · repeats every ${record.frequency_days} days` : ''}
          </p>
        </div>
        <GroomingStatusBadge status={status} />
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}
