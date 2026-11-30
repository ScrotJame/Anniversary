"use client";
/* eslint-disable @next/next/no-img-element -- static export: icons are served as-is from public/chibi-icon */

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { TimelineEntry } from "@/lib/types";
import { formatDate, type RopePoint } from "@/lib/timeline";
import { Paragraphs } from "@/components/screens/Screen";
import { Heart } from "./Illustrations";

export const CARD_WIDTH = 160;
/** Peg + frame + caption: the room the timeline screen keeps under the rope. */
export const CARD_HEIGHT = 250;
/** Narrower than ROPE.spacing (220), so an open note never covers the next card. */
const NOTE_WIDTH = 210;

/**
 * One milestone hanging from the rope by a wooden peg at `anchor`. With a letter (a host, and this milestone
 * has one) the card is a button that unfolds the letter on a paper note underneath; otherwise it is view-only.
 */
export default function TimelineCard({
  entry,
  index,
  anchor,
  letter,
  open,
  onToggle,
  reduce,
}: {
  entry: TimelineEntry;
  index: number;
  anchor: RopePoint;
  /** null: view-only (a guest, or no letter for this milestone). */
  letter: string[] | null;
  open: boolean;
  onToggle: () => void;
  reduce: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const tilt = index % 2 === 0 ? -3 : 2.5;

  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", inline: "center", block: "nearest" });
  }, [open, reduce]);

  const face = (
    <>
      <span className="block aspect-square w-full bg-cream">
        {entry.icon ? (
          <img src={entry.icon} alt="" draggable={false} className="size-full object-contain p-2" />
        ) : (
          <Heart className="size-full p-8 text-[#e8485f]" />
        )}
      </span>
      <span className="mt-2 block text-center">
        {entry.date && <span className="block font-serif text-xs text-wine/70">{formatDate(entry.date)}</span>}
        <span className="block font-script text-lg leading-tight text-wine">{entry.title}</span>
        {letter && (
          <span className="mt-1 block text-[11px] text-wine/60 italic">{open ? "♡ chạm để gập" : "♡ chạm để đọc"}</span>
        )}
      </span>
    </>
  );
  const frame = "relative block w-full bg-paper p-2.5 pb-3 text-left shadow-xl shadow-black/40";

  return (
    <motion.div
      ref={ref}
      className={`absolute flex snap-center flex-col items-center ${open ? "z-20" : "z-10"}`}
      style={{ left: anchor.x - CARD_WIDTH / 2, top: anchor.y - 8, width: CARD_WIDTH }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 + index * 0.15, type: "spring", stiffness: 200, damping: 15 }}
    >
      {/* swaying part: the card swings around its peg; the note below stays still */}
      <motion.div
        className="relative w-full origin-top"
        initial={{ rotate: tilt }}
        animate={reduce ? { rotate: tilt } : { rotate: [tilt, tilt + 1.5, tilt - 1, tilt] }}
        transition={reduce ? { duration: 0 } : { duration: 4 + (index % 3), repeat: Infinity, ease: "easeInOut" }}
      >
        <span
          aria-hidden
          className="absolute -top-2 left-1/2 z-10 h-7 w-3 -translate-x-1/2 rounded-sm bg-[#c8955f] shadow-md shadow-black/40 ring-1 ring-[#8a5a2b]/60"
        />
        {letter ? (
          <motion.button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={`${entry.title}: ${open ? "gập thư" : "đọc thư"}`}
            className={`${frame} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream`}
            whileHover={reduce ? undefined : { y: -4 }}
            whileTap={{ scale: 0.96 }}
          >
            {face}
          </motion.button>
        ) : (
          <div className={frame}>{face}</div>
        )}
      </motion.div>

      <AnimatePresence initial={false}>
        {letter && open && (
          <motion.div
            key="note"
            className="overflow-hidden"
            style={{ width: NOTE_WIDTH }}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.45, ease: "easeOut" }}
          >
            <span aria-hidden className="mx-auto block h-5 w-px bg-cream/70" />
            <div className="max-h-[40vh] overflow-y-auto rounded-sm bg-paper px-4 py-3 text-sm leading-relaxed text-wine shadow-lg shadow-black/40">
              <Paragraphs items={letter} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
