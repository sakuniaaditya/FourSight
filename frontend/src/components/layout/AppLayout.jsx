import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpenText,
  Brain,
  Building2,
  CalendarRange,
  ChevronDown,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Avatar, cx } from '../ui';
import { Logo } from './Logo';

const NAV = [
  { section: 'Workspace' },
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/memory', label: 'AI Society Memory', icon: Brain, highlight: true },
  { to: '/app/documents', label: 'Document Library', icon: BookOpenText },
  { to: '/app/handover', label: 'Handover', icon: ClipboardCheck },
  { to: '/app/vendors', label: 'Vendors & Sponsors', icon: Store },
  { to: '/app/events', label: 'Events & History', icon: CalendarRange },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { section: 'Organization' },
  { to: '/app/members', label: 'Members', icon: Users },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

function Sidebar({ onNavigate }) {
  const { currentOrg, organizations, setOrgId, mode, aiProvider } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-5">
        <Logo />
      </div>
      <div className="relative px-3">
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 text-left transition hover:bg-white/[0.06]">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-electric-500/15 text-electric-300">
            <Building2 className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-white">{currentOrg?.name}</span>
            <span className="block truncate text-xs text-slate-400">{currentOrg?.roleLabel}{currentOrg?.leadershipStatus === 'incoming' ? ' · Incoming' : currentOrg?.leadershipStatus === 'outgoing' ? ' · Outgoing' : ''}</span>
          </span>
          {organizations.length > 1 && <ChevronDown className="h-4 w-4 text-slate-500" />}
        </button>
        {open && organizations.length > 1 && (
          <div className="absolute left-3 right-3 top-full z-20 mt-1 rounded-xl border border-white/10 bg-ink-800 p-1 shadow-xl">
            {organizations.map((o) => (
              <button key={o.id} onClick={() => { setOrgId(o.id); setOpen(false); }} className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/5">
                {o.name}
                <span className="block text-xs text-slate-500">{o.roleLabel}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <nav className="mt-4 flex-1 space-y-0.5 overflow-y-auto px-3">
        {NAV.map((item, i) =>
          item.section ? (
            <p key={i} className="px-3 pb-1.5 pt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              {item.section}
            </p>
          ) : (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cx(
                  'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
                  isActive ? 'bg-gradient-to-r from-brand-500/20 to-electric-500/5 text-white ring-1 ring-inset ring-brand-400/20' : 'text-slate-400 hover:bg-white/[0.04] hover:text-white',
                )
              }
            >
              <item.icon className={cx('h-[18px] w-[18px]', item.highlight && 'text-brand-300')} />
              <span className="flex-1">{item.label}</span>
              {item.highlight && <span className="rounded-md bg-brand-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-brand-200">AI</span>}
            </NavLink>
          ),
        )}
      </nav>
      <div className="m-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className={cx('h-2 w-2 rounded-full', mode === 'aws' ? 'bg-emerald-400' : 'bg-amber-400')} />
          {mode === 'aws' ? 'AWS mode' : 'Local demo mode'}
        </div>
        <p className="mt-1 text-slate-500">AI: {aiProvider === 'bedrock' ? 'Amazon Bedrock' : 'Local grounded engine'}</p>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-ink-950">
      <div className="pointer-events-none fixed inset-0 bg-radial-fade" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/[0.06] bg-ink-900/70 backdrop-blur-xl lg:block">
        <Sidebar />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-white/10 bg-ink-900">
            <button className="absolute right-3 top-5 text-slate-400" onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
      <div className="relative lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/[0.06] bg-ink-950/70 px-4 backdrop-blur-xl sm:px-8">
          <button className="text-slate-300 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          {location.pathname !== '/app/memory' && (
            <button onClick={() => navigate('/app/memory')} className="hidden items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-sm text-slate-400 transition hover:border-brand-400/30 hover:text-white md:flex">
              <Brain className="h-4 w-4 text-brand-300" />
              Ask the Society Memory…
            </button>
          )}
          <div className="flex items-center gap-3 border-l border-white/[0.06] pl-3">
            <Avatar name={user?.name} size="sm" />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-white">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
            <button onClick={() => { logout(); navigate('/login'); }} className="rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white" title="Sign out" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] animate-fade-up px-4 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
