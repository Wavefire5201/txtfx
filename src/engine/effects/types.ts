import type { CellBuffer } from "../cell-buffer";

export interface GridInfo {
  cols: number;
  rows: number;
  charW: number;
  charH: number;
  fontSize: number;
  /** Horizontal padding to center the grid within the container */
  padX?: number;
  /** Vertical padding to center the grid within the container */
  padY?: number;
  /** Multiplier for glow radii, so glow keeps its size relative to the text. Default 1. */
  glowScale?: number;
}

export interface MaskGrid {
  /** Returns 0-1 at grid position. 0 = foreground, 1 = background. */
  get(row: number, col: number): number;
}

/**
 * Per-cell view of the source image, registered to the ASCII grid, so effects
 * can read the picture they're drawn over (spawn by brightness, flow along
 * edges) instead of ignoring it. A pure function of (image, grid, ascii
 * config): same inputs => same field, so effects that consume it stay
 * deterministic. Injected via a `setImageField` method (duck-typed, like
 * `setBaseText`) — effects that don't implement it behave exactly as before.
 */
export interface ImageField {
  cols: number;
  rows: number;
  /** Tone-mapped luminance 0..1 at the cell (matches the glyph shown there). */
  lumAt(row: number, col: number): number;
  /** Sobel gradient X (points toward brighter cells), in normalized units. */
  gradXAt(row: number, col: number): number;
  /** Sobel gradient Y (points toward brighter cells; +Y is screen-down). */
  gradYAt(row: number, col: number): number;
}

/**
 * Readable cell shape used at boundaries and in tests. Hot paths use
 * CellBuffer (struct-of-arrays with packed colors/code points) instead.
 */
export interface EffectCell {
  row: number;
  col: number;
  char: string;
  brightness?: number;
  color?: string;
  glowRadius?: number;
}

export interface ControlDescriptor {
  key: string;
  label: string;
  type: "slider" | "select" | "toggle" | "text" | "color" | "colors";
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: string }[];
  defaultValue: number | string | boolean | string[];
}

export interface AsciiEffect {
  type: string;
  init(grid: GridInfo, params: Record<string, unknown>): void;
  /** Writes this frame's cells into `out` (cleared by the caller). */
  update(dt: number, time: number, mask: MaskGrid, out: CellBuffer): void;
  /**
   * Returns to the exact t=0 state: re-seeds the PRNG and rebuilds initial
   * populations. Same seed + same update sequence after reset() => identical
   * frames (deterministic scrubbing, loops, and exports).
   */
  reset(): void;
  getControls(): ControlDescriptor[];
}

export type MaskRegion = "foreground" | "background" | "both";

export type EffectType =
  | "twinkle"
  | "meteor"
  | "rain"
  | "snow"
  | "fire"
  | "matrix"
  | "scanline"
  | "glitch"
  | "typewriter"
  | "decode"
  | "firework"
  | "custom-emitter"
  | "plasma"
  | "aurora"
  | "life"
  | "spiral"
  | "orbit"
  | "lightning";
