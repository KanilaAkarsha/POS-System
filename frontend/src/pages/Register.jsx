import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { BrandLockup } from "../components/Brand.jsx";
import Icon from "../components/Icon.jsx";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(form);
      navigate("/pos");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page min-h-screen bg-white lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <section className="auth-hero relative hidden min-h-screen overflow-hidden px-10 py-8 lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute -right-36 -top-32 h-[34rem] w-[34rem] rounded-full border border-emerald-300/10" />
        <BrandLockup className="relative" />
        <div className="relative max-w-xl">
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#3979ed]">Smart Retail Management</p>
          <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight text-[#101a42] xl:text-6xl">
            Set up your
            <span className="block text-[#3979ed]">store workspace.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-600">
            Bring your daily operations together and give your team a simpler way to work.
          </p>
          <div className="mt-10 space-y-3">
            {["Keep your inventory organized", "Make checkout quick and clear", "Get a useful view of store activity"].map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm text-slate-700">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-blue-100 text-blue-700"><Icon name="check" className="h-4 w-4" /></span>
                {item}
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-500">A simple, secure workspace for your team.</p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-5 py-12 sm:px-8">
        <div className="auth-card w-full max-w-md rounded-2xl border border-slate-100 bg-white px-7 py-8 sm:px-9">
          <div className="mb-8 lg:hidden">
            <BrandLockup subtitle="Smart Retail Management" />
          </div>
          <p className="text-sm font-semibold text-[#3979ed]">Get started</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Create your account</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Set up your profile to access your store workspace.</p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
              The first registered account becomes the store administrator.
            </p>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              Full name
              <input
                placeholder="Your name"
                autoComplete="name"
                required
                className="auth-input block w-full"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              Email address
              <input
                type="email"
                placeholder="you@store.com"
                autoComplete="email"
                required
                className="auth-input block w-full"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              Password
              <input
                type="password"
                placeholder="Create a password"
                autoComplete="new-password"
                required
                className="auth-input block w-full"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </label>
            <button disabled={loading} className="auth-button mt-2 w-full disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-brand hover:text-emerald-700">Sign in</Link>
          </p>
          <p className="mt-4 text-center text-[10px] text-slate-400">POS terminal icon by <a href="https://www.flaticon.com/free-icon/point-of-sale-terminal-pos_64526" target="_blank" rel="noreferrer" className="underline underline-offset-2">Magnific / Flaticon</a></p>
        </div>
      </section>
    </div>
  );
}
