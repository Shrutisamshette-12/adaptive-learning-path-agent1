import { useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useAssessment } from '@/context/assessment-context';
import { useAuth } from '@/context/auth-context';

/**
 * Invisible component that
 *  1. keeps logged-out visitors on the public screens (welcome, login, register),
 *  2. loads the student's saved progress when they log in,
 *  3. saves their progress (debounced) whenever it changes.
 */
export function AppGate() {
  const { user, isLoading, serverState, sessionKey, saveState } = useAuth();
  const { snapshot, hydrateState, resetAll } = useAssessment();
  const segments = useSegments();
  const router = useRouter();

  // 1. Route guard
  useEffect(() => {
    if (isLoading) return;
    const first = (segments[0] as string | undefined) ?? '';
    const isPublic = first === '' || first === 'index' || first === 'login' || first === 'register';
    if (!user && !isPublic) router.replace('/login');
  }, [user, isLoading, segments, router]);

  // 2. Load (or clear) state whenever the session changes
  const hydratedSession = useRef<number | null>(null);
  useEffect(() => {
    if (hydratedSession.current === sessionKey) return;
    hydratedSession.current = sessionKey;
    if (user) {
      if (serverState) hydrateState(serverState);
      else resetAll(); // brand-new student starts clean
    } else if (sessionKey > 0) {
      resetAll(); // logged out: do not leave the previous student's data on screen
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  // 3. Debounced auto-save (skipped until the saved state has been applied)
  const justHydrated = useRef(true);
  useEffect(() => {
    justHydrated.current = true;
  }, [sessionKey]);

  useEffect(() => {
    if (!user) return;
    if (justHydrated.current) {
      justHydrated.current = false; // first snapshot after loading = what we just loaded
      return;
    }
    const timer = setTimeout(() => {
      saveState(snapshot as Record<string, unknown>);
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot]);

  return null;
}
