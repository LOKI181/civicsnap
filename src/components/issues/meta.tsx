import {
  Construction,
  Droplets,
  Lightbulb,
  MoreHorizontal,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { IssueCategory, IssueStatus } from '@/lib/types';
import { Badge } from '@/components/ui';

export const CATEGORY_ICONS: Record<IssueCategory, LucideIcon> = {
  Pothole: Construction,
  Garbage: Trash2,
  Streetlight: Lightbulb,
  Drainage: Droplets,
  Other: MoreHorizontal,
};

export const CATEGORY_COLORS: Record<IssueCategory, string> = {
  Pothole: '#d94f2b',
  Garbage: '#b4801f',
  Streetlight: '#eaa63a',
  Drainage: '#2f6f9f',
  Other: '#0e7c6b',
};

export function severityBand(score: number): {
  label: string;
  tone: 'resolved' | 'progress' | 'open';
} {
  if (score >= 9) return { label: 'Critical', tone: 'open' };
  if (score >= 7) return { label: 'High', tone: 'open' };
  if (score >= 4) return { label: 'Moderate', tone: 'progress' };
  return { label: 'Low', tone: 'resolved' };
}

const STATUS_TONES: Record<IssueStatus, 'open' | 'progress' | 'resolved'> = {
  Open: 'open',
  'In Progress': 'progress',
  Resolved: 'resolved',
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{status}</Badge>;
}
