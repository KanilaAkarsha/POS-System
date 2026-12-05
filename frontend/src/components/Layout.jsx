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
        `group flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
          isActive
            ? "bg-[#1B9A72]/20 text-[#8de0bd]"
            : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
        }`
      }
    >
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.06] text-[10px] font-bold tracking-wide text-current group-hover:bg-white/10">
        {short}
      </span>
      <span>{label}</span>
    </NavLink>
  );

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="z-10 flex w-full flex-col border-b border-[#233d5b] bg-[#142D4E] text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-4 py-4 lg:px-6 lg:py-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#1B9A72] text-sm font-black text-white shadow-lg shadow-black/10">
            P
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-wide text-white">
              {import.meta.env.VITE_APP_NAME || "Shop POS"}
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-400">Store management</p>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:px-4 lg:py-3">
          <p className="hidden px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 lg:block">
            Workspace
          </p>
          {links.map(renderLink)}
          {user?.role === "admin" && (
            <>
              <p className="hidden px-3 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 lg:block">
                Manage
              </p>
              {adminLinks.map(renderLink)}
            </>
          )}
        </nav>

        <div className="hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1B9A72]/20 text-xs font-bold text-[#8de0bd]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{displayName}</p>
              <p className="mt-0.5 text-[11px] capitalize text-slate-400">{user?.role || "staff"}</p>
            </div>
            <button
              onClick={handleLogout}
              aria-label="Log out"
              title="Log out"
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              ↗
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="app-header flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1B9A72]">
              Store workspace
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {currentPage?.label || "Dashboard"}
            </p>
          </div>
          <div className="flex items-center gap-2 text-right lg:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-800">
              {initials}
            </span>
            <span className="max-w-32 truncate text-xs font-medium text-slate-600">{displayName}</span>
            <button onClick={handleLogout} className="ml-1 text-xs font-medium text-slate-500 hover:text-red-600">
              Log out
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
