"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { TimelineEntry } from "@/lib/types";
import { ropeLayout } from "@/lib/timeline";
import TimelineCard, { CARD_HEIGHT } from "@/components/decor/TimelineCard";
import { ScriptTitle } from "./Screen";

/** Extra room under the cards while a letter is open: the note's 40vh plus its thread and padding. */
const NOTE_ROOM = "40vh + 2.5rem";

export default function TimelineScreen({
  entries,
  letters,
  onNext,
}: {
  entries: TimelineEntry[];
  /** Index-aligned with entries; null for a guest, whose cards are view-only. */
  letters: string[][] | null;
  onNext: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const layout = ropeLayout(entries.length);
  const scroller = useRef<HTMLDivElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const canRead = letters !== null && letters.some((l) => l.length > 0);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Wider than the screen: show the swipe hint (until the first scroll) and turn the mouse wheel sideways.
    const measure = new ResizeObserver(() => setOverflowing(el.scrollWidth > el.clientWidth + 1));
    measure.observe(el);
    const onScroll = () => setScrolled(true);
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return; // at an end: let the page scroll
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("scroll", onScroll, { once: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      measure.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  const toggle = (i: number) => setOpenIndex((cur) => (cur === i ? null : i));
  const base = layout.height + CARD_HEIGHT + 16;

  return (
    // Own full-width section (not Screen): Screen caps the width at 960px, and the rope scrolls edge to edge.
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="relative flex min-h-dvh w-full flex-col items-center justify-center pt-16 pb-28 sm:pb-16"
    >
      <ScriptTitle className="px-4 text-3xl sm:text-4xl">Hành trình của chúng mình</ScriptTitle>
      <p className="mt-3 rounded-full bg-black/45 px-4 py-1.5 text-center text-sm text-cream italic backdrop-blur-sm">
        {canRead ? "Chạm vào từng tấm thẻ để đọc nhé ♡" : "Những ngày đáng nhớ của chúng mình ♡"}
        {overflowing && !scrolled && (
          <span className="ml-1 not-italic" aria-hidden>
            · vuốt ←→
          </span>
        )}
      </p>

      <div ref={scroller} className="mt-6 w-full snap-x overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
        <div
          className="relative mx-auto transition-[height] duration-500"
          style={{ width: layout.width, height: openIndex === null ? `${base}px` : `calc(${base}px + ${NOTE_ROOM})` }}
        >
          <svg
            width={layout.width}
            height={layout.height}
            className="absolute top-0 left-0 overflow-visible drop-shadow-[0_2px_2px_rgb(0_0_0/0.4)]"
            aria-hidden
          >
            <motion.path
              d={layout.path}
              fill="none"
              stroke="#f5e6d3"
              strokeOpacity={0.85}
              strokeWidth={2.5}
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.2, ease: "easeInOut" }}
            />
          </svg>
          {entries.map((entry, i) => (
            <TimelineCard
              key={i}
              entry={entry}
              index={i}
              anchor={layout.anchors[i]}
              letter={letters && letters[i]?.length ? letters[i] : null}
              open={openIndex === i}
              onToggle={() => toggle(i)}
              reduce={reduce}
            />
          ))}
        </div>
      </div>

      <motion.button
        type="button"
        onClick={onNext}
        className="btn-solid mt-6"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 + entries.length * 0.15 }}
      >
        Vào gian hàng <span aria-hidden>🎁</span>
      </motion.button>
    </motion.section>
  );
}
