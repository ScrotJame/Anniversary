import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGuestLetters } from "../src/lib/guestLetters.ts";

test("parseGuestLetters splits sections into paragraphs and ignores the note before the first one", () => {
  const { letters, warnings } = parseGuestLetters(
    [
      "Ghi chú cho người viết, không hiện lên web.",
      "",
      "[polaroid]",
      "Đoạn một.",
      "",
      "Đoạn hai",
      "vẫn đoạn hai.",
      "",
      "[ Memories ]",
      "Thư tay.",
      "[timeline 2]",
      "Mốc hai.",
      "[timeline 6]",
      "",
      "Mốc sáu.",
      "",
    ].join("\r\n"),
  );
  assert.deepEqual(warnings, []);
  assert.deepEqual(letters, {
    polaroid: ["Đoạn một.", "Đoạn hai\nvẫn đoạn hai."],
    memories: ["Thư tay."],
    flowers: [],
    timeline: { 2: ["Mốc hai."], 6: ["Mốc sáu."] },
  });
});

test("parseGuestLetters warns about unknown or repeated sections", () => {
  const { letters, warnings } = parseGuestLetters("[flowers]\nA\n[gifts]\nB\n[timeline]\nC\n[flowers]\nD");
  assert.deepEqual(letters.flowers, ["D"]);
  assert.equal(warnings.length, 3);
  assert.match(warnings[0], /\[gifts\]/);
  assert.match(warnings[1], /\[timeline\]/);
  assert.match(warnings[2], /twice/);
});

test("parseGuestLetters: an empty file gives no letters", () => {
  assert.deepEqual(parseGuestLetters("").letters, { polaroid: [], memories: [], flowers: [], timeline: {} });
});
