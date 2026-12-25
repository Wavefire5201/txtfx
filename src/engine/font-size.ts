/** Canvas width at which effects' glow radii are drawn at their nominal px size. */
const GLOW_REFERENCE_WIDTH = 1280;

/**
 * Scene font size in px on a canvas this wide. "vw" means percent of the
 * CANVAS width, never the window's, so a scene keeps the same characters
 * whether it is previewed small, embedded, or exported large.
 */
export function parseFontSize(fontSize: string, canvasWidth: number): number {
  if (fontSize.endsWith("vw")) return (parseFloat(fontSize) / 100) * canvasWidth;
  return parseFloat(fontSize) || 12;
}

/** Glow radii are stored in px; text that scales with the canvas needs glow that does too. */
export function glowScaleFor(fontSize: string, canvasWidth: number): number {
  return fontSize.endsWith("vw") ? canvasWidth / GLOW_REFERENCE_WIDTH : 1;
}

/**
 * Measure letter widths at this size and scale down. Browsers round advances to
 * 1/64 px, which at 3-5 px text is enough to change how many columns fit.
 */
export const ADVANCE_MEASURE_PX = 100;
