"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  EnvelopeBack,
  EnvelopeFlapFront,
  EnvelopeFlapLining,
  EnvelopePocket,
  WaxSeal,
} from "@/components/decor/EnvelopeArt";
import { HeartBurst } from "@/components/decor/HeartBurst";
import { useMusic } from "@/components/music/MusicProvider";
import { PinLock } from "@/components/PinLock";
import { TooEarlyError, WrongPasswordError } from "@/lib/unseal";
import { forgetCode, lockAction, readRemembered, recordWrongCode, rememberCode } from "@/lib/remember";
import { Screen, ScriptTitle } from "./Screen";

const faceStyle = { backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" } as const;
const CARD_SRC = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/letter.svg`;

/** Timeline after the tap, in ms. */
const UNLOCK_HOLD = 600; // right code: the lock glows gold before it lifts off
const WRONG_HOLD = 900; // wrong code: the envelope shakes, then opens in guest mode
const BURST_AT = 550; // flap is mostly open, letter is rising
const CARD_AT = 1600; // envelope gives way to the card
const LEAVE_AT = 4600; // card has been readable for ~2.5s → next screen (Screen fades out)

type Stage = "closed" | "opening" | "card";

/**
 * Locked envelope. Tapping it always starts the music; before unlockAt it only shows a countdown,
 * after that it asks for the 4-digit code (if any). A wrong code opens it straight away as a guest visit:
 * the same screens with sample photos and no letters. The device remembers the outcome (lib/remember):
 * a right code opens by itself next time, and after MAX_TRIES wrong ones it only gets the guest visit.
 */
export type EnvelopeLock = {
  /** Date lock; null when only the password is left. */
  unlockAt: number | null;
  needsPassword: boolean;
  /** Decrypts the letters and photos; throws TooEarlyError or WrongPasswordError. */
  unseal: (password?: string) => Promise<void>;
  /** Carry on without the code. */
  enterAsGuest: () => void;
};

type Notice = "locked" | "password" | "unsealing" | "wrong" | "error" | null;

const pad = (n: number) => String(n).padStart(2, "0");

/** "8 ngày 03:12:45" */
function formatLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(s / 86400);
  const hms = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return days > 0 ? `${days} ngày ${hms}` : hms;
}

const formatDay = (t: number) =>
  new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).format(t);

export default function EnvelopeScreen({
  title,
  cardText,
  lock,
  onOpened,
}: {
  title: string;
  cardText: string;
  lock: EnvelopeLock | null;
  onOpened: () => void;
}) {
  const { start, started } = useMusic();
  const [notice, setNotice] = useState<Notice>(null);
  const [wiggle, setWiggle] = useState(false);
  const [password, setPassword] = useState("");
  /** The code lock sits on the envelope; `unlocked` once the right code is in. */
  const [lockShown, setLockShown] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(() => Date.now());
  const counting = notice === "locked";
  useEffect(() => {
    if (!counting) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [counting]);
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<Stage>("closed");
  const [burst, setBurst] = useState<{
    x: number;
    y: number;
    scale: number;
    viewport: { width: number; height: number };
  } | null>(null);
  const envelopeRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  const left = useRef(false);
  const open = stage !== "closed";

  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const leave = () => {
    if (left.current) return;
    left.current = true;
    onOpened();
  };

  const playOpening = () => {
    setStage("opening");

    const rect = envelopeRef.current?.getBoundingClientRect();
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    if (rect && !reduce) {
      // hearts leave from just above the pocket, where the letter comes out
      const origin = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height * 0.3,
        scale: rect.width / 340, // bigger envelope → bigger hearts, higher launch
        viewport: { width: window.innerWidth, height: window.innerHeight },
      };
      at(BURST_AT, () => setBurst(origin));
    }
    at(CARD_AT, () => setStage("card"));
    at(LEAVE_AT, leave);
  };

  const deny = () => {
    setNow(Date.now());
    setNotice("locked");
    if (!reduce) setWiggle(true);
  };

  /** `saved`: the code this device remembered, tried without showing the lock. */
  const tryUnseal = async (pw?: string, saved = false) => {
    if (!lock) return;
    setNotice("unsealing");
    try {
      await lock.unseal(pw);
    } catch (err) {
      if (err instanceof TooEarlyError) deny();
      else if (err instanceof WrongPasswordError && saved) {
        // the password was changed since: ask again, this doesn't cost a try
        forgetCode();
        askPassword();
      } else if (err instanceof WrongPasswordError) {
        // no retry on the spot: a wrong code gets the guest visit (and uses up one of this device's tries)
        recordWrongCode();
        setNotice("wrong");
        if (!reduce) setWiggle(true);
        timers.current.push(window.setTimeout(enterAsGuest, reduce ? 0 : WRONG_HOLD));
      } else {
        console.error(err);
        setPassword("");
        setNotice("error");
      }
      return;
    }
    if (pw !== undefined) rememberCode(pw);
    if (pw === undefined || saved) {
      setNotice(null);
      playOpening();
      return;
    }
    setUnlocked(true); // notice stays "unsealing" so the "opened" line shows under the lock
    timers.current.push(
      window.setTimeout(() => {
        setNotice(null);
        setLockShown(false);
        playOpening();
      }, reduce ? 0 : UNLOCK_HOLD),
    );
  };

  const askPassword = () => {
    setPassword("");
    setLockShown(true);
    setNotice("password");
  };

  const enterAsGuest = () => {
    if (!lock) return;
    setNotice(null);
    setLockShown(false);
    lock.enterAsGuest();
    playOpening();
  };

  const handleOpen = () => {
    if (open || notice === "unsealing" || notice === "wrong") return;
    if (!started) start(); // the tap is the user gesture browsers require before audio can play

    if (!lock) {
      playOpening();
      return;
    }
    if (lock.unlockAt !== null && Date.now() < lock.unlockAt) {
      deny();
      return;
    }
    if (lock.needsPassword) {
      if (lockShown) {
        passwordRef.current?.focus();
        return;
      }
      const remembered = readRemembered();
      const action = lockAction(remembered);
      if (action === "auto" && remembered.code) void tryUnseal(remembered.code, true);
      else if (action === "guest") enterAsGuest();
      else askPassword();
      return;
    }
    void tryUnseal();
  };

  return (
    <Screen>
      <ScriptTitle className="mb-14 lg:text-6xl">{title}</ScriptTitle>

      <div className="relative grid place-items-center">
        <motion.div
          animate={stage === "card" ? { opacity: 0, scale: 0.9 } : { opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <div
            onAnimationEnd={() => setWiggle(false)}
            className={`relative ${open ? "" : wiggle ? "animate-wiggle" : lockShown ? "" : "animate-breathe"}`}
          >
          <button
            ref={envelopeRef}
            type="button"
            onClick={handleOpen}
            disabled={open}
            aria-label="Mở phong thư"
            className="relative block aspect-[699.86/513.27] w-[min(86vw,360px)] sm:w-[min(460px,72vh)] lg:w-[min(540px,72vh)] [perspective:900px]"
          >
            {/* inside of the envelope */}
            <EnvelopeBack className="absolute inset-0 size-full drop-shadow-[0_18px_28px_rgb(0_0_0/0.5)]" />

            {/* letter */}
            <motion.div
              className="absolute inset-x-[7%] top-[6%] z-10 h-[86%] rounded-sm bg-paper shadow-md"
              animate={open ? { y: "-55%" } : { y: 0 }}
              transition={{ delay: 0.45, duration: 0.7, ease: "easeOut" }}
            />

            {/* front pocket */}
            <EnvelopePocket className="absolute inset-0 z-20 size-full" />

            {/* flap: outer face while closed, inner face once flipped open */}
            <motion.div
              className="absolute inset-x-0 top-0 h-[56.4%] origin-top"
              style={{ transformStyle: "preserve-3d", zIndex: 30 }}
              animate={open ? { rotateX: 180, zIndex: 5 } : { rotateX: 0, zIndex: 30 }}
              transition={{ rotateX: { duration: 0.5 }, zIndex: { delay: 0.25, duration: 0 } }}
            >
              <EnvelopeFlapFront className="absolute inset-0 size-full" style={faceStyle} />
              <EnvelopeFlapLining className="absolute inset-0 size-full [transform:rotateX(180deg)]" style={faceStyle} />
            </motion.div>

            {/* wax seal */}
            <motion.div
              className="absolute top-[56%] left-1/2 z-40 aspect-square w-[16%] -translate-x-1/2 -translate-y-1/2"
              animate={open ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
              transition={{ duration: 0.25 }}
            >
              <WaxSeal className="size-full" />
            </motion.div>
          </button>

          {/* code lock over the seal (a sibling: controls can't live inside the button) */}
          <AnimatePresence>
            {lockShown && (
              <motion.div
                className="@container pointer-events-none absolute inset-0 z-50 grid place-items-center"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.08, y: -16 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
              >
                <div className="pointer-events-auto">
                  <PinLock
                    id="envelope-password"
                    ref={passwordRef}
                    value={password}
                    disabled={notice === "unsealing" || notice === "wrong" || unlocked}
                    invalid={notice === "wrong"}
                    unlocked={unlocked}
                    onChange={(pin) => {
                      setPassword(pin);
                      if (notice === "error") setNotice("password");
                    }}
                    onComplete={(pin) => void tryUnseal(pin)}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </motion.div>

        {/* anniversary card (tap to skip ahead) */}
        {stage === "card" && (
          <motion.button
            type="button"
            onClick={leave}
            aria-label={`${cardText} — chạm để tiếp tục`}
            className="@container absolute w-[min(92vw,400px)] sm:w-[min(520px,80vh)] lg:w-[min(620px,80vh)]"
            initial={{ opacity: 0, scale: 0.8, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- static export, see spec §2 */}
            <img src={CARD_SRC} alt="" className="block w-full drop-shadow-[0_16px_24px_rgb(0_0_0/0.45)]" />
            <motion.span
              className="absolute inset-x-[15%] inset-y-[27%] grid place-items-center rounded-xl bg-paper/95 px-3 text-center font-script text-[8.5cqw] leading-tight font-bold text-balance text-black"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.6 }}
            >
              {cardText}
            </motion.span>
          </motion.button>
        )}
      </div>

      {notice && lock ? (
        <motion.div
          key={notice}
          role="status"
          className="mt-10 text-center font-serif text-cream drop-shadow-[0_2px_6px_rgb(0_0_0/0.4)]"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          {notice === "locked" && (
            <>
              <p className="text-base sm:text-lg">
                Chưa đến ngày mở thư đâu nha 💌
              </p>
              <p className="mt-1 text-sm text-cream/80 italic sm:text-base">
                {lock.unlockAt !== null && lock.unlockAt - now > 0
                  ? `Thư sẽ mở vào ${formatDay(lock.unlockAt)}, còn ${formatLeft(lock.unlockAt - now)} nữa`
                  : "Sắp rồi, đợi chút xíu rồi chạm lại nhé"}
              </p>
              <p className="mt-3 text-xs text-cream/65 italic sm:text-sm">Trong lúc chờ thì nghe nhạc nhé ♪</p>
            </>
          )}
          {lockShown && notice !== "locked" && (
            <label htmlFor="envelope-password" className="block text-base sm:text-lg">
              {notice === "wrong"
                ? "Mật mã chưa đúng, mời bạn vào xem nhé ♪"
                : notice === "error"
                  ? "Chưa mở được thư, kiểm tra mạng rồi nhập lại nhé"
                  : unlocked
                    ? "Mở rồi nè 💖"
                    : notice === "unsealing"
                      ? "Đang mở khóa…"
                      : "Nhập mật mã để mở thư 💌"}
            </label>
          )}
          {!lockShown && notice === "unsealing" && <p className="text-sm italic sm:text-base">Đang mở thư…</p>}
          {!lockShown && notice === "error" && (
            <p className="text-sm italic sm:text-base">Chưa mở được thư, kiểm tra mạng rồi chạm lại nhé</p>
          )}
        </motion.div>
      ) : (
        <p className="mt-10 font-serif text-sm text-cream/75 italic sm:text-base">
          {open ? "…" : "chạm vào phong thư để mở…"}
        </p>
      )}

      {burst && <HeartBurst x={burst.x} y={burst.y} scale={burst.scale} viewport={burst.viewport} />}
    </Screen>
  );
}
