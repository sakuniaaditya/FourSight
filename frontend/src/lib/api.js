/**
 * Centralized API client. Attaches the bearer token, normalizes errors into
 * ApiError and signals global sign-out on 401.
 */
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'hv.token';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const tokenStore = {
  // sessionStorage: token is dropped when the tab closes (smaller XSS/theft window than localStorage).
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t) => sessionStorage.setItem(TOKEN_KEY, t),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

async function request(method, path, { body, query, form, raw } = {}) {
  const url = new URL(BASE + path, window.location.origin);
  if (query) {
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  }
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Is the backend running?');
  }
  if (res.status === 401 && token) onUnauthorized();
  if (raw && res.ok) return res;
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data.error || {};
    throw new ApiError(res.status, e.code || 'ERROR', e.message || `Request failed (${res.status})`, e.details);
  }
  return data;
}

export const api = {
  get: (p, query) => request('GET', p, { query }),
  post: (p, body) => request('POST', p, { body }),
  patch: (p, body) => request('PATCH', p, { body }),
  delete: (p) => request('DELETE', p),
  upload: (p, form) => request('POST', p, { form }),
  raw: (p) => request('GET', p, { raw: true }),
};

/** Download a document: S3 mode returns a presigned URL, local mode streams the file. */
export async function downloadDocument(orgId, doc) {
  const res = await api.raw(`/orgs/${orgId}/documents/${doc.id}/download`);
  const type = res.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const { url } = await res.json();
    window.open(url, '_blank', 'noopener');
    return;
  }
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href, download: doc.fileName });
  a.click();
  URL.revokeObjectURL(href);
}
