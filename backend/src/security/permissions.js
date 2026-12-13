/**
 * Central RBAC policy. Server-side only — the frontend receives a copy of the
 * effective permissions for UX, but every route re-checks here.
 */
export const ROLES = ['president', 'vice_president', 'secretary', 'treasurer', 'event_lead', 'member'];

export const ROLE_LABELS = {
  president: 'President',
  vice_president: 'Vice President',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
  event_lead: 'Event Lead',
  member: 'Member',
};

const ALL = ROLES;
const EXEC = ['president', 'vice_president'];
const CORE = ['president', 'vice_president', 'secretary', 'treasurer', 'event_lead'];

export const PERMISSIONS = {
  'org:read': ALL,
  'org:manage': EXEC,
  'members:read': ALL,
  'members:manage': [...EXEC, 'secretary'],
  'transitions:manage': ['president'],
  'documents:read': ALL,
  'documents:upload': CORE,
  'documents:delete': [...EXEC, 'secretary'],
  'ai:ask': ALL,
  'handover:read': ALL,
  'handover:manage': [...EXEC, 'secretary'],
  'handover:task:update': ALL, // members may only update tasks assigned to them (checked in service)
  'vendors:read': ALL,
  'vendors:write': CORE,
  'vendors:delete': [...EXEC, 'treasurer'],
  'events:read': ALL,
  'events:write': [...EXEC, 'secretary', 'event_lead'],
  'events:budget:read': [...EXEC, 'treasurer', 'event_lead'],
  'analytics:read': ALL,
  'audit:read': EXEC,
};

/** Alumni (former leaders after a completed transition) keep read-only access. */
const ALUMNI_ALLOWED = new Set(['org:read', 'members:read', 'documents:read', 'ai:ask', 'handover:read', 'vendors:read', 'events:read']);

export function can(membership, permission) {
  if (!membership) return false;
  const allowed = PERMISSIONS[permission];
  if (!allowed) return false;
  if (membership.status === 'alumni') return ALUMNI_ALLOWED.has(permission);
  return allowed.includes(membership.role);
}

export function effectivePermissions(membership) {
  return Object.keys(PERMISSIONS).filter((p) => can(membership, p));
}

/**
 * Document visibility levels → roles that can see them.
 * Enforced BEFORE any retrieval/AI generation so the model never sees forbidden context.
 */
export const VISIBILITY = {
  all: ALL,
  leadership: CORE,
  finance: [...EXEC, 'treasurer'],
  executive: EXEC,
};

export function allowedVisibilities(membership) {
  if (!membership) return [];
  if (membership.status === 'alumni') return ['all'];
  return Object.entries(VISIBILITY)
    .filter(([, roles]) => roles.includes(membership.role))
    .map(([v]) => v);
}

export function canViewDocument(membership, doc) {
  return !!doc && doc.orgId === membership?.orgId && allowedVisibilities(membership).includes(doc.visibility || 'all');
}
