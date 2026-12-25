/** Canvas width at which effects' glow radii are drawn at their nominal px size. */
const GLOW_REFERENCE_WIDTH = 1280;

const DEFAULT_PERCENT = 0.85;

/**
 * Bounds on text size. Scenes come from strangers' links, and a near-zero font
 * asks for millions of cells, which hangs the page.
 */
const PERCENT_RANGE = [0.2, 25] as const;
const PX_RANGE = [4, 400] as const;
/** Smallest cell side relative to the font size. */
const MIN_CELL = 0.2;

function clamp(value: number, [min, max]: readonly [number, number]): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Scene font size in px on a canvas this wide. "vw" means percent of the
 * CANVAS width, never the window's, so a scene keeps the same characters
 * whether it is previewed small, embedded, or exported large.
 */
export function parseFontSize(fontSize: string, canvasWidth: number): number {
  const value = parseFloat(fontSize);
  if (!Number.isFinite(value) || isRelative(fontSize)) {
    return (clamp(Number.isFinite(value) ? value : DEFAULT_PERCENT, PERCENT_RANGE) / 100) * canvasWidth;
  }
  return clamp(value, PX_RANGE);
}

/** Glow radii are stored in px; text that scales with the canvas needs glow that does too. */
export function glowScaleFor(fontSize: string, canvasWidth: number): number {
  return isRelative(fontSize) ? canvasWidth / GLOW_REFERENCE_WIDTH : 1;
}

/**
 * Measure letter widths at this size and scale down. Browsers round advances to
 * 1/64 px, which at 3-5 px text is enough to change how many columns fit.
 */
export const ADVANCE_MEASURE_PX = 100;

function isRelative(fontSize: string): boolean {
  return String(fontSize).endsWith("vw");
}

/** Grid cell size, kept positive whatever line height and letter spacing say. */
export function cellSize(fontSize: number, charW: number, charH: number): { charW: number; charH: number } {
  const min = fontSize * MIN_CELL;
  return { charW: charW >= min ? charW : min, charH: charH >= min ? charH : min };
}
