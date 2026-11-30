import { Heart } from "./Illustrations";
import { between, seeded } from "./random";

/** Hearts drifting up from the bottom of the screen. */
export function FloatingHearts({ count = 12, seed = 7 }: { count?: number; seed?: number }) {
  const rand = seeded(seed);
  const hearts = Array.from({ length: count }, (_, i) => ({
    id: i,
    left: between(rand, 2, 96),
    size: between(rand, 12, 30),
    duration: between(rand, 9, 16),
    delay: between(rand, -16, 0),
    color: rand() > 0.5 ? "#e8485f" : "#f5b8c0",
  }));
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {hearts.map((h) => (
        <div
          key={h.id}
          className="anim-float absolute -bottom-10"
          style={{
            left: `${h.left}%`,
            width: h.size,
            height: h.size,
            animationDuration: `${h.duration}s`,
            animationDelay: `${h.delay}s`,
          }}
        >
          <Heart className="size-full" color={h.color} />
        </div>
      ))}
    </div>
  );
}

/** Soft-edged white dot, painted once per flake (no blur filter, no shadow). */
const FLAKE = "radial-gradient(circle, #fff 35%, rgb(255 255 255 / 0) 72%)";

/**
 * Snow falling behind the content. Cheap on purpose: one small element per flake animating only `transform`
 * (see .anim-snow-* in globals.css), no JS per frame, no filters. Far flakes are smaller, fainter and slower,
 * which reads as depth. The layout is seeded, so a lower `count` keeps the same first flakes.
 */
export function FallingSnow({ count = 36, seed = 21 }: { count?: number; seed?: number }) {
  const rand = seeded(seed);
  const flakes = Array.from({ length: count }, (_, i) => {
    const depth = rand(); // 0 = far, 1 = near
    return {
      id: i,
      left: between(rand, 0, 100),
      size: 3 + depth * 5,
      opacity: 0.5 + depth * 0.45,
      duration: 18 - depth * 8 + between(rand, -1.5, 1.5),
      delay: between(rand, -18, 0),
      side: rand() > 0.5 ? "l" : "r",
    };
  });
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden [contain:strict]" aria-hidden>
      {flakes.map((f) => (
        <span
          key={f.id}
          className={`anim-snow-${f.side} absolute -top-2 block rounded-full`}
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            background: FLAKE,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Rose petals falling with a gentle sway. */
export function FallingPetals({ count = 16, seed = 3 }: { count?: number; seed?: number }) {
  const rand = seeded(seed);
  const petals = Array.from({ length: count }, (_, i) => ({
    id: i,
    left: between(rand, 0, 100),
    size: between(rand, 10, 18),
    duration: between(rand, 8, 14),
    delay: between(rand, -14, 0),
    sway: between(rand, 2.5, 4.5),
    color: ["#c8102e", "#e8485f", "#a50d26", "#f08a98"][i % 4],
  }));
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {petals.map((p) => (
        <div
          key={p.id}
          className="anim-fall absolute top-0"
          style={{ left: `${p.left}%`, animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }}
        >
          <div
            className="anim-sway rounded-[100%_0_100%_0]"
            style={{
              width: p.size,
              height: p.size * 1.3,
              background: p.color,
              animationDuration: `${p.sway}s`,
            }}
          />
        </div>
      ))}
    </div>
  );
}
