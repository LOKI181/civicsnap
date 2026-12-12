import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  MapPin,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, Skeleton, buttonStyles } from '@/components/ui';
import { IssueCard } from '@/components/issues/IssueCard';
import { SeverityMeter } from '@/components/issues/SeverityMeter';
import { useIssues } from '@/hooks/useRepositoryData';
import { useUpvotes } from '@/hooks/useUpvotes';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { repository } from '@/lib/repository';
import type { CivicStats } from '@/lib/types';

const HOW_IT_WORKS = [
  {
    icon: Camera,
    title: 'Snap the evidence',
    body: 'One photo from the street. The browser compresses it on-device and reads GPS in the same breath.',
  },
  {
    icon: Sparkles,
    title: 'AI drafts the ticket',
    body: 'A multimodal model proposes category, severity from 1–10 and a formal complaint. You can override anything.',
  },
  {
    icon: MapPin,
    title: 'Dedupe inside 50 m',
    body: 'Same category nearby? CivicSnap surfaces the existing ticket and turns your report into an upvote.',
  },
  {
    icon: ImageIcon,
    title: 'Track the fix',
    body: 'Reviewers add status notes and after-photo evidence. The public sees proof, not just a closed button.',
  },
] as const;

const GUARANTEES = [
  {
    icon: MapPin,
    title: 'GPS is never the only option',
    body: 'If the browser denies location, drag the pin. The map is always the fallback, not an afterthought.',
  },
  {
    icon: Users,
    title: 'One citizen, one vote',
    body: 'Upvotes are unique per account. Duplicate tickets lose signal instead of inflating workloads.',
  },
  {
    icon: ShieldCheck,
    title: 'A human stays in the loop',
    body: 'AI severity and category are drafts. Citizens and reviewers can override before anything is filed.',
  },
  {
    icon: CheckCircle2,
    title: 'Resolution needs evidence',
    body: 'An issue cannot be marked Resolved without an after photo. No evidence, no closure.',
  },
] as const;

export function HomePage() {
  useDocumentTitle('CivicSnap — Spot it. Snap it. Fix it.');
  const { issues, loading, error, refresh } = useIssues();
  const { upvotedIds } = useUpvotes();
  const [stats, setStats] = useState<CivicStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    repository
      .getStats()
      .then((value) => {
        if (!cancelled) setStats(value);
      })
      .catch(() => {
        if (!cancelled) setStats(null);
      });
    return () => {
      cancelled = true;
    };
  }, [issues]);

  const latest = issues?.slice(0, 3) ?? [];

  return (
    <>
      <section className="relative overflow-hidden border-b-2 border-ink/10">
        <div className="paper-grid absolute inset-0 opacity-60" aria-hidden />
        <div
          className="absolute -right-24 top-10 size-72 rounded-full bg-teal-soft blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -left-20 bottom-0 size-64 rounded-full bg-amber-soft blur-3xl"
          aria-hidden
        />

        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border-2 border-ink/15 bg-white/80 px-3 py-1.5">
              <span className="relative grid size-2 place-items-center">
                <span className="absolute size-2 animate-ping rounded-full bg-teal/60" aria-hidden />
                <span className="size-2 rounded-full bg-teal" aria-hidden />
              </span>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-soft">
                Civic signal · built for Employers Meet 2026
              </span>
            </div>

            <h1 className="mt-5 max-w-xl font-display text-4xl font-bold leading-[1.02] tracking-tight sm:text-6xl">
              Spot it.
              <br />
              Snap it.
              <br />
              <span className="relative inline-block">
                Fix it.
                <span
                  className="absolute -bottom-1 left-0 h-3 w-full -rotate-1 rounded-sm bg-amber/70"
                  aria-hidden
                />
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg">
              CivicSnap turns everyday smartphones into civic infrastructure sensors. A 10-second
              photo becomes an AI-triaged, deduplicated, publicly trackable report — with
              before/after proof when it is fixed.
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
              <Link to="/report" className={buttonStyles('primary', 'lg')}>
                <Camera className="size-5" aria-hidden />
                Report an issue
              </Link>
              <Link to="/feed" className={buttonStyles('secondary', 'lg')}>
                See the public feed
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            </div>

            <dl className="mt-9 grid max-w-lg grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
              {[
                { label: 'Signals', value: stats?.total },
                { label: 'Open', value: stats?.open },
                { label: 'Resolved', value: stats?.resolved },
                { label: 'Upvotes', value: stats?.upvotes },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-soft">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 font-display text-2xl font-bold tabular-nums">
                    {item.value ?? '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-md animate-fade-up [animation-delay:120ms]">
            <div
              className="absolute -left-3 -top-3 rotate-[-6deg] rounded-lg border-2 border-ink bg-amber px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] shadow-stamp-sm"
              aria-hidden
            >
              50 m dedupe
            </div>
            <div
              className="absolute -bottom-4 -right-2 z-10 rotate-[4deg] rounded-lg border-2 border-ink bg-paper px-3 py-1.5 text-xs font-semibold shadow-stamp-sm"
              aria-hidden
            >
              Before / After evidence
            </div>

            <Card className="overflow-hidden border-ink shadow-stamp-lg">
              <div className="relative">
                <img
                  decoding="async"
                  src="/demo/pothole-before.svg"
                  alt="Illustration of a pothole report used as a product preview"
                  className="aspect-[4/3] w-full object-cover"
                />
                <span className="absolute left-3 top-3">
                  <Badge tone="open">Open · Pothole</Badge>
                </span>
                <span className="absolute right-3 top-3 rounded-full border border-ink bg-white/95 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em]">
                  AI triage
                </span>
              </div>
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-soft">
                      R.S. Puram · 2 min ago
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold leading-snug">
                      Deep pothole at the junction
                    </h2>
                  </div>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-coral-soft">
                    <ThumbsUp className="size-4" aria-hidden />
                  </span>
                </div>
                <SeverityMeter score={8} />
                <div className="rounded-lg border border-teal/25 bg-teal-soft/50 px-3 py-2">
                  <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-teal-deep">
                    <Sparkles className="size-3" aria-hidden />
                    Complaint draft generated
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                    “I am reporting a deep pothole at the R.S. Puram junction. It fills with water
                    and forces two-wheelers into oncoming traffic…”
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-ink/10 pt-3 text-[11px] text-ink-soft">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3" aria-hidden />
                    11.01680, 76.95580
                  </span>
                  <span>14 upvotes</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section className="border-b border-ink/10 bg-white/50">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-teal-deep">
                The loop
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                From frustration to a tracked ticket
              </h2>
            </div>
            <p className="max-w-sm text-sm text-ink-soft">
              Four steps, no forms that need a desktop, and a public record at every stage.
            </p>
          </div>

          <ol className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((step, index) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.title}
                  className="relative rounded-2xl border-2 border-ink/15 bg-white p-4"
                >
                  <span className="absolute right-3 top-3 font-mono text-[10px] font-semibold text-ink/70">
                    0{index + 1}
                  </span>
                  <span className="grid size-10 place-items-center rounded-xl border-2 border-ink/15 bg-paper">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-3 font-display text-base font-bold">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-teal-deep">
              Public feed
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Recent civic signals
            </h2>
          </div>
          <Link
            to="/feed"
            className="inline-flex items-center gap-1 text-sm font-semibold text-teal-deep underline-offset-4 hover:underline"
          >
            View all reports
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? [0, 1, 2].map((index) => (
                <Card key={index} className="overflow-hidden">
                  <Skeleton className="aspect-[16/10] rounded-none" />
                  <div className="space-y-2 p-4">
                    <Skeleton className="h-3 w-1/3" />
                    <Skeleton className="h-5 w-4/5" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </Card>
              ))
            : null}

          {!loading && error ? (
            <Card className="p-5 sm:col-span-2 lg:col-span-3">
              <p className="text-sm text-ink-soft">
                Could not load the feed: {error}
              </p>
              <Button variant="secondary" size="sm" className="mt-3" onClick={refresh}>
                Try again
              </Button>
            </Card>
          ) : null}

          {!loading && !error
            ? latest.map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  upvoted={upvotedIds.has(issue.id)}
                  onVoted={refresh}
                />
              ))
            : null}

          {!loading && !error && latest.length === 0 ? (
            <Card className="p-6 sm:col-span-2 lg:col-span-3">
              <p className="font-display text-lg font-semibold">No signals yet.</p>
              <p className="mt-1 text-sm text-ink-soft">
                Be the first citizen to put a local problem on the record.
              </p>
              <Link to="/report" className={buttonStyles('primary', 'sm', 'mt-4')}>
                Report an issue
              </Link>
            </Card>
          ) : null}
        </div>
      </section>

      <section className="border-y border-ink/10 bg-ink py-10 text-paper sm:py-12">
        <div className="mx-auto max-w-6xl px-4">
          <div className="max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber">
              Ground rules
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Built for the messy parts of civic tech
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-paper/60">
              The hard problems are not the camera or the map. They are trust, duplicates, weak
              signals and closures without proof. These are the guardrails.
            </p>
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {GUARANTEES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-paper/15 bg-paper/5 p-4"
                >
                  <Icon className="size-5 text-amber" aria-hidden />
                  <h3 className="mt-3 font-display text-base font-bold">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-paper/60">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
        <div className="paper-grid relative overflow-hidden rounded-3xl border-2 border-ink bg-amber-soft p-6 shadow-stamp sm:p-10">
          <div className="relative max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-warn-ink">
              Ready?
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Your street is one photo from being on the record.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              No app store. No login wall for citizens. Works in a mobile browser, stores a draft
              if the network drops, and respects your daily report limit.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Link to="/report" className={buttonStyles('primary', 'lg')}>
                <Camera className="size-5" aria-hidden />
                Start a report
              </Link>
              <Link to="/admin" className={buttonStyles('secondary', 'lg')}>
                Try the reviewer console
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
