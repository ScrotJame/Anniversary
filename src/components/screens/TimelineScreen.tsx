"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { TimelineEntry } from "@/lib/types";
import { ropeLayout, shuffleIcons } from "@/lib/timeline";
import TimelineCard, { CARD_HEIGHT } from "@/components/decor/TimelineCard";
import { FallingSnow } from "@/components/decor/Ambient";
import { deviceHints, isLowEnd } from "@/lib/device";

/** Extra room under the cards while a letter is open: the note's 40vh plus its thread and padding. */
const NOTE_ROOM = "40vh + 2.5rem";
/** Warm bulbs like the string lights on shop_bg.svg, alternating two tones. */
const BULB_COLORS = ["#ffd68c", "#fff1c9"];

export default function TimelineScreen({
  entries,
  icons,
  letters,
  onNext,
}: {
  entries: TimelineEntry[];
  /** The chibi icons to scatter over the cards with the heart, in a new random order each visit. */
  icons: string[];
  /** Index-aligned with entries (a guest's are the guest letters); a card without one is view-only. */
  letters: string[][] | null;
  onNext: () => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const scroller = useRef<HTMLDivElement>(null);
  /** Visible width of the rope area: the rope always reaches both edges of the screen. */
  const [screenWidth, setScreenWidth] = useState(0);
  const layout = ropeLayout(entries.length, screenWidth);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // This screen only ever renders in the browser (after the envelope), so reading navigator here is safe.
  const [lowEnd] = useState(() => isLowEnd(deviceHints()));
  // Same reason Math.random is safe here (no server render to disagree with); fixed for the whole visit.
  const [cardIcons] = useState(() => shuffleIcons(icons, entries.length));
  const canRead = letters !== null && letters.some((l) => l.length > 0);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Wider than the screen: show the swipe hint (until the first scroll) and turn the mouse wheel sideways.
    const measure = new ResizeObserver(() => {
      setScreenWidth(el.clientWidth);
      setOverflowing(el.scrollWidth > el.clientWidth + 1);
    });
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
      // Leaves only under the shop's flash of light (ScreenFlash), so it goes at once and the shop can come in.
      exit={{ opacity: 0, transition: { duration: 0 } }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      // Anchored from the top (not centred), so opening a letter grows the page downwards instead of lifting the
      // cards. 24vh puts the hint just under the shop sign: the backdrop covers by height, so this holds on phones too.
      className="relative flex min-h-dvh w-full flex-col items-center pt-[24vh] pb-40 sm:pb-28"
    >
      {/* The shop sign in the background already reads as the title: keep this one for screen readers only. */}
      <h1 className="sr-only">Hành trình của chúng mình</h1>
      {/* behind everything below: those are all positioned and come later */}
      <FallingSnow count={lowEnd ? 16 : 36} />
      <p className="relative mx-4 rounded-full bg-black/45 px-4 py-1.5 text-center text-sm text-cream italic backdrop-blur-sm">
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
            <defs>
              <filter id="bulb-glow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            {/* fairy-light wire */}
            <motion.path
              d={layout.path}
              fill="none"
              stroke="#3b2618"
              strokeWidth={2.5}
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.2, ease: "easeInOut" }}
            />
            {layout.bulbs.map((b, i) => (
              <motion.g
                key={i}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: reduce ? 0 : 0.4 + (b.x / layout.width) * 1.1 }}
              >
                <g className="anim-twinkle" style={{ animationDuration: `${2 + (i % 3) * 0.7}s`, animationDelay: `${(i * 0.37) % 2}s` }}>
                  <circle cx={b.x} cy={b.y + 8} r={14} fill={BULB_COLORS[i % 2]} opacity={0.6} filter="url(#bulb-glow)" />
                  <ellipse cx={b.x} cy={b.y + 8} rx={4.8} ry={6.2} fill={BULB_COLORS[i % 2]} />
                </g>
                {/* socket on the wire */}
                <rect x={b.x - 3} y={b.y - 1} width={6} height={4.5} rx={1.2} fill="#2a1a10" />
              </motion.g>
            ))}
          </svg>
          {entries.map((entry, i) => (
            <TimelineCard
              key={i}
              entry={entry}
              icon={cardIcons[i] ?? null}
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

      {/* Pinned like the gifts screen's button, so an open letter never pushes it off screen. The section only
          fades (no transform), so `fixed` here is relative to the viewport. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center sm:bottom-10">
        <motion.button
          type="button"
          onClick={onNext}
          className="btn-solid pointer-events-auto"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 + entries.length * 0.15 }}
        >
          Vô trong thôi <span aria-hidden></span>
        </motion.button>
      </div>
    </motion.section>
  );
}
