import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Suspense, useEffect, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import api from "../api/axios.js";
import { BrandLockup } from "./Brand.jsx";
import Icon from "./Icon.jsx";
import { PageSkeleton } from "./Skeleton.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatShopDate, formatShopTime, useShopSettings } from "../context/ShopSettingsContext.jsx";

const links = [
  { to: "/pos", label: "Sales", short: "POS" },
  { to: "/inventory", label: "Inventory", short: "IN", admin: true },
  { to: "/reports", label: "Reports", short: "RE", admin: true },
  { to: "/customers", label: "Customers", short: "CU" },
  { to: "/settings", label: "Settings", short: "SB", admin: true },
  { to: "/sales", label: "Sales History", short: "SH" },
];

const adminLinks = [
  { to: "/suppliers", label: "Suppliers", short: "SU" },
  { to: "/users", label: "Team members", short: "TM" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { settings } = useShopSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [shift, setShift] = useState(null);
  const [shiftDialog, setShiftDialog] = useState(false);
  const [cashCount, setCashCount] = useState("");
  const [shiftError, setShiftError] = useState("");
  const [shiftBusy, setShiftBusy] = useState(false);

  useEffect(() => {
    api.get("/shifts/current").then(({ data }) => setShift(data)).catch(() => {});
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => setCurrentTime(new Date()), 30_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    const activeLink = nav?.querySelector('[aria-current="page"]');
    if (!nav || !activeLink) return;

    const navRect = nav.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    if (linkRect.left < navRect.left) {
      nav.scrollTo({ left: nav.scrollLeft + linkRect.left - navRect.left, behavior: "smooth" });
    } else if (linkRect.right > navRect.right) {
      nav.scrollTo({ left: nav.scrollLeft + linkRect.right - navRect.right, behavior: "smooth" });
    }
  }, [location.pathname]);

  const submitShift = async (event) => {
    event.preventDefault();
    setShiftBusy(true);
    setShiftError("");
    try {
      const { data } = shift
        ? await api.post("/shifts/close", { closingCash: Number(cashCount) })
        : await api.post("/shifts/open", { openingCash: Number(cashCount || 0) });
      setShift(shift ? null : data);
      setShiftDialog(false);
      setCashCount("");
    } catch (error) {
      setShiftError(error.response?.data?.message || "Could not update the shift.");
    } finally {
      setShiftBusy(false);
    }
  };
  const displayName = user?.name || "Team member";
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const currentPath = location.pathname;
  const currentPage = currentPath.startsWith("/inventory/") ? "Product details"
    : links.concat(adminLinks).find((item) => item.to === currentPath)?.label || "Sales";

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const renderLink = ({ to, label, short }) => (
    <NavLink
      key={to}
      to={to}
      className={({ isActive }) =>
        `app-sidebar-link group flex min-h-11 w-auto shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors lg:w-full${isActive ? " is-active" : ""}`
      }
    >
      <span className="app-sidebar-link-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg text-current">
        <Icon name={{ POS: "pos", IN: "inventory", RE: "reports", CU: "customers", SB: "settings", SH: "sales", SU: "suppliers", TM: "users" }[short]} className="h-5 w-5" />
      </span>
      <span>{label}</span>
    </NavLink>
  );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="app-sidebar z-10 flex w-full flex-col border-b lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <BrandLockup subtitle="Store management" className="shrink-0 px-4 py-4 lg:px-6 lg:py-6" />

        <nav ref={navRef} aria-label="Main navigation" className="app-mobile-nav flex items-center gap-1 overflow-x-auto px-3 pb-3 lg:flex-none lg:flex-col lg:items-stretch lg:gap-1.5 lg:overflow-visible lg:px-4 lg:py-3">
          <p className="app-sidebar-label hidden px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.18em] lg:block">
            Workspace
          </p>
          {links.filter((item) => !item.admin || user?.role === "admin").map(renderLink)}
          {user?.role === "admin" && (
            <>
              <p className="app-sidebar-label hidden px-3 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[0.18em] lg:block">
                Manage
              </p>
              {adminLinks.map(renderLink)}
            </>
          )}
        </nav>

        <div className="app-sidebar-profile-wrap hidden shrink-0 border-t p-4 lg:block">
          <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700"><Icon name="sun" className="h-4 w-4 text-brand" />{shift ? "Shift Open" : "Shift Closed"}</span>
              <span className={`h-2 w-2 rounded-full ${shift ? "bg-emerald-500" : "bg-slate-300"}`} />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{shift ? `Opened ${formatShopTime(shift.openedAt, settings)} · ${shift.salesCount || 0} sales` : "No shift is currently open"}</p>
            <button onClick={() => { setShiftError(""); setCashCount(""); setShiftDialog(true); }} className="mt-3 w-full rounded-lg bg-[#3979ed] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              {shift ? "Close Shift" : "Open Shift"}
            </button>
          </div>
          <div className="app-sidebar-profile flex items-center gap-3 rounded-xl p-3">
            <div className="app-sidebar-avatar grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="app-sidebar-user truncate text-sm font-medium">{displayName}</p>
              <p className="app-sidebar-role mt-0.5 text-[11px] capitalize">{user?.role || "staff"}</p>
            </div>
            <button
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="app-sidebar-logout rounded-lg p-2"
            >
              <Icon name="logout" className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="app-header flex min-h-16 items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="brand-wordmark shrink-0 text-[11px] font-bold tracking-wide sm:text-xs">KA <span className="brand-wordmark-accent">POS</span></span>
            <span aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-200" />
            <h1 className="app-header-title truncate text-sm font-semibold text-slate-800">{currentPage}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="app-header-datetime hidden items-center gap-2 text-xs xl:flex"><Icon name="calendar" className="h-4 w-4" />{formatShopDate(currentTime, settings)}<span aria-hidden="true" className="app-header-date-separator">|</span><Icon name="clock" className="h-4 w-4" />{formatShopTime(currentTime, settings)}</span>
            <button type="button" onClick={() => { setShiftError(""); setCashCount(""); setShiftDialog(true); }} aria-label={shift ? "Close cash register" : "Open cash register"} title={shift ? "Close cash register" : "Open cash register"} className="app-shift-toggle grid h-9 w-9 shrink-0 place-items-center rounded-lg border lg:hidden">
              <Icon name="pos" className="h-5 w-5" />
            </button>
            <span className="app-header-avatar grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold">{initials}</span>
            <span className="app-header-user hidden max-w-36 truncate text-xs font-medium sm:inline">{displayName}</span>
            <button onClick={handleLogout} aria-label="Log out" title="Log out" className="app-header-logout rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-red-600"><Icon name="logout" className="h-4 w-4 sm:hidden" /><span className="hidden sm:inline">Log out</span></button>
          </div>
        </header>
        <main className="min-w-0 p-4 sm:p-6 lg:p-8">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      {shiftDialog && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShiftDialog(false); }}>
        <form onSubmit={submitShift} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
          <h2 className="text-lg font-bold text-slate-900">{shift ? "Close cash register" : "Open cash register"}</h2>
          <p className="mt-1 text-sm text-slate-500">{shift ? `Expected cash: ${settings?.currency || "LKR"} ${Number(shift.expectedCash || 0).toFixed(2)} · ${shift.salesCount || 0} sales` : "Enter the starting cash in the drawer."}</p>
          <label className="mt-5 block text-sm font-medium text-slate-700">{shift ? "Counted closing cash" : "Opening cash"}
            <input type="number" min="0" step="0.01" required={!!shift} value={cashCount} onChange={(event) => setCashCount(event.target.value)} placeholder="0.00" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500" />
          </label>
          {shiftError && <p role="alert" className="mt-3 text-sm text-red-600">{shiftError}</p>}
          <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setShiftDialog(false)} className="rounded-lg border px-4 py-2 text-sm font-medium text-slate-600">Cancel</button><button disabled={shiftBusy} className="rounded-lg bg-[#3979ed] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{shiftBusy ? "Saving…" : shift ? "Close Shift" : "Open Shift"}</button></div>
        </form>
      </div>}
    </div>
  );
}
