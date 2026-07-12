/**
 * Candidate effects for the /effects showcase page. None of these exist in
 * the editor yet — each is a small, self-contained frame generator so they
 * can be judged visually before being ported into the engine as real
 * effects (src/engine/effects/).
 *
 * Conventions match the engine's determinism contract: no Math.random,
 * every generator derives its randomness from a fixed mulberry32 seed, and
 * frames are pure functions of t. Layers mirror the product: a gray "base"
 * layer (the image / field) and a mint "fx" layer (effect glyphs).
 */

import { mulberry32 } from "@/engine/prng";

export const SHOWCASE_COLS = 38;
export const SHOWCASE_ROWS = 15;

const RAMP = " .`,:;i=+*xtfLCG08%@";

export interface EffectFrame {
  base: string;
  fx: string;
}

export type FrameFn = (t: number) => EffectFrame;

export interface ShowcaseEffectDef {
  id: string;
  name: string;
  tagline: string;
  category: "transform" | "field" | "overlay" | "object";
  /** True once this effect has been ported into the editor's effect selector. */
  inEditor?: boolean;
  create: (cols: number, rows: number) => FrameFn;
}

function shade(v: number): string {
  return RAMP[Math.round(Math.max(0, Math.min(1, v)) * (RAMP.length - 1))];
}

function emptyLines(cols: number, rows: number): string[][] {
  return Array.from({ length: rows }, () => new Array(cols).fill(" "));
}

function joinLines(lines: string[][]): string {
  return lines.map((l) => l.join("")).join("\n");
}

/** Shared "photo": a lit orb over a soft gradient floor. */
export function buildShowcaseBase(cols: number, rows: number): Float32Array {
  const b = new Float32Array(cols * rows);
  const cx = cols * 0.5;
  const cy = rows * 0.42;
  const radius = Math.min(cols / 3.4, rows * 0.82);
  const floorY = rows * 0.78;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = (c - cx) / radius;
      const dy = ((r - cy) * 2.1) / radius;
      const d = Math.sqrt(dx * dx + dy * dy);
      let v = 0;
      if (d <= 1) {
        const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
        v = 0.16 + Math.max(0, -0.4 * dx - 0.45 * dy + 0.65 * nz) * 0.86;
      } else if (r > floorY) {
        v = 0.22 * (1 - (r - floorY) / (rows - floorY + 1));
      }
      b[r * cols + c] = v;
    }
  }
  return b;
}

function renderField(
  cols: number,
  rows: number,
  value: (c: number, r: number) => number,
  mintAbove = 0.86,
): EffectFrame {
  let base = "";
  const fx = emptyLines(cols, rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = Math.max(0, Math.min(1, value(c, r)));
      if (v >= mintAbove) {
        base += " ";
        fx[r][c] = shade(v);
      } else {
        base += v < 0.03 ? " " : shade(v);
      }
    }
    base += "\n";
  }
  return { base, fx: joinLines(fx) };
}

function baseOnly(
  cols: number,
  rows: number,
  value: (c: number, r: number) => number,
): EffectFrame {
  let base = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = value(c, r);
      base += v < 0.03 ? " " : shade(v);
    }
    base += "\n";
  }
  return { base, fx: "" };
}

/* ---------------- transforms (act on the base image) ---------------- */

const ripple: ShowcaseEffectDef = {
  id: "ripple",
  name: "Ripple",
  tagline: "Concentric waves radiate from the center and bend the image.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const cx = cols / 2;
    const cy = rows / 2;
    return (t) =>
      baseOnly(cols, rows, (c, r) => {
        const d = Math.hypot(c - cx, (r - cy) * 2);
        const atten = Math.max(0, 1 - d / (cols * 0.55));
        return img[r * cols + c] + 0.26 * Math.sin(d * 1.5 - t * 3.2) * atten;
      });
  },
};

const vortex: ShowcaseEffectDef = {
  id: "vortex",
  name: "Vortex",
  tagline: "The image swirls around its center, then unwinds.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const cx = cols / 2;
    const cy = rows / 2;
    const maxd = Math.hypot(cx, cy * 2);
    return (t) =>
      baseOnly(cols, rows, (c, r) => {
        const dx = c - cx;
        const dy = (r - cy) * 2;
        const d = Math.hypot(dx, dy);
        const a = 2.4 * Math.sin(t * 0.7) * (1 - d / maxd);
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const sc = Math.round(cx + (dx * cos - dy * sin));
        const sr = Math.round(cy + (dx * sin + dy * cos) / 2);
        if (sc < 0 || sc >= cols || sr < 0 || sr >= rows) return 0;
        return img[sr * cols + sc];
      });
  },
};

const waveFlag: ShowcaseEffectDef = {
  id: "wave",
  name: "Wave",
  tagline: "Rows shear side to side — the image ripples like a flag.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    return (t) =>
      baseOnly(cols, rows, (c, r) => {
        const shift = Math.round(2.4 * Math.sin(r * 0.5 + t * 1.9));
        const sc = c - shift;
        if (sc < 0 || sc >= cols) return 0;
        return img[r * cols + sc];
      });
  },
};

const pixelate: ShowcaseEffectDef = {
  id: "pixelate",
  name: "Pixelate",
  tagline: "Resolution collapses into blocks and recovers on a cycle.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    return (t) => {
      const b = 1 + Math.floor((0.5 + 0.5 * Math.sin(t * 1.1)) * 4);
      return baseOnly(cols, rows, (c, r) => {
        const sc = Math.floor(c / b) * b;
        const sr = Math.floor(r / b) * b;
        return img[Math.min(rows - 1, sr) * cols + Math.min(cols - 1, sc)];
      });
    };
  },
};

const dissolve: ShowcaseEffectDef = {
  id: "dissolve",
  name: "Dissolve",
  tagline: "Cells drop out in noise order and reassemble.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const rng = mulberry32(0xd155);
    const order = Float32Array.from({ length: cols * rows }, () => rng());
    return (t) => {
      const cut = 0.5 + 0.5 * Math.sin(t * 0.9); // 0..1 visible fraction
      return baseOnly(cols, rows, (c, r) => {
        const i = r * cols + c;
        return order[i] < cut ? img[i] : 0;
      });
    };
  },
};

const collapse: ShowcaseEffectDef = {
  id: "collapse",
  name: "Collapse",
  tagline: "Columns crumble downward, then the image rebuilds.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const rng = mulberry32(0xc011);
    const stagger = Float32Array.from({ length: cols }, () => rng());
    return (t) => {
      const cycle = (t % 9) / 9; // 0..1
      const tri = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2; // fall, rebuild
      return baseOnly(cols, rows, (c, r) => {
        const p = Math.max(0, Math.min(1, tri * 1.6 - stagger[c] * 0.6));
        const offset = Math.round(p * p * rows);
        const sr = r - offset;
        if (sr < 0) return 0;
        return img[sr * cols + c];
      });
    };
  },
};

const boil: ShowcaseEffectDef = {
  id: "boil",
  name: "Boil",
  tagline: "Every cell drifts through the ramp at its own pace — film grain for ASCII.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const rng = mulberry32(0xb011);
    const phase = Float32Array.from({ length: cols * rows }, () => rng() * Math.PI * 2);
    const speed = Float32Array.from({ length: cols * rows }, () => 0.8 + rng() * 2.4);
    return (t) =>
      baseOnly(cols, rows, (c, r) => {
        const i = r * cols + c;
        return img[i] * (0.72 + 0.28 * Math.sin(t * speed[i] + phase[i]));
      });
  },
};

const pulse: ShowcaseEffectDef = {
  id: "pulse",
  name: "Pulse",
  tagline: "A ring of light beats outward from the center on a heartbeat.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const cx = cols / 2;
    const cy = rows / 2;
    const maxd = Math.hypot(cx, cy * 2) + 5;
    return (t) => {
      const ring = ((t * 9) % maxd + maxd) % maxd;
      return renderField(
        cols,
        rows,
        (c, r) => {
          const d = Math.hypot(c - cx, (r - cy) * 2);
          const gain = Math.exp(-((d - ring) * (d - ring)) / 5) * 0.55;
          return img[r * cols + c] + gain;
        },
        0.92,
      );
    };
  },
};

const wipe: ShowcaseEffectDef = {
  id: "wipe",
  name: "Wipe",
  tagline: "A diagonal edge sweeps across and re-reveals the image.",
  category: "transform",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const span = cols + rows * 2 + 12;
    return (t) => {
      const edge = ((t * 14) % span) - 6;
      let base = "";
      const fx = emptyLines(cols, rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p = c + r * 2 - edge;
          const v = img[r * cols + c];
          if (p < 0) {
            base += v < 0.03 ? " " : shade(v);
          } else if (p < 3) {
            base += " ";
            if (v > 0.05) fx[r][c] = p < 1.5 ? "*" : "+";
          } else {
            base += " ";
          }
        }
        base += "\n";
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

/* ---------------- generative fields ---------------- */

const plasma: ShowcaseEffectDef = {
  id: "plasma",
  inEditor: true,
  name: "Plasma",
  tagline: "The classic demoscene interference field, in ramp characters.",
  category: "field",
  create(cols, rows) {
    return (t) =>
      renderField(cols, rows, (c, r) => {
        const v =
          Math.sin(c * 0.24 + t * 1.1) +
          Math.sin(r * 0.45 - t * 0.7) +
          Math.sin((c + r) * 0.18 + t * 0.5) +
          Math.sin(Math.hypot(c - cols / 2, (r - rows / 2) * 2) * 0.35 - t * 1.4);
        return 0.5 + v / 8 + 0.25;
      });
  },
};

const interference: ShowcaseEffectDef = {
  id: "interference",
  name: "Interference",
  tagline: "Two moving wave sources cross into a shifting moiré.",
  category: "field",
  create(cols, rows) {
    return (t) =>
      renderField(cols, rows, (c, r) => {
        const x1 = cols * (0.3 + 0.18 * Math.sin(t * 0.5));
        const y1 = rows * (0.5 + 0.3 * Math.cos(t * 0.4));
        const x2 = cols * (0.7 + 0.18 * Math.cos(t * 0.6));
        const y2 = rows * (0.5 + 0.3 * Math.sin(t * 0.33));
        const d1 = Math.hypot(c - x1, (r - y1) * 2);
        const d2 = Math.hypot(c - x2, (r - y2) * 2);
        return 0.5 + (Math.sin(d1 * 0.85 - t * 2) + Math.sin(d2 * 0.85 - t * 2)) / 4;
      });
  },
};

const tunnel: ShowcaseEffectDef = {
  id: "tunnel",
  name: "Tunnel",
  tagline: "Rings rush toward the viewer from a vanishing point.",
  category: "field",
  create(cols, rows) {
    const cx = cols / 2;
    const cy = rows / 2;
    return (t) =>
      renderField(cols, rows, (c, r) => {
        const d = Math.hypot(c - cx, (r - cy) * 2) + 0.6;
        const v = 0.5 + 0.5 * Math.sin(26 / d - t * 3.2);
        const falloff = Math.min(1, d / 4);
        return v * falloff * 0.95;
      });
  },
};

const metaballs: ShowcaseEffectDef = {
  id: "metaballs",
  name: "Metaballs",
  tagline: "Three blobs merge and split as they drift.",
  category: "field",
  create(cols, rows) {
    const balls = [
      { ax: 0.3, ay: 0.35, sx: 0.7, sy: 0.9, r: 4.4 },
      { ax: 0.62, ay: 0.6, sx: 0.5, sy: 0.6, r: 3.8 },
      { ax: 0.5, ay: 0.42, sx: 0.9, sy: 0.4, r: 3.2 },
    ];
    return (t) =>
      renderField(cols, rows, (c, r) => {
        let field = 0;
        for (const b of balls) {
          const bx = cols * (b.ax + 0.2 * Math.sin(t * b.sx));
          const by = rows * (b.ay + 0.24 * Math.cos(t * b.sy));
          const d2 = (c - bx) ** 2 + ((r - by) * 2) ** 2;
          field += (b.r * b.r) / (d2 + 1);
        }
        return (field - 0.55) * 0.75;
      });
  },
};

const staticNoise: ShowcaseEffectDef = {
  id: "static",
  name: "Static",
  tagline: "Broadcast noise washes over the image in bursts.",
  category: "field",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    // Pre-baked noise frames cycled at 12fps keep this cheap and seeded.
    const frames: Float32Array[] = [];
    for (let f = 0; f < 8; f++) {
      const rng = mulberry32(0x57a7 + f);
      frames.push(Float32Array.from({ length: cols * rows }, () => rng()));
    }
    return (t) => {
      const noise = frames[Math.floor(t * 12) % frames.length];
      const amount = 0.18 + 0.82 * Math.max(0, Math.sin(t * 0.8)) ** 3;
      return baseOnly(cols, rows, (c, r) => {
        const i = r * cols + c;
        return img[i] * (1 - amount) + noise[i] * amount * 0.8;
      });
    };
  },
};

const life: ShowcaseEffectDef = {
  id: "life",
  inEditor: true,
  name: "Life",
  tagline: "Conway's Game of Life runs in the grid, reseeding when it settles.",
  category: "field",
  create(cols, rows) {
    let cells = new Uint8Array(cols * rows);
    let age = new Float32Array(cols * rows);
    let lastStep = -1;
    let epoch = -1;

    const seedSoup = (n: number) => {
      const rng = mulberry32(0x11fe + n);
      for (let i = 0; i < cells.length; i++) cells[i] = rng() < 0.34 ? 1 : 0;
      age = new Float32Array(cols * rows);
    };

    const step = () => {
      const next = new Uint8Array(cols * rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let n = 0;
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              n += cells[((r + dr + rows) % rows) * cols + ((c + dc + cols) % cols)];
            }
          }
          const i = r * cols + c;
          next[i] = cells[i] ? (n === 2 || n === 3 ? 1 : 0) : n === 3 ? 1 : 0;
          age[i] = next[i] ? age[i] + 1 : 0;
        }
      }
      cells = next;
    };

    return (t) => {
      const e = Math.floor(t / 18);
      if (e !== epoch) {
        epoch = e;
        seedSoup(e);
        lastStep = -1;
      }
      const s = Math.floor(t * 7);
      while (lastStep < s) {
        step();
        lastStep++;
      }
      let base = "";
      const fx = emptyLines(cols, rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (!cells[i]) {
            base += " ";
          } else if (age[i] < 3) {
            base += " ";
            fx[r][c] = age[i] < 2 ? "*" : "+";
          } else {
            base += shade(Math.min(0.75, 0.3 + age[i] * 0.05));
          }
        }
        base += "\n";
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

/* ---------------- overlays (glyphs over the dimmed image) ---------------- */

function dimmedBase(img: Float32Array, cols: number, rows: number): string {
  let out = "";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = img[r * cols + c] * 0.45;
      out += v < 0.03 ? " " : shade(v);
    }
    out += "\n";
  }
  return out;
}

const aurora: ShowcaseEffectDef = {
  id: "aurora",
  inEditor: true,
  name: "Aurora",
  tagline: "Curtains of light drift and fold across the top of the frame.",
  category: "overlay",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const chars = [" ", ".", ":", "|", "!", "|"];
    return (t) => {
      const base = dimmedBase(img, cols, rows);
      const fx = emptyLines(cols, rows);
      for (let c = 0; c < cols; c++) {
        const fold =
          0.5 +
          0.5 * Math.sin(c * 0.26 + t * 0.8 + 1.7 * Math.sin(c * 0.07 + t * 0.3));
        const height = Math.floor(fold * rows * 0.6);
        for (let r = 0; r < height; r++) {
          const fade = 1 - r / (rows * 0.65);
          const level = fold * fade;
          if (level > 0.22) {
            fx[r][c] = chars[Math.min(chars.length - 1, Math.floor(level * chars.length))];
          }
        }
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

const spiral: ShowcaseEffectDef = {
  id: "spiral",
  inEditor: true,
  name: "Spiral",
  tagline: "Twin arms rotate around the image like slow radar.",
  category: "overlay",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const cx = cols / 2;
    const cy = rows / 2;
    return (t) => {
      const base = dimmedBase(img, cols, rows);
      const fx = emptyLines(cols, rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dx = c - cx;
          const dy = (r - cy) * 2;
          const d = Math.hypot(dx, dy);
          if (d < 1.5 || d > cols * 0.48) continue;
          const arm = Math.sin(Math.atan2(dy, dx) * 2 - d * 0.55 + t * 2.2);
          if (arm > 0.82) fx[r][c] = arm > 0.94 ? "*" : "+";
          else if (arm > 0.7) fx[r][c] = ".";
        }
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

const orbit: ShowcaseEffectDef = {
  id: "orbit",
  inEditor: true,
  name: "Orbit",
  tagline: "Satellites circle the subject leaving short trails.",
  category: "overlay",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const rng = mulberry32(0x0b17);
    const sats = Array.from({ length: 5 }, () => ({
      rx: cols * (0.22 + rng() * 0.26),
      ry: rows * (0.18 + rng() * 0.3),
      speed: (0.4 + rng() * 0.8) * (rng() > 0.5 ? 1 : -1),
      phase: rng() * Math.PI * 2,
    }));
    const cx = cols / 2;
    const cy = rows / 2;
    const trail = ["@", "*", "+", "."];
    return (t) => {
      const base = dimmedBase(img, cols, rows);
      const fx = emptyLines(cols, rows);
      for (const s of sats) {
        for (let k = 0; k < trail.length; k++) {
          const a = s.phase + (t - k * 0.09) * s.speed;
          const c = Math.round(cx + s.rx * Math.cos(a));
          const r = Math.round(cy + (s.ry * Math.sin(a)) / 1);
          if (c >= 0 && c < cols && r >= 0 && r < rows && fx[r][c] === " ") {
            fx[r][c] = trail[k];
          }
        }
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

const lightning: ShowcaseEffectDef = {
  id: "lightning",
  inEditor: true,
  name: "Lightning",
  tagline: "A bolt forks down the frame every few seconds, then afterglows.",
  category: "overlay",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const PERIOD = 2.8;
    return (t) => {
      const strike = Math.floor(t / PERIOD);
      const local = t - strike * PERIOD;
      const base = dimmedBase(img, cols, rows);
      if (local > 0.55) return { base, fx: joinLines(emptyLines(cols, rows)) };

      const fx = emptyLines(cols, rows);
      const rng = mulberry32(0x1147 + strike);
      const flicker = local < 0.12 || (local > 0.2 && local < 0.32);
      const glyph = flicker ? "#" : "+";
      let c = Math.floor(cols * (0.25 + rng() * 0.5));
      for (let r = 0; r < rows; r++) {
        fx[r][c] = glyph;
        if (rng() < 0.22 && r > 2) {
          // side branch
          let bc = c;
          const dir = rng() > 0.5 ? 1 : -1;
          for (let k = 1; k <= 2 + Math.floor(rng() * 3); k++) {
            bc += dir;
            const br = r + Math.floor(k / 2);
            if (bc >= 0 && bc < cols && br < rows) fx[br][bc] = ".";
          }
        }
        c += Math.floor(rng() * 3) - 1;
        c = Math.max(1, Math.min(cols - 2, c));
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

/* ---------------- objects ---------------- */

const donut: ShowcaseEffectDef = {
  id: "donut",
  name: "Donut",
  tagline: "The canonical spinning torus, z-buffered in 38 columns.",
  category: "object",
  create(cols, rows) {
    const LUM = ".,-~:;=!*#$@";
    return (t) => {
      const A = t * 0.9;
      const B = t * 0.45;
      const zbuf = new Float32Array(cols * rows);
      const out: string[][] = emptyLines(cols, rows);
      const fx = emptyLines(cols, rows);
      const cosA = Math.cos(A), sinA = Math.sin(A);
      const cosB = Math.cos(B), sinB = Math.sin(B);
      const R1 = 1, R2 = 2, K2 = 5;
      const K1 = (cols * K2 * 3) / (8 * (R1 + R2));
      for (let theta = 0; theta < Math.PI * 2; theta += 0.25) {
        const cosT = Math.cos(theta), sinT = Math.sin(theta);
        for (let phi = 0; phi < Math.PI * 2; phi += 0.08) {
          const cosP = Math.cos(phi), sinP = Math.sin(phi);
          const circleX = R2 + R1 * cosT;
          const x = circleX * (cosB * cosP + sinA * sinB * sinP) - R1 * sinT * cosA * sinB;
          const y = circleX * (sinB * cosP - sinA * cosB * sinP) + R1 * sinT * cosA * cosB;
          const z = K2 + cosA * circleX * sinP + R1 * sinT * sinA;
          const ooz = 1 / z;
          const xp = Math.floor(cols / 2 + K1 * ooz * x);
          const yp = Math.floor(rows / 2 - (K1 * ooz * y) / 2.1);
          if (xp < 0 || xp >= cols || yp < 0 || yp >= rows) continue;
          const lum =
            cosP * cosT * sinB -
            cosA * cosT * sinP -
            sinA * sinT +
            cosB * (cosA * sinT - cosT * sinA * sinP);
          const i = yp * cols + xp;
          if (ooz > zbuf[i]) {
            zbuf[i] = ooz;
            const li = Math.max(0, Math.floor(lum * 8));
            if (li >= LUM.length - 2) {
              out[yp][xp] = " ";
              fx[yp][xp] = LUM[Math.min(li, LUM.length - 1)];
            } else {
              out[yp][xp] = LUM[li];
              fx[yp][xp] = " ";
            }
          }
        }
      }
      return { base: joinLines(out), fx: joinLines(fx) };
    };
  },
};

/* ---------------- more fields ---------------- */

const rings: ShowcaseEffectDef = {
  id: "rings",
  name: "Rings",
  tagline: "Concentric shock rings pulse outward from the center and fade.",
  category: "field",
  create(cols, rows) {
    const cx = cols / 2;
    const cy = rows / 2;
    return (t) =>
      renderField(cols, rows, (c, r) => {
        const d = Math.hypot(c - cx, (r - cy) * 2);
        const wave = 0.5 + 0.5 * Math.sin(d * 0.6 - t * 3);
        return Math.pow(wave, 4) * Math.min(1, d / 3);
      });
  },
};

const kaleidoscope: ShowcaseEffectDef = {
  id: "kaleido",
  name: "Kaleidoscope",
  tagline: "A plasma field folded into mirrored wedges.",
  category: "field",
  create(cols, rows) {
    const cx = cols / 2;
    const cy = rows / 2;
    return (t) =>
      renderField(cols, rows, (c, r) => {
        let dx = Math.abs(c - cx);
        let dy = Math.abs((r - cy) * 2);
        if (dy > dx) [dx, dy] = [dy, dx]; // fold across the diagonal
        const v =
          Math.sin(dx * 0.35 + t) +
          Math.sin(dy * 0.5 - t * 0.7) +
          Math.sin((dx + dy) * 0.2 + t * 0.5);
        return 0.5 + v / 6;
      });
  },
};

const voronoi: ShowcaseEffectDef = {
  id: "voronoi",
  name: "Voronoi",
  tagline: "Cells claim territory around drifting sites; the borders glow.",
  category: "field",
  create(cols, rows) {
    const rng = mulberry32(0x0d0e);
    const sites = Array.from({ length: 7 }, () => ({
      sx: 0.4 + rng() * 0.8,
      sy: 0.4 + rng() * 0.8,
      ph: rng() * Math.PI * 2,
    }));
    return (t) =>
      renderField(cols, rows, (c, r) => {
        let best = 1e9;
        let second = 1e9;
        for (const s of sites) {
          const sx = cols * (0.15 + 0.7 * (0.5 + 0.5 * Math.sin(t * s.sx + s.ph)));
          const sy = rows * (0.15 + 0.7 * (0.5 + 0.5 * Math.cos(t * s.sy + s.ph)));
          const d = Math.hypot(c - sx, r - sy);
          if (d < best) {
            second = best;
            best = d;
          } else if (d < second) {
            second = d;
          }
        }
        return Math.max(0, 1 - (second - best) / 2) * 0.9;
      });
  },
};

/* ---------------- more overlays ---------------- */

const starfield: ShowcaseEffectDef = {
  id: "starfield",
  name: "Starfield",
  tagline: "Warp-speed stars streak outward from a vanishing point.",
  category: "overlay",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const rng = mulberry32(0x57a4);
    const stars = Array.from({ length: 44 }, () => ({
      ang: rng() * Math.PI * 2,
      phase: rng(),
      speed: 0.3 + rng() * 0.7,
    }));
    const cx = cols / 2;
    const cy = rows / 2;
    const maxd = Math.hypot(cx, cy * 2);
    const chars = [".", "+", "*", "o"];
    return (t) => {
      const base = dimmedBase(img, cols, rows);
      const fx = emptyLines(cols, rows);
      for (const s of stars) {
        const prog = (s.phase + t * s.speed * 0.35) % 1;
        const d = prog * prog * maxd; // accelerate as they fly out
        const c = Math.round(cx + Math.cos(s.ang) * d);
        const r = Math.round(cy + (Math.sin(s.ang) * d) / 2);
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
        fx[r][c] = chars[Math.min(3, Math.floor(prog * 4))];
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

const worms: ShowcaseEffectDef = {
  id: "worms",
  name: "Worms",
  tagline: "Glyph trails wander the frame on lazy sine paths.",
  category: "overlay",
  create(cols, rows) {
    const img = buildShowcaseBase(cols, rows);
    const rng = mulberry32(0x0303);
    const ws = Array.from({ length: 6 }, () => ({
      y0: rng() * rows,
      amp: 1 + rng() * 3,
      freq: 0.2 + rng() * 0.3,
      speed: 3 + rng() * 4,
      phase: rng() * Math.PI * 2,
    }));
    const trail = ["@", "o", "+", "."];
    return (t) => {
      const base = dimmedBase(img, cols, rows);
      const fx = emptyLines(cols, rows);
      for (const w of ws) {
        const head = (t * w.speed) % (cols + trail.length);
        for (let k = 0; k < trail.length; k++) {
          const c = Math.round(head - k);
          if (c < 0 || c >= cols) continue;
          const r = Math.round(w.y0 + Math.sin(c * w.freq + w.phase) * w.amp);
          if (r < 0 || r >= rows) continue;
          fx[r][c] = trail[k];
        }
      }
      return { base, fx: joinLines(fx) };
    };
  },
};

export const SHOWCASE_EFFECTS: ShowcaseEffectDef[] = [
  // transforms
  ripple,
  vortex,
  waveFlag,
  pulse,
  dissolve,
  collapse,
  pixelate,
  boil,
  wipe,
  staticNoise,
  // fields
  plasma,
  interference,
  tunnel,
  metaballs,
  life,
  rings,
  kaleidoscope,
  voronoi,
  // overlays
  aurora,
  spiral,
  orbit,
  lightning,
  starfield,
  worms,
  // objects
  donut,
];

export const SHOWCASE_CATEGORIES: {
  key: ShowcaseEffectDef["category"];
  title: string;
  blurb: string;
}[] = [
  {
    key: "transform",
    title: "Transforms",
    blurb: "Bend, break, and rebuild the converted image itself.",
  },
  {
    key: "field",
    title: "Generative fields",
    blurb: "Self-contained pattern generators that can run under or over a scene.",
  },
  {
    key: "overlay",
    title: "Overlays",
    blurb: "Glyph layers that decorate the image without touching it.",
  },
  {
    key: "object",
    title: "Objects",
    blurb: "Rendered shapes with their own geometry.",
  },
];
