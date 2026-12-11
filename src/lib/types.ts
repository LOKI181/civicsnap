export const CATEGORIES = [
  'Pothole',
  'Garbage',
  'Streetlight',
  'Drainage',
  'Other',
] as const;

export type IssueCategory = (typeof CATEGORIES)[number];

export const STATUSES = ['Open', 'In Progress', 'Resolved'] as const;

export type IssueStatus = (typeof STATUSES)[number];

export const SORT_OPTIONS = ['newest', 'severity', 'upvotes'] as const;

export type IssueSort = (typeof SORT_OPTIONS)[number];

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Issue {
  id: string;
  user_id: string | null;
  category: IssueCategory;
  severity_score: number;
  summary: string | null;
  complaint_draft: string | null;
  before_image_url: string;
  after_image_url: string | null;
  latitude: number;
  longitude: number;
  area_address: string | null;
  status: IssueStatus;
  upvote_count: number;
  spam_count: number;
  created_at: string;
  updated_at: string;
}

export interface StatusEvent {
  id: string;
  issue_id: string;
  status: IssueStatus;
  note: string | null;
  created_at: string;
}

export interface CivicStats {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  upvotes: number;
}

export interface IssueFilters {
  status: IssueStatus | 'All';
  category: IssueCategory | 'All';
  search: string;
  sort: IssueSort;
}

export interface CreateIssueInput {
  category: IssueCategory;
  severity_score: number;
  summary: string;
  complaint_draft: string;
  before_image_url: string;
  latitude: number;
  longitude: number;
  area_address: string;
}

export type SubmitReportInput = Omit<CreateIssueInput, 'before_image_url'> & {
  image_data_url: string;
};

export interface UpdateStatusInput {
  status: IssueStatus;
  note?: string;
  after_image_data_url?: string;
}

export interface TriageResult {
  category: IssueCategory;
  severity_score: number;
  summary: string;
  complaint_draft: string;
  confidence: number;
  observed_hazards: string[];
}

export type TriageSource = 'ai' | 'offline';

export interface TriageEnvelope {
  result: TriageResult;
  source: TriageSource;
  note?: string;
  model?: string;
  latency_ms?: number;
}

export interface ViewerProfile {
  id: string;
  email: string | null;
  role: 'citizen' | 'reviewer' | 'admin';
  isAnonymous: boolean;
}

export interface Repository {
  readonly mode: 'demo' | 'supabase';
  getViewer(): Promise<ViewerProfile | null>;
  listIssues(): Promise<Issue[]>;
  getIssue(id: string): Promise<Issue | null>;
  getStatusEvents(issueId: string): Promise<StatusEvent[]>;
  getNearbyIssues(
    lat: number,
    lng: number,
    category: IssueCategory | null,
    radiusMeters?: number,
  ): Promise<Issue[]>;
  submitReport(input: SubmitReportInput): Promise<Issue>;
  listUpvotedIssueIds(): Promise<string[]>;
  hasUpvoted(issueId: string): Promise<boolean>;
  upvote(issueId: string): Promise<void>;
  reportSpam(issueId: string, reason: string): Promise<void>;
  hasReportedSpam(issueId: string): Promise<boolean>;
  getStats(): Promise<CivicStats>;
  getRemainingReports(): Promise<number>;
  updateStatus(issueId: string, input: UpdateStatusInput): Promise<Issue>;
  signInReviewer(email: string): Promise<void>;
  signOut(): Promise<void>;
  resetDemo(): Promise<void>;
}

export const DEFAULT_VIEW: LatLng = { lat: 11.0168, lng: 76.9558 };
export const NEARBY_RADIUS_METERS = 50;
export const DAILY_REPORT_LIMIT = 10;
export const MAX_SEVERITY = 10;
