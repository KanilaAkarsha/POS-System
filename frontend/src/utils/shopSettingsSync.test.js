import assert from "node:assert/strict";
import { test } from "node:test";
import { createShopSettingsSync } from "./shopSettingsSync.js";

class EventTargetMock {
  listeners = new Map();
  visibilityState = "visible";

  addEventListener(type, listener) {
    this.listeners.set(type, listener);
  }

  removeEventListener(type, listener) {
    if (this.listeners.get(type) === listener) this.listeners.delete(type);
  }

  dispatch(type) {
    this.listeners.get(type)?.();
  }
}

const nextTurn = () => new Promise((resolve) => setImmediate(resolve));

test("refreshes settings initially, periodically, and when the page becomes active", async () => {
  const windowTarget = new EventTargetMock();
  const documentTarget = new EventTargetMock();
  let intervalCallback;
  let requests = 0;
  const values = [];
  const sync = createShopSettingsSync({
    fetchSettings: async () => ({ request: ++requests }),
    onSettings: (value) => values.push(value),
    windowTarget,
    documentTarget,
    setIntervalFn: (callback, delay) => {
      intervalCallback = callback;
      assert.equal(delay, 30_000);
      return 1;
    },
    clearIntervalFn: () => {},
  });

  sync.start();
  await nextTurn();
  windowTarget.dispatch("focus");
  await nextTurn();
  documentTarget.visibilityState = "hidden";
  documentTarget.dispatch("visibilitychange");
  await nextTurn();
  documentTarget.visibilityState = "visible";
  documentTarget.dispatch("visibilitychange");
  await nextTurn();
  intervalCallback();
  await nextTurn();

  assert.equal(requests, 4);
  assert.deepEqual(values.map(({ request }) => request), [1, 2, 3, 4]);
  sync.stop();
});

test("ignores an older in-flight response after a saved update", async () => {
  let resolveFirst;
  let requests = 0;
  const values = [];
  const sync = createShopSettingsSync({
    fetchSettings: () => {
      requests += 1;
      if (requests === 1) return new Promise((resolve) => { resolveFirst = resolve; });
      return Promise.resolve({ dateFormat: "YYYY-MM-DD" });
    },
    onSettings: (value) => values.push(value),
    setIntervalFn: () => 1,
    clearIntervalFn: () => {},
  });

  sync.start();
  sync.markSaved();
  resolveFirst({ dateFormat: "DD/MM/YYYY" });
  await nextTurn();
  await sync.refresh();

  assert.deepEqual(values, [{ dateFormat: "YYYY-MM-DD" }]);
  sync.stop();
});

test("ignores failed refreshes and stops listeners, timers, and pending responses", async () => {
  const windowTarget = new EventTargetMock();
  const documentTarget = new EventTargetMock();
  let resolvePending;
  let cleared = false;
  let requests = 0;
  const values = [];
  const sync = createShopSettingsSync({
    fetchSettings: () => {
      requests += 1;
      if (requests === 1) return Promise.reject(new Error("Offline"));
      return new Promise((resolve) => { resolvePending = resolve; });
    },
    onSettings: (value) => values.push(value),
    windowTarget,
    documentTarget,
    setIntervalFn: () => 2,
    clearIntervalFn: (id) => { cleared = id === 2; },
  });

  sync.start();
  await nextTurn();
  sync.refresh();
  sync.stop();
  resolvePending({ currencyCode: "USD" });
  await nextTurn();
  windowTarget.dispatch("focus");

  assert.deepEqual(values, []);
  assert.equal(cleared, true);
  assert.equal(windowTarget.listeners.size, 0);
  assert.equal(documentTarget.listeners.size, 0);
  assert.equal(requests, 2);
});