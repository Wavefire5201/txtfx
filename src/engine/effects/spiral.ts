import type { AsciiEffect, GridInfo, MaskGrid, ControlDescriptor } from "./types";
import { type ColorMode, pickColorPacked, readColorsPacked, readColorMode, colorControls } from "./color-util";
import { type CellBuffer } from "../cell-buffer";
import { readSeed } from "../prng";

const CODE_STAR = "*".codePointAt(0)!;
const CODE_PLUS = "+".codePointAt(0)!;
const CODE_DOT = ".".codePointAt(0)!;

/**
 * Spiral: rotating arms sweeping out from the center like slow radar. Pure
 * function of time; the seed offsets the rotation phase so duplicate layers
 * spin out of sync. Cells are aspect-corrected so the arms stay circular.
 */
export class SpiralEffect implements AsciiEffect {
  type = "spiral";
  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private arms = 2;
  private speed = 1;
  private tightness = 0.55;
  private colors: number[] = [];
  private colorMode: ColorMode = "gradient";
  private glowRadius = 10;
  private seed = 1;
  private phase = 0;
  // Cells inside the spiral's annulus with their static polar terms, rebuilt
  // only when the grid, arm count, or tightness changes. Leaves one sin() per
  // candidate cell per frame (was hypot + atan2 + sin over the whole grid).
  private cellRow = new Int16Array(0);
  private cellCol = new Int16Array(0);
  private cellAngle = new Float64Array(0);
  private cellT = new Float64Array(0);
  private cellCount = 0;

  init(grid: GridInfo, params: Record<string, unknown>): void {
    const prev = { cols: this.grid.cols, rows: this.grid.rows, arms: this.arms, tightness: this.tightness };
    this.arms = (params.arms as number) ?? 2;
    this.speed = (params.speed as number) ?? 1;
    this.tightness = (params.tightness as number) ?? 0.55;
    this.colors = readColorsPacked(params, "#c9a7ff");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 10;
    this.seed = readSeed(params);
    this.phase = ((this.seed % 983) / 983) * Math.PI * 2;
    this.grid = grid;
    if (
      prev.cols !== grid.cols || prev.rows !== grid.rows ||
      prev.arms !== this.arms || prev.tightness !== this.tightness
    ) {
      this.buildCells();
    }
  }

  private buildCells(): void {
    const { cols, rows } = this.grid;
    const n = cols * rows;
    if (this.cellRow.length < n) {
      this.cellRow = new Int16Array(n);
      this.cellCol = new Int16Array(n);
      this.cellAngle = new Float64Array(n);
      this.cellT = new Float64Array(n);
    }
    const cx = cols / 2;
    const cy = rows / 2;
    const maxR = Math.min(cols, rows) * 0.55;
    let count = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = c - cx;
        const dy = (r - cy) * 2; // aspect: cells are ~1:2
        const d = Math.hypot(dx, dy);
        if (d < 1.2 || d > maxR) continue;
        this.cellRow[count] = r;
        this.cellCol[count] = c;
        this.cellAngle[count] = Math.atan2(dy, dx) * this.arms - d * this.tightness;
        this.cellT[count] = d / maxR;
        count++;
      }
    }
    this.cellCount = count;
  }

  reset(): void {}

  update(_dt: number, time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols } = this.grid;
    const { cellRow, cellCol, cellAngle, cellT, cellCount } = this;
    const t = time * this.speed * 2 + this.phase;
    for (let i = 0; i < cellCount; i++) {
      const arm = Math.sin(cellAngle[i] + t);
      if (arm < 0.7) continue;
      const r = cellRow[i];
      const c = cellCol[i];
      const bright = (arm - 0.7) / 0.3;
      const code = bright > 0.66 ? CODE_STAR : bright > 0.33 ? CODE_PLUS : CODE_DOT;
      const color = pickColorPacked(this.colors, this.colorMode, r * cols + c, cellT[i]);
      out.push(r, c, code, 0.4 + bright * 0.6, color, this.glowRadius);
    }
  }

  getControls(): ControlDescriptor[] {
    return [
      { key: "arms", label: "Arms", type: "slider", min: 1, max: 6, step: 1, defaultValue: 2 },
      { key: "speed", label: "Speed", type: "slider", min: -3, max: 3, step: 0.1, defaultValue: 1 },
      { key: "tightness", label: "Tightness", type: "slider", min: 0.1, max: 1.2, step: 0.05, defaultValue: 0.55 },
      ...colorControls("#c9a7ff"),
      { key: "glowRadius", label: "Glow radius", type: "slider", min: 0, max: 40, step: 1, defaultValue: 10 },
    ];
  }
}
