/**
 * Compact OpenAPI 3.0 description served at GET /api/docs.
 * Human-readable reference: docs/API.md
 */
const R = [
  // [method, path, summary, permission]
  ['get', '/health', 'Health check', 'public'],
  ['post', '/auth/register', 'Register (local: returns token; Cognito: requires confirmation)', 'public'],
  ['post', '/auth/confirm', 'Confirm Cognito sign-up code', 'public'],
  ['post', '/auth/login', 'Login, returns bearer token', 'public'],
  ['post', '/auth/demo', 'One-click demo login (local mode only)', 'public'],
  ['get', '/auth/me', 'Current user, organizations and effective permissions', 'authenticated'],
  ['post', '/orgs', 'Create a society (creator becomes President)', 'authenticated'],
  ['get', '/orgs/{orgId}', 'Organization details', 'org:read'],
  ['patch', '/orgs/{orgId}', 'Update organization settings', 'org:manage'],
  ['get', '/orgs/{orgId}/members', 'List members and pending invites', 'members:read'],
  ['post', '/orgs/{orgId}/members', 'Add member / invite by email', 'members:manage'],
  ['patch', '/orgs/{orgId}/members/{userId}', 'Change role or leadership status', 'members:manage'],
  ['delete', '/orgs/{orgId}/members/{userId}', 'Remove member', 'members:manage'],
  ['get', '/orgs/{orgId}/transitions', 'Leadership transitions', 'members:read'],
  ['post', '/orgs/{orgId}/transitions', 'Start an outgoing → incoming transition', 'transitions:manage'],
  ['post', '/orgs/{orgId}/transitions/{id}/complete', 'Complete transition (outgoing becomes alumni)', 'transitions:manage'],
  ['get', '/orgs/{orgId}/audit', 'Audit log (paginated)', 'audit:read'],
  ['get', '/orgs/{orgId}/documents', 'List documents visible to caller (q, category, visibility, page)', 'documents:read'],
  ['post', '/orgs/{orgId}/documents', 'Upload (multipart: file, title, category, visibility, year, tags)', 'documents:upload'],
  ['get', '/orgs/{orgId}/documents/stats', 'Document statistics', 'documents:read'],
  ['get', '/orgs/{orgId}/documents/{docId}', 'Document metadata + extracted preview', 'documents:read + visibility'],
  ['get', '/orgs/{orgId}/documents/{docId}/download', 'Download (local stream / S3 presigned URL)', 'documents:read + visibility'],
  ['patch', '/orgs/{orgId}/documents/{docId}', 'Update title/category/visibility/tags', 'documents:upload'],
  ['delete', '/orgs/{orgId}/documents/{docId}', 'Delete document, chunks and file', 'documents:delete'],
  ['post', '/orgs/{orgId}/ai/ask', 'Ask the Society Memory (RAG, permission-filtered, cited)', 'ai:ask'],
  ['get', '/orgs/{orgId}/ai/suggestions', 'Suggested questions', 'ai:ask'],
  ['get', '/orgs/{orgId}/ai/conversations', "Caller's conversation history", 'ai:ask'],
  ['get', '/orgs/{orgId}/ai/conversations/{id}', 'Conversation with messages', 'ai:ask (owner only)'],
  ['delete', '/orgs/{orgId}/ai/conversations/{id}', 'Delete conversation', 'ai:ask (owner only)'],
  ['get', '/orgs/{orgId}/handover/overview', 'Handover progress overview', 'handover:read'],
  ['get', '/orgs/{orgId}/handover/missing', 'Missing-information detection', 'handover:read'],
  ['post', '/orgs/{orgId}/handover/generate', 'AI checklist suggestions for a role', 'handover:manage'],
  ['get', '/orgs/{orgId}/handover/checklists', 'List checklists with progress', 'handover:read'],
  ['post', '/orgs/{orgId}/handover/checklists', 'Create checklist (+ tasks)', 'handover:manage'],
  ['get', '/orgs/{orgId}/handover/checklists/{id}', 'Checklist with tasks', 'handover:read'],
  ['delete', '/orgs/{orgId}/handover/checklists/{id}', 'Delete checklist', 'handover:manage'],
  ['post', '/orgs/{orgId}/handover/checklists/{id}/tasks', 'Add task', 'handover:manage'],
  ['patch', '/orgs/{orgId}/handover/checklists/{id}/tasks/{taskId}', 'Update/assign task (members: own status only)', 'handover:task:update'],
  ['delete', '/orgs/{orgId}/handover/checklists/{id}/tasks/{taskId}', 'Delete task', 'handover:manage'],
  ['get', '/orgs/{orgId}/vendors', 'Search vendors & sponsors (q, type, category, status, sort, page)', 'vendors:read'],
  ['post', '/orgs/{orgId}/vendors', 'Create vendor/sponsor', 'vendors:write'],
  ['get', '/orgs/{orgId}/vendors/stats', 'Vendor statistics', 'vendors:read'],
  ['get', '/orgs/{orgId}/vendors/{id}', 'Vendor with engagement history', 'vendors:read'],
  ['patch', '/orgs/{orgId}/vendors/{id}', 'Update vendor', 'vendors:write'],
  ['delete', '/orgs/{orgId}/vendors/{id}', 'Delete vendor', 'vendors:delete'],
  ['post', '/orgs/{orgId}/vendors/{id}/engagements', 'Record engagement', 'vendors:write'],
  ['get', '/orgs/{orgId}/events', 'Historical & planned events', 'events:read'],
  ['post', '/orgs/{orgId}/events', 'Create event', 'events:write'],
  ['get', '/orgs/{orgId}/events/{id}', 'Event detail (budget only for finance roles)', 'events:read'],
  ['patch', '/orgs/{orgId}/events/{id}', 'Update event', 'events:write'],
  ['post', '/orgs/{orgId}/events/{id}/template', 'Create reusable template from event', 'events:write'],
  ['get', '/orgs/{orgId}/events/templates', 'Event templates', 'events:read'],
  ['post', '/orgs/{orgId}/events/templates/{templateId}/instantiate', 'Plan a new event from template', 'events:write'],
  ['get', '/orgs/{orgId}/analytics/overview', 'Dashboard & analytics aggregate', 'analytics:read'],
];

const paths = {};
for (const [method, path, summary, permission] of R) {
  paths[path] ??= {};
  paths[path][method] = {
    summary,
    'x-permission': permission,
    security: permission === 'public' ? [] : [{ bearerAuth: [] }],
    responses: { 200: { description: 'OK' }, 400: { description: 'Validation error' }, 401: { description: 'Unauthenticated' }, 403: { description: 'Forbidden' }, 404: { description: 'Not found (also returned for other tenants\' resources)' } },
  };
}

export const apiDocs = {
  openapi: '3.0.3',
  info: { title: 'Handover Vault API', version: '1.0.0', description: 'Institutional memory & leadership transition API for college societies.' },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths,
};
