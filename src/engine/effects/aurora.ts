import type { AsciiEffect, GridInfo, MaskGrid, ControlDescriptor } from "./types";
import { type ColorMode, pickColorPacked, readColorsPacked, readColorMode, colorControls } from "./color-util";
import { type CellBuffer } from "../cell-buffer";
import { readSeed } from "../prng";

// Vertical curtain glyphs, faint → bright.
const CHARS = [".", ":", "!", "|", "│"];
const CODES = CHARS.map((c) => c.codePointAt(0)!);

/**
 * Aurora: folding curtains of light that drift across the top of the frame.
 * Pure function of time; the seed offsets the fold phase so duplicate layers
 * differ. Colors read as a gradient down each curtain when a palette is set.
 */
export class AuroraEffect implements AsciiEffect {
  type = "aurora";
  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private speed = 1;
  private height = 0.6;
  private colors: number[] = [];
  private colorMode: ColorMode = "gradient";
  private glowRadius = 12;
  private seed = 1;
  private phase = 0;

  init(grid: GridInfo, params: Record<string, unknown>): void {
    this.speed = (params.speed as number) ?? 1;
    this.height = (params.height as number) ?? 0.6;
    this.colors = readColorsPacked(params, "#66ffcc");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 12;
    this.seed = readSeed(params);
    this.phase = ((this.seed % 991) / 991) * Math.PI * 2;
    this.grid = grid;
  }

  reset(): void {}

  update(_dt: number, time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols, rows } = this.grid;
    const t = time * this.speed + this.phase;
    const maxH = rows * this.height;
    for (let c = 0; c < cols; c++) {
      const fold =
        0.5 + 0.5 * Math.sin(c * 0.26 + t * 0.8 + 1.7 * Math.sin(c * 0.07 + t * 0.3));
      const h = Math.floor(fold * maxH);
      for (let r = 0; r < h; r++) {
        const fade = 1 - r / (maxH + 1);
        const level = fold * fade;
        if (level < 0.22) continue;
        const code = CODES[Math.min(CODES.length - 1, Math.floor(level * CODES.length))];
        const color = pickColorPacked(this.colors, this.colorMode, c, r / (maxH + 1));
        out.push(r, c, code, level, color, this.glowRadius);
      }
    }
  }

  getControls(): ControlDescriptor[] {
    return [
      { key: "speed", label: "Speed", type: "slider", min: 0, max: 3, step: 0.1, defaultValue: 1 },
      { key: "height", label: "Height", type: "slider", min: 0.2, max: 1, step: 0.05, defaultValue: 0.6 },
      ...colorControls("#66ffcc"),
      { key: "glowRadius", label: "Glow radius", type: "slider", min: 0, max: 40, step: 1, defaultValue: 12 },
    ];
  }
}
