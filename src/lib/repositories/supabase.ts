import type { SupabaseClient, User } from '@supabase/supabase-js';
import { repositoryError } from '../errors';
import { DAILY_REPORT_LIMIT } from '../types';
import { createId } from '../id';
import { dataUrlToBlob } from '../image';
import type {
  CivicStats,
  Issue,
  IssueCategory,
  Repository,
  StatusEvent,
  SubmitReportInput,
  UpdateStatusInput,
  ViewerProfile,
} from '../types';
import { submitReportSchema } from '../validation';

const DAY_MS = 86_400_000;

interface DbErrorShape {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
}

function mapDbError(error: DbErrorShape): never {
  const message = error.message ?? '';
  if (message.includes('DAILY_LIMIT_REACHED')) throw repositoryError('DAILY_LIMIT');
  if (message.includes('NOT_AUTHORIZED')) throw repositoryError('NOT_AUTHORIZED');
  if (message.includes('NOT_FOUND')) throw repositoryError('NOT_FOUND');
  if (message.includes('INVALID_STATUS')) {
    throw repositoryError('VALIDATION', 'That status update is not valid.');
  }
  if (message.includes('EVIDENCE_REQUIRED')) {
    throw repositoryError(
      'VALIDATION',
      'Add an after photo before marking an issue resolved.',
    );
  }
  if (error.code === '23505') throw repositoryError('DUPLICATE_VOTE');
  if (error.code === '23503') {
    throw repositoryError('VALIDATION', 'That linked record no longer exists.');
  }

  console.error('[civicsnap] Supabase error:', error.message ?? error.code ?? error);
  throw repositoryError('UNKNOWN');
}

function mapStorageError(error: DbErrorShape): never {
  console.error('[civicsnap] Storage error:', error.message ?? error);
  throw repositoryError(
    'STORAGE_UNAVAILABLE',
    'Image upload failed. Confirm the civic_images bucket and its storage policies exist.',
  );
}

export function createSupabaseRepository(client: SupabaseClient): Repository {
  async function ensureUser(): Promise<User> {
    const {
      data: { session },
    } = await client.auth.getSession();

    if (session?.user) return session.user;

    const { data, error } = await client.auth.signInAnonymously();
    if (error || !data.user) {
      console.error('[civicsnap] Anonymous sign-in failed:', error?.message);
      throw repositoryError('AUTH_UNAVAILABLE');
    }
    return data.user;
  }

  async function loadViewer(user: User): Promise<ViewerProfile> {
    const { data: profile } = await client
      .from('profiles')
      .select('role, email')
      .eq('id', user.id)
      .maybeSingle();

    const roleValue = (profile as { role?: string } | null)?.role;
    const role: ViewerProfile['role'] =
      roleValue === 'admin' || roleValue === 'reviewer' ? roleValue : 'citizen';
    const email =
      user.email ?? (profile as { email?: string | null } | null)?.email ?? null;

    return {
      id: user.id,
      email,
      role,
      isAnonymous: user.is_anonymous ?? !user.email,
    };
  }

  async function uploadImage(
    dataUrl: string,
    userId: string,
    prefix: 'before' | 'after',
  ): Promise<string> {
    let blob: Blob;
    try {
      blob = dataUrlToBlob(dataUrl);
    } catch {
      throw repositoryError('VALIDATION', 'The image could not be prepared for upload.');
    }

    const path = `${userId}/${prefix}-${Date.now()}-${createId().slice(0, 8)}.jpg`;
    const { error } = await client.storage.from('civic_images').upload(path, blob, {
      contentType: blob.type || 'image/jpeg',
      upsert: false,
    });
    if (error) mapStorageError(error);

    const { data } = client.storage.from('civic_images').getPublicUrl(path);
    return data.publicUrl;
  }

  return {
    mode: 'supabase',

    async getViewer(): Promise<ViewerProfile | null> {
      try {
        const user = await ensureUser();
        return await loadViewer(user);
      } catch {
        return null;
      }
    },

    async listIssues(): Promise<Issue[]> {
      const { data, error } = await client
        .from('issues')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300);
      if (error) mapDbError(error);
      return (data ?? []) as Issue[];
    },

    async getIssue(id: string): Promise<Issue | null> {
      const { data, error } = await client
        .from('issues')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) mapDbError(error);
      return (data as Issue | null) ?? null;
    },

    async getStatusEvents(issueId: string): Promise<StatusEvent[]> {
      const { data, error } = await client
        .from('status_events')
        .select('*')
        .eq('issue_id', issueId)
        .order('created_at', { ascending: true });
      if (error) mapDbError(error);
      return (data ?? []) as StatusEvent[];
    },

    async getNearbyIssues(
      lat: number,
      lng: number,
      category: IssueCategory | null,
      radiusMeters = 50,
    ): Promise<Issue[]> {
      const { data, error } = await client.rpc('get_nearby_issues', {
        lat,
        lng,
        radius_meters: radiusMeters,
        category_filter: category,
      });
      if (error) mapDbError(error);
      return (data ?? []) as Issue[];
    },

    async submitReport(input: SubmitReportInput): Promise<Issue> {
      const parsed = submitReportSchema.safeParse(input);
      if (!parsed.success) throw repositoryError('VALIDATION');

      const user = await ensureUser();
      const imageUrl = await uploadImage(parsed.data.image_data_url, user.id, 'before');

      const { data, error } = await client
        .from('issues')
        .insert({
          user_id: user.id,
          category: parsed.data.category,
          severity_score: parsed.data.severity_score,
          summary: parsed.data.summary || null,
          complaint_draft: parsed.data.complaint_draft || null,
          before_image_url: imageUrl,
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          area_address: parsed.data.area_address || null,
          status: 'Open',
        })
        .select('*')
        .single();

      if (error) mapDbError(error);
      return data as Issue;
    },

    async listUpvotedIssueIds(): Promise<string[]> {
      const user = await ensureUser();
      const { data, error } = await client
        .from('issue_upvotes')
        .select('issue_id')
        .eq('user_id', user.id);
      if (error) mapDbError(error);
      return (data ?? []).map((row) => (row as { issue_id: string }).issue_id);
    },

    async hasUpvoted(issueId: string): Promise<boolean> {
      const user = await ensureUser();
      const { data, error } = await client
        .from('issue_upvotes')
        .select('id')
        .eq('issue_id', issueId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) mapDbError(error);
      return Boolean(data);
    },

    async upvote(issueId: string): Promise<void> {
      const user = await ensureUser();
      const { error } = await client
        .from('issue_upvotes')
        .insert({ issue_id: issueId, user_id: user.id });
      if (error) mapDbError(error);
    },

    async reportSpam(issueId: string, reason: string): Promise<void> {
      const user = await ensureUser();
      const { error } = await client.from('spam_reports').insert({
        issue_id: issueId,
        user_id: user.id,
        reason,
      });
      if (error) mapDbError(error);
    },

    async hasReportedSpam(issueId: string): Promise<boolean> {
      const user = await ensureUser();
      const { data, error } = await client
        .from('spam_reports')
        .select('id')
        .eq('issue_id', issueId)
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) mapDbError(error);
      return Boolean(data);
    },

    async getStats(): Promise<CivicStats> {
      const { data, error } = await client.rpc('get_civic_stats');
      if (error) mapDbError(error);
      const raw = (data ?? {}) as {
        total?: number;
        open?: number;
        in_progress?: number;
        resolved?: number;
        upvotes?: number;
      };
      return {
        total: raw.total ?? 0,
        open: raw.open ?? 0,
        inProgress: raw.in_progress ?? 0,
        resolved: raw.resolved ?? 0,
        upvotes: raw.upvotes ?? 0,
      };
    },

    async getRemainingReports(): Promise<number> {
      const user = await ensureUser();
      const since = new Date(Date.now() - DAY_MS).toISOString();
      const { count, error } = await client
        .from('issues')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', since);
      if (error) mapDbError(error);
      return Math.max(0, DAILY_REPORT_LIMIT - (count ?? 0));
    },

    async updateStatus(issueId: string, input: UpdateStatusInput): Promise<Issue> {
      const user = await ensureUser();
      const afterImageUrl = input.after_image_data_url
        ? await uploadImage(input.after_image_data_url, user.id, 'after')
        : null;

      const { data, error } = await client.rpc('update_issue_status', {
        p_issue_id: issueId,
        p_status: input.status,
        p_after_image_url: afterImageUrl,
        p_note: input.note?.trim() || null,
      });

      if (error) mapDbError(error);
      if (!data) throw repositoryError('NOT_FOUND');
      return data as Issue;
    },

    async signInReviewer(email: string): Promise<void> {
      const redirectTo =
        typeof window === 'undefined' ? undefined : `${window.location.origin}/admin`;
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) {
        console.error('[civicsnap] Reviewer sign-in failed:', error.message);
        throw repositoryError(
          'AUTH_UNAVAILABLE',
          'Could not send the sign-in link. Check the email address and Supabase auth settings.',
        );
      }
    },

    async signOut(): Promise<void> {
      await client.auth.signOut();
    },

    resetDemo(): Promise<void> {
      return Promise.reject(repositoryError('NOT_SUPPORTED'));
    },
  };
}
