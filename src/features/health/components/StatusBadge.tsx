import { AlertTriangle, CalendarClock, CalendarX2, CheckCircle2, Clock3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STATUS_LABELS, type VaccinationStatus } from '../types';

const STYLES: Record<VaccinationStatus, { className: string; icon: typeof Clock3 }> = {
  overdue: { className: 'bg-destructive/10 text-destructive', icon: AlertTriangle },
  'due-today': { className: 'bg-accent/20 text-[hsl(13_60%_38%)]', icon: CalendarClock },
  upcoming: { className: 'bg-honey/30 text-warning-foreground', icon: Clock3 },
  completed: { className: 'bg-success/10 text-success', icon: CheckCircle2 },
  'no-due-date': { className: 'bg-muted text-muted-foreground', icon: CalendarX2 },
};

export function StatusBadge({ status, className }: { status: VaccinationStatus; className?: string }) {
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
      {STATUS_LABELS[status]}
    </span>
  );
}
