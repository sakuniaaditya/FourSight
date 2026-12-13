import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FileText, FileUp, Filter, Lock, Search, Trash2, UploadCloud } from 'lucide-react';
import { api, downloadDocument } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useOrgMutation, useOrgQuery } from '../hooks/useOrgApi';
import { Can } from '../components/layout/ProtectedRoute';
import { Badge, Button, Card, cx, Drawer, EmptyState, ErrorState, Input, Modal, PageHeader, Pagination, Select, Skeleton, Spinner } from '../components/ui';
import { useToast } from '../components/ui/Toast';
import { bytes, date, DOC_CATEGORIES, timeAgo, titleCase, VISIBILITY } from '../lib/format';

const MAX_MB = 10;
const ACCEPT = '.pdf,.txt,.md,.csv';
const CAT_TONE = { event_report: 'brand', budget: 'amber', policy: 'blue', procedure: 'green', sponsorship: 'rose', vendor: 'slate', handover: 'brand', meeting_minutes: 'slate', other: 'slate' };

function UploadModal({ open, onClose }) {
  const { currentOrg } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [meta, setMeta] = useState({ title: '', category: 'auto', visibility: 'all', year: new Date().getFullYear() });
  const allowedVis = Object.keys(VISIBILITY).filter((v) => {
    const r = currentOrg.role;
    if (v === 'all') return true;
    if (v === 'leadership') return r !== 'member';
    if (v === 'finance') return ['president', 'vice_president', 'treasurer'].includes(r);
    return ['president', 'vice_president'].includes(r);
  });

  const upload = useOrgMutation(
    (p) => {
      const form = new FormData();
      form.append('file', file);
      for (const [k, v] of Object.entries(meta)) if (v !== '' && v !== null) form.append(k, String(v));
      return api.upload(p('/documents'), form);
    },
    {
      invalidate: ['/documents', '/analytics'],
      onSuccess: (doc) => {
        if (doc.status === 'failed') toast.error(`Uploaded but could not extract text: ${doc.error}`);
        else toast.success(`"${doc.title}" indexed as ${titleCase(doc.category)} · ${doc.chunkCount} chunks`);
        setFile(null);
        onClose();
      },
    },
  );

  const pick = (f) => {
    if (!f) return;
    const ext = f.name.split('.').pop().toLowerCase();
    if (!['pdf', 'txt', 'md', 'csv'].includes(ext)) return toast.error('Only PDF, TXT, MD and CSV files are supported');
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`File is larger than ${MAX_MB} MB`);
    setFile(f);
    setMeta((m) => ({ ...m, title: m.title || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') }));
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload document" description="Text is extracted, categorized and indexed for the AI Society Memory." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button icon={FileUp} disabled={!file} loading={upload.isPending} onClick={() => upload.mutate()}>Upload & index</Button></>}>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
        onClick={() => inputRef.current?.click()}
        className={cx('flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition', drag ? 'border-brand-400 bg-brand-500/10' : 'border-white/10 hover:border-white/20 hover:bg-white/[0.02]')}
      >
        <UploadCloud className="mb-3 h-9 w-9 text-brand-300" />
        {file ? (
          <>
            <p className="text-sm font-medium text-white">{file.name}</p>
            <p className="text-xs text-slate-400">{bytes(file.size)}</p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-white">Drop a file or click to browse</p>
            <p className="mt-1 text-xs text-slate-400">PDF, TXT, Markdown or CSV · max {MAX_MB} MB</p>
          </>
        )}
        <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pick(e.target.files[0])} />
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Input label="Title" value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} maxLength={140} />
        </div>
        <Select label="Category" value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })} options={[{ value: 'auto', label: '✨ Auto-detect' }, ...DOC_CATEGORIES.map((c) => ({ value: c, label: titleCase(c) }))]} />
        <Select label="Visibility" value={meta.visibility} onChange={(e) => setMeta({ ...meta, visibility: e.target.value })} options={allowedVis.map((v) => ({ value: v, label: VISIBILITY[v].label }))} />
        <Input label="Year" type="number" min={2000} max={2100} value={meta.year} onChange={(e) => setMeta({ ...meta, year: e.target.value })} />
      </div>
      <p className="mt-4 flex items-start gap-2 text-xs text-slate-500"><Lock className="mt-0.5 h-3.5 w-3.5" /> Visibility controls who can open this document AND whose AI answers can use it. Never upload passwords or personal data.</p>
    </Modal>
  );
}

function DocumentDrawer({ docId, onClose }) {
  const { orgId } = useAuth();
  const toast = useToast();
  const doc = useOrgQuery(`/documents/${docId}`, null, { enabled: !!docId });
  const del = useOrgMutation((p) => api.delete(p(`/documents/${docId}`)), { invalidate: ['/documents', '/analytics'], success: 'Document deleted', onSuccess: onClose });
  const d = doc.data;
  return (
    <Drawer open={!!docId} onClose={onClose} title={d?.title || 'Document'} subtitle={d && <div className="flex flex-wrap gap-2"><Badge tone={CAT_TONE[d.category]}>{titleCase(d.category)}</Badge><Badge tone={VISIBILITY[d.visibility]?.tone}><Lock className="h-3 w-3" />{VISIBILITY[d.visibility]?.label}</Badge><Badge>{d.year}</Badge></div>}>
      {doc.isLoading && <Spinner />}
      {doc.error && <ErrorState error={doc.error} />}
      {d && (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[['File', d.fileName], ['Size', bytes(d.sizeBytes)], ['Words', d.wordCount?.toLocaleString() ?? '—'], ['Indexed chunks', d.chunkCount ?? '—'], ['Uploaded by', d.uploadedByName], ['Uploaded', date(d.createdAt)]].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <dt className="text-[11px] uppercase tracking-wider text-slate-500">{k}</dt>
                <dd className="mt-0.5 truncate text-slate-200">{v}</dd>
              </div>
            ))}
          </dl>
          {d.summary && <div><p className="label">Summary</p><p className="text-sm text-slate-300">{d.summary}</p></div>}
          <div>
            <p className="label">Extracted text preview</p>
            <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap rounded-xl border border-white/[0.06] bg-ink-950 p-4 font-sans text-xs leading-relaxed text-slate-300">{d.preview || 'No text extracted.'}</pre>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" icon={Download} onClick={() => downloadDocument(orgId, d).catch((e) => toast.error(e.message))}>Download</Button>
            <Can perm="documents:delete">
              <Button variant="danger" icon={Trash2} loading={del.isPending} onClick={() => window.confirm(`Delete "${d.title}"? It will also be removed from AI answers.`) && del.mutate()}>Delete</Button>
            </Can>
          </div>
        </div>
      )}
    </Drawer>
  );
}

export default function Documents() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState('');
  const [visibility, setVisibility] = useState('');
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const openId = params.get('doc');

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(q); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const list = useOrgQuery('/documents', { q: debounced, category, visibility, page, pageSize: 12 }, { placeholderData: (prev) => prev });
  const stats = useOrgQuery('/documents/stats');

  return (
    <div>
      <PageHeader
        eyebrow="Knowledge base"
        title="Document Library"
        description="Event reports, budgets, policies and handover notes — extracted, categorized and indexed for AI retrieval."
        actions={<Can perm="documents:upload"><Button icon={FileUp} onClick={() => setUploadOpen(true)}>Upload document</Button></Can>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Documents', stats.data?.total],
          ['Indexed', stats.data?.indexed],
          ['Searchable chunks', stats.data?.totalChunks],
          ['Words of memory', stats.data ? `${(stats.data.totalWords / 1000).toFixed(1)}k` : undefined],
        ].map(([k, v]) => (
          <Card key={k} className="py-4">
            <p className="text-xs uppercase tracking-wider text-slate-400">{k}</p>
            <p className="mt-1 font-display text-2xl font-bold text-white">{v ?? '—'}</p>
          </Card>
        ))}
      </div>

      <Card className="mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles, summaries and tags…" className="field pl-9" aria-label="Search documents" />
        </div>
        <div className="flex gap-2">
          <Filter className="mt-3 hidden h-4 w-4 text-slate-500 sm:block" />
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} placeholder="All categories" options={DOC_CATEGORIES.map((c) => ({ value: c, label: titleCase(c) }))} className="sm:w-48" />
          <Select value={visibility} onChange={(e) => { setVisibility(e.target.value); setPage(1); }} placeholder="Any visibility" options={Object.entries(VISIBILITY).map(([v, o]) => ({ value: v, label: o.label }))} className="sm:w-44" />
        </div>
      </Card>

      {list.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-44" />)}</div>
      ) : list.error ? (
        <ErrorState error={list.error} onRetry={list.refetch} />
      ) : list.data.items.length === 0 ? (
        <EmptyState icon={FileText} title="No documents found" description={debounced || category || visibility ? 'Try different filters.' : 'Upload your first event report to start building the society memory.'} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.data.items.map((d) => (
              <button key={d.id} onClick={() => setParams({ doc: d.id })} className="surface group flex flex-col p-5 text-left transition hover:-translate-y-0.5 hover:border-brand-400/20">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/[0.04] text-slate-300 ring-1 ring-white/[0.06] group-hover:text-brand-300">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {d.visibility !== 'all' && <Badge tone={VISIBILITY[d.visibility].tone} icon={Lock}>{VISIBILITY[d.visibility].label}</Badge>}
                    {d.status !== 'indexed' && <Badge tone="rose">{d.status}</Badge>}
                  </div>
                </div>
                <h3 className="line-clamp-2 text-sm font-semibold text-white">{d.title}</h3>
                <p className="mt-1.5 line-clamp-2 flex-1 text-xs text-slate-400">{d.summary}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <Badge tone={CAT_TONE[d.category]}>{titleCase(d.category)}</Badge>
                  <span>{d.fileType?.toUpperCase()} · {d.year} · {timeAgo(d.createdAt)}</span>
                </div>
              </button>
            ))}
          </div>
          <Pagination page={list.data.page} totalPages={list.data.totalPages} onChange={setPage} />
        </>
      )}

      <UploadModal open={uploadOpen} onClose={() => setUploadOpen(false)} />
      <DocumentDrawer docId={openId} onClose={() => setParams({})} />
    </div>
  );
}
