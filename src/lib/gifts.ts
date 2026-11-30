import type { GiftId } from "./types";

/** "Tiếp" at the end of a gift moves on round this loop. */
export const GIFT_ORDER: readonly GiftId[] = ["bear", "flowers", "letter"];

/** The first gift after `from` (going round GIFT_ORDER) not opened yet; null once all are. */
export function nextGift(from: GiftId, opened: ReadonlySet<GiftId>): GiftId | null {
  const start = GIFT_ORDER.indexOf(from);
  for (let step = 1; step < GIFT_ORDER.length; step++) {
    const gift = GIFT_ORDER[(start + step) % GIFT_ORDER.length];
    if (!opened.has(gift)) return gift;
  }
  return null;
}
