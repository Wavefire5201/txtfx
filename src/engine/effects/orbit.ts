import type { AsciiEffect, GridInfo, MaskGrid, ControlDescriptor } from "./types";
import { type ColorMode, pickColorPacked, readColorsPacked, readColorMode, colorControls } from "./color-util";
import { type CellBuffer } from "../cell-buffer";
import { mulberry32, readSeed } from "../prng";

const TRAIL = ["@", "*", "+", "."].map((c) => c.codePointAt(0)!);

interface Satellite {
  rx: number;
  ry: number;
  speed: number;
  phase: number;
  colorIdx: number;
}

/**
 * Orbit: satellites circling the center on elliptical paths, each leaving a
 * short trail. Satellite parameters are seeded once (so runs are reproducible
 * and different seeds give different constellations); the per-frame positions
 * are a pure function of time, so scrubbing and looping stay stable.
 */
export class OrbitEffect implements AsciiEffect {
  type = "orbit";
  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private count = 5;
  private speed = 1;
  private colors: number[] = [];
  private colorMode: ColorMode = "cycle";
  private glowRadius = 12;
  private seed = 1;
  private rng: () => number = mulberry32(1);
  private sats: Satellite[] = [];

  init(grid: GridInfo, params: Record<string, unknown>): void {
    const newCount = (params.count as number) ?? 5;
    const newSeed = readSeed(params);
    const needsRegen =
      this.grid.cols === 0 ||
      newCount !== this.count ||
      newSeed !== this.seed ||
      grid.cols !== this.grid.cols ||
      grid.rows !== this.grid.rows;

    this.count = newCount;
    this.seed = newSeed;
    this.speed = (params.speed as number) ?? 1;
    this.colors = readColorsPacked(params, "#8fd0ff");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 12;
    this.grid = grid;

    if (needsRegen) this.regen();
  }

  private regen(): void {
    this.rng = mulberry32(this.seed);
    const { cols, rows } = this.grid;
    this.sats = Array.from({ length: this.count }, (_, i) => ({
      rx: cols * (0.16 + this.rng() * 0.3),
      ry: rows * (0.14 + this.rng() * 0.3),
      speed: (0.35 + this.rng() * 0.9) * (this.rng() > 0.5 ? 1 : -1),
      phase: this.rng() * Math.PI * 2,
      colorIdx: i,
    }));
  }

  reset(): void {
    this.regen();
  }

  update(_dt: number, time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols, rows } = this.grid;
    const cx = cols / 2;
    const cy = rows / 2;
    for (const s of this.sats) {
      const color = pickColorPacked(this.colors, this.colorMode, s.colorIdx);
      for (let k = 0; k < TRAIL.length; k++) {
        const a = s.phase + (time * this.speed - k * 0.09) * s.speed;
        const c = Math.round(cx + s.rx * Math.cos(a));
        const r = Math.round(cy + s.ry * Math.sin(a));
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
        out.push(r, c, TRAIL[k], 1 - k / TRAIL.length, color, this.glowRadius * (1 - k / TRAIL.length));
      }
    }
  }

  getControls(): ControlDescriptor[] {
    return [
      { key: "count", label: "Satellites", type: "slider", min: 1, max: 16, step: 1, defaultValue: 5 },
      { key: "speed", label: "Speed", type: "slider", min: 0.1, max: 3, step: 0.1, defaultValue: 1 },
      ...colorControls("#8fd0ff"),
      { key: "glowRadius", label: "Glow radius", type: "slider", min: 0, max: 40, step: 1, defaultValue: 12 },
    ];
  }
}
