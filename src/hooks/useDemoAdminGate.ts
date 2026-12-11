import { useCallback, useState } from 'react';
import { ADMIN_SESSION_KEY } from '@/lib/constants';
import { ADMIN_PASSCODE } from '@/lib/env';

function readSession(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

interface AdminGate {
  unlocked: boolean;
  unlock: (passcode: string) => boolean;
  lock: () => void;
}

/**
 * Demo-only reviewer gate. In Supabase mode the role comes from `profiles`
 * and is enforced by Postgres RLS, not by this passcode.
 */
export function useDemoAdminGate(): AdminGate {
  const [unlocked, setUnlocked] = useState(readSession);

  const unlock = useCallback((passcode: string): boolean => {
    if (passcode.trim() !== ADMIN_PASSCODE) return false;
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    } catch {
      // Session storage can be blocked in private modes; keep the in-memory gate.
    }
    setUnlocked(true);
    return true;
  }, []);

  const lock = useCallback(() => {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
    setUnlocked(false);
  }, []);

  return { unlocked, unlock, lock };
}
