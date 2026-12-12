import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImagePlus,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ThumbsUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Badge,
  Button,
  Card,
  EmptyQueueState,
  EmptySearchState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
} from '@/components/ui';
import { PageHeader } from '@/components/layout';
import { StatusBadge } from '@/components/issues/meta';
import { SeverityMeter } from '@/components/issues/SeverityMeter';
import { CATEGORY_META } from '@/lib/constants';
import { ADMIN_PASSCODE } from '@/lib/env';
import { toUserMessage } from '@/lib/errors';
import { formatRelativeTime, truncate } from '@/lib/format';
import { prepareImage } from '@/lib/image';
import { repository, repositoryMode } from '@/lib/repository';
import type { Issue, IssueStatus, ViewerProfile } from '@/lib/types';
import { STATUSES } from '@/lib/types';
import { useDemoAdminGate } from '@/hooks/useDemoAdminGate';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useIssues, useViewer } from '@/hooks/useRepositoryData';

const STATUS_ORDER: Record<IssueStatus, number> = {
  Open: 0,
  'In Progress': 1,
  Resolved: 2,
};

function sortQueue(issues: Issue[]): Issue[] {
  return [...issues].sort((a, b) => {
    const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (byStatus !== 0) return byStatus;
    return b.severity_score - a.severity_score;
  });
}

function queueMatches(issue: Issue, filter: IssueStatus | 'All', search: string): boolean {
  if (filter !== 'All' && issue.status !== filter) return false;
  const query = search.trim().toLowerCase();
  if (!query) return true;
  return [issue.summary ?? '', issue.area_address ?? '', issue.category]
    .join(' ')
    .toLowerCase()
    .includes(query);
}

export function AdminPage() {
  useDocumentTitle('Reviewer console · CivicSnap');
  const isDemo = repositoryMode === 'demo';
  const { unlocked, unlock, lock } = useDemoAdminGate();
  const { viewer, loading: viewerLoading, refresh: refreshViewer } = useViewer();
  const { issues, loading, error, refresh } = useIssues();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<IssueStatus | 'All'>('All');
  const [search, setSearch] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const isReviewer = viewer?.role === 'reviewer' || viewer?.role === 'admin';
  const authorized = isDemo ? unlocked : isReviewer;

  const queue = useMemo(
    () =>
      sortQueue((issues ?? []).filter((issue) => queueMatches(issue, statusFilter, search))),
    [issues, statusFilter, search],
  );

  useEffect(() => {
    if (isDemo) return;
    const onFocus = () => refreshViewer();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isDemo, refreshViewer]);

  const resolvedSelectedId =
    selectedId && issues?.some((issue) => issue.id === selectedId)
      ? selectedId
      : (issues?.[0]?.id ?? null);
  const selectedIssue = issues?.find((issue) => issue.id === resolvedSelectedId) ?? null;

  const stats = useMemo(() => {
    const source = issues ?? [];
    return {
      open: source.filter((issue) => issue.status === 'Open').length,
      progress: source.filter((issue) => issue.status === 'In Progress').length,
      resolved: source.filter((issue) => issue.status === 'Resolved').length,
      flags: source.reduce((total, issue) => total + issue.spam_count, 0),
    };
  }, [issues]);

  const handleReset = async () => {
    setResetting(true);
    try {
      await repository.resetDemo();
      refresh();
      toast.success('Demo data reset', { description: 'Seed reports and events are back.' });
      setResetOpen(false);
    } catch (resetError) {
      toast.error(toUserMessage(resetError));
    } finally {
      setResetting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await repository.signOut();
      refreshViewer();
      toast.success('Signed out');
    } catch (signOutError) {
      toast.error(toUserMessage(signOutError));
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Reviewer console"
        title="Turn reports into verified fixes"
        description={
          isDemo
            ? 'Demo workspace: passcode-gated locally. Updates and after-photo evidence stay in this browser.'
            : 'Live workspace: reviewer roles come from Supabase profiles and every write is enforced by Postgres RLS.'
        }
        actions={
          authorized ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="ink">
                <ShieldCheck className="size-3" aria-hidden />
                {isDemo ? 'Demo reviewer' : (viewer?.email ?? viewer?.role ?? 'Reviewer')}
              </Badge>
              {isDemo ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setResetOpen(true)}
                  icon={<RotateCcw className="size-3.5" aria-hidden />}
                  data-testid="admin-reset"
                >
                  Reset demo
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleSignOut()}
                  icon={<LogOut className="size-3.5" aria-hidden />}
                >
                  Sign out
                </Button>
              )}
              {isDemo ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={lock}
                  icon={<Lock className="size-3.5" aria-hidden />}
                >
                  Lock
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={refreshViewer}
                  icon={<RefreshCw className="size-3.5" aria-hidden />}
                >
                  Refresh role
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      <div className="mx-auto max-w-6xl px-4 py-6">
        {!authorized ? (
          isDemo ? (
            <DemoGate onUnlock={unlock} />
          ) : (
            <LiveAuthGate
              viewer={viewer}
              loading={viewerLoading}
              onRefresh={refreshViewer}
              onSignOut={() => void handleSignOut()}
            />
          )
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Open', value: stats.open, tone: 'text-coral' },
                { label: 'In progress', value: stats.progress, tone: 'text-warn-ink' },
                { label: 'Resolved', value: stats.resolved, tone: 'text-teal-deep' },
                { label: 'Spam flags', value: stats.flags, tone: 'text-ink' },
              ].map((item) => (
                <Card key={item.label} className="p-4">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-soft">
                    {item.label}
                  </p>
                  <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${item.tone}`}>
                    {item.value}
                  </p>
                </Card>
              ))}
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <Card className="overflow-hidden">
                <div className="border-b border-ink/10 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold">Review queue</h2>
                    <span className="text-xs text-ink-soft">{queue.length} shown</span>
                  </div>
                  <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
                        aria-hidden
                      />
                      <label htmlFor="admin-search" className="sr-only">
                        Search the reviewer queue
                      </label>
                      <Input
                        id="admin-search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search reports…"
                        className="pl-9"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-filter" className="sr-only">
                        Filter queue by status
                      </label>
                      <Select
                        id="admin-filter"
                        value={statusFilter}
                        onChange={(event) =>
                          setStatusFilter(event.target.value as IssueStatus | 'All')
                        }
                      >
                        <option value="All">All statuses</option>
                        {STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                </div>

                {loading && issues === null ? (
                  <div className="space-y-2 p-3">
                    {[0, 1, 2, 3].map((index) => (
                      <Skeleton key={index} className="h-20 w-full" />
                    ))}
                  </div>
                ) : null}

                {!loading && error ? (
                  <div className="p-4 text-sm text-ink-soft">
                    <p>Could not load reports: {error}</p>
                    <Button variant="secondary" size="sm" className="mt-2" onClick={refresh}>
                      Try again
                    </Button>
                  </div>
                ) : null}

                {!error && queue.length === 0 ? (
                  <div className="p-4">
                    {search.trim() ? (
                      <EmptySearchState
                        action={
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setStatusFilter('All');
                              setSearch('');
                            }}
                          >
                            Clear filters
                          </Button>
                        }
                      />
                    ) : (
                      <EmptyQueueState
                        action={
                          statusFilter !== 'All' ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setStatusFilter('All');
                                setSearch('');
                              }}
                            >
                              Clear filters
                            </Button>
                          ) : undefined
                        }
                      />
                    )}
                  </div>
                ) : null}

                <ul className="max-h-[560px] divide-y divide-ink/10 overflow-y-auto">
                  {queue.map((issue) => {
                    const selected = issue.id === resolvedSelectedId;
                    return (
                      <li key={issue.id}>
                        <button
                          type="button"
                          data-testid="admin-issue-option"
                          aria-pressed={selected}
                          onClick={() => setSelectedId(issue.id)}
                          className={
                            selected
                              ? 'flex w-full gap-3 border-l-4 border-teal bg-teal-soft/40 p-3 text-left'
                              : 'flex w-full gap-3 border-l-4 border-transparent p-3 text-left transition-colors hover:bg-paper-deep/40'
                          }
                        >
                          <img
                            decoding="async"
                            src={issue.before_image_url}
                            alt=""
                            loading="lazy"
                            className="size-14 shrink-0 rounded-lg border border-ink/15 object-cover"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <Badge tone="neutral">{CATEGORY_META[issue.category].label}</Badge>
                              <StatusBadge status={issue.status} />
                              <span className="font-mono text-[10px] text-ink-soft">
                                S{issue.severity_score}
                              </span>
                            </span>
                            <span className="mt-1 block truncate text-sm font-semibold">
                              {truncate(issue.summary ?? CATEGORY_META[issue.category].hint, 72)}
                            </span>
                            <span className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-soft">
                              <span className="truncate">
                                {issue.area_address ?? 'Pinned location'}
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-0.5">
                                <ThumbsUp className="size-3" aria-hidden />
                                {issue.upvote_count}
                              </span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              <div>
                {selectedIssue ? (
                  <StatusUpdatePanel
                    key={selectedIssue.id}
                    issue={selectedIssue}
                    onUpdated={() => refresh()}
                  />
                ) : (
                  <Card className="p-8 text-center">
                    <ShieldCheck className="mx-auto size-8 text-teal" aria-hidden />
                    <p className="mt-2 font-display text-lg font-semibold">
                      Select a report to review
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">
                      Choose a row from the queue, or wait for the first citizen report.
                    </p>
                  </Card>
                )}
              </div>
            </div>

            <p className="mt-5 text-center text-[11px] leading-relaxed text-ink-soft">
              {isDemo
                ? 'Demo reviewer gate only. In live mode, update_issue_status() checks profiles.role in Postgres before writing.'
                : 'Status changes are written through the update_issue_status() RPC, which checks the caller role server-side.'}
            </p>
          </>
        )}
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo data?"
        description="This removes every report, upvote, spam flag and status event you created in this browser and restores the six seed reports."
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setResetOpen(false)} disabled={resetting}>
              Keep my data
            </Button>
            <Button
              variant="danger"
              loading={resetting}
              onClick={() => void handleReset()}
              icon={<RotateCcw className="size-4" aria-hidden />}
            >
              Reset everything
            </Button>
          </div>
        }
      >
        <p className="rounded-lg border border-amber/40 bg-amber-soft/60 px-3 py-2 text-xs leading-relaxed text-warn-ink">
          This cannot be undone. Export anything you need before resetting.
        </p>
      </Modal>
    </>
  );
}

function DemoGate({ onUnlock }: { onUnlock: (passcode: string) => boolean }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (onUnlock(code)) {
      setError(null);
      setCode('');
      toast.success('Reviewer console unlocked');
      return;
    }
    setError('That passcode is not correct. In demo mode the default is civic-demo.');
  };

  return (
    <div className="mx-auto max-w-md">
      <Card className="p-6">
        <span className="grid size-11 place-items-center rounded-xl border-2 border-ink bg-ink text-paper">
          <Lock className="size-5" aria-hidden />
        </span>
        <h2 className="mt-3 font-display text-2xl font-bold">Reviewer passcode</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          The demo gate keeps the reviewer actions out of the citizen flow. This is not real
          security — live mode uses Supabase accounts and Postgres role checks.
        </p>

        <form className="mt-4" onSubmit={submit}>
          <Field label="Demo passcode" htmlFor="admin-passcode">
            <Input
              id="admin-passcode"
              type="password"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setError(null);
              }}
              placeholder="Enter reviewer passcode"
              autoComplete="current-password"
              data-testid="admin-passcode"
            />
          </Field>
          {error ? (
            <p className="mt-2 text-xs font-medium text-coral" role="alert">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            className="mt-4 w-full"
            disabled={!code.trim()}
            data-testid="admin-unlock"
            icon={<ShieldCheck className="size-4" aria-hidden />}
          >
            Unlock console
          </Button>
        </form>

        {ADMIN_PASSCODE === 'civic-demo' ? (
          <p className="mt-3 rounded-lg bg-paper-deep/60 px-3 py-2 text-center font-mono text-[11px] text-ink-soft">
            Demo passcode: <span className="font-semibold text-ink">civic-demo</span>
          </p>
        ) : null}
      </Card>
    </div>
  );
}

function LiveAuthGate({
  viewer,
  loading,
  onRefresh,
  onSignOut,
}: {
  viewer: ViewerProfile | null;
  loading: boolean;
  onRefresh: () => void;
  onSignOut: () => void;
}) {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  if (loading) {
    return (
      <div className="mx-auto max-w-md space-y-3">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    try {
      await repository.signInReviewer(email.trim());
      setSent(true);
      toast.success('Sign-in link sent', { description: 'Open it on this device to continue.' });
    } catch (authError) {
      toast.error(toUserMessage(authError));
    } finally {
      setSending(false);
    }
  };

  if (viewer && !viewer.isAnonymous) {
    return (
      <div className="mx-auto max-w-md">
        <Card className="p-6">
          <span className="grid size-11 place-items-center rounded-xl border-2 border-ink bg-amber-soft">
            <AlertTriangle className="size-5" aria-hidden />
          </span>
          <h2 className="mt-3 font-display text-2xl font-bold">Reviewer role required</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            You are signed in as <span className="font-semibold">{viewer.email ?? viewer.id}</span>,
            but this account has the citizen role. An admin must set{' '}
            <code className="rounded bg-paper-deep px-1 py-0.5 font-mono text-[11px]">
              profiles.role
            </code>{' '}
            to reviewer or admin.
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" onClick={onRefresh} icon={<RefreshCw className="size-4" aria-hidden />}>
              Check again
            </Button>
            <Button variant="ghost" onClick={onSignOut} icon={<LogOut className="size-4" aria-hidden />}>
              Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <Card className="p-6">
        <span className="grid size-11 place-items-center rounded-xl border-2 border-ink bg-ink text-paper">
          <Mail className="size-5" aria-hidden />
        </span>
        <h2 className="mt-3 font-display text-2xl font-bold">Reviewer sign-in</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          Enter the email of a Supabase account with the reviewer or admin role. We send a one-time
          sign-in link; no password is stored in the browser.
        </p>

        {sent ? (
          <div className="mt-4 rounded-xl border-2 border-teal/30 bg-teal-soft/50 p-4 text-sm leading-relaxed">
            <p className="font-semibold">Check your inbox.</p>
            <p className="mt-1 text-ink-soft">
              Open the magic link on this device. Then come back and refresh the role.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={onRefresh}
              icon={<RefreshCw className="size-4" aria-hidden />}
            >
              I have signed in
            </Button>
          </div>
        ) : (
          <form className="mt-4" onSubmit={(event) => void submit(event)}>
            <Field label="Reviewer email" htmlFor="reviewer-email">
              <Input
                id="reviewer-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="reviewer@city.gov.in"
                autoComplete="email"
              />
            </Field>
            <Button
              type="submit"
              className="mt-4 w-full"
              loading={sending}
              disabled={!email.includes('@')}
              icon={<Mail className="size-4" aria-hidden />}
            >
              Email me a sign-in link
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}

function StatusUpdatePanel({
  issue,
  onUpdated,
}: {
  issue: Issue;
  onUpdated: () => void;
}) {
  const [statusValue, setStatusValue] = useState<IssueStatus>(issue.status);
  const [note, setNote] = useState('');
  const [afterImage, setAfterImage] = useState<{ dataUrl: string } | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const needsAfterPhoto = statusValue === 'Resolved' && !issue.after_image_url && !afterImage;

  const onAfterSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPreparing(true);
    setError(null);
    try {
      const prepared = await prepareImage(file);
      setAfterImage({ dataUrl: prepared.dataUrl });
    } catch (prepareError) {
      setError(toUserMessage(prepareError));
    } finally {
      setPreparing(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (needsAfterPhoto) {
      setError('Attach an after photo before marking this report Resolved.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await repository.updateStatus(issue.id, {
        status: statusValue,
        note: note.trim() || undefined,
        after_image_data_url: afterImage?.dataUrl,
      });
      toast.success('Status updated', {
        description:
          statusValue === 'Resolved'
            ? 'The after photo is now public evidence.'
            : `The report is now ${statusValue}.`,
      });
      setNote('');
      setAfterImage(null);
      onUpdated();
    } catch (updateError) {
      const message = toUserMessage(updateError);
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-ink/10 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-soft">
              Selected report
            </p>
            <h2 className="mt-1 font-display text-xl font-bold leading-snug">
              {issue.summary ?? `${CATEGORY_META[issue.category].label} report`}
            </h2>
            <p className="mt-1 text-xs text-ink-soft">
              {issue.area_address ?? 'Pinned location'} · {formatRelativeTime(issue.created_at)} ·{' '}
              {issue.upvote_count} upvotes
            </p>
          </div>
          <Link
            to={`/issues/${issue.id}`}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-teal-deep underline-offset-4 hover:underline"
          >
            Public view
            <ExternalLink className="size-3" aria-hidden />
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StatusBadge status={issue.status} />
          <Badge tone="neutral">{CATEGORY_META[issue.category].label}</Badge>
          <SeverityMeter score={issue.severity_score} compact className="w-36" />
        </div>
      </div>

      <form className="space-y-4 p-4" onSubmit={(event) => void submit(event)}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="New status" htmlFor="admin-status">
            <Select
              id="admin-status"
              value={statusValue}
              data-testid="admin-status"
              onChange={(event) => setStatusValue(event.target.value as IssueStatus)}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end">
            <p className="w-full rounded-lg bg-paper-deep/50 px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
              {statusValue === 'Resolved'
                ? 'An after photo is mandatory and becomes public evidence.'
                : statusValue === 'In Progress'
                  ? 'Use this once a works ticket or department action exists.'
                  : 'Reopening keeps the earlier history intact.'}
            </p>
          </div>
        </div>

        <Field
          label="Public note"
          hint={`${note.length}/500 · optional`}
          htmlFor="admin-note"
        >
          <Textarea
            id="admin-note"
            value={note}
            maxLength={500}
            data-testid="admin-note"
            onChange={(event) => setNote(event.target.value)}
            placeholder="e.g., Works ticket WC-1042 raised with the ward engineer."
            className="min-h-20"
          />
        </Field>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">After-photo evidence</p>
            {statusValue === 'Resolved' ? (
              <Badge tone="open">Required</Badge>
            ) : (
              <span className="text-[11px] text-ink-soft">Optional</span>
            )}
          </div>

          {afterImage ? (
            <div className="mt-2 flex items-center gap-3 rounded-xl border border-ink/15 bg-white p-2">
              <img
                decoding="async"
                src={afterImage.dataUrl}
                alt="Selected after-fix evidence preview"
                className="size-16 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">New after photo ready</p>
                <p className="text-[11px] text-ink-soft">Compressed on-device before upload.</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAfterImage(null)}
                aria-label="Remove selected after photo"
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          ) : issue.after_image_url ? (
            <div className="mt-2 flex items-center gap-3 rounded-xl border border-teal/25 bg-teal-soft/40 p-2">
              <img
                decoding="async"
                src={issue.after_image_url}
                alt="Existing after-fix evidence for this report"
                className="size-16 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-xs font-semibold">
                  <CheckCircle2 className="size-3.5 text-teal-deep" aria-hidden />
                  Evidence already attached
                </p>
                <p className="text-[11px] text-ink-soft">
                  Attach a new photo only if you need to replace it.
                </p>
              </div>
            </div>
          ) : null}

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            data-testid="admin-after-input"
            onChange={(event) => void onAfterSelected(event)}
            aria-label="Attach an after-fix photo"
          />
          <Button
            type="button"
            variant="subtle"
            size="sm"
            className="mt-2"
            loading={preparing}
            onClick={() => fileRef.current?.click()}
            icon={afterImage || issue.after_image_url ? <Camera className="size-4" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />}
          >
            {afterImage || issue.after_image_url ? 'Replace after photo' : 'Attach after photo'}
          </Button>

          {needsAfterPhoto ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber/40 bg-amber-soft/60 px-3 py-2 text-[11px] leading-relaxed text-warn-ink">
              <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Resolution cannot be saved without an after photo. The submit button stays disabled
              until evidence is attached.
            </p>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-lg border border-coral/40 bg-coral-soft px-3 py-2 text-sm text-danger-ink" role="alert">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-ink/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-ink-soft">
            Reviewer changes are recorded in the public status history.
          </p>
          <Button
            type="submit"
            loading={submitting}
            disabled={needsAfterPhoto}
            data-testid="admin-submit"
            icon={<CheckCircle2 className="size-4" aria-hidden />}
          >
            Save status update
          </Button>
        </div>
      </form>
    </Card>
  );
}
