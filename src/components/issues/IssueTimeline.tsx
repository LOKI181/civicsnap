import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import type { StatusEvent } from '@/lib/types';
import { STATUS_META } from '@/lib/constants';

const DOT_TONES: Record<StatusEvent['status'], string> = {
  Open: 'bg-coral',
  'In Progress': 'bg-amber',
  Resolved: 'bg-teal',
};

export function IssueTimeline({ events }: { events: StatusEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-ink-soft">No reviewer updates yet.</p>;
  }

  return (
    <ol className="relative space-y-4 border-l-2 border-ink/10 pl-5">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            className={cn(
              'absolute -left-[27px] top-1 size-3 rounded-full border-2 border-paper ring-2 ring-ink/15',
              DOT_TONES[event.status],
            )}
            aria-hidden
          />
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <p className="text-sm font-semibold">{STATUS_META[event.status].label}</p>
            <time dateTime={event.created_at} className="text-[11px] text-ink-soft">
              {formatDateTime(event.created_at)}
            </time>
          </div>
          {event.note ? (
            <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{event.note}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
