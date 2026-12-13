import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, setUnauthorizedHandler, tokenStore } from '../lib/api';

const AuthContext = createContext(null);
const ORG_KEY = 'hv.org';

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [token, setToken] = useState(() => tokenStore.get());
  const [orgId, setOrgIdState] = useState(() => localStorage.getItem(ORG_KEY));

  const logout = useCallback(() => {
    tokenStore.clear();
    setToken(null);
    qc.clear();
  }, [qc]);

  useEffect(() => setUnauthorizedHandler(logout), [logout]);

  const me = useQuery({
    queryKey: ['me', token],
    queryFn: () => api.get('/auth/me'),
    enabled: !!token,
    staleTime: 60_000,
    retry: false,
  });

  const organizations = useMemo(() => me.data?.organizations || [], [me.data]);
  const currentOrg = organizations.find((o) => o.id === orgId) || organizations[0] || null;

  const setOrgId = (id) => {
    localStorage.setItem(ORG_KEY, id);
    setOrgIdState(id);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] === 'org' });
  };

  const signIn = useCallback(
    async (session) => {
      tokenStore.set(session.token);
      setToken(session.token);
      await qc.invalidateQueries({ queryKey: ['me'] });
    },
    [qc],
  );

  const can = useCallback((perm) => !!currentOrg?.permissions?.includes(perm), [currentOrg]);

  const value = {
    token,
    user: me.data?.user || null,
    mode: me.data?.mode,
    aiProvider: me.data?.aiProvider,
    organizations,
    currentOrg,
    orgId: currentOrg?.id,
    setOrgId,
    loading: !!token && me.isLoading,
    error: me.error,
    refresh: () => qc.invalidateQueries({ queryKey: ['me'] }),
    signIn,
    logout,
    can,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
