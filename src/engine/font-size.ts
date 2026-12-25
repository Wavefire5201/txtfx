import type { GridInfo } from "./effects/types";

/** Canvas width at which effects' glow radii are drawn at their nominal px size. */
const GLOW_REFERENCE_WIDTH = 1280;

/** Text size of new scenes. */
export const DEFAULT_FONT_SIZE = "1.3vw";
/** What scenes saved without a usable font size have always been drawn with. */
export const FALLBACK_FONT_SIZE = "0.85vw";

/**
 * Bounds on text size. Scenes come from strangers' links, and a near-zero font
 * asks for millions of cells, which hangs the page.
 */
const PERCENT_RANGE = [0.2, 25] as const;
const PX_RANGE = [4, 400] as const;
/** Smallest cell side relative to the font size. */
const MIN_CELL = 0.2;
/** Above what the smallest font on the size slider needs for a 4K export. */
const MAX_CELLS = 500_000;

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
    return (clamp(Number.isFinite(value) ? value : parseFloat(FALLBACK_FONT_SIZE), PERCENT_RANGE) / 100) * canvasWidth;
  }
  return clamp(value, PX_RANGE);
}

/** Glow radii are stored in px; text that scales with the canvas needs glow that does too. */
function glowScaleFor(fontSize: string, canvasWidth: number): number {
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

/**
 * Lays out the grid that fits a canvas. The cell count is capped however small
 * the scene's font, line height, and letter spacing are: past the cap, cells
 * grow in proportion, so a preview and its export still agree.
 */
export function fitGrid(width: number, height: number, sceneFontSize: string, charW: number, charH: number): GridInfo {
  const fontSize = parseFontSize(sceneFontSize, width);
  const min = fontSize * MIN_CELL;
  let cellW = charW >= min ? charW : min;
  let cellH = charH >= min ? charH : min;
  const excess = (width * height) / (cellW * cellH) / MAX_CELLS;
  if (excess > 1) {
    cellW *= Math.sqrt(excess);
    cellH *= Math.sqrt(excess);
  }
  const cols = Math.floor(width / cellW);
  const rows = Math.floor(height / cellH);
  return {
    cols, rows, charW: cellW, charH: cellH, fontSize,
    padX: (width - cols * cellW) / 2,
    padY: (height - rows * cellH) / 2,
    glowScale: glowScaleFor(sceneFontSize, width),
  };
}
