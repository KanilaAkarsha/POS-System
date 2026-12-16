const MINUTE = 60_000;

export function startMinuteClock(onTick, {
  now = () => Date.now(),
  schedule = (callback, delay) => window.setTimeout(callback, delay),
  cancel = (timer) => window.clearTimeout(timer),
  documentTarget = document,
  windowTarget = window,
} = {}) {
  let timer;

  const refresh = () => {
    onTick(new Date(now()));
    timer = schedule(refresh, MINUTE - (now() % MINUTE));
  };
  const refreshWhenVisible = () => {
    if (documentTarget.visibilityState === "hidden") return;
    cancel(timer);
    refresh();
  };

  refresh();
  documentTarget.addEventListener("visibilitychange", refreshWhenVisible);
  windowTarget.addEventListener("focus", refreshWhenVisible);

  return () => {
    cancel(timer);
    documentTarget.removeEventListener("visibilitychange", refreshWhenVisible);
    windowTarget.removeEventListener("focus", refreshWhenVisible);
  };
}