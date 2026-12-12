import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  MapPin,
  Share2,
  ThumbsUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge, Button, Card, EmptyState, Skeleton, buttonStyles } from '@/components/ui';
import { PageHeader } from '@/components/layout';
import { BeforeAfter } from '@/components/issues/BeforeAfter';
import { IssueTimeline } from '@/components/issues/IssueTimeline';
import { SeverityMeter } from '@/components/issues/SeverityMeter';
import { CATEGORY_ICONS, StatusBadge } from '@/components/issues/meta';
import { SpamReportDialog } from '@/components/issues/SpamReportDialog';
import { LocationMap } from '@/components/map/LocationMap';
import { CATEGORY_META, STATUS_META } from '@/lib/constants';
import { toUserMessage } from '@/lib/errors';
import { formatCoordinates, formatDateTime, formatRelativeTime } from '@/lib/format';
import { repository } from '@/lib/repository';
import type { Issue, StatusEvent } from '@/lib/types';
import { useUpvotes } from '@/hooks/useUpvotes';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function IssueDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [issue, setIssue] = useState<Issue | null>(null);
  const [events, setEvents] = useState<StatusEvent[]>([]);
  const [hasReportedSpam, setHasReportedSpam] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [upvoting, setUpvoting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { upvotedIds, upvote } = useUpvotes();

  useDocumentTitle(issue ? `${issue.category} · CivicSnap` : 'Civic report · CivicSnap');

  const load = useCallback(() => {
    if (!id) return;
    return Promise.all([
      repository.getIssue(id),
      repository.getStatusEvents(id),
      repository.hasReportedSpam(id).catch(() => false),
    ])
      .then(([nextIssue, nextEvents, reported]) => {
        setIssue(nextIssue);
        setEvents(nextEvents);
        setHasReportedSpam(reported);
        setError(null);
      })
      .catch((cause: unknown) => {
        setError(toUserMessage(cause));
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpvote = async () => {
    if (!issue || upvoting || upvotedIds.has(issue.id)) return;
    setUpvoting(true);
    try {
      await upvote(issue.id);
      setIssue((previous) =>
        previous ? { ...previous, upvote_count: previous.upvote_count + 1 } : previous,
      );
      toast.success('Upvote added', {
        description: 'Reviewers can see how many neighbours are affected.',
      });
    } catch (cause) {
      toast.error(toUserMessage(cause));
    } finally {
      setUpvoting(false);
    }
  };

  const handleShare = async () => {
    if (!issue) return;
    const url = window.location.href;
    setSharing(true);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `CivicSnap · ${issue.category}`,
          text: issue.summary ?? 'Civic issue report',
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success('Report link copied');
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return;
      toast.error('Could not share the link. Copy it from the address bar instead.');
    } finally {
      setSharing(false);
    }
  };

  const copyComplaint = async () => {
    if (!issue?.complaint_draft) return;
    try {
      await navigator.clipboard.writeText(issue.complaint_draft);
      toast.success('Complaint draft copied');
    } catch {
      toast.error('Clipboard is not available in this browser.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Skeleton className="h-4 w-32" />
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-4">
            <Skeleton className="aspect-[4/3] w-full" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-24 w-full" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14">
        <EmptyState
          title="This report could not load"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setLoading(true);
                setError(null);
                void load();
              }}
            >
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  if (!issue) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14">
        <EmptyState
          title="Report not found"
          description="It may have been removed during a demo reset, or the link may be wrong."
          action={
            <Link to="/feed" className={buttonStyles('primary', 'md')}>
              Back to the public feed
            </Link>
          }
        />
      </div>
    );
  }

  const CategoryIcon = CATEGORY_ICONS[issue.category];
  const meta = CATEGORY_META[issue.category];
  const upvoted = upvotedIds.has(issue.id);
  const isResolved = issue.status === 'Resolved';

  return (
    <>
      <PageHeader
        eyebrow={`${meta.label} · ${formatRelativeTime(issue.created_at)}`}
        title={issue.summary ?? `${meta.label} report`}
        description={
          issue.area_address
            ? `${issue.area_address} · reported ${formatDateTime(issue.created_at)}`
            : `Reported ${formatDateTime(issue.created_at)} from a pinned location`
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={sharing}
              onClick={() => void handleShare()}
              icon={<Share2 className="size-4" aria-hidden />}
            >
              Share
            </Button>
            <SpamReportDialog
              issueId={issue.id}
              alreadyReported={hasReportedSpam}
              onReported={() => {
                setHasReportedSpam(true);
                setIssue((previous) =>
                  previous ? { ...previous, spam_count: previous.spam_count + 1 } : previous,
                );
              }}
            />
          </div>
        }
      >
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusBadge status={issue.status} />
          <Badge tone="neutral">
            <CategoryIcon className="size-3" aria-hidden />
            {meta.label}
          </Badge>
          <Badge tone="neutral">Severity {issue.severity_score}/10</Badge>
          <Badge tone="neutral">{issue.upvote_count} upvotes</Badge>
          {issue.spam_count > 0 ? (
            <Badge tone="amber">{issue.spam_count} spam flag{issue.spam_count === 1 ? '' : 's'}</Badge>
          ) : null}
        </div>
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <Link
          to="/feed"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to public feed
        </Link>

        <div className="mt-4 grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div className="space-y-4">
            <Card className="overflow-hidden">
              {isResolved && issue.after_image_url ? (
                <div className="p-3">
                  <BeforeAfter
                    beforeUrl={issue.before_image_url}
                    afterUrl={issue.after_image_url}
                    alt={`${meta.label} resolution evidence`}
                  />
                </div>
              ) : (
                <div className="relative">
                  <img
                    decoding="async"
                    src={issue.before_image_url}
                    alt={`Photo submitted with the ${meta.label.toLowerCase()} report`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 rounded-md border border-ink bg-paper/95 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
                    Reported evidence
                  </span>
                  <span className="absolute right-3 top-3">
                    <StatusBadge status={issue.status} />
                  </span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 px-4 py-3">
                <p className="text-xs text-ink-soft">
                  {isResolved
                    ? 'Resolution verified with after photo.'
                    : 'No after photo yet — closure requires evidence.'}
                </p>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft">
                  Updated {formatRelativeTime(issue.updated_at)}
                </span>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-soft">
                    Citizen summary
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold leading-snug">
                    {issue.summary ?? `${meta.label} reported`}
                  </h2>
                </div>
                <SeverityMeter score={issue.severity_score} className="w-40 shrink-0" />
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{meta.hint}</p>
            </Card>

            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">Complaint draft</h2>
                <Button
                  variant="subtle"
                  size="sm"
                  onClick={() => void copyComplaint()}
                  icon={<Copy className="size-3.5" aria-hidden />}
                >
                  Copy
                </Button>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                Preliminary wording generated from the photo and citizen input. It is not an
                official filing.
              </p>
              <pre className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-ink/10 bg-paper-deep/40 p-4 font-sans text-sm leading-relaxed">
                {issue.complaint_draft ?? 'No complaint draft was saved with this report.'}
              </pre>
            </Card>

            <Card className="p-5">
              <h2 className="font-display text-lg font-bold">Location</h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                <MapPin className="size-4 shrink-0" aria-hidden />
                {issue.area_address ?? 'Pinned civic location'}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-ink-soft">
                {formatCoordinates(issue.latitude, issue.longitude)}
              </p>
              <LocationMap
                center={{ lat: issue.latitude, lng: issue.longitude }}
                point={{ lat: issue.latitude, lng: issue.longitude }}
                pointCategory={issue.category}
                zoom={16}
                className="mt-3 h-64"
                ariaLabel={`Map showing the ${meta.label.toLowerCase()} report location`}
              />
              <a
                href={`https://www.openstreetmap.org/?mlat=${issue.latitude}&mlon=${issue.longitude}#map=18/${issue.latitude}/${issue.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-deep underline-offset-4 hover:underline"
              >
                Open exact point in OpenStreetMap
                <ArrowUpRight className="size-3" aria-hidden />
              </a>
            </Card>
          </div>

          <aside className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-soft">
                    Current status
                  </p>
                  <div className="mt-1">
                    <StatusBadge status={issue.status} />
                  </div>
                </div>
                <span className="text-xs text-ink-soft">
                  {formatRelativeTime(issue.updated_at)}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                {STATUS_META[issue.status].description}
              </p>

              <Button
                className="mt-4 w-full"
                variant={upvoted ? 'secondary' : 'primary'}
                loading={upvoting}
                disabled={upvoted}
                onClick={() => void handleUpvote()}
                aria-pressed={upvoted}
                icon={
                  upvoted ? (
                    <CheckCircle2 className="size-4" aria-hidden />
                  ) : (
                    <ThumbsUp className="size-4" aria-hidden />
                  )
                }
              >
                {upvoted ? 'Upvote recorded' : `Upvote this issue · ${issue.upvote_count}`}
              </Button>
              <p className="mt-2 text-center text-[11px] text-ink-soft">
                One vote per citizen. Upvotes help reviewers prioritise.
              </p>
            </Card>

            <Card className="p-5">
              <h2 className="font-display text-lg font-bold">Status history</h2>
              <p className="mt-1 text-[11px] text-ink-soft">
                Public notes from the citizen report and reviewer actions.
              </p>
              <div className="mt-4">
                <IssueTimeline events={events} />
              </div>
            </Card>

            <Card className="bg-paper-deep/50 p-5">
              <h2 className="font-display text-lg font-bold">How to read this</h2>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-ink-soft">
                <li>
                  <span className="font-semibold text-ink">AI severity is provisional.</span>{' '}
                  A reviewer may change it after inspection.
                </li>
                <li>
                  <span className="font-semibold text-ink">Resolution needs evidence.</span> The
                  after photo is uploaded by a reviewer, not generated by AI.
                </li>
                <li>
                  <span className="font-semibold text-ink">No municipality is connected</span> in
                  this build. Status changes are recorded by demo reviewers or your own Supabase
                  reviewers.
                </li>
              </ul>
            </Card>
          </aside>
        </div>
      </div>
    </>
  );
}
