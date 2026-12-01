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
/** Warm kraft paper, darker than the old white so the cards sit in the night scene instead of glaring. */
const PAPER = "linear-gradient(170deg, #f9eed8 0%, #f0dfbd 55%, #e6cfa3 100%)";
/** Icon formats without transparency, usually drawn on white. */
const OPAQUE_ICON = /\.(jpe?g)$/i;

/** A drift of snow along the top edge, like the snow on the shop's roof and sign. */
function SnowCap() {
  return (
    <svg
      viewBox="0 0 160 26"
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute -top-[9px] -left-[4px] h-[22px] w-[calc(100%+8px)] drop-shadow-[0_2px_1.5px_rgb(40_50_80/0.35)]"
    >
      <path
        fill="#fbfdff"
        d="M0,15 C8,6 20,3 32,9 C42,2 57,1 68,8 C80,1 97,2 108,8 C120,1 137,3 147,9 C153,7 158,9 160,13 L160,18 C153,22 147,17 139,20 C132,25 126,17 115,19 C104,23 95,16 83,19 C71,24 62,16 50,19 C38,23 30,17 20,20 C11,23 5,18 0,20 Z"
      />
      <path fill="#dfe8f5" opacity="0.8" d="M6,17 C14,14 22,15 30,17 C40,14 52,14 60,17 C72,14 86,14 96,17 C108,14 122,14 132,17 C142,14 150,15 156,16 L156,18 C146,19 138,18 130,19 C116,18 104,19 90,18 C76,19 62,18 48,19 C34,18 20,19 6,18 Z" />
    </svg>
  );
}

/**
 * One milestone hanging from the rope by a wooden peg at `anchor`. With a letter (a host, and this milestone
 * has one) the card is a button that unfolds the letter on a paper note underneath; otherwise it is view-only.
 */
export default function TimelineCard({
  entry,
  icon,
  index,
  anchor,
  letter,
  open,
  onToggle,
  reduce,
}: {
  entry: TimelineEntry;
  /** A chibi icon from public/chibi-icon/; null shows a heart instead. */
  icon: string | null;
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
      {/* vintage greeting-card double border */}
      <span aria-hidden className="pointer-events-none absolute inset-[5px] rounded-[2px] border-[3px] border-double border-wine/35" />
      <span className="relative block aspect-square w-full overflow-hidden rounded-[2px] bg-[radial-gradient(circle_at_50%_42%,#fffaf0_0%,#f6e6c6_70%,#ecd6ac_100%)] shadow-[inset_0_0_0_1px_rgb(107_15_26/0.15),inset_0_2px_6px_rgb(107_15_26/0.12)]">
        {icon ? (
          // a JPG has no transparency: multiply melts its white background into the paper
          <img
            src={icon}
            alt=""
            draggable={false}
            className={`size-full object-contain p-2 ${OPAQUE_ICON.test(icon) ? "mix-blend-multiply" : ""}`}
          />
        ) : (
          <Heart className="size-full p-8 text-rose/85" />
        )}
      </span>
      <span className="relative mt-2 block px-1 text-center">
        {entry.date && (
          <span className="block font-serif text-[11px] tracking-[0.12em] text-wine/65">{formatDate(entry.date)}</span>
        )}
        <span className="block font-script text-lg leading-tight text-wine">{entry.title}</span>
        {letter && (
          <span className="mt-1 block text-[11px] text-rose/80 italic">{open ? "♡ chạm để gập" : "♡ chạm để đọc"}</span>
        )}
      </span>
    </>
  );
  // open: a warm glow, as if the card caught the shop lights
  const frame = `relative block w-full rounded-[3px] p-3 pb-3.5 text-left transition-shadow ${
    open
      ? "ring-2 ring-[#ffd68c]/80 shadow-[0_0_28px_rgb(255_214_140/0.45),0_14px_26px_-8px_rgb(12_4_8/0.75)]"
      : "shadow-[0_14px_26px_-8px_rgb(12_4_8/0.75)]"
  }`;

  return (
    <motion.div
      ref={ref}
      className={`absolute flex snap-center flex-col items-center ${open ? "z-20" : "z-10"}`}
      style={{ left: anchor.x - CARD_WIDTH / 2, top: anchor.y - 8, width: CARD_WIDTH }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5 + index * 0.15, type: "spring", stiffness: 200, damping: 15 }}
    >
      {/* swaying part: the card and the letter hanging under it swing together around the peg */}
      <motion.div
        className="relative flex w-full origin-top flex-col items-center"
        initial={{ rotate: tilt }}
        animate={reduce ? { rotate: tilt } : { rotate: [tilt, tilt + 1.5, tilt - 1, tilt] }}
        transition={reduce ? { duration: 0 } : { duration: 4 + (index % 3), repeat: Infinity, ease: "easeInOut" }}
      >
        {letter ? (
          <motion.button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={`${entry.title}: ${open ? "gập thư" : "đọc thư"}`}
            className={`${frame} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream`}
            style={{ background: PAPER }}
            whileHover={reduce ? undefined : { y: -4 }}
            whileTap={{ scale: 0.96 }}
          >
            {face}
          </motion.button>
        ) : (
          <div className={frame} style={{ background: PAPER }}>
            {face}
          </div>
        )}
        <SnowCap />
        {/* wooden peg, on top of the snow */}
        <span
          aria-hidden
          className="absolute -top-3 left-1/2 z-10 h-8 w-3 -translate-x-1/2 rounded-sm bg-[linear-gradient(90deg,#a8733f,#d7a46a_45%,#a8733f)] shadow-md shadow-black/50 ring-1 ring-[#6e4521]/70"
        />

        {/* the letter hangs from the card by a short thread */}
        <AnimatePresence initial={false}>
          {letter && open && (
            <motion.div
              key="note"
              className="shrink-0 overflow-hidden"
              style={{ width: NOTE_WIDTH }}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.45, ease: "easeOut" }}
            >
              <span aria-hidden className="mx-auto block h-5 w-[2px] bg-[#3b2618]" />
              <div
                className="relative max-h-[40vh] overflow-y-auto rounded-[3px] px-4 py-3.5 text-sm leading-relaxed text-wine shadow-[0_14px_26px_-8px_rgb(12_4_8/0.75)]"
                style={{ background: PAPER }}
              >
                <span aria-hidden className="pointer-events-none absolute inset-[5px] rounded-[2px] border border-dashed border-wine/30" />
                <Paragraphs items={letter} className="relative" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
