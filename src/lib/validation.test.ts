import { describe, expect, it } from 'vitest';
import {
  clampSeverity,
  normalizeCategory,
  submitReportSchema,
  triageResultSchema,
} from './validation';

const validImage = `data:image/jpeg;base64,${'A'.repeat(120)}`;

describe('normalizeCategory', () => {
  it('maps common model aliases to canonical categories', () => {
    expect(normalizeCategory('Pothole')).toBe('Pothole');
    expect(normalizeCategory('road damage')).toBe('Pothole');
    expect(normalizeCategory('STREET-LIGHT')).toBe('Streetlight');
    expect(normalizeCategory('trash')).toBe('Garbage');
    expect(normalizeCategory('waterlogging')).toBe('Drainage');
  });

  it('never trusts arbitrary strings', () => {
    expect(normalizeCategory('volcano')).toBe('Other');
    expect(normalizeCategory(null)).toBe('Other');
    expect(normalizeCategory(42)).toBe('Other');
  });
});

describe('clampSeverity', () => {
  it('rounds and clamps to 1–10', () => {
    expect(clampSeverity(8.6)).toBe(9);
    expect(clampSeverity('3')).toBe(3);
    expect(clampSeverity(-5)).toBe(1);
    expect(clampSeverity(99)).toBe(10);
  });

  it('falls back for invalid values', () => {
    expect(clampSeverity(Number.NaN)).toBe(4);
    expect(clampSeverity('not-a-number')).toBe(4);
  });
});

describe('triageResultSchema', () => {
  it('coerces numeric strings from the model and applies defaults', () => {
    const parsed = triageResultSchema.parse({
      category: 'Pothole',
      severity_score: '8',
      summary: 'Deep pothole',
      complaint_draft: 'To the Municipal Commissioner, …',
      confidence: '0.72',
    });

    expect(parsed.severity_score).toBe(8);
    expect(parsed.confidence).toBeCloseTo(0.72);
    expect(parsed.observed_hazards).toEqual([]);
  });

  it('rejects an unknown category', () => {
    const result = triageResultSchema.safeParse({
      category: 'Meteor',
      severity_score: 4,
      summary: 'x',
      complaint_draft: 'y',
    });
    expect(result.success).toBe(false);
  });
});

describe('submitReportSchema', () => {
  const base = {
    category: 'Pothole',
    severity_score: 7,
    summary: 'Pothole at the junction',
    complaint_draft: 'To the Municipal Commissioner, please inspect this location.',
    latitude: 11.0168,
    longitude: 76.9558,
    area_address: 'R.S. Puram',
    image_data_url: validImage,
  };

  it('accepts a complete citizen report', () => {
    expect(submitReportSchema.safeParse(base).success).toBe(true);
  });

  it('rejects a non-image data URL', () => {
    const result = submitReportSchema.safeParse({ ...base, image_data_url: 'data:text/plain;base64,AAA' });
    expect(result.success).toBe(false);
  });

  it('rejects out-of-range coordinates and severity', () => {
    expect(submitReportSchema.safeParse({ ...base, latitude: 91 }).success).toBe(false);
    expect(submitReportSchema.safeParse({ ...base, longitude: 181 }).success).toBe(false);
    expect(submitReportSchema.safeParse({ ...base, severity_score: 11 }).success).toBe(false);
  });

  it('applies defaults when optional text fields are omitted', () => {
    expect(submitReportSchema.safeParse({ ...base, summary: undefined }).success).toBe(true);
  });
});
