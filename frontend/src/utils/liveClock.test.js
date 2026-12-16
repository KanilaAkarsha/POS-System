import assert from "node:assert/strict";
import test from "node:test";
import { startMinuteClock } from "./liveClock.js";

class EventTargetStub {
  constructor() {
    this.listeners = new Map();
  }

  addEventListener(name, listener) {
    this.listeners.set(name, listener);
  }

  removeEventListener(name) {
    this.listeners.delete(name);
  }

  dispatch(name) {
    this.listeners.get(name)?.();
  }
}

test("refreshes the live clock on minute boundaries and when the page resumes", () => {
  const documentTarget = new EventTargetStub();
  const windowTarget = new EventTargetStub();
  const timers = [];
  const ticks = [];
  let now = Date.parse("2026-12-16T22:10:00.123Z");

  const stop = startMinuteClock((date) => ticks.push(date.getTime()), {
    now: () => now,
    schedule: (callback, delay) => {
      const timer = { callback, delay, cancelled: false };
      timers.push(timer);
      return timer;
    },
    cancel: (timer) => { timer.cancelled = true; },
    documentTarget,
    windowTarget,
  });

  assert.deepEqual(ticks, [now]);
  assert.equal(timers[0].delay, 59_877);

  now += timers[0].delay;
  timers[0].callback();
  assert.equal(ticks.at(-1), now);
  assert.equal(timers[1].delay, 60_000);

  now += 1_000;
  windowTarget.dispatch("focus");
  assert.equal(ticks.at(-1), now);
  assert.equal(timers[1].cancelled, true);

  documentTarget.visibilityState = "hidden";
  documentTarget.dispatch("visibilitychange");
  assert.equal(ticks.at(-1), now);
  documentTarget.visibilityState = "visible";
  documentTarget.dispatch("visibilitychange");
  assert.equal(ticks.at(-1), now);

  stop();
  assert.equal(documentTarget.listeners.has("visibilitychange"), false);
  assert.equal(windowTarget.listeners.has("focus"), false);
});