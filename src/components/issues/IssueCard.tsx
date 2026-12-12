import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ThumbsUp } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { toUserMessage } from '@/lib/errors';
import { formatRelativeTime, truncate } from '@/lib/format';
import { repository } from '@/lib/repository';
import type { Issue } from '@/lib/types';
import { CATEGORY_META } from '@/lib/constants';
import { CATEGORY_ICONS, StatusBadge } from './meta';
import { SeverityMeter } from './SeverityMeter';

export function IssueCard({
  issue,
  upvoted,
  onVoted,
  className,
}: {
  issue: Issue;
  upvoted: boolean;
  onVoted?: () => void;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const CategoryIcon = CATEGORY_ICONS[issue.category];
  const meta = CATEGORY_META[issue.category];

  const handleUpvote = async () => {
    if (upvoted || busy) return;
    setBusy(true);
    try {
      await repository.upvote(issue.id);
      toast.success('Upvote added', {
        description: 'Your support raises this issue in the reviewer queue.',
      });
      onVoted?.();
    } catch (error) {
      toast.error(toUserMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl border-2 border-ink/15 bg-white transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-stamp-sm',
        className,
      )}
    >
      <Link
        to={`/issues/${issue.id}`}
        className="relative block aspect-[16/10] overflow-hidden bg-paper-deep"
        tabIndex={-1}
        aria-hidden
      >
        <img
          decoding="async"
          src={issue.before_image_url}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute left-2.5 top-2.5">
          <StatusBadge status={issue.status} />
        </span>
        {issue.after_image_url ? (
          <span className="absolute right-2.5 top-2.5 rounded-full border border-ink bg-paper/95 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em]">
            Before / After
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
            <CategoryIcon className="size-3.5" aria-hidden />
            {meta.label}
          </span>
          <span className="text-[11px] text-ink-soft">{formatRelativeTime(issue.created_at)}</span>
        </div>

        <h3 className="font-display text-lg font-semibold leading-snug tracking-tight">
          <Link
            to={`/issues/${issue.id}`}
            className="rounded-sm decoration-teal decoration-2 underline-offset-4 hover:underline"
          >
            {truncate(issue.summary ?? meta.hint, 104)}
          </Link>
        </h3>

        <div className="flex items-center gap-1.5 text-xs text-ink-soft">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{issue.area_address ?? 'Pinned location'}</span>
        </div>

        <SeverityMeter score={issue.severity_score} compact />

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-ink/10 pt-3">
          <button
            type="button"
            onClick={() => {
              void handleUpvote();
            }}
            disabled={upvoted || busy}
            aria-pressed={upvoted}
            aria-label={upvoted ? 'Already upvoted' : `Upvote this issue, ${issue.upvote_count} upvotes`}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border-2 px-2.5 py-1.5 text-xs font-semibold transition-colors',
              upvoted
                ? 'border-teal/30 bg-teal-soft text-teal-deep'
                : 'border-ink/20 bg-white hover:border-ink/40 hover:bg-paper-deep',
            )}
          >
            <ThumbsUp className={cn('size-3.5', upvoted && 'fill-current')} aria-hidden />
            <span className="tabular-nums">{issue.upvote_count}</span>
            <span className="sr-only">upvotes</span>
          </button>

          <Link
            to={`/issues/${issue.id}`}
            className="text-xs font-semibold text-teal-deep underline-offset-4 hover:underline"
          >
            Open report →
          </Link>
        </div>
      </div>
    </article>
  );
}
