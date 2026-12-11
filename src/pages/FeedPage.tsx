import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Filter, List, Map as MapIcon, Plus, RotateCcw, Search, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, Select, Skeleton, buttonStyles } from '@/components/ui';
import { PageHeader } from '@/components/layout';
import { IssueCard } from '@/components/issues/IssueCard';
import { CATEGORY_ICONS } from '@/components/issues/meta';
import { LocationMap, type MapMarker } from '@/components/map/LocationMap';
import { CATEGORY_META, SORT_LABELS } from '@/lib/constants';
import { CATEGORIES, SORT_OPTIONS, STATUSES, type Issue, type IssueFilters } from '@/lib/types';
import { useIssues } from '@/hooks/useRepositoryData';
import { useUpvotes } from '@/hooks/useUpvotes';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const DEFAULT_FILTERS: IssueFilters = {
  status: 'All',
  category: 'All',
  search: '',
  sort: 'newest',
};

function filterIssues(issues: Issue[], filters: IssueFilters): Issue[] {
  const search = filters.search.trim().toLowerCase();

  const filtered = issues.filter((issue) => {
    if (filters.status !== 'All' && issue.status !== filters.status) return false;
    if (filters.category !== 'All' && issue.category !== filters.category) return false;
    if (!search) return true;
    return [issue.summary ?? '', issue.area_address ?? '', issue.category, issue.complaint_draft ?? '']
      .join(' ')
      .toLowerCase()
      .includes(search);
  });

  return [...filtered].sort((a, b) => {
    if (filters.sort === 'severity') return b.severity_score - a.severity_score;
    if (filters.sort === 'upvotes') return b.upvote_count - a.upvote_count;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export function FeedPage() {
  useDocumentTitle('Public feed · CivicSnap');
  const { issues, loading, error, refresh } = useIssues();
  const { upvotedIds } = useUpvotes();
  const [filters, setFilters] = useState<IssueFilters>(DEFAULT_FILTERS);
  const [view, setView] = useState<'list' | 'map'>('list');
  const navigate = useNavigate();

  const filtered = useMemo(
    () => (issues ? filterIssues(issues, filters) : []),
    [issues, filters],
  );

  const markers: MapMarker[] = useMemo(
    () =>
      filtered.map((issue) => ({
        id: issue.id,
        lat: issue.latitude,
        lng: issue.longitude,
        category: issue.category,
        status: issue.status,
        label: `${CATEGORY_META[issue.category].label}: ${issue.summary ?? 'Civic issue'}`,
      })),
    [filtered],
  );

  const hasFilters =
    filters.status !== 'All' ||
    filters.category !== 'All' ||
    filters.search.trim().length > 0 ||
    filters.sort !== 'newest';

  const openCount = filtered.filter((issue) => issue.status === 'Open').length;
  const resolvedCount = filtered.filter((issue) => issue.status === 'Resolved').length;
  const initialLoading = loading && issues === null;

  return (
    <>
      <PageHeader
        eyebrow="Public tracker"
        title="Every report, every status change"
        description="Search the civic record, sort by severity or support, and open any report to see its complaint draft, location and before/after evidence."
        actions={
          <Link to="/report" className={buttonStyles('primary', 'md')}>
            <Plus className="size-4" aria-hidden />
            Report an issue
          </Link>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
          <Badge tone="ink">{filtered.length} visible</Badge>
          <Badge tone="open">{openCount} open</Badge>
          <Badge tone="resolved">{resolvedCount} resolved</Badge>
          {loading && issues !== null ? (
            <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
              Refreshing…
            </span>
          ) : null}
        </div>
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <Card className="p-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft"
                  aria-hidden
                />
                <label htmlFor="feed-search" className="sr-only">
                  Search reports
                </label>
                <Input
                  id="feed-search"
                  value={filters.search}
                  onChange={(event) =>
                    setFilters((previous) => ({ ...previous, search: event.target.value }))
                  }
                  placeholder="Search potholes, streets, complaints…"
                  className="pl-9 pr-9"
                />
                {filters.search ? (
                  <button
                    type="button"
                    onClick={() => setFilters((previous) => ({ ...previous, search: '' }))}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-soft hover:bg-ink/5"
                    aria-label="Clear search"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex">
                <div className="relative">
                  <label htmlFor="feed-status" className="sr-only">
                    Filter by status
                  </label>
                  <Select
                    id="feed-status"
                    value={filters.status}
                    onChange={(event) =>
                      setFilters((previous) => ({
                        ...previous,
                        status: event.target.value as IssueFilters['status'],
                      }))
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
                <div>
                  <label htmlFor="feed-sort" className="sr-only">
                    Sort reports
                  </label>
                  <Select
                    id="feed-sort"
                    value={filters.sort}
                    onChange={(event) =>
                      setFilters((previous) => ({
                        ...previous,
                        sort: event.target.value as IssueFilters['sort'],
                      }))
                    }
                  >
                    {SORT_OPTIONS.map((sort) => (
                      <option key={sort} value={sort}>
                        {SORT_LABELS[sort]}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft">
                <Filter className="size-3" aria-hidden />
                Category
              </span>
              <button
                type="button"
                aria-pressed={filters.category === 'All'}
                onClick={() => setFilters((previous) => ({ ...previous, category: 'All' }))}
                className={
                  filters.category === 'All'
                    ? 'rounded-full border-2 border-ink bg-ink px-2.5 py-1 text-[11px] font-semibold text-paper'
                    : 'rounded-full border-2 border-ink/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft hover:border-ink/35'
                }
              >
                All
              </button>
              {CATEGORIES.map((category) => {
                const Icon = CATEGORY_ICONS[category];
                const active = filters.category === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilters((previous) => ({ ...previous, category }))}
                    className={
                      active
                        ? 'inline-flex items-center gap-1 rounded-full border-2 border-ink bg-ink px-2.5 py-1 text-[11px] font-semibold text-paper'
                        : 'inline-flex items-center gap-1 rounded-full border-2 border-ink/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft hover:border-ink/35'
                    }
                  >
                    <Icon className="size-3" aria-hidden />
                    {CATEGORY_META[category].label}
                  </button>
                );
              })}

              <div className="ml-auto flex items-center gap-1 rounded-lg border-2 border-ink/10 bg-paper-deep/60 p-1">
                <button
                  type="button"
                  aria-pressed={view === 'list'}
                  onClick={() => setView('list')}
                  className={
                    view === 'list'
                      ? 'inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold shadow-sm'
                      : 'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-ink-soft'
                  }
                >
                  <List className="size-3.5" aria-hidden />
                  List
                </button>
                <button
                  type="button"
                  aria-pressed={view === 'map'}
                  onClick={() => setView('map')}
                  className={
                    view === 'map'
                      ? 'inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold shadow-sm'
                      : 'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-ink-soft'
                  }
                >
                  <MapIcon className="size-3.5" aria-hidden />
                  Map
                </button>
              </div>

              {hasFilters ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  icon={<RotateCcw className="size-3.5" aria-hidden />}
                >
                  Reset
                </Button>
              ) : null}
            </div>
          </div>
        </Card>

        <div className="mt-5">
          {initialLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <Card key={index} className="overflow-hidden">
                  <Skeleton className="aspect-[16/10] rounded-none" />
                  <div className="space-y-2 p-4">
                    <Skeleton className="h-3 w-1/3" />
                    <Skeleton className="h-5 w-4/5" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                </Card>
              ))}
            </div>
          ) : null}

          {!initialLoading && error ? (
            <EmptyState
              title="The feed could not load"
              description={error}
              action={
                <Button variant="secondary" onClick={refresh}>
                  Try again
                </Button>
              }
            />
          ) : null}

          {!initialLoading && !error && filtered.length === 0 ? (
            <EmptyState
              title={hasFilters ? 'No reports match those filters' : 'No civic signals yet'}
              description={
                hasFilters
                  ? 'Try clearing the search or category filter. The record may still have the issue under a different category.'
                  : 'Be the first to document a local problem. One photo is enough to start the public record.'
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={() => setFilters(DEFAULT_FILTERS)}>
                    Clear filters
                  </Button>
                ) : (
                  <Link to="/report" className={buttonStyles('primary', 'md')}>
                    Report an issue
                  </Link>
                )
              }
            />
          ) : null}

          {!initialLoading && !error && filtered.length > 0 && view === 'list' ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  upvoted={upvotedIds.has(issue.id)}
                  onVoted={refresh}
                />
              ))}
            </div>
          ) : null}

          {!initialLoading && !error && filtered.length > 0 && view === 'map' ? (
            <Card className="overflow-hidden">
              <LocationMap
                center={{ lat: 11.0168, lng: 76.9558 }}
                zoom={13}
                markers={markers}
                onMarkerClick={(id) => navigate(`/issues/${id}`)}
                className="h-[520px] rounded-none border-0"
                ariaLabel="Map of filtered civic reports. Select a pin to open the report."
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 p-3">
                <p className="text-xs text-ink-soft">
                  {filtered.length} report{filtered.length === 1 ? '' : 's'} on the map. Select a
                  pin for the full report.
                </p>
                <Button variant="subtle" size="sm" onClick={() => setView('list')}>
                  Back to list
                </Button>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
