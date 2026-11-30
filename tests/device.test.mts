import { test } from "node:test";
import assert from "node:assert/strict";
import { isLowEnd } from "../src/lib/device.ts";

test("isLowEnd: few cores, little memory or data saver mean a weak device", () => {
  assert.equal(isLowEnd({ cores: 4 }), true);
  assert.equal(isLowEnd({ cores: 2, memory: 8 }), true);
  assert.equal(isLowEnd({ cores: 8, memory: 4 }), true);
  assert.equal(isLowEnd({ cores: 8, memory: 8, saveData: true }), true);
});

test("isLowEnd: a capable device, or one that says nothing, is not weak", () => {
  assert.equal(isLowEnd({ cores: 8, memory: 8 }), false);
  assert.equal(isLowEnd({ cores: 6 }), false); // Safari/Firefox give no memory figure
  assert.equal(isLowEnd({}), false);
});
