import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";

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
      <section className="relative hidden min-h-screen overflow-hidden bg-[#142D4E] px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div className="absolute -right-36 -top-32 h-[34rem] w-[34rem] rounded-full border border-emerald-300/10" />
        <div className="absolute -bottom-48 -left-24 h-[34rem] w-[34rem] rounded-full bg-[#1B9A72]/15 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#1B9A72] font-black text-white">P</div>
          <span className="text-sm font-bold tracking-wide">{import.meta.env.VITE_APP_NAME || "Shop POS"}</span>
        </div>
        <div className="relative max-w-xl">
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#8de0bd]">Start with the essentials</p>
          <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight text-white xl:text-6xl">
            Set up your
            <span className="block text-[#8de0bd]">store workspace.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-300">
            Bring your daily operations together and give your team a simpler way to work.
          </p>
          <div className="mt-10 space-y-3">
            {["Keep your inventory organized", "Make checkout quick and clear", "Get a useful view of store activity"].map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[#1B9A72]/20 text-xs text-[#8de0bd]">✓</span>
                {item}
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-500">A simple, secure workspace for your team.</p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-5 py-12 sm:px-8">
        <div className="absolute right-5 top-5 sm:right-8 sm:top-8">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <div className="mb-7 grid h-11 w-11 place-items-center rounded-xl bg-[#142D4E] font-black text-white">P</div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1B9A72]">Store workspace</p>
          </div>
          <p className="text-sm font-semibold text-[#1B9A72]">Get started</p>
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
        </div>
      </section>
    </div>
  );
}
