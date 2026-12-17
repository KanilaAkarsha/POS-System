import { useEffect, useState } from "react";

export default function ReceiptPdfPreview({
  loadPdf,
  previewKey,
  title = "Receipt PDF preview",
  loadingMessage = "Generating receipt preview…",
  onStateChange,
}) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    const controller = new AbortController();
    setPreviewUrl("");
    setLoading(true);
    setError("");
    onStateChange?.({ pdf: null, loading: true, error: "", previewKey });

    loadPdf(controller.signal)
      .then((pdf) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(pdf);
        setPreviewUrl(objectUrl);
        onStateChange?.({ pdf, loading: false, error: "", previewKey });
      })
      .catch((requestError) => {
        if (!active) return;
        const message = requestError.message || "Could not load the receipt preview.";
        setError(message);
        onStateChange?.({ pdf: null, loading: false, error: message, previewKey });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attempt, loadPdf, onStateChange, previewKey]);

  return <div>
    {loading && <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{loadingMessage}</p>}
    {error && <div role="alert" className="space-y-3 rounded-xl bg-red-50 p-4 text-sm text-red-700"><p>{error}</p><button type="button" onClick={() => setAttempt((current) => current + 1)} className="rounded-lg border border-red-200 px-3 py-1.5 font-semibold hover:bg-red-100">Retry preview</button></div>}
    {previewUrl && <iframe key={previewKey} title={title} src={previewUrl} className="h-[680px] w-full rounded-xl border border-slate-200 bg-slate-50" />}
  </div>;
}