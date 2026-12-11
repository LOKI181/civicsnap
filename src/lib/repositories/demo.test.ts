import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoRepository } from './demo';
import { DEFAULT_VIEW } from '../types';
import type { Repository, SubmitReportInput } from '../types';

const image = `data:image/jpeg;base64,${'A'.repeat(120)}`;

function makeReport(overrides: Partial<SubmitReportInput> = {}): SubmitReportInput {
  return {
    category: 'Pothole',
    severity_score: 7,
    summary: 'A test pothole near the junction',
    complaint_draft: 'To the Municipal Commissioner, please inspect this pothole.',
    latitude: 11.02,
    longitude: 76.96,
    area_address: 'Test junction',
    image_data_url: image,
    ...overrides,
  };
}

let repository: Repository;

beforeEach(() => {
  localStorage.clear();
  repository = createDemoRepository({ latencyMs: 0 });
});

describe('demo repository reads', () => {
  it('seeds six readable reports', async () => {
    const issues = await repository.listIssues();
    expect(issues).toHaveLength(6);
    expect(new Date(issues[0].created_at).getTime()).toBeGreaterThanOrEqual(
      new Date(issues[1].created_at).getTime(),
    );
  });

  it('returns a report by id and null when missing', async () => {
    expect(await repository.getIssue('demo-pothole-rs-puram')).toMatchObject({
      category: 'Pothole',
      status: 'Open',
    });
    expect(await repository.getIssue('missing')).toBeNull();
  });

  it('computes civic stats from the seed', async () => {
    const stats = await repository.getStats();
    expect(stats).toEqual({
      total: 6,
      open: 3,
      inProgress: 1,
      resolved: 2,
      upvotes: 62,
    });
  });

  it('finds a same-category duplicate within 50 m', async () => {
    const nearby = await repository.getNearbyIssues(
      DEFAULT_VIEW.lat,
      DEFAULT_VIEW.lng,
      'Pothole',
      50,
    );
    expect(nearby.map((issue) => issue.id)).toContain('demo-pothole-rs-puram');
  });

  it('does not treat a different category as a duplicate', async () => {
    const nearby = await repository.getNearbyIssues(
      DEFAULT_VIEW.lat,
      DEFAULT_VIEW.lng,
      'Garbage',
      50,
    );
    expect(nearby).toEqual([]);
  });
});

describe('demo repository writes', () => {
  it('submits a report, opens a status event and decrements the daily allowance', async () => {
    const issue = await repository.submitReport(makeReport());

    expect(issue.status).toBe('Open');
    expect(issue.before_image_url).toBe(image);
    expect(await repository.listIssues()).toHaveLength(7);
    expect(await repository.getRemainingReports()).toBe(9);

    const events = await repository.getStatusEvents(issue.id);
    expect(events).toHaveLength(1);
    expect(events[0].status).toBe('Open');
  });

  it('enforces one upvote per user and updates the public count once', async () => {
    const issueId = 'demo-pothole-rs-puram';
    expect(await repository.hasUpvoted(issueId)).toBe(false);

    await repository.upvote(issueId);

    expect(await repository.hasUpvoted(issueId)).toBe(true);
    expect(await repository.listUpvotedIssueIds()).toEqual([issueId]);
    expect((await repository.getIssue(issueId))?.upvote_count).toBe(15);
    await expect(repository.upvote(issueId)).rejects.toMatchObject({ code: 'DUPLICATE_VOTE' });
    expect((await repository.getIssue(issueId))?.upvote_count).toBe(15);
  });

  it('enforces one spam flag per user', async () => {
    const issueId = 'demo-garbage-gandhipuram';
    await repository.reportSpam(issueId, 'Duplicate of another report');

    expect(await repository.hasReportedSpam(issueId)).toBe(true);
    expect((await repository.getIssue(issueId))?.spam_count).toBe(1);
    await expect(repository.reportSpam(issueId, 'again')).rejects.toMatchObject({
      code: 'DUPLICATE_VOTE',
    });
  });

  it('moves a report through the reviewer workflow with a public note', async () => {
    const updated = await repository.updateStatus('demo-bench-voc-park', {
      status: 'In Progress',
      note: 'Parks department notified.',
    });

    expect(updated.status).toBe('In Progress');
    const events = await repository.getStatusEvents('demo-bench-voc-park');
    expect(events.at(-1)).toMatchObject({
      status: 'In Progress',
      note: 'Parks department notified.',
    });
  });

  it('refuses to resolve without after-photo evidence', async () => {
    await expect(
      repository.updateStatus('demo-pothole-rs-puram', { status: 'Resolved' }),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('resolves with after-photo evidence', async () => {
    const updated = await repository.updateStatus('demo-pothole-rs-puram', {
      status: 'Resolved',
      after_image_data_url: '/demo/pothole-after.svg',
      note: 'Patch completed and photographed.',
    });

    expect(updated.status).toBe('Resolved');
    expect(updated.after_image_url).toBe('/demo/pothole-after.svg');
  });

  it('rejects status updates for missing reports', async () => {
    await expect(
      repository.updateStatus('missing', { status: 'In Progress' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('blocks the eleventh report in a rolling day', async () => {
    for (let index = 0; index < 10; index += 1) {
      await repository.submitReport(
        makeReport({
          latitude: 12 + index * 0.001,
          longitude: 77,
          summary: `Report ${index + 1}`,
        }),
      );
    }

    expect(await repository.getRemainingReports()).toBe(0);
    await expect(
      repository.submitReport(makeReport({ latitude: 13, longitude: 78 })),
    ).rejects.toMatchObject({ code: 'DAILY_LIMIT' });
  });

  it('resets the demo back to the six seed reports', async () => {
    await repository.submitReport(makeReport());
    await repository.upvote('demo-pothole-rs-puram');

    await repository.resetDemo();

    expect(await repository.listIssues()).toHaveLength(6);
    expect((await repository.getIssue('demo-pothole-rs-puram'))?.upvote_count).toBe(14);
    expect(await repository.listUpvotedIssueIds()).toEqual([]);
    expect(await repository.getRemainingReports()).toBe(10);
  });

  it('reports an unsupported reviewer auth path in demo mode', async () => {
    await expect(repository.signInReviewer('reviewer@example.com')).rejects.toMatchObject({
      code: 'NOT_SUPPORTED',
    });
  });
});
