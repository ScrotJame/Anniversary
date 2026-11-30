"use client";

import { motion, useReducedMotion } from "motion/react";

/** Whole flash, in ms. */
export const FLASH_MS = 1100;
/** When the light covers the whole screen: swap screens at this moment, out of sight. */
export const FLASH_PEAK_MS = 260;
/** Fully bright until here, then it fades to reveal the new screen. */
const FLASH_HOLD_MS = 480;

/**
 * Warm burst of light over everything, blooming from the bottom-centre button. It hides the screen swap,
 * so the body's wine background never shows between two screens.
 */
export function ScreenFlash({ show, onDone }: { show: boolean; onDone: () => void }) {
  const reduce = useReducedMotion();
  if (!show) return null;
  return (
    <motion.div
      className="pointer-events-auto fixed inset-0 z-50 overflow-hidden"
      aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{
        duration: FLASH_MS / 1000,
        times: [0, FLASH_PEAK_MS / FLASH_MS, FLASH_HOLD_MS / FLASH_MS, 1],
        ease: ["easeOut", "linear", "easeInOut"],
      }}
      onAnimationComplete={onDone}
    >
      <motion.div
        className="absolute rounded-full"
        style={{
          left: "50%",
          top: "85%",
          width: "300vmax",
          height: "300vmax",
          marginLeft: "-150vmax",
          marginTop: "-150vmax",
          background: "radial-gradient(circle, #ffffff 0%, #fff8e8 22%, #ffe9bf 42%, #ffd68c 70%)",
        }}
        initial={{ scale: reduce ? 1 : 0.08 }}
        animate={{ scale: 1 }}
        transition={{ duration: FLASH_PEAK_MS / 1000, ease: "easeOut" }}
      />
    </motion.div>
  );
}
