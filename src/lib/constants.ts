import type { IssueCategory, IssueStatus } from './types';

export const CATEGORY_META: Record<
  IssueCategory,
  { label: string; tamil: string; hint: string }
> = {
  Pothole: {
    label: 'Pothole',
    tamil: 'சாலைக் குழி',
    hint: 'Road surface damage, craters, broken tar',
  },
  Garbage: {
    label: 'Garbage',
    tamil: 'குப்பை',
    hint: 'Overflowing bins, dumped waste, uncleared spots',
  },
  Streetlight: {
    label: 'Streetlight',
    tamil: 'தெரு விளக்கு',
    hint: 'Dark lamps, broken poles, exposed wiring',
  },
  Drainage: {
    label: 'Drainage',
    tamil: 'வடிகால்',
    hint: 'Blocked drains, standing water, open manholes',
  },
  Other: {
    label: 'Other',
    tamil: 'மற்றவை',
    hint: 'Public benches, signage, footpaths, parks',
  },
};

export const STATUS_META: Record<
  IssueStatus,
  { label: string; description: string; tone: 'open' | 'progress' | 'resolved' }
> = {
  Open: {
    label: 'Open',
    description: 'Reported and waiting for a reviewer',
    tone: 'open',
  },
  'In Progress': {
    label: 'In Progress',
    description: 'A reviewer has acknowledged and is tracking it',
    tone: 'progress',
  },
  Resolved: {
    label: 'Resolved',
    description: 'Fix submitted with after-photo evidence',
    tone: 'resolved',
  },
};

export const SORT_LABELS = {
  newest: 'Newest first',
  severity: 'Highest severity',
  upvotes: 'Most upvoted',
} as const;

export const DEMO_STORAGE_KEY = 'civicsnap.demo.v2';
export const VIEWER_STORAGE_KEY = 'civicsnap.viewer.v1';
export const DEMO_RESET_EVENT = 'civicsnap:demo-reset';
export const ADMIN_SESSION_KEY = 'civicsnap.admin.session.v1';
