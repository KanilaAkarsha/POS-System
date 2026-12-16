import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
const Login = lazy(() => import("./pages/Login.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const POS = lazy(() => import("./pages/POS.jsx"));
const Inventory = lazy(() => import("./pages/Inventory.jsx"));
const Sales = lazy(() => import("./pages/Sales.jsx"));
const Reports = lazy(() => import("./pages/Reports.jsx"));
const Customers = lazy(() => import("./pages/Customers.jsx"));
const Users = lazy(() => import("./pages/Users.jsx"));
const Suppliers = lazy(() => import("./pages/Suppliers.jsx"));
const ProductDetails = lazy(() => import("./pages/ProductDetails.jsx"));
import { PageSkeleton } from "./components/Skeleton.jsx";
const ShopSettings = lazy(() => import("./pages/ShopSettings.jsx"));
const Receipt = lazy(() => import("./pages/Receipt.jsx"));

function Protected({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen p-6 sm:p-10"><PageSkeleton /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/pos" replace />;
  return children;
}

export default function App() {
  return (
    <Suspense fallback={<div className="min-h-screen p-6 sm:p-10"><PageSkeleton /></div>}>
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
    </Suspense>
  );
}
