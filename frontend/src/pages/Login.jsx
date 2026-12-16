import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { BrandLockup, BrandMark } from "../components/Brand.jsx";
import Icon from "../components/Icon.jsx";

export default function Login() {
  const { login, loginWithPin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(true);
  const [pinMode, setPinMode] = useState(false);
  const [employeeId, setEmployeeId] = useState("");
  const [pin, setPin] = useState("");
  const [showRecovery, setShowRecovery] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (pinMode) await loginWithPin(employeeId, pin, remember);
      else await login(form.email, form.password, remember);
      navigate("/pos");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page min-h-screen bg-white lg:grid lg:grid-cols-2">
      <section className="auth-hero relative hidden min-h-screen overflow-hidden px-10 py-8 lg:flex lg:flex-col lg:justify-between xl:px-16">
        <BrandLockup subtitle="Smart Retail Management" className="relative" />
        <div className="relative max-w-xl">
          <p className="mb-3 text-sm font-medium text-slate-600">Modern POS system for your business</p>
          <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight text-[#101a42] xl:text-5xl">
            Smarter Sales.
            <span className="block">Better Business.</span>
          </h1>
          <div aria-hidden="true" className="auth-retail-illustration mt-7 flex items-end justify-center gap-5 rounded-3xl px-4 pt-8">
            <div className="printer"><Icon name="printer" className="h-9 w-9" /></div><div className="pos-screen"><Icon name="pos" className="h-9 w-9" /><div className="mt-4 grid grid-cols-3 gap-2">{[1,2,3,4,5,6].map(x=><i key={x}/>)}</div></div><div className="scanner"><Icon name="barcode" className="h-10 w-10" /></div>
          </div>
          <div className="mt-5 flex justify-between text-[11px] font-medium text-[#27345b]"><span className="inline-flex items-center gap-1"><Icon name="bolt" className="h-4 w-4" />Fast Checkout</span><span className="inline-flex items-center gap-1"><Icon name="shield" className="h-4 w-4" />Secure &amp; Reliable</span><span className="inline-flex items-center gap-1"><Icon name="reports" className="h-4 w-4" />Powerful Reports</span></div>
        </div>
        <p className="relative text-xs text-slate-500">KA POS &nbsp; v1.0.0 &nbsp; | &nbsp; Store Management</p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-white px-5 py-12 sm:px-8">
        <div className="auth-card w-full max-w-md rounded-2xl border border-slate-100 bg-white px-7 py-8 sm:px-9">
          <div className="mb-9 lg:hidden">
            <BrandLockup subtitle="Smart Retail Management" />
          </div>
          <BrandMark className="mx-auto mb-3 h-11 w-11" />
          <p className="text-center text-2xl font-semibold tracking-tight text-slate-900">Welcome Back!</p>
          <p className="mt-1 text-center text-sm leading-6 text-slate-500">Please sign in to continue</p>
          <p className="mt-5 text-center text-[10px] text-slate-400">POS terminal icon by <a href="https://www.flaticon.com/free-icon/point-of-sale-terminal-pos_64526" target="_blank" rel="noreferrer" className="underline underline-offset-2">Magnific / Flaticon</a></p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {pinMode ? <>
              <label className="block space-y-2 text-sm font-medium text-slate-700">Employee email<input type="email" autoComplete="username" required className="auth-input block w-full" value={employeeId} onChange={(e)=>setEmployeeId(e.target.value)} placeholder="you@store.com" /></label>
              <label className="block space-y-2 text-sm font-medium text-slate-700">Staff PIN<input type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} autoComplete="one-time-code" required className="auth-input block w-full tracking-[0.5em]" value={pin} onChange={(e)=>setPin(e.target.value.replace(/\D/g,""))} placeholder="••••" /></label>
            </> : <>
              <label className="block space-y-2 text-sm font-medium text-slate-700">Email address<input type="email" placeholder="you@store.com" autoComplete="email" required className="auth-input block w-full" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
              <label className="block space-y-2 text-sm font-medium text-slate-700">Password<input type="password" placeholder="Enter your password" autoComplete="current-password" required className="auth-input block w-full" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            </>}
            <div className="flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-slate-600"><input type="checkbox" checked={remember} onChange={(e)=>setRemember(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"/>Remember Me</label>
              <button type="button" onClick={()=>setShowRecovery(true)} className="font-medium text-brand">Forgot Password?</button>
            </div>
            <button disabled={loading} className="auth-button w-full disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? "Signing in..." : pinMode ? "Sign in with PIN" : "Login"}
            </button>
            <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200"/>OR<span className="h-px flex-1 bg-slate-200"/></div>
            <button type="button" onClick={()=>{setPinMode((active)=>!active);setError("");}} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700"><Icon name="keypad" className="h-4 w-4" />{pinMode?"Sign in with password":"Open with PIN"}</button>
          </form>
          {showRecovery&&<div className="fixed inset-0 z-30 grid place-items-center bg-slate-900/35 p-4" onClick={()=>setShowRecovery(false)}><div role="dialog" aria-modal="true" aria-labelledby="recovery-title" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e)=>e.stopPropagation()}><h2 id="recovery-title" className="text-lg font-bold text-slate-900">Password help</h2><p className="mt-2 text-sm leading-6 text-slate-600">Ask your store administrator to reset your password. They can create a new password from Team Members.</p><button type="button" onClick={()=>setShowRecovery(false)} className="mt-5 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">Got it</button></div></div>}

        </div>
      </section>
    </div>
  );
}
