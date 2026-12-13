import { unsupported, badRequest } from '../../lib/errors.js';

let pdfjsPromise;
const loadPdfjs = () => (pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs'));

export const ALLOWED_TYPES = {
  pdf: { mime: ['application/pdf'], label: 'PDF' },
  txt: { mime: ['text/plain'], label: 'Text' },
  md: { mime: ['text/markdown', 'text/x-markdown', 'text/plain'], label: 'Markdown' },
  csv: { mime: ['text/csv', 'application/vnd.ms-excel', 'text/plain'], label: 'CSV' },
};

export const CATEGORIES = [
  'event_report',
  'budget',
  'policy',
  'procedure',
  'vendor',
  'sponsorship',
  'meeting_minutes',
  'handover',
  'other',
];

/**
 * Validates extension, declared MIME type AND magic bytes. Rejects binaries
 * masquerading as text and executables renamed to .pdf.
 */
export function validateFile(file) {
  if (!file) throw badRequest('A file is required');
  const name = file.originalname || '';
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const spec = ALLOWED_TYPES[ext];
  if (!spec) throw unsupported(`Unsupported file type .${ext || '?'} — allowed: ${Object.keys(ALLOWED_TYPES).join(', ')}`);
  if (file.mimetype && !spec.mime.includes(file.mimetype) && file.mimetype !== 'application/octet-stream') {
    throw unsupported(`MIME type ${file.mimetype} does not match .${ext}`);
  }
  const buf = file.buffer;
  if (!buf?.length) throw badRequest('File is empty');
  if (ext === 'pdf') {
    if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw unsupported('File is not a valid PDF');
  } else {
    // Text formats: reject NUL bytes (binary content) and invalid UTF-8.
    const sample = buf.subarray(0, 8192);
    if (sample.includes(0)) throw unsupported('Text file contains binary data');
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      throw unsupported('Text file must be UTF-8 encoded');
    }
  }
  return { ext, safeName: sanitizeFilename(name) };
}

export function sanitizeFilename(name) {
  const base = name.split(/[\\/]/).pop() || 'document';
  return base.replace(/[^\w.\- ()]/g, '_').replace(/\.{2,}/g, '.').slice(0, 120);
}

export async function extractText(buffer, ext) {
  if (ext === 'pdf') {
    const pdfjs = await loadPdfjs();
    // No scripting, no remote fonts, no eval: parse only.
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      verbosity: 0,
    }).promise;
    const maxPages = Math.min(doc.numPages, 300);
    const pages = [];
    for (let i = 1; i <= maxPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let line = '';
      const lines = [];
      for (const item of content.items) {
        line += item.str;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
        } else if (item.str && !item.str.endsWith(' ')) line += ' ';
      }
      if (line.trim()) lines.push(line);
      pages.push(lines.join('\n'));
    }
    await doc.destroy();
    return { text: normalize(pages.join('\n\n')), pages: doc.numPages };
  }
  return { text: normalize(buffer.toString('utf8')), pages: 1 };
}

const normalize = (t) =>
  t
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const CATEGORY_KEYWORDS = {
  event_report: ['event report', 'post-event', 'attendance', 'footfall', 'what went well', 'lessons learned', 'retrospective'],
  budget: ['budget', 'expense', 'expenditure', 'income', 'balance', 'reimbursement', '₹', 'inr', 'cost breakdown'],
  policy: ['policy', 'code of conduct', 'constitution', 'must not', 'prohibited', 'compliance', 'bylaw'],
  procedure: ['procedure', 'step 1', 'checklist', 'sop', 'how to', 'process for', 'timeline'],
  vendor: ['vendor', 'supplier', 'quotation', 'caterer', 'sound', 'lighting', 'invoice'],
  sponsorship: ['sponsor', 'sponsorship', 'mou', 'title partner', 'brand visibility', 'deliverables'],
  meeting_minutes: ['minutes', 'agenda', 'attendees', 'action items', 'meeting'],
  handover: ['handover', 'handing over', 'successor', 'transition', 'responsibilities'],
};

/** Keyword-weighted classifier (deterministic, works offline). */
export function categorize(text, title = '') {
  const hay = `${title}\n${title}\n${text.slice(0, 6000)}`.toLowerCase();
  let best = 'other';
  let bestScore = 0;
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = words.reduce((s, w) => s + (hay.split(w).length - 1), 0);
    if (score > bestScore) {
      best = cat;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Split into ~700 char chunks on paragraph/sentence boundaries with overlap,
 * keeping the nearest preceding heading as section context for citations.
 */
export function chunkText(text, { size = 700, overlap = 120 } = {}) {
  const paras = text.split(/\n{2,}|\n(?=#)/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let current = '';
  let section = null;
  let currentSection = null;
  const flush = () => {
    if (current.trim()) chunks.push({ text: current.trim(), section: currentSection });
  };
  for (const p of paras) {
    // H1 is the document title; sections start at H2.
    const heading = p.match(/^#{2,6}\s+(.+)$/m);
    if (heading && p.length < 120) section = heading[1].trim();
    if ((current + '\n\n' + p).length > size && current) {
      flush();
      current = current.slice(-overlap).replace(/^\S*\s/, '') + '\n\n' + p;
      currentSection = section;
    } else {
      if (!current) currentSection = section;
      current = current ? `${current}\n\n${p}` : p;
    }
    while (current.length > size * 1.6) {
      const cut = current.lastIndexOf('. ', size) > size / 2 ? current.lastIndexOf('. ', size) + 1 : size;
      chunks.push({ text: current.slice(0, cut).trim(), section: currentSection });
      current = current.slice(Math.max(0, cut - overlap));
    }
  }
  flush();
  return chunks.map((c, index) => ({ ...c, index }));
}

export function summarize(text, maxLen = 220) {
  const firstPara = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/^#+\s*/, '').trim())
    .find((p) => p.length > 60);
  const s = firstPara || text;
  return s.length > maxLen ? `${s.slice(0, maxLen).replace(/\s+\S*$/, '')}…` : s;
}
