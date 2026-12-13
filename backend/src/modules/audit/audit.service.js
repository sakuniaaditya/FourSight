import { repos } from '../../db/orgRepository.js';
import { newId, nowIso } from '../../lib/ids.js';
import { logger } from '../../lib/logger.js';
import { paginate } from '../../lib/pagination.js';

/**
 * Records sensitive operations (uploads, deletions, role changes, transitions, AI queries).
 * Never stores document content or secrets — only identifiers and short summaries.
 */
export async function recordAudit(req, action, { targetType, targetId, summary, meta } = {}) {
  const orgId = req.org?.id || meta?.orgId;
  if (!orgId) return;
  const entry = {
    id: newId('aud'),
    orgId,
    action,
    actorId: req.user?.id,
    actorName: req.user?.name,
    targetType,
    targetId,
    summary,
    ip: req.ip,
    requestId: req.id,
    createdAt: nowIso(),
  };
  try {
    await repos.audit.put(orgId, entry);
    logger.info('audit', { action, orgId, actorId: entry.actorId, targetType, targetId });
  } catch (err) {
    logger.error('audit_write_failed', { err, action });
  }
}

export async function listAudit(orgId, { page, pageSize, action }) {
  const all = (await repos.audit.list(orgId)).reverse();
  return paginate(action ? all.filter((a) => a.action === action) : all, { page, pageSize });
}
