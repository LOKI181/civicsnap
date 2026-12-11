import { describe, expect, it } from 'vitest';
import {
  findNearbyIssues,
  formatDistance,
  haversineMeters,
  isWithinRadius,
} from './geo';
import type { Issue } from './types';

function makeIssue(overrides: Partial<Issue>): Issue {
  return {
    id: 'issue-1',
    user_id: null,
    category: 'Pothole',
    severity_score: 5,
    summary: 'Test issue',
    complaint_draft: null,
    before_image_url: '/demo/pothole-before.svg',
    after_image_url: null,
    latitude: 11.0168,
    longitude: 76.9558,
    area_address: 'Test area',
    status: 'Open',
    upvote_count: 0,
    spam_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

describe('haversineMeters', () => {
  it('returns zero for identical points', () => {
    expect(haversineMeters({ lat: 11.0168, lng: 76.9558 }, { lat: 11.0168, lng: 76.9558 })).toBe(0);
  });

  it('measures roughly 111 km per degree of latitude', () => {
    const distance = haversineMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(distance).toBeGreaterThan(110_000);
    expect(distance).toBeLessThan(112_500);
  });

  it('measures a short city distance accurately', () => {
    const distance = haversineMeters({ lat: 11.0168, lng: 76.9558 }, { lat: 11.0177, lng: 76.9558 });
    expect(distance).toBeGreaterThan(95);
    expect(distance).toBeLessThan(105);
  });

  it('is symmetric', () => {
    const a = { lat: 11.0168, lng: 76.9558 };
    const b = { lat: 11.0291, lng: 77.0042 };
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 6);
  });
});

describe('isWithinRadius', () => {
  it('honours the radius boundary', () => {
    const a = { lat: 11.0168, lng: 76.9558 };
    const b = { lat: 11.0177, lng: 76.9558 };
    expect(isWithinRadius(a, b, 200)).toBe(true);
    expect(isWithinRadius(a, b, 10)).toBe(false);
  });
});

describe('findNearbyIssues', () => {
  const center = { lat: 11.0168, lng: 76.9558 };

  it('finds same-category active reports inside the radius and sorts by distance', () => {
    const near = makeIssue({ id: 'near', latitude: 11.01685, longitude: 76.9558 });
    const farther = makeIssue({ id: 'farther', latitude: 11.0172, longitude: 76.9558 });
    const resolved = makeIssue({
      id: 'resolved',
      latitude: 11.01682,
      longitude: 76.9558,
      status: 'Resolved',
    });
    const differentCategory = makeIssue({
      id: 'garbage',
      latitude: 11.01682,
      longitude: 76.9558,
      category: 'Garbage',
    });

    const result = findNearbyIssues([farther, near, resolved, differentCategory], center, 'Pothole', 50);

    expect(result.map((entry) => entry.issue.id)).toEqual(['near', 'farther']);
    expect(result[0].distanceMeters).toBeLessThan(result[1].distanceMeters);
  });

  it('ignores category when null', () => {
    const pothole = makeIssue({ id: 'pothole' });
    const garbage = makeIssue({ id: 'garbage', category: 'Garbage' });

    const result = findNearbyIssues([pothole, garbage], center, null, 50);
    expect(result).toHaveLength(2);
  });

  it('excludes reports outside the radius', () => {
    const far = makeIssue({ id: 'far', latitude: 11.02, longitude: 76.9558 });
    expect(findNearbyIssues([far], center, 'Pothole', 50)).toEqual([]);
  });
});

describe('formatDistance', () => {
  it('rounds short distances up to at least one metre', () => {
    expect(formatDistance(0.2)).toBe('1 m');
    expect(formatDistance(42.4)).toBe('42 m');
  });

  it('switches to kilometres past 1000 m', () => {
    expect(formatDistance(1499)).toBe('1.5 km');
  });
});
