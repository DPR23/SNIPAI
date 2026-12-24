import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, setExpiredHandler, setToken } from '../lib/api';
import { clearAllDrafts } from '../lib/drafts';
import { loadSession, storeSession } from '../lib/session';
import { AuthContext } from './AuthContext';

// Reads the saved session once, before the first render, so a refresh never
// flashes the login page and the first request already carries the token.
function restoreSession() {
  const session = loadSession();
  setToken(session?.token ?? null);
  return session;
}

export default function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(restoreSession);

  const changeSession = useCallback(
    (next) => {
      setToken(next?.token ?? null);
      storeSession(next);
      setSession(next);
      // One user must never see another user's cached snippets.
      queryClient.clear();
    },
    [queryClient],
  );

  useEffect(() => {
    // Any request that gets a 401 ends up here. Clearing the session makes
    // ProtectedRoute show the login page.
    setExpiredHandler(() => {
      changeSession(null);
      toast.info('Your session has expired. Please sign in again.', { id: 'expired' });
    });
    return () => setExpiredHandler(() => {});
  }, [changeSession]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      async login(details) {
        changeSession((await api.post('/auth/login', details)).data);
      },
      async register(details) {
        changeSession((await api.post('/auth/register', details)).data);
      },
      logout() {
        clearAllDrafts();
        changeSession(null);
      },
    }),
    [session, changeSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
