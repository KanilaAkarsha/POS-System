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
  const closingRef = useRef(false);
  const lastDecodedRef = useRef({ value: "", reads: 0, secondAdded: false });
  const decodeMissesRef = useRef(0);
  const pendingScansRef = useRef(0);
  const [error, setError] = useState("");
  const [lastScanned, setLastScanned] = useState("");
  const [pendingScans, setPendingScans] = useState(0);
  const [attempt, setAttempt] = useState(0);
  onDetectedRef.current = onDetected;
  onCloseRef.current = onClose;

  const queueScan = (value) => {
    if (!value) return;
    pendingScansRef.current += 1;
    setPendingScans(pendingScansRef.current);
    Promise.resolve()
      .then(() => onDetectedRef.current(value))
      .catch(() => setError("Could not add that scanned item. Please scan it again."))
      .finally(() => {
        pendingScansRef.current = Math.max(0, pendingScansRef.current - 1);
        setPendingScans(pendingScansRef.current);
        if (autoClose && pendingScansRef.current === 0) closeScannerRef.current?.();
      });
  };

  useEffect(() => {
    let cancelled = false;
    let controls;
    let cameraStream;
    const reader = new BrowserMultiFormatReader(undefined, {
      delayBetweenScanAttempts: 150,
      delayBetweenScanSuccess: 150,
    });
    const previousBodyOverflow = document.body.style.overflow;
    const previousScrollY = window.scrollY;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";

    const leaveFullscreen = (video) => {
      const exits = [];
      if (video?.webkitDisplayingFullscreen && video.webkitExitFullscreen) {
        exits.push(new Promise((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            video.removeEventListener("webkitendfullscreen", finish);
            resolve();
          };
          const timer = window.setTimeout(finish, 1800);
          video.addEventListener("webkitendfullscreen", finish, { once: true });
          try { video.webkitExitFullscreen(); } catch { finish(); }
        }));
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        try {
          const exit = document.exitFullscreen();
          if (exit?.then) exits.push(exit.catch(() => {}));
        } catch { /* The browser may already be leaving fullscreen. */ }
      }
      return Promise.all(exits);
    };

    const stopCamera = (exitVideoFullscreen = true) => {
      const video = videoRef.current;
      if (exitVideoFullscreen) {
        try { leaveFullscreen(video); } catch { /* Continue releasing the camera. */ }
      }
      try { controls?.stop(); } catch { /* Track cleanup below is the fallback. */ }
      const stream = cameraStream || video?.srcObject;
      (stream?.getTracks?.() || []).forEach((track) => {
        try { track.stop(); } catch { /* A track may already be stopped. */ }
      });
      cameraStream = null;
      if (video) {
        try { video.pause(); } catch { /* The video can already be detached. */ }
        try { video.srcObject = null; } catch { /* The browser may have released the stream. */ }
        try { video.removeAttribute("src"); } catch { /* The video can already be detached. */ }
      }
    };
    stopCameraRef.current = stopCamera;

    const closeScanner = () => {
      if (closingRef.current || pendingScansRef.current > 0) return;
      closingRef.current = true;
      const video = videoRef.current;
      cancelled = true;
      // A browser fullscreen API can reject while the page is being hidden or
      // the native camera surface is already closing. In either case, keep
      // teardown moving so the dialog cannot be stranded over a blank page.
      const leavePromise = Promise.resolve()
        .then(() => leaveFullscreen(video))
        .catch(() => {});
      // ZXing's controls.stop() also detaches the stream from the video. Keep
      // it untouched until Safari has dismissed its native video surface.
      Promise.race([leavePromise, new Promise((resolve) => window.setTimeout(resolve, 2000))])
        .then(() => {
          try { stopCameraRef.current?.(false); } finally {
            window.requestAnimationFrame(() => onCloseRef.current());
          }
        });
    };
    closeScannerRef.current = closeScanner;

    const startCamera = async () => {
      if (!videoRef.current) return;
      try {
        videoRef.current.playsInline = true;
        videoRef.current.setAttribute("playsinline", "");
        videoRef.current.setAttribute("webkit-playsinline", "");
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (cancelled || !videoRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        cameraStream = stream;
        controls = await reader.decodeFromStream(
          stream,
          videoRef.current,
          (result, decodeError) => {
            if (cancelled || closingRef.current) return;
            if (!result) {
              if (decodeError && ++decodeMissesRef.current >= 2) {
                lastDecodedRef.current = { value: "", reads: 0, secondAdded: false };
                decodeMissesRef.current = 0;
              }
              return;
            }
            decodeMissesRef.current = 0;
            const value = result.getText();
            if (value !== lastDecodedRef.current.value) {
              lastDecodedRef.current = { value, reads: 1, secondAdded: false };
              setLastScanned(value);
              queueScan(value);
              return;
            }
            if (autoClose) return;
            lastDecodedRef.current.reads += 1;
            if (!lastDecodedRef.current.secondAdded && lastDecodedRef.current.reads >= 2) {
              lastDecodedRef.current.secondAdded = true;
              queueScan(value);
            }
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
      try { stopCamera(); } finally {
        stopCameraRef.current = null;
        closeScannerRef.current = null;
        try { reader.reset(); } catch { /* Cleanup should still restore the app. */ }
        window.removeEventListener("keydown", closeOnEscape);
        document.body.style.overflow = previousBodyOverflow;
        window.requestAnimationFrame(() => {
          try { previousFocus?.focus({ preventScroll: true }); } catch { /* The prior control may no longer exist. */ }
          window.scrollTo(0, previousScrollY);
          window.dispatchEvent(new Event("resize"));
        });
      }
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
          <p className="text-sm font-medium text-slate-800">{autoClose ? "Point the camera at a product code" : "Hold each product code in view"}</p>
          <p className="mt-1 text-xs text-slate-500">{autoClose ? "Barcode or QR code will be read automatically." : "Each code adds 2 units. Remove it from view before scanning it again."}</p>
          {error && <button type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Try camera again</button>}
          <button type="button" disabled={pendingScans > 0} onClick={() => closeScannerRef.current?.()} className="mt-3 min-h-11 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60">{pendingScans ? `Adding ${pendingScans} scanned item${pendingScans === 1 ? "" : "s"}…` : autoClose ? "Close scanner" : "Done scanning · continue sale"}</button>
        </div>
      </section>
    </div>
  );
}
