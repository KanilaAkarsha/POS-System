import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "../api/axios.js";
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

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { settings } = useShopSettings();
  const navigate = useNavigate();
  const [shift, setShift] = useState(null);
  const [shiftDialog, setShiftDialog] = useState(false);
  const [cashCount, setCashCount] = useState("");
  const [shiftError, setShiftError] = useState("");
  const [shiftBusy, setShiftBusy] = useState(false);

  useEffect(() => {
    api.get("/shifts/current").then(({ data }) => setShift(data)).catch(() => {});
  }, []);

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
      <span className="app-sidebar-link-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[10px] font-bold tracking-wide text-current">
        {short}
      </span>
      <span>{label}</span>
    </NavLink>
  );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="app-sidebar z-10 flex w-full flex-col border-b lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-4 py-4 lg:px-6 lg:py-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-transparent text-[#3979ed]">
            <svg viewBox="0 0 32 32" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h4l3.2 15.2a2 2 0 0 0 2 1.6h12.5a2 2 0 0 0 1.9-1.4L30 10H9"/><circle cx="13" cy="27" r="1.6"/><circle cx="25" cy="27" r="1.6"/></svg>
          </div>
          <div className="min-w-0">
            <h1 className="app-sidebar-brand truncate text-sm font-bold tracking-wide">
              Nexa POS
            </h1>
            <p className="app-sidebar-subtitle mt-0.5 text-[11px]">Store management</p>
          </div>
        </div>

        <nav aria-label="Main navigation" className="app-mobile-nav flex items-center gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:items-stretch lg:gap-1.5 lg:overflow-visible lg:px-4 lg:py-3">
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

        <div className="app-sidebar-profile-wrap hidden border-t p-4 lg:block">
          <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Cash register</span>
              <span className={`h-2 w-2 rounded-full ${shift ? "bg-emerald-500" : "bg-slate-300"}`} />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">{shift ? `${shift.salesCount || 0} sales · ${settings?.currency || "LKR"} ${Number(shift.totalSales || 0).toFixed(2)}` : "No shift is currently open"}</p>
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
              ↗
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="app-header flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[#E2E8F0] px-4 py-3 backdrop-blur sm:flex-nowrap sm:px-6 lg:px-8">
          <div className="min-w-0 flex-1" />
          <div className="flex shrink-0 items-center gap-2 text-right lg:hidden">
            <span className="hidden h-8 w-8 place-items-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-800 sm:grid">
              {initials}
            </span>
            <span className="hidden max-w-32 truncate text-xs font-medium text-slate-600 sm:inline">{displayName}</span>
            <button onClick={handleLogout} aria-label="Log out" title="Log out" className="ml-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-red-600">
              <span className="sm:hidden">↗</span>
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-2 px-2 text-xs text-slate-600 md:flex"><span>▣</span>{formatShopDate(new Date(), settings)}<span className="mx-1 text-slate-300">│</span><span>◷</span>{formatShopTime(new Date(), settings)}</span>
          </div>
        </header>
        <main className="min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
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
