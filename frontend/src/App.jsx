import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./context/AuthContext.jsx";
import Layout from "./components/Layout.jsx";
import { PageSkeleton } from "./components/Skeleton.jsx";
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
const ShopSettings = lazy(() => import("./pages/ShopSettings.jsx"));
const Receipt = lazy(() => import("./pages/Receipt.jsx"));

const publicPageFallback = <div className="min-h-screen p-6 sm:p-10"><PageSkeleton /></div>;

function Protected({ adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen p-6 sm:p-10"><PageSkeleton /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/pos" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Suspense fallback={publicPageFallback}><Login /></Suspense>} />
      <Route path="/register" element={<Suspense fallback={publicPageFallback}><Register /></Suspense>} />
      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route path="/pos" element={<POS />} />
          <Route path="/sales" element={<Sales />} />
          <Route path="/receipt/:id" element={<Receipt />} />
          <Route path="/customers" element={<Customers />} />
          <Route element={<Protected adminOnly />}>
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/inventory/:id" element={<ProductDetails />} />
            <Route path="/suppliers" element={<Suppliers />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/users" element={<Users />} />
            <Route path="/settings" element={<ShopSettings />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/pos" replace />} />
    </Routes>
  );
}
