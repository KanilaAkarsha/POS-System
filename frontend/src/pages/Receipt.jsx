import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import ReceiptPdfPreview from "../components/ReceiptPdfPreview.jsx";
import ReceiptTemplatePicker from "../components/ReceiptTemplatePicker.jsx";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useShopSettings } from "../context/ShopSettingsContext.jsx";
import { printPdfBlob } from "../utils/printing.js";
import { fetchReceiptPdf } from "../utils/receipt.js";

export default function Receipt() {
  const { id } = useParams();
  const { user } = useAuth();
  const { settings: shopSettings, applySavedSettings } = useShopSettings();
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [template, setTemplate] = useState("modern");
  const [savedTemplate, setSavedTemplate] = useState("modern");
  const [previewPdf, setPreviewPdf] = useState(null);
  const [previewPdfKey, setPreviewPdfKey] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSaveError, setTemplateSaveError] = useState("");
  const [templateSaveSuccess, setTemplateSaveSuccess] = useState("");
  const [receiptLogo, setReceiptLogo] = useState("");

  const previewKey = JSON.stringify({ id, template, dateFormat: shopSettings.dateFormat, timeFormat: shopSettings.timeFormat });
  const loadPreview = useCallback((signal) => fetchReceiptPdf(id, { template, signal }), [id, template, shopSettings.dateFormat, shopSettings.timeFormat]);
  const updatePreviewState = useCallback(({ pdf, loading: isLoading, previewKey: loadedPreviewKey }) => {
    setPreviewPdf(pdf);
    setPreviewLoading(isLoading);
    setPreviewPdfKey(loadedPreviewKey);
  }, []);
  useEffect(() => {
    let active = true;
    setSale(null);
    setLoading(true);
    setError("");
    setPreviewPdf(null);
    setPreviewPdfKey("");
    Promise.all([api.get(`/sales/${id}`), api.get("/shop-settings").catch(() => ({ data: {} }))])
      .then(([saleResponse, shopResponse]) => {
        if (active) {
          setSale(saleResponse.data);
          const currentTemplate = shopResponse.data.receiptTemplate || "modern";
          setTemplate(currentTemplate);
          setSavedTemplate(currentTemplate);
        }
      })
      .catch((requestError) => active && setError(requestError.response?.data?.message || "Could not load this receipt."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    api.get("/shop-settings/logo", { responseType: "blob" })
      .then(({ data }) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(data);
        setReceiptLogo(objectUrl);
      })
      .catch(() => active && setReceiptLogo(""));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);

  const print = async () => {
    setPrinting(true);
    setPrintError("");
    try {
      if (!previewPdf || previewPdfKey !== previewKey || previewLoading) throw new Error("The receipt PDF is not ready yet.");
      printPdfBlob(previewPdf);
    } catch (requestError) {
      setPrintError(requestError.message || "Could not prepare the receipt. Please try again.");
    } finally {
      setPrinting(false);
    }
  };
  const selectTemplate = (nextTemplate) => {
    if (nextTemplate === template) return;
    setTemplate(nextTemplate);
    setPreviewPdf(null);
    setPreviewLoading(true);
    setTemplateSaveError("");
    setTemplateSaveSuccess("");
  };

  const saveTemplateAsDefault = async () => {
    setSavingTemplate(true);
    setTemplateSaveError("");
    setTemplateSaveSuccess("");
    try {
      const { data } = await api.put("/shop-settings", { receiptTemplate: template });
      const saved = data.receiptTemplate || template;
      setSavedTemplate(saved);
      setTemplate(saved);
      applySavedSettings((current) => ({ ...current, receiptTemplate: saved }));
      setTemplateSaveSuccess(`${saved[0].toUpperCase()}${saved.slice(1)} is now the default receipt template.`);
    } catch (requestError) {
      setTemplateSaveError(requestError.response?.data?.message || "Could not save the default receipt template.");
    } finally {
      setSavingTemplate(false);
    }
  };

  return <>
    <PageHeader title="Print Receipt" description="Preview the transaction and print a customer receipt." eyebrow="Sales" />
    {loading && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading receipt…</div>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {!loading && sale && <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,.95fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900"><Icon name="search" className="h-5 w-5" />Receipt Preview</h2>
        <ReceiptPdfPreview
          loadPdf={loadPreview}
          previewKey={previewKey}
          title={`${template} receipt PDF preview`}
          loadingMessage={`Generating ${template} receipt preview…`}
          onStateChange={updatePreviewState}
        />
      </section>
      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Icon name="printer" className="h-5 w-5" />Printer</h2><p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">Choose a printer in your browser’s system print dialog.</p><p className="mt-2 text-xs text-slate-500">This app cannot detect printer connection status from the browser.</p></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Icon name="image" className="h-5 w-5" />Receipt Template</h2>
          <div className="mt-4"><ReceiptTemplatePicker value={template} onChange={selectTemplate} logoSrc={receiptLogo} /></div>
          {user?.role === "admin" && <div className="mt-4 border-t border-slate-100 pt-4">
            {templateSaveError && <p role="alert" className="mb-3 text-sm text-red-600">{templateSaveError}</p>}
            {templateSaveSuccess && <p role="status" className="mb-3 text-sm text-emerald-700">{templateSaveSuccess}</p>}
            <button type="button" onClick={saveTemplateAsDefault} disabled={savingTemplate || template === savedTemplate} className="w-full rounded-xl border border-brand px-4 py-2.5 text-sm font-semibold text-brand disabled:cursor-not-allowed disabled:opacity-50">
              {savingTemplate ? "Saving default…" : template === savedTemplate ? "Current default template" : "Save as default template"}
            </button>
          </div>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-base font-bold text-slate-900">Print Options</h2><p className="mt-3 text-sm text-slate-600">Receipt printing opens the system print dialog; automatic printing and email delivery are not available from this screen.</p>{printError && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{printError}</p>}<div className="mt-5 flex flex-col gap-2 sm:flex-row"><Link to="/sales" className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700">Cancel</Link><button type="button" onClick={print} disabled={printing || previewLoading || !previewPdf || previewPdfKey !== previewKey} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"><Icon name="printer" className="h-4 w-4" />{printing ? "Preparing…" : previewLoading ? "Loading preview…" : "Print Receipt"}</button></div></section>
      </aside>
    </div>}
  </>;
}
