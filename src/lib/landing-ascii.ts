/**
 * Deterministic ASCII art for the landing page — generated in code, in the
 * app's visual language. Pure functions of fixed seeds so server and client
 * render identical markup (no hydration drift, no Math.random).
 */

import { mulberry32 } from "@/engine/prng";

export const LANDING_RAMP = " .`,:;i=+*xtfLCG08%@";

function shade(value: number, ramp: string = LANDING_RAMP): string {
  const v = Math.max(0, Math.min(1, value));
  return ramp[Math.round(v * (ramp.length - 1))];
}

/** Interfering sine field — reads like a converted gradient photo. */
export function waveTile(cols = 34, rows = 13): string {
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const v =
        0.45 +
        0.26 * Math.sin(c * 0.31 + r * 0.22) +
        0.2 * Math.sin(r * 0.55 - c * 0.11 + 1.3) +
        0.12 * Math.sin((c + r) * 0.17 + 4.1);
      line += shade(v);
    }
    lines.push(line);
  }
  return lines.join("\n");
}

/** Lit sphere on a sparse field — the classic "image to ASCII" study. */
export function orbTile(cols = 34, rows = 13): string {
  const rng = mulberry32(0x5201);
  const cx = cols * 0.5;
  const cy = rows * 0.48;
  const radius = Math.min(cols / 2.4, rows * 1.06);
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      // Cell aspect ≈ 1:2, so weight rows double to keep the orb round.
      const dx = (c - cx) / radius;
      const dy = ((r - cy) * 2) / radius;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= 1) {
        const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
        const light = Math.max(0, -0.35 * dx - 0.45 * dy + 0.7 * nz);
        line += shade(0.14 + light * 0.9);
      } else {
        line += rng() > 0.965 ? "." : " ";
      }
    }
    lines.push(line);
  }
  return lines.join("\n");
}

/** Ember column — cooling upward through the ramp, like the fire effect. */
export function emberTile(cols = 34, rows = 13): string {
  const rng = mulberry32(0xf1a3);
  const heat: number[][] = [];
  for (let r = 0; r < rows; r++) heat.push(new Array(cols).fill(0));
  for (let c = 0; c < cols; c++) {
    const edge = Math.sin((c / (cols - 1)) * Math.PI);
    heat[rows - 1][c] = 0.55 + 0.45 * edge * (0.7 + rng() * 0.3);
  }
  for (let r = rows - 2; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const below =
        (heat[r + 1][Math.max(0, c - 1)] +
          heat[r + 1][c] * 2 +
          heat[r + 1][Math.min(cols - 1, c + 1)]) /
        4;
      heat[r][c] = Math.max(0, below - 0.055 - rng() * 0.055);
    }
  }
  return heat
    .map((row) => row.map((v) => (v < 0.04 ? " " : shade(v))).join(""))
    .join("\n");
}

/** Horizontal density sweep — the character ramp made visible. */
export function rampTile(cols = 30, rows = 6): string {
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) {
      const v = c / (cols - 1) + 0.06 * Math.sin(r * 1.4 + c * 0.5);
      line += shade(v);
    }
    lines.push(line);
  }
  return lines.join("\n");
}

export interface MaskSegment {
  text: string;
  masked: boolean;
}

/** Noise field with a painted circular mask region, split into segments. */
export function maskTile(cols = 30, rows = 8): MaskSegment[][] {
  const rng = mulberry32(0x0a5c);
  const cx = cols * 0.62;
  const cy = rows * 0.5;
  const out: MaskSegment[][] = [];
  for (let r = 0; r < rows; r++) {
    const segments: MaskSegment[] = [];
    for (let c = 0; c < cols; c++) {
      const v =
        0.4 + 0.25 * Math.sin(c * 0.4 + r * 0.6) + (rng() - 0.5) * 0.35;
      const ch = shade(v * 0.8);
      const dx = (c - cx) / cols;
      const dy = ((r - cy) * 2) / cols;
      const masked = Math.sqrt(dx * dx + dy * dy) < 0.21;
      const last = segments[segments.length - 1];
      if (last && last.masked === masked) last.text += ch;
      else segments.push({ text: ch, masked });
    }
    out.push(segments);
  }
  return out;
}
