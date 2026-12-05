import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

const links = [
  { to: "/pos", label: "Point of Sale", short: "POS" },
  { to: "/sales", label: "Sales History", short: "SH" },
  { to: "/customers", label: "Customers", short: "CU" },
];

const adminLinks = [
  { to: "/inventory", label: "Inventory", short: "IN" },
  { to: "/suppliers", label: "Suppliers", short: "SU" },
  { to: "/reports", label: "Reports", short: "RE" },
  { to: "/users", label: "Team members", short: "TM" },
  { to: "/settings", label: "Store & bills", short: "SB" },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const currentPage = [...links, ...adminLinks].find((item) => item.to === location.pathname);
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
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#1B9A72] text-sm font-black text-white shadow-lg shadow-black/10">
            P
          </div>
          <div className="min-w-0">
            <h1 className="app-sidebar-brand truncate text-sm font-bold tracking-wide">
              {import.meta.env.VITE_APP_NAME || "Shop POS"}
            </h1>
            <p className="app-sidebar-subtitle mt-0.5 text-[11px]">Store management</p>
          </div>
        </div>

        <nav aria-label="Main navigation" className="app-mobile-nav flex items-center gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:items-stretch lg:gap-1.5 lg:overflow-visible lg:px-4 lg:py-3">
          <p className="app-sidebar-label hidden px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.18em] lg:block">
            Workspace
          </p>
          {links.map(renderLink)}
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
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1B9A72]">
              Store workspace
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {currentPage?.label || "Dashboard"}
            </p>
          </div>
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
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1B9A72]" />
              {user?.role === "admin" ? "Administrator" : "Staff account"}
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main className="min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
