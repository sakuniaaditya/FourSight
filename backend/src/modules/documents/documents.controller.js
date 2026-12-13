import * as service from './documents.service.js';
import { recordAudit } from '../audit/audit.service.js';
import { uploadMetaSchema } from './documents.model.js';
import { badRequest } from '../../lib/errors.js';

export async function upload(req, res) {
  const parsed = uploadMetaSchema.safeParse(req.body || {});
  if (!parsed.success) throw badRequest('Validation failed', parsed.error.flatten());
  const doc = await service.ingestDocument({ org: req.org, user: req.user, membership: req.membership, file: req.file, meta: parsed.data });
  await recordAudit(req, 'document.uploaded', { targetType: 'document', targetId: doc.id, summary: `${doc.title} (${doc.visibility})` });
  res.status(201).json(doc);
}

export const list = async (req, res) => res.json(await service.listDocuments(req.org.id, req.membership, req.validatedQuery));
export const stats = async (req, res) => res.json(await service.documentStats(req.org.id, req.membership));
export const get = async (req, res) => res.json(await service.getDocument(req.org.id, req.membership, req.params.docId));

export async function download(req, res) {
  const { doc, url, buffer } = await service.getDownload(req.org.id, req.membership, req.params.docId);
  await recordAudit(req, 'document.downloaded', { targetType: 'document', targetId: doc.id, summary: doc.title });
  if (url) return res.json({ url, expiresIn: 300 });
  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${doc.fileName.replace(/["\\]/g, '')}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(buffer);
}

export async function update(req, res) {
  const doc = await service.updateDocument(req.org.id, req.membership, req.params.docId, req.body);
  await recordAudit(req, 'document.updated', { targetType: 'document', targetId: doc.id, summary: Object.keys(req.body).join(', ') });
  res.json(doc);
}

export async function remove(req, res) {
  const doc = await service.deleteDocument(req.org.id, req.membership, req.params.docId);
  await recordAudit(req, 'document.deleted', { targetType: 'document', targetId: doc.id, summary: doc.title });
  res.status(204).end();
}
