import type { AsciiEffect, GridInfo, MaskGrid, ImageField, ControlDescriptor } from "./types";
import { type ColorMode, pickColorPacked, readColorsPacked, readColorMode, colorControls } from "./color-util";
import { type CellBuffer } from "../cell-buffer";
import { mulberry32, readSeed } from "../prng";

// Character code points
const CODE_PIPE = "|".codePointAt(0)!;
const CODE_COLON = ":".codePointAt(0)!;
const CODE_DOT = ".".codePointAt(0)!;

// Sideways drift a drop picks up per unit gradient when following a contour,
// scaled by the drop's fall speed so streaks stay coherent.
const RAIN_FLOW = 0.6;

interface Drop {
  col: number;
  y: number;
  speed: number;
  length: number;
  color: number;
}

export class RainEffect implements AsciiEffect {
  type = "rain";
  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private drops: Drop[] = [];
  private density = 0.3;
  private speedMin = 15;
  private speedMax = 35;
  private wind = 0;
  private spawnAccum = 0;
  private spawnCounter = 0;
  private colors: number[] = [];
  private colorMode: ColorMode = "random";
  private glowRadius = 10;
  private imageInfluence = 0;
  private field: ImageField | null = null;
  private seed = 1;
  private rng: () => number = mulberry32(1);

  /**
   * Duck-typed injection (mirrors typewriter/decode's setBaseText). Hosts call
   * this when the ASCII regenerates; a null field falls back to plain rainfall,
   * so every existing caller (exports, tests) is unchanged.
   */
  setImageField(field: ImageField | null): void {
    this.field = field;
  }

  init(grid: GridInfo, params: Record<string, unknown>): void {
    const newSeed = readSeed(params);
    const needsRegen = this.grid.cols === 0
      || newSeed !== this.seed
      || grid.cols !== this.grid.cols
      || grid.rows !== this.grid.rows;

    this.density = (params.density as number) ?? 0.3;
    this.speedMin = (params.speedMin as number) ?? 15;
    this.speedMax = (params.speedMax as number) ?? 35;
    this.wind = (params.wind as number) ?? 0;
    // Default matches the "Follow image" control default so a freshly-added
    // rain follows the image out of the box; still inert until a field is fed.
    this.imageInfluence = (params.imageInfluence as number) ?? 0.7;
    this.colors = readColorsPacked(params, "#88bbee");
    this.colorMode = readColorMode(params);
    this.glowRadius = (params.glowRadius as number) ?? 10;
    this.seed = newSeed;
    this.grid = grid;

    if (needsRegen) this.regen();
  }

  private regen(): void {
    this.rng = mulberry32(this.seed);
    this.drops = [];
    this.spawnAccum = 0;
    this.spawnCounter = 0;
  }

  reset(): void {
    this.regen();
  }

  update(dt: number, _time: number, _mask: MaskGrid, out: CellBuffer): void {
    const { cols, rows } = this.grid;

    // Spawn new drops with fractional accumulation
    this.spawnAccum += cols * this.density * dt;
    const spawnCount = Math.floor(this.spawnAccum);
    this.spawnAccum -= spawnCount;
    for (let i = 0; i < spawnCount; i++) {
      const idx = this.colorMode === "random"
        ? Math.floor(this.rng() * this.colors.length)
        : this.spawnCounter;
      this.drops.push({
        col: Math.floor(this.rng() * cols),
        y: -1,
        speed: this.speedMin + this.rng() * (this.speedMax - this.speedMin),
        length: 2 + Math.floor(this.rng() * 3),
        color: pickColorPacked(this.colors, this.colorMode === "gradient" ? "random" : this.colorMode, idx),
      });
      this.spawnCounter++;
    }

    // Update drops
    const field = this.field;
    const influence = this.imageInfluence;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];

      // Horizontal drift: base wind, plus — when an image field is present —
      // a pull along the local contour (perpendicular to the luminance
      // gradient), so streaks slide sideways to trace the picture's edges
      // while still falling. Flat regions have ~zero gradient ⇒ plain rain.
      let drift = this.wind;
      if (field && influence > 0) {
        const r = Math.floor(d.y);
        const c = Math.round(d.col);
        if (r >= 0 && r < rows && c >= 0 && c < cols) {
          const gx = field.gradXAt(r, c);
          const gy = field.gradYAt(r, c);
          const mag = Math.sqrt(gx * gx + gy * gy);
          if (mag > 1e-3) {
            const tx = -gy / mag; // contour tangent, horizontal component
            drift += tx * influence * Math.min(1, mag * 4) * RAIN_FLOW * d.speed;
          }
        }
      }

      d.y += d.speed * dt;
      d.col += drift * dt;

      if (d.y - d.length > rows || d.col < -2 || d.col > cols + 2) {
        this.drops[i] = this.drops[this.drops.length - 1];
        this.drops.pop();
        continue;
      }

      const headRow = Math.floor(d.y);
      const col = Math.round(d.col);
      for (let j = 0; j < d.length; j++) {
        const r = headRow - j;
        if (r < 0 || r >= rows || col < 0 || col >= cols) continue;
        const ch = j === 0 ? CODE_PIPE : j === 1 ? CODE_COLON : CODE_DOT;
        out.push(r, col, ch, 1 - j / d.length, d.color, this.glowRadius);
      }
    }
  }

  getControls(): ControlDescriptor[] {
    return [
      { key: "density", label: "Density", type: "slider", min: 0.05, max: 1, step: 0.05, defaultValue: 0.3 },
      { key: "speedMin", label: "Min speed", type: "slider", min: 5, max: 30, step: 1, defaultValue: 15 },
      { key: "speedMax", label: "Max speed", type: "slider", min: 10, max: 60, step: 1, defaultValue: 35 },
      { key: "wind", label: "Wind", type: "slider", min: -10, max: 10, step: 0.5, defaultValue: 0 },
      { key: "imageInfluence", label: "Follow image", type: "slider", min: 0, max: 1, step: 0.05, defaultValue: 0.7 },
      ...colorControls("#88bbee"),
      { key: "glowRadius", label: "Glow radius", type: "slider", min: 0, max: 40, step: 1, defaultValue: 10 },
    ];
  }
}
