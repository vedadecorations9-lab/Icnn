import { useCallback, useMemo } from 'react';
import { useAuth } from '@clerk/react';

// Passes the visitor's Clerk session to Convex so the database can check who is asking.
export function useConvexClerkAuth() {
  const { isLoaded, isSignedIn, getToken, sessionId } = useAuth();

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }) => {
      try {
        return await getToken({ skipCache: forceRefreshToken });
      } catch {
        return null;
      }
    },
    // A new session must produce a new callback so Convex signs in again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId]
  );

  return useMemo(
    () => ({ isLoading: !isLoaded, isAuthenticated: Boolean(isSignedIn), fetchAccessToken }),
    [isLoaded, isSignedIn, fetchAccessToken]
  );
}
