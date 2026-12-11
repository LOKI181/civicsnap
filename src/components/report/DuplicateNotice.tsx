import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, ThumbsUp, TriangleAlert } from 'lucide-react';
import { Badge, Button, Skeleton } from '@/components/ui';
import { formatDistance, type NearbyIssue } from '@/lib/geo';
import { formatRelativeTime, truncate } from '@/lib/format';
import { CATEGORY_META } from '@/lib/constants';
import { StatusBadge } from '@/components/issues/meta';

export function DuplicateNotice({
  nearby,
  loading,
  upvotedId,
  busyId,
  onUpvote,
  acknowledged,
  onAcknowledge,
}: {
  nearby: NearbyIssue[];
  loading: boolean;
  upvotedId: string | null;
  busyId: string | null;
  onUpvote: (issueId: string) => void;
  acknowledged: boolean;
  onAcknowledge: (value: boolean) => void;
}) {
  if (loading && nearby.length === 0) {
    return (
      <div className="mt-4 rounded-xl border-2 border-ink/10 bg-white p-3">
        <Skeleton className="h-4 w-52" />
        <Skeleton className="mt-2 h-12 w-full" />
      </div>
    );
  }

  if (nearby.length === 0) return null;

  return (
    <div className="mt-4 rounded-xl border-2 border-amber/50 bg-amber-soft/50 p-4">
      <div className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[#7a4d09]" aria-hidden />
        <div>
          <h3 className="text-sm font-semibold">Possible duplicate within 50 m</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
            A nearby open report already exists. Upvote it instead of creating a duplicate ticket —
            one strong signal is easier for a reviewer to act on.
          </p>
        </div>
      </div>

      <ul className="mt-3 space-y-2">
        {nearby.slice(0, 3).map(({ issue, distanceMeters }) => {
          const isUpvoted = upvotedId === issue.id;
          return (
            <li
              key={issue.id}
              className="rounded-lg border border-ink/15 bg-white p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{CATEGORY_META[issue.category].label}</Badge>
                  <StatusBadge status={issue.status} />
                  <span className="inline-flex items-center gap-1 text-[11px] text-ink-soft">
                    <MapPin className="size-3" aria-hidden />
                    {formatDistance(distanceMeters)} away
                  </span>
                </div>
                <span className="text-[11px] text-ink-soft">
                  {formatRelativeTime(issue.created_at)}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-snug">
                {truncate(issue.summary ?? CATEGORY_META[issue.category].hint, 110)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                  variant={isUpvoted ? 'secondary' : 'primary'}
                  size="sm"
                  disabled={isUpvoted || busyId === issue.id}
                  loading={busyId === issue.id}
                  onClick={() => onUpvote(issue.id)}
                  icon={
                    isUpvoted ? (
                      <CheckCircle2 className="size-4" aria-hidden />
                    ) : (
                      <ThumbsUp className="size-4" aria-hidden />
                    )
                  }
                >
                  {isUpvoted ? 'Upvote added' : `This is the same issue (${issue.upvote_count})`}
                </Button>
                <Link
                  to={`/issues/${issue.id}`}
                  className="text-xs font-semibold text-teal-deep underline-offset-4 hover:underline"
                >
                  View existing report →
                </Link>
              </div>
            </li>
          );
        })}
      </ul>

      {upvotedId ? (
        <p className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-xs text-ink-soft">
          Your upvote is recorded. If this is genuinely a different problem, continue with a new
          report.
        </p>
      ) : (
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg bg-white/70 px-3 py-2.5 text-xs leading-relaxed">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => onAcknowledge(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-teal"
          />
          This is a different problem. I have checked the existing report and want to submit a
          separate ticket.
        </label>
      )}
    </div>
  );
}
