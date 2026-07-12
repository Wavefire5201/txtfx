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

  init(grid: GridInfo, params: Record<string, unknown>): void {
    this.arms = (params.arms as number) ?? 2;
    this.speed = (params.speed as number) ?? 1;
    this.tightness = (params.tightness as number) ?? 0.55;
    this.colors = readColorsPacked(params, "#c9a7ff");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 10;
    this.seed = readSeed(params);
    this.phase = ((this.seed % 983) / 983) * Math.PI * 2;
    this.grid = grid;
  }

  reset(): void {}

  update(_dt: number, time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols, rows } = this.grid;
    const cx = cols / 2;
    const cy = rows / 2;
    const t = time * this.speed * 2 + this.phase;
    const maxR = Math.min(cols, rows) * 0.55;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = c - cx;
        const dy = (r - cy) * 2; // aspect: cells are ~1:2
        const d = Math.hypot(dx, dy);
        if (d < 1.2 || d > maxR) continue;
        const arm = Math.sin(Math.atan2(dy, dx) * this.arms - d * this.tightness + t);
        if (arm < 0.7) continue;
        const bright = (arm - 0.7) / 0.3;
        const code = bright > 0.66 ? CODE_STAR : bright > 0.33 ? CODE_PLUS : CODE_DOT;
        const color = pickColorPacked(this.colors, this.colorMode, r * cols + c, d / maxR);
        out.push(r, c, code, 0.4 + bright * 0.6, color, this.glowRadius);
      }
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
