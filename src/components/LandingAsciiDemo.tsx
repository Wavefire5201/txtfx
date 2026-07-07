"use client";

import { useEffect, useRef } from "react";
import { mulberry32 } from "@/engine/prng";
import { LANDING_RAMP } from "@/lib/landing-ascii";

const COLS = 64;
const ROWS = 22;
const SEED = 5201;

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

function renderBase(scene: ReturnType<typeof buildScene>, t: number): string {
  const { ridge, grain, moon } = scene;
  const lines: string[] = [];
  for (let r = 0; r < ROWS; r++) {
    let line = "";
    for (let c = 0; c < COLS; c++) {
      const dx = c - moon.cx;
      const dy = (r - moon.cy) * 2;
      const dm = Math.sqrt(dx * dx + dy * dy);
      if (dm <= moon.r) {
        const glow = 1 - Math.pow(dm / moon.r, 1.7);
        line += shade(0.3 + glow * 0.75 + grain[r * COLS + c] * 0.08);
      } else if (r >= ridge[c]) {
        const depth = (r - ridge[c]) / (ROWS - ridge[c] + 1);
        const crest = r - ridge[c] < 1 ? 0.16 : 0;
        const shimmer = 0.045 * Math.sin(c * 0.22 + t * 0.9 + r * 0.3);
        const v =
          0.48 - depth * 0.3 + grain[r * COLS + c] * 0.1 + shimmer + crest;
        line += shade(v);
      } else if (dm <= moon.r + 2.6) {
        line += grain[r * COLS + c] > 0.6 ? "." : " ";
      } else {
        line += " ";
      }
    }
    lines.push(line);
  }
  return lines.join("\n");
}

/** Effect layer: rain + twinkle glyphs, drawn in mint over the base. */
function renderEffects(scene: ReturnType<typeof buildScene>, t: number): string {
  const { drops, twinkles } = scene;
  const grid: string[][] = Array.from({ length: ROWS }, () =>
    new Array(COLS).fill(" "),
  );

  for (const d of drops) {
    const head = (d.offset + t * d.speed) % (ROWS + d.len + 2);
    for (let i = 0; i < d.len; i++) {
      const r = Math.floor(head) - i;
      if (r >= 0 && r < ROWS) grid[r][d.c] = i === 0 ? "|" : "'";
    }
  }

  const sparkle = [".", "+", "*"];
  for (const s of twinkles) {
    const pulse = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
    if (pulse > 0.4) {
      grid[s.r][s.c] = sparkle[Math.min(2, Math.floor((pulse - 0.4) * 5))];
    }
  }

  return grid.map((row) => row.join("")).join("\n");
}

export function LandingAsciiDemo() {
  const baseRef = useRef<HTMLPreElement>(null);
  const fxRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const baseEl = baseRef.current;
    const fxEl = fxRef.current;
    if (!baseEl || !fxEl) return;

    const scene = buildScene();
    const paint = (t: number) => {
      baseEl.textContent = renderBase(scene, t);
      fxEl.textContent = renderEffects(scene, t);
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
      aria-label="Animated ASCII rendering of a moon over hills, with rain and twinkle effect layers"
    >
      <pre ref={baseRef} className="landing-demo-base" aria-hidden="true" />
      <pre ref={fxRef} className="landing-demo-fx" aria-hidden="true" />
    </div>
  );
}
