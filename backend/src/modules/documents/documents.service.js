import { config } from '../../config/env.js';
import { repos } from '../../db/orgRepository.js';
import { forbidden, notFound } from '../../lib/errors.js';
import { newId, nowIso } from '../../lib/ids.js';
import { logger } from '../../lib/logger.js';
import { matchesText, paginate } from '../../lib/pagination.js';
import { allowedVisibilities, canViewDocument } from '../../security/permissions.js';
import { getStorage } from '../../storage/index.js';
import { startIngestion } from '../../ai/bedrockRetriever.js';
import { categorize, chunkText, extractText, summarize, validateFile } from './processing.js';

/** IDs of documents this membership may read. Computed BEFORE any retrieval. */
export async function allowedDocumentIds(orgId, membership) {
  const docs = await repos.documents.list(orgId);
  return new Set(docs.filter((d) => d.status === 'indexed' && canViewDocument(membership, d)).map((d) => d.id));
}

export async function ingestDocument({ org, user, membership, file, meta }) {
  const { ext, safeName } = validateFile(file);
  const visibility = meta.visibility || org.settings?.defaultDocumentVisibility || 'all';
  if (membership && !allowedVisibilities(membership).includes(visibility)) {
    throw forbidden(`You cannot upload documents with "${visibility}" visibility`);
  }

  const id = newId('doc');
  const storageKey = `orgs/${org.id}/documents/${id}/${safeName}`;
  const doc = {
    id,
    orgId: org.id,
    title: meta.title || safeName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
    fileName: safeName,
    fileType: ext,
    mimeType: file.mimetype || 'application/octet-stream',
    sizeBytes: file.buffer.length,
    storageKey,
    visibility,
    year: meta.year || new Date().getFullYear(),
    eventId: meta.eventId || null,
    tags: meta.tags || [],
    uploadedBy: user.id,
    uploadedByName: user.name,
    status: 'processing',
    createdAt: nowIso(),
  };

  await getStorage().put(storageKey, file.buffer, doc.mimeType);
  await repos.documents.put(org.id, doc);

  try {
    const { text, pages } = await extractText(file.buffer, ext);
    if (!text || text.length < 20) throw new Error('No extractable text (scanned PDFs need OCR)');
    const chunks = chunkText(text);
    for (const c of chunks) {
      await repos.chunks.put(org.id, { ...c, documentId: id, docYear: doc.year, orgId: org.id });
    }
    Object.assign(doc, {
      category: meta.category && meta.category !== 'auto' ? meta.category : categorize(text, doc.title),
      summary: summarize(text),
      pages,
      wordCount: text.split(/\s+/).length,
      chunkCount: chunks.length,
      preview: text.slice(0, 2000),
      status: 'indexed',
      indexedAt: nowIso(),
    });

    if (config.isAws) {
      await getStorage().putKbMetadata(storageKey, { orgId: org.id, documentId: id, visibility, category: doc.category, year: doc.year });
      doc.ingestionJobId = await startIngestion().catch((err) => {
        logger.warn('kb_ingestion_start_failed', { err: err.message });
        return null;
      });
    }
  } catch (err) {
    logger.warn('document_processing_failed', { documentId: id, err: err.message });
    Object.assign(doc, { status: 'failed', error: err.message, category: doc.category || 'other' });
  }
  await repos.documents.put(org.id, doc);
  return publicDoc(doc);
}

export async function listDocuments(orgId, membership, query) {
  const docs = (await repos.documents.list(orgId))
    .filter((d) => canViewDocument(membership, d))
    .filter((d) => !query.category || d.category === query.category)
    .filter((d) => !query.visibility || d.visibility === query.visibility)
    .filter((d) => matchesText([d.title, d.summary, d.fileName, ...(d.tags || [])], query.q))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(publicDoc);
  return paginate(docs, query);
}

/** Returns the document only if the caller may see it; otherwise a 404 (no existence leak). */
export async function getViewableDocument(orgId, membership, docId) {
  const doc = await repos.documents.get(orgId, docId);
  if (!doc || !canViewDocument(membership, doc)) throw notFound('Document');
  return doc;
}

export async function getDocument(orgId, membership, docId) {
  const doc = await getViewableDocument(orgId, membership, docId);
  return { ...publicDoc(doc), preview: doc.preview };
}

export async function getDownload(orgId, membership, docId) {
  const doc = await getViewableDocument(orgId, membership, docId);
  const url = await getStorage().getDownloadUrl(doc.storageKey, doc.fileName);
  if (url) return { doc, url };
  const buffer = await getStorage().get(doc.storageKey);
  if (!buffer) throw notFound('File');
  return { doc, buffer };
}

export async function updateDocument(orgId, membership, docId, patch) {
  const doc = await getViewableDocument(orgId, membership, docId);
  if (patch.visibility && !allowedVisibilities(membership).includes(patch.visibility)) throw forbidden();
  const updated = { ...doc, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)), updatedAt: nowIso() };
  await repos.documents.put(orgId, updated);
  if (patch.visibility && config.isAws) {
    await getStorage().putKbMetadata(doc.storageKey, { orgId, documentId: doc.id, visibility: updated.visibility, category: updated.category, year: updated.year });
    await startIngestion().catch(() => null);
  }
  return publicDoc(updated);
}

export async function deleteDocument(orgId, membership, docId) {
  const doc = await getViewableDocument(orgId, membership, docId);
  for (const c of await repos.chunks.list(orgId, `${docId}#`)) await repos.chunks.remove(orgId, c);
  await getStorage().delete(doc.storageKey);
  if (config.isAws) {
    await getStorage().deleteKbMetadata(doc.storageKey);
    await startIngestion().catch(() => null);
  }
  await repos.documents.remove(orgId, doc);
  return doc;
}

export async function documentStats(orgId, membership) {
  const docs = (await repos.documents.list(orgId)).filter((d) => canViewDocument(membership, d));
  const byCategory = {};
  for (const d of docs) byCategory[d.category] = (byCategory[d.category] || 0) + 1;
  return {
    total: docs.length,
    indexed: docs.filter((d) => d.status === 'indexed').length,
    failed: docs.filter((d) => d.status === 'failed').length,
    totalChunks: docs.reduce((s, d) => s + (d.chunkCount || 0), 0),
    totalWords: docs.reduce((s, d) => s + (d.wordCount || 0), 0),
    byCategory,
  };
}

export function publicDoc(d) {
  // eslint-disable-next-line no-unused-vars
  const { preview, storageKey, ...rest } = d;
  return rest;
}
