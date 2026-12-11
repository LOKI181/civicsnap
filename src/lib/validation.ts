import { z } from 'zod';
import { CATEGORIES, STATUSES } from './types.ts';

export const issueCategorySchema = z.enum(CATEGORIES);
export const issueStatusSchema = z.enum(STATUSES);

export const createIssueSchema = z.object({
  category: issueCategorySchema,
  severity_score: z.coerce.number().int().min(1).max(10),
  summary: z.string().trim().max(600).default(''),
  complaint_draft: z.string().trim().max(4000).default(''),
  before_image_url: z.string().min(1).max(8_000_000),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  area_address: z.string().trim().max(240).default(''),
});

export const submitReportSchema = createIssueSchema.omit({ before_image_url: true }).extend({
  image_data_url: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,/, 'Expected a compressed image data URL')
    .max(6_000_000),
});

export const triageResultSchema = z.object({
  category: issueCategorySchema,
  severity_score: z.coerce.number().int().min(1).max(10),
  summary: z.string().trim().min(1).max(600),
  complaint_draft: z.string().trim().min(1).max(4000),
  confidence: z.coerce.number().min(0).max(1).default(0.6),
  observed_hazards: z.array(z.string().trim().min(1).max(180)).max(6).default([]),
});

export type ValidCreateIssue = z.infer<typeof createIssueSchema>;
export type ValidSubmitReport = z.infer<typeof submitReportSchema>;

const categoryAliases: Record<string, (typeof CATEGORIES)[number]> = {
  pothole: 'Pothole',
  potholes: 'Pothole',
  road: 'Pothole',
  road_damage: 'Pothole',
  garbage: 'Garbage',
  waste: 'Garbage',
  trash: 'Garbage',
  rubbish: 'Garbage',
  streetlight: 'Streetlight',
  street_light: 'Streetlight',
  light: 'Streetlight',
  lamp: 'Streetlight',
  drainage: 'Drainage',
  drain: 'Drainage',
  sewage: 'Drainage',
  waterlogging: 'Drainage',
  other: 'Other',
  unknown: 'Other',
};

/** Coerce model output into a canonical category without trusting it blindly. */
export function normalizeCategory(value: unknown): (typeof CATEGORIES)[number] {
  if (typeof value !== 'string') return 'Other';
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return categoryAliases[key] ?? 'Other';
}

export function clampSeverity(value: unknown): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return 4;
  return Math.min(10, Math.max(1, Math.round(numeric)));
}
