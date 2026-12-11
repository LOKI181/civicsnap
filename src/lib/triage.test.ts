import { afterEach, describe, expect, it, vi } from 'vitest';
import { offlineTriage, requestTriage } from './triage';

const image = `data:image/jpeg;base64,${'A'.repeat(120)}`;

const aiResult = {
  category: 'Pothole',
  severity_score: 8,
  summary: 'A deep pothole is forcing two-wheelers into traffic.',
  complaint_draft: 'To the Municipal Commissioner,\n\nPlease inspect the junction.',
  confidence: 0.82,
  observed_hazards: ['Two-wheeler skid risk'],
};

function mockFetch(payload: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('offlineTriage', () => {
  it('returns a deterministic, clearly provisional draft', () => {
    const result = offlineTriage('Garbage');
    expect(result.category).toBe('Garbage');
    expect(result.severity_score).toBe(4);
    expect(result.confidence).toBeLessThan(0.4);
    expect(result.complaint_draft).toContain('Municipal Commissioner');
    expect(result.complaint_draft).toContain('preliminary offline draft');
  });

  it('falls back to Other when no hint exists', () => {
    expect(offlineTriage().category).toBe('Other');
  });
});

describe('requestTriage', () => {
  it('uses the AI result when the proxy returns a valid payload', async () => {
    const fetchMock = mockFetch({ result: aiResult, model: 'gemini-test', latency_ms: 1200 });

    const envelope = await requestTriage(image);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/triage',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(envelope.source).toBe('ai');
    expect(envelope.model).toBe('gemini-test');
    expect(envelope.result.severity_score).toBe(8);
    expect(envelope.result.category).toBe('Pothole');
  });

  it('falls back to an offline draft when the server has no key', async () => {
    mockFetch(
      {
        error: 'AI_NOT_CONFIGURED',
        message: 'AI triage is not configured on the server.',
      },
      503,
    );

    const envelope = await requestTriage(image, { categoryHint: 'Streetlight' });

    expect(envelope.source).toBe('offline');
    expect(envelope.result.category).toBe('Streetlight');
    expect(envelope.note).toContain('not configured');
  });

  it('explains quota exhaustion instead of pretending AI worked', async () => {
    mockFetch({ error: 'AI_QUOTA_EXHAUSTED', message: 'Quota exhausted.' }, 429);

    const envelope = await requestTriage(image);

    expect(envelope.source).toBe('offline');
    expect(envelope.note).toContain('quota');
  });

  it('falls back when the proxy returns malformed JSON', async () => {
    mockFetch({ result: { category: 'Meteor', severity_score: 99 } });

    const envelope = await requestTriage(image);

    expect(envelope.source).toBe('offline');
    expect(envelope.result.category).toBe('Other');
  });

  it('falls back when the network is down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const envelope = await requestTriage(image);

    expect(envelope.source).toBe('offline');
    expect(envelope.note).toContain('Network');
  });

  it('rethrows an abort so callers can ignore stale requests', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError')),
    );

    await expect(requestTriage(image)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
