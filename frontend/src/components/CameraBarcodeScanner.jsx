import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import Icon from "./Icon.jsx";

function cameraErrorMessage(error) {
  if (!window.isSecureContext) {
    return "Camera scanning needs a secure connection. Open the POS on HTTPS or localhost.";
  }
  if (error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError") {
    return "Camera permission was blocked. Allow camera access in your browser settings and try again.";
  }
  if (error?.name === "NotFoundError" || error?.name === "DevicesNotFoundError") {
    return "No camera was found on this device.";
  }
  if (error?.name === "NotReadableError" || error?.name === "TrackStartError") {
    return "The camera is busy in another app. Close it there and try again.";
  }
  return "Could not start the camera. Check browser camera permission and try again.";
}

export default function CameraBarcodeScanner({ onDetected, onClose, autoClose = true }) {
  const videoRef = useRef(null);
  const onDetectedRef = useRef(onDetected);
  const onCloseRef = useRef(onClose);
  const stopCameraRef = useRef(null);
  const closeScannerRef = useRef(null);
  const closeTimerRef = useRef(null);
  const closingRef = useRef(false);
  const lastDecodedRef = useRef({ value: "", time: 0 });
  const [error, setError] = useState("");
  const [lastScanned, setLastScanned] = useState("");
  const [attempt, setAttempt] = useState(0);
  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;

  useEffect(() => {
    let cancelled = false;
    let controls;
    const reader = new BrowserMultiFormatReader();
    const previousBodyOverflow = document.body.style.overflow;
    const previousScrollY = window.scrollY;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";

    const stopCamera = () => {
      const video = videoRef.current;
      if (video) {
        if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen?.();
      }
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      controls?.stop();
      if (video) {
        const stream = video.srcObject;
        (stream?.getTracks?.() || []).forEach((track) => track.stop());
        video.pause();
        video.srcObject = null;
      }
    };
    stopCameraRef.current = stopCamera;

    const closeScanner = () => {
      if (closingRef.current) return;
      closingRef.current = true;
      const video = videoRef.current;
      const wasFullscreen = Boolean(video?.webkitDisplayingFullscreen || document.fullscreenElement);
      cancelled = true;
      stopCameraRef.current?.();
      // Give mobile Safari time to leave its native video surface before React
      // removes the video element; removing it first can leave a white fullscreen layer.
      closeTimerRef.current = window.setTimeout(() => onCloseRef.current(), wasFullscreen ? 300 : 0);
    };
    closeScannerRef.current = closeScanner;

    const startCamera = async () => {
      if (!videoRef.current) return;
      try {
        videoRef.current.playsInline = true;
        videoRef.current.setAttribute("playsinline", "");
        videoRef.current.setAttribute("webkit-playsinline", "");
        controls = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          videoRef.current,
          (result) => {
            if (!result || cancelled || closingRef.current) return;
            const value = result.getText();
            const now = Date.now();
            if (value === lastDecodedRef.current.value && now - lastDecodedRef.current.time < 2500) {
              lastDecodedRef.current.time = now;
              return;
            }
            lastDecodedRef.current = { value, time: now };
            setLastScanned(value);
            if (autoClose) closeScanner();
            onDetectedRef.current(value);
          }
        );
        if (cancelled) stopCamera();
      } catch (cameraError) {
        if (!cancelled) setError(cameraErrorMessage(cameraError));
      }
    };

    startCamera();
    const closeOnEscape = (event) => { if (event.key === "Escape") closeScanner(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      cancelled = true;
      stopCamera();
      stopCameraRef.current = null;
      closeScannerRef.current = null;
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      reader.reset();
      window.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousBodyOverflow;
      window.requestAnimationFrame(() => {
        previousFocus?.focus({ preventScroll: true });
        window.scrollTo(0, previousScrollY);
        window.dispatchEvent(new Event("resize"));
      });
    };
  }, [attempt, autoClose]);

  return (
    <div className="fixed inset-0 z-[80] grid items-end bg-slate-950/70 p-0 sm:place-items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closeScannerRef.current?.(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="camera-scanner-title" className="w-full max-w-lg overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-brand"><Icon name="barcode" className="h-5 w-5" /></span>
            <div className="min-w-0"><h2 id="camera-scanner-title" className="text-sm font-bold text-slate-900">Scan barcode or QR code</h2><p className="text-xs text-slate-500">Use the rear camera</p></div>
          </div>
          <button type="button" onClick={() => closeScannerRef.current?.()} aria-label="Close camera scanner" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"><Icon name="close" className="h-5 w-5" /></button>
        </header>
        <div className="relative aspect-[4/3] max-h-[60dvh] overflow-hidden bg-slate-950">
          <video ref={videoRef} autoPlay muted playsInline disablePictureInPicture className="h-full w-full object-cover" />
          {!error && <div aria-hidden="true" className="pointer-events-none absolute inset-x-[12%] top-1/2 h-28 -translate-y-1/2 rounded-2xl border-2 border-white/90 shadow-[0_0_0_999px_rgba(2,6,23,.28)]" />}
          {error && <div role="alert" className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-6 text-center text-sm text-white">{error}</div>}
        </div>
        <div className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-center sm:px-5">
          {lastScanned && <p role="status" className="mb-2 truncate rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">Scanned: {lastScanned}</p>}
          <p className="text-sm font-medium text-slate-800">Point the camera at a product code</p>
          <p className="mt-1 text-xs text-slate-500">Barcode or QR code will be read automatically.</p>
          {error && <button type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Try camera again</button>}
          <button type="button" onClick={() => closeScannerRef.current?.()} className="mt-3 min-h-11 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">Done scanning · continue sale</button>
        </div>
      </section>
    </div>
  );
}
