import test from "node:test";
import assert from "node:assert/strict";
import { parseInlineMarkdown, isInsufficientCoins } from "../src/lib/ui-helpers.ts";

test("parseInlineMarkdown handles bold, inline code, and plain text", () => {
  const segs = parseInlineMarkdown("4. Click **Check** and run `kubectl get pods`.");
  assert.deepEqual(segs, [
    { type: "text", value: "4. Click " },
    { type: "bold", value: "Check" },
    { type: "text", value: " and run " },
    { type: "code", value: "kubectl get pods" },
    { type: "text", value: "." },
  ]);
});

test("isInsufficientCoins detects balance lower than cost only when enabled", () => {
  assert.equal(isInsufficientCoins(true, 2, 10), true);
  assert.equal(isInsufficientCoins(true, 10, 10), false);
  assert.equal(isInsufficientCoins(true, 50, 5), false);
  assert.equal(isInsufficientCoins(false, 2, 10), false);
  assert.equal(isInsufficientCoins(true, null, 10), false);
});
