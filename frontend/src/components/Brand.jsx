export function BrandLockup({ subtitle, className = "" }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="brand-wordmark truncate text-lg font-bold tracking-tight">KA <span className="brand-wordmark-accent">POS</span></div>
      {subtitle && <p className="brand-subtitle mt-0.5 text-xs">{subtitle}</p>}
    </div>
  );
}
