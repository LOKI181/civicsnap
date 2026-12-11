import type { IssueCategory } from './types';
import { CATEGORIES } from './types';

const DRAFT_KEY = 'civicsnap.report.draft.v1';

export interface ReportDraft {
  category: IssueCategory;
  severity: number;
  summary: string;
  complaint: string;
  lat: number;
  lng: number;
  address: string;
  step: number;
  savedAt: string;
}

function isDraft(value: unknown): value is ReportDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as Record<string, unknown>;
  return (
    typeof draft.category === 'string' &&
    CATEGORIES.includes(draft.category as IssueCategory) &&
    typeof draft.severity === 'number' &&
    typeof draft.lat === 'number' &&
    typeof draft.lng === 'number' &&
    typeof draft.step === 'number'
  );
}

export function loadReportDraft(): ReportDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveReportDraft(draft: Omit<ReportDraft, 'savedAt'>): void {
  try {
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() } satisfies ReportDraft),
    );
  } catch {
    // Draft persistence is best-effort; a full quota must not break reporting.
  }
}

export function clearReportDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}
