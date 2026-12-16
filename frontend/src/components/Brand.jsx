export function BrandMark({ className = "h-10 w-10" }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx="12" fill="#3979ed" />
      <path d="M12 28V12l16 16V12" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 31h20" stroke="#b9d1ff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function BrandLockup({ subtitle, className = "" }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <BrandMark className="h-11 w-11 shrink-0" />
      <div className="min-w-0">
        <div className="brand-wordmark truncate text-lg font-bold tracking-tight">Nexa POS</div>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}
