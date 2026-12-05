import { Link } from 'react-router-dom';
import { ChevronRight, Paperclip } from 'lucide-react';
import { describeDue, formatCalendarDate, type EvaluatedVaccination } from '../status';
import { StatusBadge } from './StatusBadge';

export function VaccinationRow({ item }: { item: EvaluatedVaccination }) {
  const { record, status } = item;
  return (
    <li>
      <Link
        to={`/app/health/vaccinations/${record.id}`}
        className="group flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/30 hover:bg-secondary/5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="truncate font-medium text-foreground">{record.vaccine_name}</p>
            {record.document_path ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Document</span>
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Given {formatCalendarDate(record.date_administered)}
            {record.next_due_date ? ` · Next due ${formatCalendarDate(record.next_due_date)}` : ''}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{describeDue(record, status)}</p>
        </div>
        <StatusBadge status={status} />
        <ChevronRight
          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}
