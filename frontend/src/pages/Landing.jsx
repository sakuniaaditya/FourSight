import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { ArrowRight, Brain, CheckCircle2, ClipboardCheck, FileSearch, Lock, ShieldCheck, Sparkles, Store, Zap } from 'lucide-react';
import { Logo } from '../components/layout/Logo';
import { Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { api } from '../lib/api';

const FEATURES = [
  { icon: Brain, title: 'AI Society Memory', body: 'Ask anything about past events, vendors and decisions. Every answer is grounded in your documents with citations — and refuses when the records are silent.' },
  { icon: ClipboardCheck, title: 'Intelligent Handover', body: 'Role-specific checklists generated from previous events and lessons learned. Assign owners, set deadlines, track progress.' },
  { icon: Store, title: 'Vendor & Sponsor Vault', body: 'Contacts, pricing, engagement history and notes that belong to the society — not to whoever graduated last year.' },
  { icon: FileSearch, title: 'Document intelligence', body: 'Upload PDFs and reports. Text is extracted, categorized and indexed automatically for semantic retrieval.' },
  { icon: ShieldCheck, title: 'Secure by design', body: 'Strict tenant isolation, role-based access and permission-aware retrieval: the AI only reads what you are allowed to read.' },
  { icon: Zap, title: 'Serverless on AWS', body: 'Bedrock Knowledge Bases, S3 Vectors, Lambda, DynamoDB, Cognito and KMS — deployed with CDK.' },
];

export default function Landing() {
  const { signIn, token } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const demo = async () => {
    setLoading(true);
    try {
      await signIn(await api.post('/auth/demo', { persona: 'incoming_president' }));
      navigate('/app');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      <div className="pointer-events-none absolute inset-0 grid-bg" />
      <div className="pointer-events-none absolute left-1/2 top-[-20%] h-[640px] w-[900px] -translate-x-1/2 rounded-full bg-brand-600/25 blur-[140px]" />
      <div className="pointer-events-none absolute right-[-10%] top-[30%] h-[400px] w-[400px] rounded-full bg-electric-500/10 blur-[120px]" />

      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {token ? (
            <Button onClick={() => navigate('/app')} size="sm">Open dashboard</Button>
          ) : (
            <>
              <Link to="/login" className="px-3 py-2 text-sm text-slate-300 hover:text-white">Sign in</Link>
              <Button size="sm" variant="secondary" onClick={() => navigate('/register')}>Get started</Button>
            </>
          )}
        </nav>
      </header>

      <section className="relative z-10 mx-auto max-w-5xl px-6 pb-20 pt-16 text-center sm:pt-24">
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-brand-400/25 bg-brand-500/10 px-3.5 py-1.5 text-xs font-medium text-brand-200">
          <Sparkles className="h-3.5 w-3.5" /> Institutional memory for college societies
        </div>
        <h1 className="font-display text-4xl font-extrabold leading-[1.05] sm:text-6xl md:text-7xl">
          Leaders graduate.
          <br />
          <span className="text-gradient">Knowledge shouldn&apos;t.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base text-slate-400 sm:text-lg">
          Handover Vault captures your society&apos;s vendors, sponsors, event playbooks and hard-won lessons — and hands them to the next team with an AI that cites its sources.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" onClick={demo} loading={loading} className="min-w-[240px]">
            Try the live demo <ArrowRight className="h-4 w-4" />
          </Button>
          <Button size="lg" variant="secondary" onClick={() => navigate('/register')}>
            Create your society
          </Button>
        </div>
        <p className="mt-4 text-xs text-slate-500">One click · signs you in as Riya, the incoming President of the fictional Aurora Society</p>

        <div className="glass relative mx-auto mt-16 max-w-3xl p-5 text-left shadow-glow">
          <div className="mb-4 flex items-center gap-2 text-xs text-slate-400">
            <Brain className="h-4 w-4 text-brand-300" /> AI Society Memory
          </div>
          <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-brand-500/20 px-4 py-2.5 text-sm text-white">
            Which vendor handled last year&apos;s annual fest?
          </div>
          <div className="mt-3 max-w-[90%] rounded-2xl rounded-bl-md border border-white/[0.06] bg-ink-850 px-4 py-3 text-sm text-slate-200">
            The annual fest sound, stage and lighting was handled by <b className="text-white">Pulsewave Productions</b>, coordinated by Rohan Das.{' '}
            <span className="rounded bg-electric-500/15 px-1.5 text-xs font-semibold text-electric-300">1</span>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="chip border-white/10 bg-white/[0.04] text-slate-300">📄 Spectra 2026 — Annual Fest Post-Event Report</span>
              <span className="chip border-emerald-400/30 bg-emerald-500/10 text-emerald-300">High confidence</span>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-7xl px-6 pb-24">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="surface group p-6 transition hover:-translate-y-0.5 hover:border-brand-400/20">
              <span className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-brand-500/10 text-brand-300 transition group-hover:bg-brand-500/20">
                <f.icon className="h-5 w-5" />
              </span>
              <h3 className="text-base font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.body}</p>
            </div>
          ))}
        </div>

        <div className="surface mt-12 grid items-center gap-8 p-8 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">The handover problem, solved</h2>
            <p className="mt-3 text-sm text-slate-400">Every year, outgoing leaders take vendor contacts, sponsor relationships and lessons learned with them. Incoming teams repeat the same mistakes. Handover Vault keeps it all with the society.</p>
          </div>
          <ul className="space-y-3 text-sm">
            {['Grounded answers with document citations', 'Permission-aware retrieval — finance stays with finance', 'Missing-information detection before seniors leave', 'Outgoing leaders become read-only alumni, not data owners'].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span className="text-slate-300">{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/[0.06] py-8 text-center text-xs text-slate-500">
        <Lock className="mr-1 inline h-3 w-3" /> All demo data is fictional. Built for AWS Track 7.
      </footer>
    </div>
  );
}
