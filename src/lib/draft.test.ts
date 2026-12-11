import { afterEach, describe, expect, it } from 'vitest';
import { clearReportDraft, loadReportDraft, saveReportDraft } from './draft';

const draft = {
  category: 'Drainage' as const,
  severity: 7,
  summary: 'Blocked drain near the school',
  complaint: 'To the Municipal Commissioner, please clear the drain.',
  lat: 11.0168,
  lng: 76.9558,
  address: 'R.S. Puram',
  step: 3,
};

afterEach(() => {
  clearReportDraft();
});

describe('report draft persistence', () => {
  it('round-trips a draft with a saved timestamp', () => {
    saveReportDraft(draft);

    const restored = loadReportDraft();

    expect(restored).toMatchObject(draft);
    expect(restored?.savedAt).toBeTruthy();
    expect(Number.isNaN(new Date(restored?.savedAt ?? '').getTime())).toBe(false);
  });

  it('returns null when nothing was saved', () => {
    expect(loadReportDraft()).toBeNull();
  });

  it('ignores malformed JSON', () => {
    localStorage.setItem('civicsnap.report.draft.v1', '{not-json');
    expect(loadReportDraft()).toBeNull();
  });

  it('ignores drafts with an unknown category', () => {
    localStorage.setItem(
      'civicsnap.report.draft.v1',
      JSON.stringify({ ...draft, category: 'Meteor', savedAt: new Date().toISOString() }),
    );
    expect(loadReportDraft()).toBeNull();
  });

  it('clears a saved draft', () => {
    saveReportDraft(draft);
    clearReportDraft();
    expect(loadReportDraft()).toBeNull();
  });
});
