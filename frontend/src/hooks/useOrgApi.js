import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';

/** Query scoped to the current organization. Cache keys always include orgId. */
export function useOrgQuery(path, params, options = {}) {
  const { orgId } = useAuth();
  return useQuery({
    queryKey: ['org', orgId, path, params || null],
    queryFn: () => api.get(`/orgs/${orgId}${path}`, params),
    enabled: !!orgId && options.enabled !== false,
    ...options,
  });
}

/**
 * Mutation scoped to the current organization.
 * @param {(orgPath: (p: string) => string, vars: any) => Promise<any>} fn
 */
export function useOrgMutation(fn, { invalidate = [], success, onSuccess } = {}) {
  const { orgId } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (vars) => fn((p) => `/orgs/${orgId}${p}`, vars),
    onSuccess: (data, vars) => {
      for (const p of invalidate) qc.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'org' && q.queryKey[1] === orgId && String(q.queryKey[2]).startsWith(p) });
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success);
      onSuccess?.(data, vars);
    },
    onError: (err) => toast.error(err.message),
  });
}
