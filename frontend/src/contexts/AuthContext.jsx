import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import authService from '../services/auth.service';
import { setUnauthorizedHandler } from '../services/api';

/**
 * AuthContext holds the current user and auth actions. On mount it probes
 * the session (GET /auth/me) so login survives a page refresh. `loading`
 * gates the app until that probe resolves to avoid false redirects.
 */
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on first load.
  useEffect(() => {
    let active = true;
    (async () => {
      const current = await authService.me();
      if (active) {
        setUser(current);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Global 401 handler: session expired anywhere → clear user.
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (credentials) => {
    const loggedInUser = await authService.login(credentials);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    return authService.register(payload);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    const current = await authService.me();
    setUser(current);
    return current;
  }, []);

  const value = useMemo(
    () => ({ user, loading, isAuthenticated: Boolean(user), login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
