import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveReceiptTemplate } from "../utils/receiptTemplate.js";

test("receipt templates accept the supported layouts and default when omitted", () => {
  assert.equal(resolveReceiptTemplate(undefined), "modern");
  assert.equal(resolveReceiptTemplate("compact"), "compact");
  assert.equal(resolveReceiptTemplate("detailed"), "detailed");
});

test("receipt templates reject unsupported values", () => {
  assert.equal(resolveReceiptTemplate("landscape"), null);
  assert.equal(resolveReceiptTemplate("<script>"), null);
});