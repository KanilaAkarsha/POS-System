export function createShopSettingsSync({
  fetchSettings,
  onSettings,
  intervalMs = 30_000,
  windowTarget = globalThis.window,
  documentTarget = globalThis.document,
  setIntervalFn = globalThis.setInterval,
  clearIntervalFn = globalThis.clearInterval,
}) {
  let active = false;
  let intervalId;
  let requestId = 0;
  let savedVersion = 0;

  const refresh = async () => {
    if (!active) return;
    const currentRequestId = ++requestId;
    const currentSavedVersion = savedVersion;
    try {
      const settings = await fetchSettings();
      if (active && currentRequestId === requestId && currentSavedVersion === savedVersion) {
        onSettings(settings);
      }
    } catch {
      // Keep the last known settings when a refresh is temporarily unavailable.
    }
  };

  const onFocus = () => refresh();
  const onVisibilityChange = () => {
    if (documentTarget?.visibilityState !== "hidden") refresh();
  };

  return {
    start() {
      if (active) return;
      active = true;
      windowTarget?.addEventListener("focus", onFocus);
      documentTarget?.addEventListener("visibilitychange", onVisibilityChange);
      intervalId = setIntervalFn(refresh, intervalMs);
      refresh();
    },
    refresh,
    markSaved() {
      savedVersion += 1;
      requestId += 1;
    },
    stop() {
      if (!active) return;
      active = false;
      requestId += 1;
      clearIntervalFn(intervalId);
      windowTarget?.removeEventListener("focus", onFocus);
      documentTarget?.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}