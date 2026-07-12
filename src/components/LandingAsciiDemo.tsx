"use client";

import { useEffect, useRef } from "react";
import { mulberry32 } from "@/engine/prng";
import { LANDING_RAMP } from "@/lib/landing-ascii";

const COLS = 64;
const ROWS = 22;
const SEED = 5201;

export interface DemoEnabled {
  twinkle: boolean;
  rain: boolean;
  lightning: boolean;
}

const DEFAULT_ENABLED: DemoEnabled = { twinkle: true, rain: true, lightning: false };

interface Drop {
  c: number;
  offset: number;
  speed: number;
  len: number;
}

interface Twinkle {
  c: number;
  r: number;
  phase: number;
  speed: number;
}

function shade(value: number): string {
  const v = Math.max(0, Math.min(1, value));
  return LANDING_RAMP[Math.round(v * (LANDING_RAMP.length - 1))];
}

/** Base "image" layer: a moon over a hill ridge, converted to ASCII. */
function buildScene() {
  const rng = mulberry32(SEED);
  const ridge: number[] = [];
  for (let c = 0; c < COLS; c++) {
    ridge.push(
      ROWS * 0.58 +
        Math.sin(c * 0.09 + 0.6) * 2.6 +
        Math.sin(c * 0.23 + 1.7) * 1.2,
    );
  }
  const grain: number[] = [];
  for (let i = 0; i < COLS * ROWS; i++) grain.push(rng());

  const moon = { cx: COLS * 0.72, cy: ROWS * 0.27, r: 6.4 };

  const drops: Drop[] = [];
  for (let i = 0; i < 20; i++) {
    drops.push({
      c: Math.floor(rng() * COLS),
      offset: rng() * (ROWS + 4),
      speed: 3.5 + rng() * 4.5,
      len: 2 + Math.floor(rng() * 2),
    });
  }

  const twinkles: Twinkle[] = [];
  while (twinkles.length < 16) {
    const c = Math.floor(rng() * COLS);
    const r = Math.floor(rng() * ROWS * 0.55);
    const dm = Math.hypot(c - moon.cx, (r - moon.cy) * 2);
    if (r < ridge[c] - 2 && dm > moon.r + 3) {
      twinkles.push({ c, r, phase: rng() * Math.PI * 2, speed: 0.6 + rng() * 1.6 });
    }
  }

  return { ridge, grain, moon, drops, twinkles };
}

const LIGHTNING_PERIOD = 3.2; // seconds between strikes
const LIGHTNING_LIFE = 0.42; // seconds a bolt stays lit

function renderBase(scene: ReturnType<typeof buildScene>, t: number): string {
  const { ridge, grain, moon } = scene;
  const lines: string[] = [];
  // The base "photo" stays alive even with every effect off: the moon breathes,
  // a slow water-like ripple travels across the whole frame, and a faint haze
  // band drifts through the sky. All seeded/time-driven, so it stays loop- and
  // scrub-stable and never calls Math.random.
  const moonPulse = 1 + 0.055 * Math.sin(t * 1.15);
  for (let r = 0; r < ROWS; r++) {
    let line = "";
    for (let c = 0; c < COLS; c++) {
      const ripple =
        0.05 * Math.sin(c * 0.26 - t * 1.05 + r * 0.16) +
        0.032 * Math.sin(r * 0.5 + t * 0.66) +
        0.028 * Math.sin((c + r) * 0.13 - t * 0.5);
      const dx = c - moon.cx;
      const dy = (r - moon.cy) * 2;
      const dm = Math.sqrt(dx * dx + dy * dy);
      if (dm <= moon.r) {
        const glow = 1 - Math.pow(dm / moon.r, 1.7);
        line += shade(
          0.3 + glow * 0.75 * moonPulse + grain[r * COLS + c] * 0.08 + ripple * 0.5,
        );
      } else if (r >= ridge[c]) {
        const depth = (r - ridge[c]) / (ROWS - ridge[c] + 1);
        const crest = r - ridge[c] < 1 ? 0.16 : 0;
        const v =
          0.48 - depth * 0.3 + grain[r * COLS + c] * 0.1 + ripple + crest;
        line += shade(v);
      } else if (dm <= moon.r + 2.6) {
        line += grain[r * COLS + c] > 0.6 ? "." : " ";
      } else {
        // Sky: a faint haze band that drifts sideways so the emptiness also
        // subtly breathes (distinct from the twinkle effect layer above).
        const band = 0.5 + 0.5 * Math.sin(c * 0.35 - t * 0.45 + r * 0.2);
        line += grain[r * COLS + c] > 0.9 && band > 0.82 ? "." : " ";
      }
    }
    lines.push(line);
  }
  return lines.join("\n");
}

/**
 * Effect layer: rain, twinkle, and lightning glyphs, all drawn in mint over
 * the base. Each layer is gated by `enabled`; when multiple glyphs land on
 * the same cell the last writer wins (rain < twinkle < lightning priority).
 */
function renderEffects(
  scene: ReturnType<typeof buildScene>,
  t: number,
  enabled: DemoEnabled,
): string {
  const { drops, twinkles } = scene;
  const grid: string[][] = Array.from({ length: ROWS }, () =>
    new Array(COLS).fill(" "),
  );

  if (enabled.rain) {
    for (const d of drops) {
      const head = (d.offset + t * d.speed) % (ROWS + d.len + 2);
      for (let i = 0; i < d.len; i++) {
        const r = Math.floor(head) - i;
        if (r >= 0 && r < ROWS) grid[r][d.c] = i === 0 ? "|" : "'";
      }
    }
  }

  if (enabled.twinkle) {
    const sparkle = [".", "+", "*"];
    for (const s of twinkles) {
      const pulse = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      if (pulse > 0.4) {
        grid[s.r][s.c] = sparkle[Math.min(2, Math.floor((pulse - 0.4) * 5))];
      }
    }
  }

  if (enabled.lightning) {
    // A forked bolt strikes from the sky down to the ridge every few seconds,
    // flickers bright, then fades. Geometry is seeded per strike so it's
    // deterministic and loop-stable.
    const strike = Math.floor(t / LIGHTNING_PERIOD);
    const local = t - strike * LIGHTNING_PERIOD;
    if (local < LIGHTNING_LIFE) {
      const rng = mulberry32(SEED + strike * 1013904223);
      const bright = local < 0.1 || (local > 0.18 && local < 0.28);
      const bolt = bright ? "#" : "+";
      let c = Math.floor(COLS * (0.2 + rng() * 0.55));
      const endR = Math.max(1, Math.floor(scene.ridge[c]) - 1);
      for (let r = 0; r <= endR; r++) {
        if (c >= 0 && c < COLS) grid[r][c] = bolt;
        if (rng() < 0.18 && r > 1) {
          const dir = rng() > 0.5 ? 1 : -1;
          const len = 2 + Math.floor(rng() * 3);
          let bc = c;
          for (let k = 1; k <= len; k++) {
            bc += dir;
            const br = r + Math.floor(k / 2);
            if (bc >= 0 && bc < COLS && br <= endR) grid[br][bc] = ".";
          }
        }
        c += Math.floor(rng() * 3) - 1;
        c = Math.max(1, Math.min(COLS - 2, c));
      }
    }
  }

  return grid.map((row) => row.join("")).join("\n");
}

interface LandingAsciiDemoProps {
  enabled?: DemoEnabled;
}

export function LandingAsciiDemo({ enabled }: LandingAsciiDemoProps) {
  const baseRef = useRef<HTMLPreElement>(null);
  const fxRef = useRef<HTMLPreElement>(null);
  const enabledRef = useRef<DemoEnabled>(enabled ?? DEFAULT_ENABLED);

  // Keep the latest enabled value available to the rAF loop without
  // restarting/reseeding the animation on toggle.
  useEffect(() => {
    enabledRef.current = enabled ?? DEFAULT_ENABLED;
  }, [enabled]);

  useEffect(() => {
    const baseEl = baseRef.current;
    const fxEl = fxRef.current;
    if (!baseEl || !fxEl) return;

    const scene = buildScene();
    const paint = (t: number) => {
      baseEl.textContent = renderBase(scene, t);
      fxEl.textContent = renderEffects(scene, t, enabledRef.current);
    };

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches) {
      paint(2.5);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const loop = () => {
      paint((performance.now() - start) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      className="landing-demo-canvas"
      role="img"
      aria-label="Interactive animated ASCII rendering of a moon over hills; toggle the twinkle, rain, and lightning effect layers"
    >
      <pre ref={baseRef} className="landing-demo-base" aria-hidden="true" />
      <pre ref={fxRef} className="landing-demo-fx" aria-hidden="true" />
    </div>
  );
}
