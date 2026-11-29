export function LogoMark({ className = 'size-9' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#047857" />
      <path d="M13 31 32 15l19 16" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 27v20a3 3 0 0 0 3 3h20a3 3 0 0 0 3-3V27" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M27 50V40a5 5 0 0 1 10 0v10z" fill="#10B981" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ tagline = false, light = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>
          Shiera credo <span className={light ? 'text-brand-200' : 'text-brand-700'}>Hub</span>
        </span>
        {tagline && <span className={`mt-1 text-[10px] font-semibold tracking-[0.14em] uppercase ${light ? 'text-brand-200' : 'text-brand-700'}`}>Find. Stay. Live Better.</span>}
      </span>
    </span>
  )
}
