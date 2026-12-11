import { DEMO_STORAGE_KEY, VIEWER_STORAGE_KEY } from '../constants';
import { repositoryError } from '../errors';
import { findNearbyIssues } from '../geo';
import { createId } from '../id';
import { DAILY_REPORT_LIMIT } from '../types';
import type {
  CivicStats,
  Issue,
  IssueCategory,
  IssueStatus,
  Repository,
  StatusEvent,
  SubmitReportInput,
  UpdateStatusInput,
  ViewerProfile,
} from '../types';
import { submitReportSchema } from '../validation';

interface DemoState {
  version: 2;
  issues: Issue[];
  events: StatusEvent[];
  upvotedIssueIds: string[];
  spammedIssueIds: string[];
  reportTimestamps: string[];
}

const DEMO_VIEWER_ID = 'demo-citizen';
const DAY_MS = 86_400_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isoDaysAgo(days: number, hours = 0): string {
  return new Date(Date.now() - days * DAY_MS - hours * 3_600_000).toISOString();
}

function buildEvent(
  issueId: string,
  status: IssueStatus,
  createdAt: string,
  note: string,
): StatusEvent {
  return {
    id: `event-${issueId}-${status.toLowerCase().replace(/\s+/g, '-')}`,
    issue_id: issueId,
    status,
    note,
    created_at: createdAt,
  };
}

function seedState(): DemoState {
  const issues: Issue[] = [
    {
      id: 'demo-pothole-rs-puram',
      user_id: null,
      category: 'Pothole',
      severity_score: 8,
      summary: 'Deep pothole at the R.S. Puram junction, right where two-wheelers turn.',
      complaint_draft:
        'To the Municipal Commissioner,\n\nI am reporting a deep pothole at the R.S. Puram junction. It fills with water and forces two-wheelers into oncoming traffic. I request an inspection and repair at the earliest.\n\nReported via CivicSnap with photo and GPS coordinates.',
      before_image_url: '/demo/pothole-before.svg',
      after_image_url: null,
      latitude: 11.0168,
      longitude: 76.9558,
      area_address: 'R.S. Puram, Coimbatore',
      status: 'Open',
      upvote_count: 14,
      spam_count: 0,
      created_at: isoDaysAgo(1, 2),
      updated_at: isoDaysAgo(1, 2),
    },
    {
      id: 'demo-garbage-gandhipuram',
      user_id: null,
      category: 'Garbage',
      severity_score: 6,
      summary: 'Overflowing bin behind the Gandhipuram bus stand; waste is spilling onto the footpath.',
      complaint_draft:
        'To the Municipal Commissioner,\n\nI am reporting an overflowing garbage bin behind the Gandhipuram bus stand. Waste has spread onto the footpath and is attracting stray animals. Please arrange a pickup and a replacement bin.\n\nReported via CivicSnap with photo and GPS coordinates.',
      before_image_url: '/demo/garbage-before.svg',
      after_image_url: null,
      latitude: 11.0186,
      longitude: 76.9682,
      area_address: 'Gandhipuram, Coimbatore',
      status: 'Open',
      upvote_count: 9,
      spam_count: 0,
      created_at: isoDaysAgo(2, 5),
      updated_at: isoDaysAgo(2, 5),
    },
    {
      id: 'demo-streetlight-peelamedu',
      user_id: null,
      category: 'Streetlight',
      severity_score: 7,
      summary: 'Streetlight out on Peelamedu main road, leaving a 200m stretch dark after 7pm.',
      complaint_draft:
        'To the Municipal Commissioner,\n\nI am reporting a non-functional streetlight on Peelamedu main road. The stretch is dark after sunset and unsafe for pedestrians and cyclists. Please inspect the pole and restore the light.\n\nReported via CivicSnap with photo and GPS coordinates.',
      before_image_url: '/demo/streetlight-before.svg',
      after_image_url: '/demo/streetlight-after.svg',
      latitude: 11.0291,
      longitude: 77.0042,
      area_address: 'Peelamedu, Coimbatore',
      status: 'Resolved',
      upvote_count: 11,
      spam_count: 0,
      created_at: isoDaysAgo(6),
      updated_at: isoDaysAgo(2),
    },
    {
      id: 'demo-drainage-saibaba',
      user_id: null,
      category: 'Drainage',
      severity_score: 9,
      summary: 'Blocked storm drain flooding the lane near Saibaba Colony; water is standing for days.',
      complaint_draft:
        'To the Municipal Commissioner,\n\nI am reporting a blocked storm drain near Saibaba Colony. Water has been standing for several days and is entering the compound walls. Please clear the drain and inspect the upstream blockage.\n\nReported via CivicSnap with photo and GPS coordinates.',
      before_image_url: '/demo/drainage-before.svg',
      after_image_url: null,
      latitude: 11.0247,
      longitude: 76.9495,
      area_address: 'Saibaba Colony, Coimbatore',
      status: 'Open',
      upvote_count: 21,
      spam_count: 0,
      created_at: isoDaysAgo(0, 14),
      updated_at: isoDaysAgo(0, 14),
    },
    {
      id: 'demo-pothole-racecourse',
      user_id: null,
      category: 'Pothole',
      severity_score: 4,
      summary: 'Small pothole near Race Course; repaired after a citizen report.',
      complaint_draft:
        'To the Municipal Commissioner,\n\nI am reporting a small pothole near Race Course. It is widening after the rains and needs a patch before it grows.\n\nReported via CivicSnap.',
      before_image_url: '/demo/pothole-before.svg',
      after_image_url: '/demo/pothole-after.svg',
      latitude: 11.0012,
      longitude: 76.9698,
      area_address: 'Race Course, Coimbatore',
      status: 'Resolved',
      upvote_count: 5,
      spam_count: 0,
      created_at: isoDaysAgo(9),
      updated_at: isoDaysAgo(7),
    },
    {
      id: 'demo-bench-voc-park',
      user_id: null,
      category: 'Other',
      severity_score: 3,
      summary: 'Broken public bench at VOC Park; splintered planks are a safety risk for children.',
      complaint_draft:
        'To the Municipal Commissioner,\n\nI am reporting a broken public bench at VOC Park. The planks are splintered and one leg is loose. Please repair or replace it.\n\nReported via CivicSnap.',
      before_image_url: '/demo/other-before.svg',
      after_image_url: null,
      latitude: 11.0085,
      longitude: 76.9692,
      area_address: 'VOC Park, Coimbatore',
      status: 'In Progress',
      upvote_count: 2,
      spam_count: 0,
      created_at: isoDaysAgo(3),
      updated_at: isoDaysAgo(1),
    },
  ];

  const events: StatusEvent[] = [
    buildEvent(
      'demo-pothole-rs-puram',
      'Open',
      isoDaysAgo(1, 2),
      'Citizen report submitted from the junction.',
    ),
    buildEvent(
      'demo-garbage-gandhipuram',
      'Open',
      isoDaysAgo(2, 5),
      'Citizen report submitted behind the bus stand.',
    ),
    buildEvent(
      'demo-streetlight-peelamedu',
      'Open',
      isoDaysAgo(6),
      'Citizen report submitted after the lamp stopped working.',
    ),
    buildEvent(
      'demo-streetlight-peelamedu',
      'In Progress',
      isoDaysAgo(4),
      'Reviewer acknowledged the report and raised a works ticket.',
    ),
    buildEvent(
      'demo-streetlight-peelamedu',
      'Resolved',
      isoDaysAgo(2),
      'Lamp replaced. After-photo evidence uploaded by reviewer.',
    ),
    buildEvent(
      'demo-drainage-saibaba',
      'Open',
      isoDaysAgo(0, 14),
      'Citizen report submitted with standing-water photo.',
    ),
    buildEvent(
      'demo-pothole-racecourse',
      'Open',
      isoDaysAgo(9),
      'Citizen report submitted.',
    ),
    buildEvent(
      'demo-pothole-racecourse',
      'Resolved',
      isoDaysAgo(7),
      'Patch completed and verified with an after photo.',
    ),
    buildEvent(
      'demo-bench-voc-park',
      'Open',
      isoDaysAgo(3),
      'Citizen report submitted.',
    ),
    buildEvent(
      'demo-bench-voc-park',
      'In Progress',
      isoDaysAgo(1),
      'Parks department notified for a replacement plank.',
    ),
  ];

  return {
    version: 2,
    issues,
    events,
    upvotedIssueIds: [],
    spammedIssueIds: [],
    reportTimestamps: [],
  };
}

function safeParseState(raw: string | null): DemoState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    if (
      parsed.version === 2 &&
      Array.isArray(parsed.issues) &&
      Array.isArray(parsed.events) &&
      Array.isArray(parsed.upvotedIssueIds) &&
      Array.isArray(parsed.spammedIssueIds) &&
      Array.isArray(parsed.reportTimestamps)
    ) {
      return parsed as DemoState;
    }
  } catch {
    // fall through to seed
  }
  return null;
}

function persist(state: DemoState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    throw repositoryError('STORAGE_FULL');
  }
}

function readState(): DemoState {
  const state = safeParseState(localStorage.getItem(DEMO_STORAGE_KEY));
  if (state) return state;

  const seeded = seedState();
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // A read should still succeed even if storage is unavailable.
  }
  return seeded;
}

function viewerId(): string {
  try {
    const existing = localStorage.getItem(VIEWER_STORAGE_KEY);
    if (existing) return existing;
    const created = createId();
    localStorage.setItem(VIEWER_STORAGE_KEY, created);
    return created;
  } catch {
    return DEMO_VIEWER_ID;
  }
}

function countRecentReports(timestamps: string[], now = Date.now()): number {
  return timestamps.filter((timestamp) => new Date(timestamp).getTime() > now - DAY_MS)
    .length;
}

function computeStats(issues: Issue[]): CivicStats {
  return issues.reduce<CivicStats>(
    (stats, issue) => {
      stats.total += 1;
      stats.upvotes += issue.upvote_count;
      if (issue.status === 'Open') stats.open += 1;
      if (issue.status === 'In Progress') stats.inProgress += 1;
      if (issue.status === 'Resolved') stats.resolved += 1;
      return stats;
    },
    { total: 0, open: 0, inProgress: 0, resolved: 0, upvotes: 0 },
  );
}

function defaultNote(status: IssueStatus): string {
  if (status === 'In Progress') return 'Reviewer acknowledged the report.';
  if (status === 'Resolved') return 'Resolution recorded with after-photo evidence.';
  return 'Report reopened for review.';
}

export interface DemoRepositoryOptions {
  latencyMs?: number;
}

/** Browser-only repository used when Supabase is not configured. */
export function createDemoRepository(options: DemoRepositoryOptions = {}): Repository {
  const latencyMs = options.latencyMs ?? 90;

  async function run<T>(operation: () => T | Promise<T>): Promise<T> {
    if (latencyMs > 0) await sleep(latencyMs);
    return operation();
  }

  return {
    mode: 'demo',

    getViewer(): Promise<ViewerProfile> {
      return run(() => ({
        id: viewerId(),
        email: null,
        role: 'citizen',
        isAnonymous: true,
      }));
    },

    listIssues(): Promise<Issue[]> {
      return run(() =>
        [...readState().issues].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ),
      );
    },

    getIssue(id: string): Promise<Issue | null> {
      return run(() => readState().issues.find((issue) => issue.id === id) ?? null);
    },

    getStatusEvents(issueId: string): Promise<StatusEvent[]> {
      return run(() =>
        readState()
          .events.filter((event) => event.issue_id === issueId)
          .sort(
            (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
          ),
      );
    },

    getNearbyIssues(
      lat: number,
      lng: number,
      category: IssueCategory | null,
      radiusMeters = 50,
    ): Promise<Issue[]> {
      return run(() =>
        findNearbyIssues(readState().issues, { lat, lng }, category, radiusMeters).map(
          ({ issue }) => issue,
        ),
      );
    },

    submitReport(input: SubmitReportInput): Promise<Issue> {
      return run(() => {
        const parsed = submitReportSchema.safeParse(input);
        if (!parsed.success) throw repositoryError('VALIDATION');

        const state = readState();
        if (countRecentReports(state.reportTimestamps) >= DAILY_REPORT_LIMIT) {
          throw repositoryError('DAILY_LIMIT');
        }

        const now = new Date().toISOString();
        const category = parsed.data.category;
        const area = parsed.data.area_address;
        const issue: Issue = {
          id: createId(),
          user_id: viewerId(),
          category,
          severity_score: parsed.data.severity_score,
          summary:
            parsed.data.summary ||
            `${category} reported${area ? ` at ${area}` : ' from a pinned location'}.`,
          complaint_draft:
            parsed.data.complaint_draft ||
            `${category} issue reported${area ? ` at ${area}` : ''}. Please inspect the pinned location.`,
          before_image_url: parsed.data.image_data_url,
          after_image_url: null,
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          area_address: area || null,
          status: 'Open',
          upvote_count: 0,
          spam_count: 0,
          created_at: now,
          updated_at: now,
        };

        state.issues.unshift(issue);
        state.events.push({
          id: createId(),
          issue_id: issue.id,
          status: 'Open',
          note: 'Citizen report submitted.',
          created_at: now,
        });
        state.reportTimestamps.push(now);
        persist(state);
        return issue;
      });
    },

    listUpvotedIssueIds(): Promise<string[]> {
      return run(() => [...readState().upvotedIssueIds]);
    },

    hasUpvoted(issueId: string): Promise<boolean> {
      return run(() => readState().upvotedIssueIds.includes(issueId));
    },

    upvote(issueId: string): Promise<void> {
      return run(() => {
        const state = readState();
        if (state.upvotedIssueIds.includes(issueId)) {
          throw repositoryError('DUPLICATE_VOTE');
        }
        const issue = state.issues.find((candidate) => candidate.id === issueId);
        if (!issue) throw repositoryError('NOT_FOUND');

        issue.upvote_count += 1;
        state.upvotedIssueIds.push(issueId);
        persist(state);
      });
    },

    reportSpam(issueId: string, _reason: string): Promise<void> {
      return run(() => {
        const state = readState();
        if (state.spammedIssueIds.includes(issueId)) {
          throw repositoryError('DUPLICATE_VOTE', 'You have already reported this issue.');
        }
        const issue = state.issues.find((candidate) => candidate.id === issueId);
        if (!issue) throw repositoryError('NOT_FOUND');

        issue.spam_count += 1;
        state.spammedIssueIds.push(issueId);
        persist(state);
      });
    },

    hasReportedSpam(issueId: string): Promise<boolean> {
      return run(() => readState().spammedIssueIds.includes(issueId));
    },

    getStats(): Promise<CivicStats> {
      return run(() => computeStats(readState().issues));
    },

    getRemainingReports(): Promise<number> {
      return run(() =>
        Math.max(0, DAILY_REPORT_LIMIT - countRecentReports(readState().reportTimestamps)),
      );
    },

    updateStatus(issueId: string, input: UpdateStatusInput): Promise<Issue> {
      return run(() => {
        const state = readState();
        const issue = state.issues.find((candidate) => candidate.id === issueId);
        if (!issue) throw repositoryError('NOT_FOUND');

        const nextAfterImage = input.after_image_data_url ?? issue.after_image_url;
        if (input.status === 'Resolved' && !nextAfterImage) {
          throw repositoryError(
            'VALIDATION',
            'Add an after photo before marking an issue resolved.',
          );
        }

        const now = new Date().toISOString();
        issue.status = input.status;
        issue.after_image_url = nextAfterImage;
        issue.updated_at = now;
        state.events.push({
          id: createId(),
          issue_id: issue.id,
          status: input.status,
          note: input.note?.trim() || defaultNote(input.status),
          created_at: now,
        });
        persist(state);
        return issue;
      });
    },

    signInReviewer(): Promise<void> {
      return Promise.reject(
        repositoryError(
          'NOT_SUPPORTED',
          'Demo mode uses a local passcode gate. Connect Supabase for role-based reviewer access.',
        ),
      );
    },

    signOut(): Promise<void> {
      return Promise.resolve();
    },

    resetDemo(): Promise<void> {
      return run(() => {
        try {
          localStorage.removeItem(DEMO_STORAGE_KEY);
        } catch {
          throw repositoryError('STORAGE_FULL');
        }
        persist(seedState());
      });
    },
  };
}
