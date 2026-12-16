import assert from "node:assert/strict";
import { test } from "node:test";
import { validateStockAdjustment } from "../utils/stockAdjustment.js";

test("stock adjustment accepts non-zero whole additions and in-stock removals", () => {
  assert.deepEqual(validateStockAdjustment(4, 8), { valid: true, quantity: 4 });
  assert.deepEqual(validateStockAdjustment(-8, 8), { valid: true, quantity: -8 });
});

test("stock adjustment rejects zero, fractional, non-finite, and below-zero changes", () => {
  for (const delta of [0, 0.5, "not-a-number", Infinity]) {
    assert.equal(validateStockAdjustment(delta, 8).valid, false);
  }
  assert.equal(validateStockAdjustment(-9, 8).message, "Stock cannot be reduced below zero.");
});