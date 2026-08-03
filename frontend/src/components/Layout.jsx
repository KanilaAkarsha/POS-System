import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const navItem =
  "block px-4 py-2 rounded-lg text-sm font-medium transition-colors";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen">
      <aside className="w-56 bg-white border-r flex flex-col">
        <div className="px-4 py-5 border-b">
          <h1 className="text-lg font-bold text-brand">{import.meta.env.VITE_APP_NAME || "Shop POS"}</h1>
          <p className="text-xs text-gray-500 mt-1">{user?.name} · {user?.role}</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          <NavLink to="/pos" className={({ isActive }) => `${navItem} ${isActive ? "bg-brand text-white" : "hover:bg-gray-100"}`}>
            Point of Sale
          </NavLink>
          <NavLink to="/sales" className={({ isActive }) => `${navItem} ${isActive ? "bg-brand text-white" : "hover:bg-gray-100"}`}>
            Sales History
          </NavLink>
          <NavLink to="/customers" className={({ isActive }) => `${navItem} ${isActive ? "bg-brand text-white" : "hover:bg-gray-100"}`}>
            Customers
          </NavLink>
          {user?.role === "admin" && (
            <>
              <NavLink to="/inventory" className={({ isActive }) => `${navItem} ${isActive ? "bg-brand text-white" : "hover:bg-gray-100"}`}>
                Inventory
              </NavLink>
              <NavLink to="/suppliers" className={({ isActive }) => `${navItem} ${isActive ? "bg-brand text-white" : "hover:bg-gray-100"}`}>
                Suppliers
              </NavLink>
              <NavLink to="/reports" className={({ isActive }) => `${navItem} ${isActive ? "bg-brand text-white" : "hover:bg-gray-100"}`}>
                Reports
              </NavLink>
              <NavLink to="/users" className={({ isActive }) => `${navItem} ${isActive ? "bg-brand text-white" : "hover:bg-gray-100"}`}>
                Users
              </NavLink>
            </>
          )}
        </nav>
        <div className="p-3 border-t">
          <button onClick={handleLogout} className="w-full text-sm text-red-600 hover:bg-red-50 px-4 py-2 rounded-lg">
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-6 overflow-y-auto">{children}</main>
    </div>
  );
}
