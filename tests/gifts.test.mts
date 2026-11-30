import { test } from "node:test";
import assert from "node:assert/strict";
import { nextGift } from "../src/lib/gifts.ts";

test("goes round bear → flowers → letter → bear, skipping opened gifts", () => {
  assert.equal(nextGift("bear", new Set(["bear"])), "flowers");
  assert.equal(nextGift("flowers", new Set(["flowers"])), "letter");
  assert.equal(nextGift("letter", new Set(["letter"])), "bear");
  assert.equal(nextGift("flowers", new Set(["flowers", "letter"])), "bear");
  assert.equal(nextGift("letter", new Set(["bear", "letter"])), "flowers");
});

test("returns null once every gift is opened", () => {
  assert.equal(nextGift("letter", new Set(["bear", "flowers", "letter"])), null);
  assert.equal(nextGift("bear", new Set(["bear", "flowers", "letter"])), null);
});
