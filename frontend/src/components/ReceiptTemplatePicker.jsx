const templates = [
  {
    id: "compact",
    label: "Compact",
    description: "Fast checkout with a compact, easy-to-read item and total list.",
    paperClass: "bg-white text-slate-700",
    brandClass: "bg-slate-700",
    accentClass: "bg-slate-300",
  },
  {
    id: "modern",
    label: "Modern",
    description: "Everyday layout with your logo or a centered shop name and a clear total.",
    paperClass: "bg-slate-50 text-slate-700",
    brandClass: "bg-teal-700",
    accentClass: "bg-teal-300",
  },
  {
    id: "detailed",
    label: "Detailed",
    description: "Shows quantity, other shop price, your price, and each item total.",
    paperClass: "bg-white text-slate-700",
    brandClass: "bg-indigo-800",
    accentClass: "bg-indigo-200",
  },
  {
    id: "sinhala",
    label: "Sinhala",
    description: "Sinhala receipt with your logo or a centered shop name, plus full totals.",
    paperClass: "bg-white text-slate-700",
    brandClass: "bg-teal-700",
    accentClass: "bg-teal-200",
  },
];

function ReceiptMiniature({ template, logoSrc }) {
  return (
    <span aria-hidden="true" className={`mx-auto flex h-28 w-full max-w-40 flex-col gap-1.5 rounded-md border border-slate-200 p-2.5 shadow-sm ${template.paperClass}`}>
      {template.id === "modern" || template.id === "sinhala" ? (
        <i className="mx-auto flex h-8 w-3/4 flex-col items-center justify-center gap-1 rounded bg-teal-50">
          {logoSrc ? <img src={logoSrc} alt="" className="h-full w-full rounded object-contain p-0.5" /> : <span className={`font-serif text-[7px] font-bold ${template.id === "modern" ? "text-teal-800" : "text-emerald-800"}`}>Your Shop</span>}
        </i>
      ) : <i className={`mx-auto h-1.5 w-1/2 rounded ${template.brandClass}`} />}
      {(template.id === "detailed" || template.id === "sinhala") && <i className={`mx-auto h-1 w-2/3 rounded ${template.accentClass}`} />}
      {(template.id === "modern" || template.id === "sinhala") && <i className={`mx-auto h-0.5 w-full rounded ${template.accentClass}`} />}
      <i className="h-1 w-full rounded bg-slate-200" />
      <i className="h-1 w-4/5 rounded bg-slate-200" />
      {template.id === "detailed" && <><i className="h-1 w-full rounded bg-indigo-100" /><i className="h-1 w-full rounded bg-slate-200" /></>}
      {template.id === "sinhala" && <i className="h-1 w-full rounded bg-teal-100" />}
      <i className={`mt-auto h-4 w-full rounded ${template.id === "modern" ? "bg-teal-100" : template.id === "detailed" ? "border border-indigo-200 bg-indigo-50" : template.id === "sinhala" ? "border border-teal-200 bg-teal-50" : "bg-slate-100"}`} />
    </span>
  );
}

export default function ReceiptTemplatePicker({ value, onChange, disabled = false, logoSrc = "" }) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="text-sm font-semibold text-slate-800">Receipt design</legend>
      <p className="mt-1 text-xs text-slate-500">Choose the layout used for printed receipts.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {templates.map((template) => (
          <button
            key={template.id}
            type="button"
            onClick={() => onChange(template.id)}
            aria-pressed={value === template.id}
            aria-label={`${template.label} receipt design${value === template.id ? ", selected" : ""}`}
            className={`flex h-full min-h-52 min-w-0 flex-col rounded-2xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${value === template.id ? "border-brand bg-brand/[0.035] ring-1 ring-brand" : "border-slate-200 hover:border-brand/50 hover:bg-slate-50/70"}`}
          >
            <ReceiptMiniature template={template} logoSrc={logoSrc} />
            <span className="mt-2 flex items-center justify-between gap-2 text-sm font-semibold text-slate-900">{template.label}{value === template.id && <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Selected</span>}</span>
            <span className="mt-0.5 block flex-1 text-xs leading-4 text-slate-500">{template.description}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
