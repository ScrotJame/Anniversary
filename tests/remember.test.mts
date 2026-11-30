import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_TRIES, lockAction } from "../src/lib/remember.ts";

test("a device that got the code right opens by itself", () => {
  assert.equal(lockAction({ code: "2112", fails: 0 }), "auto");
  assert.equal(lockAction({ code: "2112", fails: 2 }), "auto");
});

test("asks for the code while tries are left", () => {
  assert.equal(lockAction({ code: null, fails: 0 }), "ask");
  assert.equal(lockAction({ code: null, fails: MAX_TRIES - 1 }), "ask");
});

test("after MAX_TRIES wrong codes the device only gets the guest visit", () => {
  assert.equal(MAX_TRIES, 3);
  assert.equal(lockAction({ code: null, fails: MAX_TRIES }), "guest");
  assert.equal(lockAction({ code: null, fails: MAX_TRIES + 5 }), "guest");
});
