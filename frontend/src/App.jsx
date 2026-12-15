import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import POS from "./pages/POS.jsx";
import Inventory from "./pages/Inventory.jsx";
import Sales from "./pages/Sales.jsx";
import Reports from "./pages/Reports.jsx";
import Customers from "./pages/Customers.jsx";
import Users from "./pages/Users.jsx";
import Suppliers from "./pages/Suppliers.jsx";
import ProductDetails from "./pages/ProductDetails.jsx";
import { PageSkeleton } from "./components/Skeleton.jsx";
import ShopSettings from "./pages/ShopSettings.jsx";
import Receipt from "./pages/Receipt.jsx";

function Protected({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen p-6 sm:p-10"><PageSkeleton /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/pos" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/pos" element={<Protected><POS /></Protected>} />
      <Route path="/sales" element={<Protected><Sales /></Protected>} />
      <Route path="/receipt/:id" element={<Protected><Receipt /></Protected>} />
      <Route path="/customers" element={<Protected><Customers /></Protected>} />
      <Route path="/inventory" element={<Protected adminOnly><Inventory /></Protected>} />
      <Route path="/inventory/:id" element={<Protected adminOnly><ProductDetails /></Protected>} />
      <Route path="/suppliers" element={<Protected adminOnly><Suppliers /></Protected>} />
      <Route path="/reports" element={<Protected adminOnly><Reports /></Protected>} />
      <Route path="/users" element={<Protected adminOnly><Users /></Protected>} />
      <Route path="/settings" element={<Protected adminOnly><ShopSettings /></Protected>} />
      <Route path="*" element={<Navigate to="/pos" replace />} />
    </Routes>
  );
}
