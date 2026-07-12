import type { AsciiEffect, GridInfo, MaskGrid, ControlDescriptor } from "./types";
import { type ColorMode, pickColorPacked, readColorsPacked, readColorMode, colorControls } from "./color-util";
import { type CellBuffer } from "../cell-buffer";
import { mulberry32, deriveSeed, readSeed } from "../prng";

const CODE_BOLT = "#".codePointAt(0)!;
const CODE_FORK = "+".codePointAt(0)!;
const CODE_SPARK = ".".codePointAt(0)!;

/**
 * Lightning: a forked bolt strikes down the frame on a fixed interval, then
 * afterglows and fades. Each strike's geometry comes from a PRNG seeded by
 * (sceneSeed, strikeIndex), and the strike index is derived from absolute
 * time — so the effect is a pure, reproducible function of time: scrub-stable,
 * loop-seamless, and identical across runs with the same seed.
 */
export class LightningEffect implements AsciiEffect {
  type = "lightning";
  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private interval = 2.6;
  private life = 0.5;
  private colors: number[] = [];
  private colorMode: ColorMode = "random";
  private glowRadius = 16;
  private seed = 1;

  init(grid: GridInfo, params: Record<string, unknown>): void {
    this.interval = (params.interval as number) ?? 2.6;
    this.life = (params.life as number) ?? 0.5;
    this.colors = readColorsPacked(params, "#cfe4ff");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 16;
    this.seed = readSeed(params);
    this.grid = grid;
  }

  reset(): void {}

  update(_dt: number, time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols, rows } = this.grid;
    const strike = Math.floor(time / this.interval);
    const local = time - strike * this.interval;
    if (local > this.life) return; // dark between strikes

    const fade = 1 - local / this.life;
    const rng = mulberry32(deriveSeed(this.seed, strike));
    const color = pickColorPacked(this.colors, this.colorMode, strike, fade);
    // Flicker: bolt is at full brightness in two early pulses, dimmer after.
    const flicker = local < 0.12 || (local > 0.2 && local < 0.32);
    const boltCode = flicker ? CODE_BOLT : CODE_FORK;

    let c = Math.floor(cols * (0.25 + rng() * 0.5));
    for (let r = 0; r < rows; r++) {
      if (c >= 0 && c < cols) out.push(r, c, boltCode, fade, color, this.glowRadius);
      // Occasional side branch.
      if (rng() < 0.22 && r > 1) {
        const dir = rng() > 0.5 ? 1 : -1;
        const branchLen = 2 + Math.floor(rng() * 3);
        let bc = c;
        for (let k = 1; k <= branchLen; k++) {
          bc += dir;
          const br = r + Math.floor(k / 2);
          if (bc >= 0 && bc < cols && br < rows) {
            out.push(br, bc, CODE_SPARK, fade * 0.7, color, this.glowRadius * 0.5);
          }
        }
      }
      c += Math.floor(rng() * 3) - 1; // wander
      c = Math.max(1, Math.min(cols - 2, c));
    }
  }

  getControls(): ControlDescriptor[] {
    return [
      { key: "interval", label: "Interval (s)", type: "slider", min: 0.5, max: 8, step: 0.1, defaultValue: 2.6 },
      { key: "life", label: "Bolt life (s)", type: "slider", min: 0.1, max: 1.5, step: 0.1, defaultValue: 0.5 },
      ...colorControls("#cfe4ff"),
      { key: "glowRadius", label: "Glow radius", type: "slider", min: 0, max: 40, step: 1, defaultValue: 16 },
    ];
  }
}
