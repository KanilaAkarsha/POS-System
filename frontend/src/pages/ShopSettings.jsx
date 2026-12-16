import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { PageSkeleton } from "../components/Skeleton.jsx";
import { useShopSettings } from "../context/ShopSettingsContext.jsx";
import Icon from "../components/Icon.jsx";

const emptySettings = {
  companyName: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  taxId: "",
  additionalDetails: "",
  billFooter: "",
  taxRate: 0, defaultDiscount: 0, allowDiscounts: true,
  paymentMethods: ["cash", "card", "other"], couponCode: "", couponDiscountType: "percent", couponDiscountValue: 0,
  currencyCode: "LKR", currencySymbol: "Rs.", language: "English", dateFormat: "MMM D, YYYY", timeFormat: "12",
  printReceipt: true, autoPrint: false, receiptTemplate: "modern",
};

const fields = [
  { name: "companyName", label: "Company / shop name", required: true, placeholder: "Your store name" },
  { name: "address", label: "Address", multiline: true, placeholder: "Street, city, postal code" },
  { name: "phone", label: "Phone number", placeholder: "+94 ..." },
  { name: "email", label: "Email", type: "email", placeholder: "hello@yourshop.com" },
  { name: "website", label: "Website", placeholder: "www.yourshop.com" },
  { name: "taxId", label: "Tax / registration ID", placeholder: "Optional tax or business number" },
  { name: "additionalDetails", label: "Additional bill details", multiline: true, placeholder: "Business hours, registration details, or other information (one line per detail)" },
  { name: "billFooter", label: "Bill footer message", placeholder: "Thank you for shopping with us!" },
];

export default function ShopSettings() {
  const { setSettings: setSharedSettings } = useShopSettings();
  const [settings, setSettings] = useState(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [newPaymentMethod, setNewPaymentMethod] = useState("");
  const [paymentMethodError, setPaymentMethodError] = useState("");
  const [activeTab, setActiveTab] = useState("Store Settings");
  const tabs = ["Store Settings", "Payment Methods", "Users & Roles", "Taxes & Fees", "System"];

  useEffect(() => {
    let active = true;
    api.get("/shop-settings")
      .then(({ data }) => {
        if (active) {
          setSettings({ ...emptySettings, ...data, paymentMethods: data.paymentMethods?.length ? data.paymentMethods : emptySettings.paymentMethods });
          setSharedSettings((current) => ({ ...current, ...data, paymentMethods: data.paymentMethods?.length ? data.paymentMethods : current.paymentMethods }));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Could not load store details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { data } = await api.put("/shop-settings", settings);
      setSettings({ ...emptySettings, ...data });
      setSharedSettings((current) => ({ ...current, ...data }));
      setSuccess(activeTab === "Payment Methods" ? "Payment methods saved." : "Store details saved. They will appear on bills and receipts.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save store details.");
    } finally {
      setSaving(false);
    }
  };

  const addPaymentMethod = () => {
    const method = newPaymentMethod.trim();
    if (!method) return setPaymentMethodError("Enter a payment method name.");
    if (method.length > 40) return setPaymentMethodError("Payment method names must be 40 characters or fewer.");
    if (method.toLowerCase() === "split") return setPaymentMethodError("Split is reserved for the checkout payment option.");
    if (settings.paymentMethods.some((existing) => existing.toLowerCase() === method.toLowerCase())) {
      return setPaymentMethodError("That payment method already exists.");
    }
    setSettings((current) => ({ ...current, paymentMethods: [...current.paymentMethods, method] }));
    setNewPaymentMethod("");
    setPaymentMethodError("");
    setError("");
    setSuccess("");
  };

  const removePaymentMethod = (method) => {
    if (settings.paymentMethods.length <= 1) {
      setPaymentMethodError("At least one payment method must remain enabled.");
      return;
    }
    setSettings((current) => ({ ...current, paymentMethods: current.paymentMethods.filter((item) => item !== method) }));
    setPaymentMethodError("");
    setError("");
    setSuccess("");
  };

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <>
      <PageHeader title="Settings" description="Customize your POS system and receipt details." eyebrow="Settings" />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Settings sections">{tabs.map((tab)=><button type="button" aria-pressed={activeTab===tab} key={tab} onClick={()=>setActiveTab(tab)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${activeTab===tab?"border-brand bg-brand text-white":"border-slate-200 bg-white text-slate-700"}`}><Icon name={{"Store Settings":"store","Payment Methods":"card","Users & Roles":"users","Taxes & Fees":"reports","System":"settings"}[tab]} className="h-4 w-4" />{tab}</button>)}</div>
      {activeTab === "Store Settings" && <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Icon name="store" className="h-5 w-5 text-brand" />Store Information</h2>
            <p className="mt-1 text-sm text-slate-500">These details are printed on every generated receipt.</p>
          </div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <label key={field.name} className={`block space-y-1.5 text-sm font-medium text-slate-700 ${field.multiline || field.name === "additionalDetails" ? "sm:col-span-2" : ""}`}>
                {field.label}
                {field.multiline ? (
                  <textarea
                    required={field.required}
                    rows={field.name === "additionalDetails" ? 4 : 3}
                    value={settings[field.name]}
                    placeholder={field.placeholder}
                    onChange={(event) => setSettings({ ...settings, [field.name]: event.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800"
                  />
                ) : (
                  <input
                    required={field.required}
                    type={field.type || "text"}
                    value={settings[field.name]}
                    placeholder={field.placeholder}
                    onChange={(event) => setSettings({ ...settings, [field.name]: event.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800"
                  />
                )}
              </label>
            ))}
          </div>
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button disabled={saving} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
              {saving ? "Saving..." : "Save store details"}
            </button>
          </div>
        </form>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">Receipt preview</h2>
          <div className="mx-auto mt-4 max-w-xs space-y-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-600">
            <p className="text-sm font-bold text-slate-900">{settings.companyName || "Your store name"}</p>
            {settings.address && <p className="whitespace-pre-line">{settings.address}</p>}
            {settings.phone && <p>Tel: {settings.phone}</p>}
            {settings.email && <p>{settings.email}</p>}
            {settings.taxId && <p>Tax ID: {settings.taxId}</p>}
            {settings.website && <p>{settings.website}</p>}
            {settings.additionalDetails && <p className="whitespace-pre-line">{settings.additionalDetails}</p>}
            <div className="border-t border-dashed border-slate-300 pt-3">
              <p>Sample Product&nbsp;&nbsp;&nbsp; 1&nbsp;&nbsp;&nbsp; {settings.currencySymbol} 100.00</p>
              <p className="mt-3 font-bold text-slate-900">TOTAL&nbsp;&nbsp; {settings.currencyCode} 100.00</p>
            </div>
            <p className="border-t border-dashed border-slate-300 pt-3 font-semibold text-slate-800">{settings.billFooter || "Thank you for shopping with us!"}</p>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">The preview is illustrative. Actual receipts include sale items, payment, totals and reference number.</p>
        </aside>
      </div>}
      {activeTab === "Payment Methods" && <form onSubmit={save} className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">Payment Methods</h2><p className="mt-1 text-sm text-slate-500">Add or remove the tenders cashiers can accept during checkout.</p>
        {error&&<p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{success&&<p role="status" className="mt-3 text-sm text-emerald-700">{success}</p>}
        <div className="mt-5 space-y-2">{settings.paymentMethods.map((method)=><div key={method} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"><span className="min-w-0 truncate text-sm font-semibold text-slate-800">{method === "cash" ? "Cash" : method === "card" ? "Credit Card" : method === "other" ? "Other" : method}</span><button type="button" disabled={settings.paymentMethods.length <= 1} onClick={()=>removePaymentMethod(method)} aria-label={`Remove ${method} payment method`} title={settings.paymentMethods.length <= 1 ? "At least one payment method must remain" : `Remove ${method}`} className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">Remove</button></div>)}</div>
        {settings.paymentMethods.length <= 1 && <p className="mt-2 text-xs text-slate-500">Keep at least one payment method enabled.</p>}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row"><input aria-label="New payment method name" maxLength={40} value={newPaymentMethod} onChange={(event)=>{setNewPaymentMethod(event.target.value);setPaymentMethodError("");}} onKeyDown={(event)=>{if(event.key==="Enter"){event.preventDefault();addPaymentMethod();}}} placeholder="e.g. Mobile wallet" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm"/><button type="button" onClick={addPaymentMethod} className="rounded-xl border border-brand px-4 py-2.5 text-sm font-semibold text-brand">Add method</button></div>
        {paymentMethodError&&<p role="alert" className="mt-2 text-sm text-red-600">{paymentMethodError}</p>}
        <button disabled={saving} className="mt-5 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{saving?"Saving…":"Save Payment Methods"}</button>
      </form>}
      {activeTab === "Users & Roles" && <section className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-bold text-slate-900">Users & Roles</h2><p className="mt-1 text-sm text-slate-500">Invite team members, assign roles, create staff PINs, and reset passwords.</p><Link to="/users" className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">Manage Team Members</Link></section>}
      {activeTab === "Taxes & Fees" && <form onSubmit={save} className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-bold text-slate-900">Tax & Discount</h2><p className="mt-1 text-sm text-slate-500">These values are applied and recorded when a sale is completed.</p>{error&&<p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{success&&<p role="status" className="mt-3 text-sm text-emerald-700">{success}</p>}<div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="space-y-1 text-sm font-medium">Tax Rate (%)<input type="number" min="0" max="100" step="0.01" value={settings.taxRate} onChange={(e)=>setSettings({...settings,taxRate:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Default Discount (%)<input type="number" min="0" max="100" step="0.01" value={settings.defaultDiscount} onChange={(e)=>setSettings({...settings,defaultDiscount:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Coupon Code<input value={settings.couponCode} onChange={(e)=>setSettings({...settings,couponCode:e.target.value.toUpperCase()})} placeholder="e.g. WELCOME10" className="w-full rounded-xl border px-3 py-2.5 uppercase"/></label><div className="grid grid-cols-[1fr_120px] gap-2"><label className="space-y-1 text-sm font-medium">Coupon Type<select value={settings.couponDiscountType} onChange={(e)=>setSettings({...settings,couponDiscountType:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="percent">Percent</option><option value="amount">Fixed amount</option></select></label><label className="space-y-1 text-sm font-medium">Value<input type="number" min="0" step="0.01" value={settings.couponDiscountValue} onChange={(e)=>setSettings({...settings,couponDiscountValue:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label></div></div><label className="mt-5 flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.allowDiscounts} onChange={(e)=>setSettings({...settings,allowDiscounts:e.target.checked})}/>Allow discounts and coupon codes</label><button disabled={saving} className="mt-5 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{saving?"Saving…":"Save Tax & Discount"}</button></form>}
      {activeTab === "System" && <form onSubmit={save} className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-bold text-slate-900">System Preferences</h2><p className="mt-1 text-sm text-slate-500">Regional, currency, and receipt preferences.</p>{error&&<p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{success&&<p role="status" className="mt-3 text-sm text-emerald-700">{success}</p>}<div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="space-y-1 text-sm font-medium">Language<select value={settings.language} onChange={(e)=>setSettings({...settings,language:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option>English</option></select></label><label className="space-y-1 text-sm font-medium">Currency Code<input value={settings.currencyCode} onChange={(e)=>setSettings({...settings,currencyCode:e.target.value.toUpperCase()})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Currency Symbol<input value={settings.currencySymbol} onChange={(e)=>setSettings({...settings,currencySymbol:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Date Format<select value={settings.dateFormat} onChange={(e)=>setSettings({...settings,dateFormat:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="MMM D, YYYY">Dec 15, 2026</option><option value="DD/MM/YYYY">15/12/2026</option><option value="YYYY-MM-DD">2026-12-15</option></select></label><label className="space-y-1 text-sm font-medium">Time Format<select value={settings.timeFormat} onChange={(e)=>setSettings({...settings,timeFormat:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="12">12 Hours</option><option value="24">24 Hours</option></select></label><label className="space-y-1 text-sm font-medium">Receipt Template<select value={settings.receiptTemplate} onChange={(e)=>setSettings({...settings,receiptTemplate:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="modern">Modern</option><option value="compact">Compact</option><option value="detailed">Detailed</option></select></label></div><div className="mt-5 flex flex-wrap gap-5"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.printReceipt} onChange={(e)=>setSettings({...settings,printReceipt:e.target.checked})}/>Print Receipt</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.autoPrint} onChange={(e)=>setSettings({...settings,autoPrint:e.target.checked})}/>Print Automatically</label></div><button disabled={saving} className="mt-5 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{saving?"Saving…":"Save Preferences"}</button></form>}
    </>
  );
}
