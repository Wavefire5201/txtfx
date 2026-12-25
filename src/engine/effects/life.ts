import type { AsciiEffect, GridInfo, MaskGrid, ControlDescriptor } from "./types";
import { type ColorMode, pickColorPacked, readColorsPacked, readColorMode, colorControls } from "./color-util";
import { type CellBuffer } from "../cell-buffer";
import { mulberry32, deriveSeed, readSeed } from "../prng";

const CODE_BORN = "+".codePointAt(0)!;
const CODE_YOUNG = "o".codePointAt(0)!;
const CODE_OLD = "@".codePointAt(0)!;

/**
 * Life: Conway's Game of Life running in the ASCII grid, reseeding to a fresh
 * soup every `period` seconds so it never dies out. The board state is a pure
 * function of absolute time: the epoch (which soup) and the step count both
 * derive from `time`, and a soup is seeded from (sceneSeed, epoch). Backward
 * time (loop wrap / scrub) rebuilds the epoch and steps forward, so frames are
 * reproducible. Cells age, so stable colonies read solid while fresh births
 * spark.
 */
export class LifeEffect implements AsciiEffect {
  type = "life";
  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private density = 0.34;
  private rate = 6;
  private period = 12;
  private colors: number[] = [];
  private colorMode: ColorMode = "gradient";
  private glowRadius = 6;
  private seed = 1;
  private cells = new Uint8Array(0);
  private age = new Uint16Array(0);
  private scratch = new Uint8Array(0);
  private epoch = -1;
  private stepInEpoch = 0;

  init(grid: GridInfo, params: Record<string, unknown>): void {
    const newSeed = readSeed(params);
    const newDensity = (params.density as number) ?? 0.34;
    const needsRegen =
      this.grid.cols === 0 ||
      newSeed !== this.seed ||
      newDensity !== this.density ||
      grid.cols !== this.grid.cols ||
      grid.rows !== this.grid.rows;

    this.density = newDensity;
    this.rate = (params.rate as number) ?? 6;
    this.period = (params.period as number) ?? 12;
    this.colors = readColorsPacked(params, "#7defa0");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 6;
    this.seed = newSeed;
    this.grid = grid;

    if (needsRegen) this.regen();
  }

  private regen(): void {
    const n = this.grid.cols * this.grid.rows;
    this.cells = new Uint8Array(n);
    this.age = new Uint16Array(n);
    this.scratch = new Uint8Array(n);
    this.epoch = -1;
    this.stepInEpoch = 0;
  }

  reset(): void {
    this.regen();
  }

  private buildEpoch(epoch: number): void {
    const { cols, rows } = this.grid;
    const rng = mulberry32(deriveSeed(this.seed, epoch));
    for (let i = 0; i < cols * rows; i++) {
      const on = rng() < this.density ? 1 : 0;
      this.cells[i] = on;
      this.age[i] = on;
    }
    this.epoch = epoch;
    this.stepInEpoch = 0;
  }

  private step(): void {
    const { cols, rows } = this.grid;
    const cur = this.cells;
    const next = this.scratch;
    for (let r = 0; r < rows; r++) {
      const rUp = (r === 0 ? rows - 1 : r - 1) * cols;
      const rMid = r * cols;
      const rDn = (r === rows - 1 ? 0 : r + 1) * cols;
      for (let c = 0; c < cols; c++) {
        const cL = c === 0 ? cols - 1 : c - 1;
        const cR = c === cols - 1 ? 0 : c + 1;
        const n =
          cur[rUp + cL] + cur[rUp + c] + cur[rUp + cR] +
          cur[rMid + cL] + cur[rMid + cR] +
          cur[rDn + cL] + cur[rDn + c] + cur[rDn + cR];
        const i = rMid + c;
        const alive = cur[i] ? n === 2 || n === 3 : n === 3;
        next[i] = alive ? 1 : 0;
        this.age[i] = alive ? Math.min(65535, this.age[i] + 1) : 0;
      }
    }
    this.cells = next;
    this.scratch = cur;
  }

  update(_dt: number, time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols, rows } = this.grid;
    const wantEpoch = Math.floor(time / this.period);
    const localT = time - wantEpoch * this.period;
    const wantStep = Math.floor(localT * this.rate);

    if (wantEpoch !== this.epoch || wantStep < this.stepInEpoch) {
      this.buildEpoch(wantEpoch);
    }
    while (this.stepInEpoch < wantStep) {
      this.step();
      this.stepInEpoch++;
    }

    for (let i = 0; i < cols * rows; i++) {
      if (!this.cells[i]) continue;
      const a = this.age[i];
      const code = a <= 1 ? CODE_BORN : a <= 3 ? CODE_YOUNG : CODE_OLD;
      const bright = a <= 1 ? 1 : Math.min(0.85, 0.45 + a * 0.06);
      const color = pickColorPacked(this.colors, this.colorMode, i, Math.min(1, a / 10));
      out.push((i / cols) | 0, i % cols, code, bright, color, this.glowRadius);
    }
  }

  getControls(): ControlDescriptor[] {
    return [
      { key: "density", label: "Seed density", type: "slider", min: 0.1, max: 0.6, step: 0.02, defaultValue: 0.34 },
      { key: "rate", label: "Steps/sec", type: "slider", min: 1, max: 20, step: 1, defaultValue: 6 },
      { key: "period", label: "Reseed (s)", type: "slider", min: 4, max: 30, step: 1, defaultValue: 12 },
      ...colorControls("#7defa0"),
      { key: "glowRadius", label: "Glow radius", type: "slider", min: 0, max: 40, step: 1, defaultValue: 6 },
    ];
  }
}
