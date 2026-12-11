import { useCallback, useEffect, useState } from 'react';
import { repository } from '@/lib/repository';

interface UpvoteState {
  upvotedIds: Set<string>;
  loading: boolean;
  upvote: (issueId: string) => Promise<void>;
}

/**
 * Keeps a local set of the viewer's upvotes so cards can render instantly,
 * while the repository enforces one vote per user.
 */
export function useUpvotes(): UpvoteState {
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    repository
      .listUpvotedIssueIds()
      .then((ids) => {
        if (!cancelled) setUpvotedIds(new Set(ids));
      })
      .catch(() => {
        // Voting is additive; a failed preload must not block the feed.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const upvote = useCallback(async (issueId: string) => {
    await repository.upvote(issueId);
    setUpvotedIds((previous) => {
      const next = new Set(previous);
      next.add(issueId);
      return next;
    });
  }, []);

  return { upvotedIds, loading, upvote };
}
