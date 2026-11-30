"use client";

import { useState, type Ref } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

export const PIN_LENGTH = 4;

/**
 * Lock plate laid over the envelope: four pill slots in a white plate that fill as digits are typed.
 * One transparent input covers the plate, so typing, backspace, paste and the phone's number pad
 * all work as in a normal field; the slots only show its value.
 * Size follows the parent's width (cqw), so put it inside an `@container`.
 */
export function PinLock({
  id,
  ref,
  value,
  disabled = false,
  invalid = false,
  unlocked = false,
  onChange,
  onComplete,
}: {
  id: string;
  ref?: Ref<HTMLInputElement>;
  value: string;
  disabled?: boolean;
  invalid?: boolean;
  unlocked?: boolean;
  onChange: (value: string) => void;
  /** Called once all digits are in. */
  onComplete: (value: string) => void;
}) {
  const reduce = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const current = Math.min(value.length, PIN_LENGTH - 1);

  return (
    <div
      className={`relative flex gap-[6cqw] rounded-[6cqw] bg-paper px-[7cqw] py-[5cqw] shadow-[0_10px_30px_rgb(0_0_0/0.35),inset_0_-3px_0_rgb(0_0_0/0.08)] ring-2 transition-[box-shadow,--tw-ring-color] duration-300 ${
        invalid ? "ring-rose" : unlocked ? "ring-gold" : "ring-transparent"
      }`}
    >
      {Array.from({ length: PIN_LENGTH }, (_, i) => {
        const digit = value[i];
        const active = focused && !disabled && i === current;
        return (
          <span
            key={i}
            aria-hidden
            className={`relative grid h-[30cqw] w-[9.5cqw] place-items-center overflow-hidden rounded-full bg-[linear-gradient(90deg,#bdbdc2,#ececef_45%,#f6f6f8_55%,#bdbdc2)] shadow-[inset_0_3px_6px_rgb(0_0_0/0.28),inset_0_-2px_4px_rgb(0_0_0/0.15)] ring-rose/70 transition-shadow ${
              active ? "ring-[0.8cqw]" : ""
            }`}
          >
            <AnimatePresence initial={false}>
              {digit && (
                <motion.span
                  key={digit}
                  className={`absolute font-sans text-[6.5cqw] font-semibold tabular-nums transition-colors duration-300 ${
                    unlocked ? "text-gold" : "text-black/80"
                  }`}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: "60%", scale: 0.6 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: "-60%", scale: 0.6 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                >
                  {digit}
                </motion.span>
              )}
            </AnimatePresence>
            {active && !digit && (
              <span className="h-[0.6cqw] w-[4cqw] animate-pulse rounded-full bg-rose/60" />
            )}
          </span>
        );
      })}
      <input
        id={id}
        ref={ref}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        autoFocus
        disabled={disabled}
        maxLength={PIN_LENGTH}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH);
          onChange(next);
          if (next.length === PIN_LENGTH) onComplete(next);
        }}
        className="absolute inset-0 size-full cursor-pointer caret-transparent opacity-0 disabled:cursor-default"
      />
    </div>
  );
}
