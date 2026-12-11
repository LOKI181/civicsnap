import { useCallback, useEffect, useRef, useState } from 'react';
import { repository } from '@/lib/repository';
import type { Issue, ViewerProfile } from '@/lib/types';
import { toUserMessage } from '@/lib/errors';

interface IssuesState {
  issues: Issue[] | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useIssues(): IssuesState {
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    repository
      .listIssues()
      .then((result) => {
        if (cancelled) return;
        setIssues(result);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(toUserMessage(cause));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const refresh = useCallback(() => setNonce((current) => current + 1), []);

  return { issues, loading, error, refresh };
}

interface ViewerState {
  viewer: ViewerProfile | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useViewer(): ViewerState {
  const [viewer, setViewer] = useState<ViewerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;

    repository
      .getViewer()
      .then((result) => {
        if (cancelled) return;
        setViewer(result);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(toUserMessage(cause));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const refresh = useCallback(() => setNonce((current) => current + 1), []);

  return { viewer, loading, error, refresh };
}
