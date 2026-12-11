import type { IssueCategory, TriageEnvelope, TriageResult } from './types';
import { clampSeverity, triageResultSchema } from './validation';

interface TriageRequestOptions {
  categoryHint?: IssueCategory;
  locale?: 'en' | 'ta';
  signal?: AbortSignal;
}

interface TriageApiResponse {
  result?: unknown;
  model?: string;
  latency_ms?: number;
  error?: string;
  message?: string;
}

const OFFLINE_COPY: Record<IssueCategory, { summary: string; hazard: string }> = {
  Pothole: {
    summary:
      'Pothole reported on a public road. Size and traffic risk need manual confirmation.',
    hazard: 'Potential two-wheeler skid and traffic slowdown',
  },
  Garbage: {
    summary:
      'Garbage accumulation reported in a public area. Sanitation pickup is required.',
    hazard: 'Public health and odour risk',
  },
  Streetlight: {
    summary:
      'Streetlight fault reported. The stretch may be dark after sunset.',
    hazard: 'Poor night-time visibility for pedestrians',
  },
  Drainage: {
    summary:
      'Blocked drainage reported. Standing water may worsen with rain.',
    hazard: 'Waterlogging and mosquito breeding risk',
  },
  Other: {
    summary:
      'Public infrastructure issue reported. A reviewer should confirm the details.',
    hazard: 'Needs manual inspection',
  },
};

function offlineComplaint(category: IssueCategory): string {
  const lower = category === 'Other' ? 'public infrastructure' : category.toLowerCase();
  return [
    'To the Municipal Commissioner,',
    '',
    `I am reporting a ${lower} issue at [AREA]. ${OFFLINE_COPY[category].summary} ${OFFLINE_COPY[category].hazard}.`,
    '',
    'I request the concerned department to inspect the location and resolve it at the earliest. Photos and coordinates are attached in CivicSnap.',
    '',
    'Reported via CivicSnap. This is a preliminary offline draft and must be reviewed before filing.',
  ].join('\n');
}

/** Deterministic preview used when no AI key is configured or the quota is exhausted. */
export function offlineTriage(categoryHint?: IssueCategory): TriageResult {
  const category = categoryHint ?? 'Other';
  const severity: Record<IssueCategory, number> = {
    Pothole: 6,
    Garbage: 4,
    Streetlight: 5,
    Drainage: 7,
    Other: 3,
  };

  return {
    category,
    severity_score: severity[category],
    summary: OFFLINE_COPY[category].summary,
    complaint_draft: offlineComplaint(category),
    confidence: 0.28,
    observed_hazards: [OFFLINE_COPY[category].hazard],
  };
}

/**
 * Calls our same-origin triage proxy. The Gemini key never reaches the browser.
 * On missing key / quota / network failure it degrades to an honest offline draft.
 */
export async function requestTriage(
  imageDataUrl: string,
  options: TriageRequestOptions = {},
): Promise<TriageEnvelope> {
  try {
    const response = await fetch('/api/triage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: imageDataUrl,
        categoryHint: options.categoryHint,
        locale: options.locale ?? 'en',
      }),
      signal: options.signal,
    });

    const payload = (await response.json()) as TriageApiResponse;

    if (response.ok) {
      const parsed = triageResultSchema.safeParse(payload.result);
      if (parsed.success) {
        return {
          result: {
            ...parsed.data,
            severity_score: clampSeverity(parsed.data.severity_score),
          },
          source: 'ai',
          model: payload.model,
          latency_ms: payload.latency_ms,
        };
      }
    }

    return {
      result: offlineTriage(options.categoryHint),
      source: 'offline',
      note:
        response.status === 429
          ? 'AI quota reached for now — showing an offline draft you can edit.'
          : payload.message || 'AI is unavailable — showing an offline draft you can edit.',
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    return {
      result: offlineTriage(options.categoryHint),
      source: 'offline',
      note: 'Network is unavailable — showing an offline draft you can edit.',
    };
  }
}
