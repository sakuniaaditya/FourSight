import { Fragment, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, Brain, FileText, Lock, MessageSquarePlus, ShieldCheck, Sparkles, Trash2, TriangleAlert } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useOrgMutation, useOrgQuery } from '../hooks/useOrgApi';
import { useToast } from '../components/ui/Toast';
import { Badge, Button, cx, Drawer, Skeleton } from '../components/ui';
import { timeAgo, titleCase } from '../lib/format';

const CONF = { high: ['green', 'High confidence'], medium: ['blue', 'Medium confidence'], low: ['amber', 'Low confidence'], none: ['rose', 'Insufficient information'] };

/** Renders an answer: bullet lines + clickable [n] citation markers. */
function AnswerText({ text, onCite }) {
  const renderInline = (line) =>
    line.split(/(\[\d+\])/g).map((part, i) => {
      const m = part.match(/^\[(\d+)\]$/);
      if (!m) return <Fragment key={i}>{part.replace(/\*\*(.+?)\*\*/g, '$1')}</Fragment>;
      return (
        <button key={i} onClick={() => onCite(Number(m[1]))} className="mx-0.5 inline-grid h-[18px] min-w-[18px] place-items-center rounded-md bg-electric-500/15 px-1 align-text-top text-[10px] font-bold text-electric-300 transition hover:bg-electric-500/30" aria-label={`Source ${m[1]}`}>
          {m[1]}
        </button>
      );
    });
  const lines = text.split('\n').filter((l) => l.trim());
  const bullets = lines.filter((l) => /^[-*•]\s/.test(l));
  const prose = lines.filter((l) => !/^[-*•]\s/.test(l));
  return (
    <div className="space-y-3 text-[0.94rem] leading-relaxed text-slate-200">
      {prose.map((p, i) => (
        <p key={i}>{renderInline(p)}</p>
      ))}
      {bullets.length > 0 && (
        <ul className="space-y-2">
          {bullets.map((b, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
              <span>{renderInline(b.replace(/^[-*•]\s/, ''))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AssistantMessage({ msg, onOpenSource }) {
  const [tone, label] = CONF[msg.confidence] || CONF.none;
  return (
    <div className="flex animate-fade-up gap-3">
      <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-gradient shadow-glow">
        <Brain className="h-4 w-4 text-white" />
      </span>
      <div className="min-w-0 flex-1">
        <div className={cx('rounded-2xl rounded-tl-md border p-4', msg.insufficient ? 'border-amber-400/20 bg-amber-500/[0.04]' : 'border-white/[0.06] bg-ink-850')}>
          {msg.insufficient && <TriangleAlert className="mb-2 h-4 w-4 text-amber-400" />}
          <AnswerText text={msg.answer} onCite={(ref) => onOpenSource(msg.citations.find((c) => c.ref === ref))} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <Badge tone={tone}>{label}</Badge>
          <span className="flex items-center gap-1 text-slate-500">
            <ShieldCheck className="h-3 w-3" /> Searched {msg.searchedDocuments} document{msg.searchedDocuments === 1 ? '' : 's'} you can access
          </span>
          {msg.provider && <span className="text-slate-600">· {msg.provider === 'bedrock' ? 'Amazon Bedrock' : msg.provider === 'local-fallback' ? 'Local fallback' : 'Local grounded engine'}</span>}
        </div>
        {msg.citations.length > 0 && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {msg.citations.map((c) => (
              <button key={c.ref} onClick={() => onOpenSource(c)} className="group flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-left transition hover:border-electric-400/30 hover:bg-electric-500/[0.04]">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-electric-500/15 text-[11px] font-bold text-electric-300">{c.ref}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-100 group-hover:text-white">{c.title}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {titleCase(c.category)} · {c.year}
                    {c.section ? ` · ${c.section}` : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Memory() {
  const { orgId, currentOrg } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(null);
  const [source, setSource] = useState(null);
  const endRef = useRef(null);

  const suggestions = useOrgQuery('/ai/suggestions');
  const conversations = useOrgQuery('/ai/conversations');

  const deleteConv = useOrgMutation((p, id) => api.delete(p(`/ai/conversations/${id}`)), { invalidate: ['/ai/conversations'], success: 'Conversation deleted' });

  const ask = useMutation({
    mutationFn: (question) => api.post(`/orgs/${orgId}/ai/ask`, { question, conversationId }),
    onMutate: (q) => setPending(q),
    onSuccess: (res) => {
      setConversationId(res.conversationId);
      setMessages((m) => [...m, res]);
      qc.invalidateQueries({ predicate: (q) => q.queryKey[2] === '/ai/conversations' });
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => setPending(null),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, pending]);

  const submit = (q) => {
    const question = (q ?? input).trim();
    if (question.length < 3 || ask.isPending) return;
    setInput('');
    ask.mutate(question);
  };

  const openConversation = async (id) => {
    try {
      const c = await api.get(`/orgs/${orgId}/ai/conversations/${id}`);
      setConversationId(c.id);
      setMessages(c.messages);
    } catch (e) {
      toast.error(e.message);
    }
  };

  const newChat = () => {
    setConversationId(null);
    setMessages([]);
  };

  return (
    <div className="-mx-4 -my-8 flex h-[calc(100vh-4rem)] sm:-mx-8">
      {/* History */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-white/[0.06] bg-ink-900/40 p-4 md:flex">
        <Button variant="secondary" icon={MessageSquarePlus} onClick={newChat} className="w-full">New conversation</Button>
        <p className="mb-2 mt-6 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">History</p>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {conversations.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}
          {conversations.data?.items?.length === 0 && <p className="px-1 text-xs text-slate-500">Your questions will appear here. Only you can see your history.</p>}
          {conversations.data?.items?.map((c) => (
            <div key={c.id} className={cx('group flex items-center gap-1 rounded-lg transition', c.id === conversationId ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]')}>
              <button onClick={() => openConversation(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
                <span className="block truncate text-sm text-slate-200">{c.title}</span>
                <span className="text-[11px] text-slate-500">{c.messageCount} msg · {timeAgo(c.updatedAt)}</span>
              </button>
              <button onClick={() => { deleteConv.mutate(c.id); if (c.id === conversationId) newChat(); }} className="mr-1 rounded p-1.5 text-slate-600 opacity-0 transition hover:text-rose-400 group-hover:opacity-100" aria-label="Delete conversation">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-slate-400">
          <Lock className="mb-1 h-3.5 w-3.5 text-brand-300" />
          Answers only use documents your role ({currentOrg.roleLabel}) can access, and always cite sources.
        </div>
      </aside>

      {/* Chat */}
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-10">
          <div className="mx-auto max-w-3xl space-y-8">
            {messages.length === 0 && !pending && (
              <div className="pt-6 text-center sm:pt-14">
                <span className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-brand-gradient shadow-glow">
                  <Brain className="h-7 w-7 text-white" />
                </span>
                <h1 className="text-2xl font-bold sm:text-3xl">AI Society Memory</h1>
                <p className="mx-auto mt-2 max-w-lg text-sm text-slate-400">Ask about past events, vendors, sponsors, budgets and lessons learned. Every answer is grounded in {currentOrg.name}&apos;s documents — with citations.</p>
                <div className="mt-8 grid gap-2 text-left sm:grid-cols-2">
                  {(suggestions.data?.items || []).map((s) => (
                    <button key={s} onClick={() => submit(s)} className="group flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-sm text-slate-300 transition hover:border-brand-400/30 hover:bg-brand-500/[0.05] hover:text-white">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className="space-y-5">
                <div className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-brand-500/30 to-brand-600/20 px-4 py-2.5 text-sm text-white ring-1 ring-inset ring-brand-400/20">{m.question}</p>
                </div>
                <AssistantMessage msg={m} onOpenSource={setSource} />
              </div>
            ))}

            {pending && (
              <div className="space-y-5">
                <div className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-brand-500/30 to-brand-600/20 px-4 py-2.5 text-sm text-white">{pending}</p>
                </div>
                <div className="flex gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-gradient"><Brain className="h-4 w-4 text-white" /></span>
                  <div className="rounded-2xl rounded-tl-md border border-white/[0.06] bg-ink-850 px-4 py-3 text-sm text-slate-400">
                    <span className="mr-2">Searching permitted documents</span>
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="mx-0.5 inline-block h-1.5 w-1.5 animate-pulse-dot rounded-full bg-brand-300" style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>

        <div className="border-t border-white/[0.06] bg-ink-950/80 px-4 py-4 backdrop-blur sm:px-10">
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-white/10 bg-ink-850 p-2 focus-within:border-brand-400/40 focus-within:ring-2 focus-within:ring-brand-500/20">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
              rows={1}
              maxLength={500}
              placeholder="Ask the society's memory… e.g. Which vendor handled last year's annual fest?"
              className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
              aria-label="Question"
            />
            <Button type="submit" disabled={input.trim().length < 3} loading={ask.isPending} className="h-11 w-11 !px-0" aria-label="Ask">
              {!ask.isPending && <ArrowUp className="h-4 w-4" />}
            </Button>
          </form>
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-600">The assistant answers only from your society&apos;s records and says so when they don&apos;t contain the answer.</p>
        </div>
      </section>

      <Drawer open={!!source} onClose={() => setSource(null)} title={source?.title || ''} subtitle={source && <div className="flex gap-2"><Badge tone="blue">Source {source.ref}</Badge><Badge>{titleCase(source.category)}</Badge><Badge>{source.year}</Badge></div>}>
        {source && (
          <div className="space-y-4">
            {source.section && <p className="text-xs uppercase tracking-wider text-slate-500">Section · {source.section}</p>}
            <blockquote className="whitespace-pre-wrap rounded-xl border-l-2 border-electric-400 bg-electric-500/[0.04] p-4 text-sm leading-relaxed text-slate-200">{source.excerpt}</blockquote>
            <a href={`/app/documents?doc=${source.documentId}`} className="inline-flex items-center gap-2 text-sm text-brand-300 hover:text-brand-200">
              <FileText className="h-4 w-4" /> Open in Document Library
            </a>
          </div>
        )}
      </Drawer>
    </div>
  );
}
