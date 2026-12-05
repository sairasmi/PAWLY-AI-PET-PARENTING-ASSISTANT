import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, CalendarDays, CheckCircle2, ChevronRight, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatAppointmentDate, formatAppointmentTime, type EvaluatedAppointment } from '../status';
import { APPOINTMENT_STATUS_LABELS, type AppointmentStatus } from '../types';

const STYLES: Record<AppointmentStatus, { className: string; icon: typeof CalendarDays }> = {
  today: { className: 'bg-accent/20 text-[hsl(13_60%_38%)]', icon: CalendarClock },
  upcoming: { className: 'bg-secondary/20 text-primary', icon: CalendarDays },
  'needs-update': { className: 'bg-honey/30 text-warning-foreground', icon: AlertTriangle },
  completed: { className: 'bg-success/10 text-success', icon: CheckCircle2 },
  cancelled: { className: 'bg-muted text-muted-foreground', icon: XCircle },
};

export function AppointmentStatusBadge({ status, className }: { status: AppointmentStatus; className?: string }) {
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
      {APPOINTMENT_STATUS_LABELS[status]}
    </span>
  );
}

export function AppointmentRow({ item, petName }: { item: EvaluatedAppointment; petName?: string }) {
  const { record, status } = item;
  const where = [record.clinic, record.veterinarian].filter(Boolean).join(' · ');
  return (
    <li>
      <Link
        to={`/app/appointments/${record.id}`}
        className="group flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/30 hover:bg-secondary/5"
      >
        <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-secondary/15 py-1.5 text-primary">
          <span className="text-[0.65rem] font-semibold uppercase tracking-wide">
            {formatAppointmentDate(record.scheduled_at, 'MMM')}
          </span>
          <span className="font-display text-xl font-semibold leading-none">
            {formatAppointmentDate(record.scheduled_at, 'd')}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn('truncate font-medium text-foreground', status === 'cancelled' && 'line-through opacity-70')}>
            {record.reason || 'Vet appointment'}
          </p>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            {formatAppointmentDate(record.scheduled_at, 'EEE')} · {formatAppointmentTime(record.scheduled_at)}
            {petName ? ` · ${petName}` : ''}
          </p>
          {where ? <p className="mt-0.5 truncate text-xs text-muted-foreground">{where}</p> : null}
        </div>
        <AppointmentStatusBadge status={status} />
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}
