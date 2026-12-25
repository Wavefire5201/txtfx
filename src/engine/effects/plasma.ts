import type { AsciiEffect, GridInfo, MaskGrid, ControlDescriptor } from "./types";
import { type ColorMode, pickColorPacked, readColorsPacked, readColorMode, colorControls } from "./color-util";
import { type CellBuffer } from "../cell-buffer";
import { readSeed } from "../prng";

// Density ramp, light → dense.
const RAMP = " .:-=+*oesX%#@";
const CODES = [...RAMP].map((c) => c.codePointAt(0)!);

/**
 * Plasma: the demoscene interference field, drawn as ramp characters. A pure
 * function of time — no per-frame state — so it is trivially deterministic,
 * scrub-stable, and loop-seamless. The seed only offsets the phase so two
 * plasma layers in one scene don't mirror each other.
 */
export class PlasmaEffect implements AsciiEffect {
  type = "plasma";
  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private scale = 0.25;
  private speed = 1;
  private coverage = 0.35;
  private colors: number[] = [];
  private colorMode: ColorMode = "gradient";
  private glowRadius = 6;
  private seed = 1;
  private phase = 0;
  // Per-frame wave tables. Three of the four waves depend on a single index
  // (column, row, diagonal); the radial one is symmetric about the center, so
  // one quadrant covers the grid. Values are bit-identical to evaluating every
  // wave per cell, at roughly a quarter of the sin() calls.
  private colWave = new Float64Array(0);
  private rowWave = new Float64Array(0);
  private diagWave = new Float64Array(0);
  private radialWave = new Float64Array(0);
  /** Scaled distance from the center for one quadrant (static per grid/scale). */
  private radialDist = new Float64Array(0);
  private quadCols = 0;

  init(grid: GridInfo, params: Record<string, unknown>): void {
    this.scale = (params.scale as number) ?? 0.25;
    this.speed = (params.speed as number) ?? 1;
    this.coverage = (params.coverage as number) ?? 0.35;
    this.colors = readColorsPacked(params, "#7defa0");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 6;
    this.seed = readSeed(params);
    this.phase = ((this.seed % 997) / 997) * Math.PI * 2;
    this.grid = grid;
    this.buildTables();
  }

  private buildTables(): void {
    const { cols, rows } = this.grid;
    const quadCols = (cols >> 1) + 1;
    const quadRows = (rows >> 1) + 1;
    if (this.colWave.length !== cols) this.colWave = new Float64Array(cols);
    if (this.rowWave.length !== rows) this.rowWave = new Float64Array(rows);
    if (this.diagWave.length !== cols + rows) this.diagWave = new Float64Array(cols + rows);
    if (this.radialDist.length !== quadCols * quadRows) {
      this.radialDist = new Float64Array(quadCols * quadRows);
      this.radialWave = new Float64Array(quadCols * quadRows);
    }
    this.quadCols = quadCols;
    // Index i covers |c - cols/2|: whole steps for even sizes, half steps for odd.
    const oddC = (cols & 1) / 2;
    const oddR = (rows & 1) / 2;
    for (let j = 0; j < quadRows; j++) {
      for (let i = 0; i < quadCols; i++) {
        this.radialDist[j * quadCols + i] = Math.hypot(i + oddC, (j + oddR) * 0.9) * this.scale;
      }
    }
  }

  // Pure function of time: nothing to rebuild.
  reset(): void {}

  update(_dt: number, time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols, rows } = this.grid;
    const t = time * this.speed + this.phase;
    const s = this.scale;
    const { colWave, rowWave, diagWave, radialWave, radialDist, quadCols } = this;
    for (let c = 0; c < cols; c++) colWave[c] = Math.sin(c * s + t);
    for (let r = 0; r < rows; r++) rowWave[r] = Math.sin(r * s * 1.7 - t * 0.8);
    for (let d = 0; d < cols + rows; d++) diagWave[d] = Math.sin(d * s * 0.6 + t * 0.5);
    for (let i = 0; i < radialDist.length; i++) radialWave[i] = Math.sin(radialDist[i] - t);

    for (let r = 0; r < rows; r++) {
      const quadRow = (Math.abs(2 * r - rows) >> 1) * quadCols;
      for (let c = 0; c < cols; c++) {
        const raw =
          colWave[c] +
          rowWave[r] +
          diagWave[c + r] +
          radialWave[quadRow + (Math.abs(2 * c - cols) >> 1)];
        const v = 0.5 + raw / 8; // 0..1
        if (v < this.coverage) continue;
        const norm = (v - this.coverage) / (1 - this.coverage);
        const code = CODES[Math.min(CODES.length - 1, Math.floor(norm * CODES.length))];
        const color = pickColorPacked(this.colors, this.colorMode, 0, v);
        out.push(r, c, code, 0.35 + norm * 0.65, color, this.glowRadius);
      }
    }
  }

  getControls(): ControlDescriptor[] {
    return [
      { key: "scale", label: "Scale", type: "slider", min: 0.05, max: 0.6, step: 0.01, defaultValue: 0.25 },
      { key: "speed", label: "Speed", type: "slider", min: 0, max: 3, step: 0.1, defaultValue: 1 },
      { key: "coverage", label: "Coverage", type: "slider", min: 0, max: 0.9, step: 0.05, defaultValue: 0.35 },
      ...colorControls("#7defa0"),
      { key: "glowRadius", label: "Glow radius", type: "slider", min: 0, max: 40, step: 1, defaultValue: 6 },
    ];
  }
}
