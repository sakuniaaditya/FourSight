export function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-brand-gradient shadow-glow">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden>
          <path d="M7 10.5 16 6l9 4.5v6.7c0 5.3-3.7 9.3-9 10.6-5.3-1.3-9-5.3-9-10.6z" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="2.6" fill="#fff" />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-[1.05rem] font-bold tracking-tight text-white">
          Handover<span className="text-gradient">Vault</span>
        </span>
      )}
    </div>
  );
}
