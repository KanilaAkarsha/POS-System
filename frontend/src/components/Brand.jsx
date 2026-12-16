import { useState } from "react";

const flaticonMark = "https://cdn-icons-png.flaticon.com/512/12689/12689764.png";

export function BrandMark({ className = "h-10 w-10" }) {
  const [iconFailed, setIconFailed] = useState(false);
  return (
    <span className={`grid place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-800 p-1.5 shadow-md shadow-blue-900/20 ${className}`} aria-hidden="true">
      <span className="grid h-full w-full place-items-center rounded-lg bg-white">
        {!iconFailed ? <img src={flaticonMark} alt="" className="h-[82%] w-[82%] object-contain" onError={() => setIconFailed(true)} /> :
          <svg className="h-[76%] w-[76%] text-[#3979ed]" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="5" width="26" height="23" rx="3" /><path d="M12 11h16M12 16h8M12 21h5M15 33h10M20 28v5M27 18v5M24.5 20.5h5" /></svg>}
      </span>
    </span>
  );
}

export function BrandLockup({ subtitle, className = "" }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <BrandMark className="h-11 w-11 shrink-0" />
      <div className="min-w-0">
        <div className="brand-wordmark truncate text-lg font-bold tracking-tight">KA <span className="brand-wordmark-accent">POS</span></div>
        {subtitle && <p className="brand-subtitle mt-0.5 text-xs">{subtitle}</p>}
        <p className="brand-attribution mt-1 text-[9px] leading-tight">
          Icon by <a href="https://www.flaticon.com/authors/magnific" target="_blank" rel="noreferrer">Magnific</a> from <a href="https://www.flaticon.com/" target="_blank" rel="noreferrer">Flaticon</a>
        </p>
      </div>
    </div>
  );
}
