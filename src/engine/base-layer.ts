/**
 * The animated base layer: the converted picture itself, before effects.
 *
 * Boil re-quantizes the image field with time-based noise and ripple re-samples
 * the glyph grid at displaced coordinates. Both are pure functions of
 * (field, ascii settings, time), so the editor, the embed player, and every
 * exporter share this class and show the same base at the same time.
 */
import { asciiConfigFromScene, imageFieldToCodes, type AsciiConfig } from "./ascii";
import type { ActiveEffect } from "./renderer";
import type { GridInfo, ImageField } from "./effects/types";
import type { SceneData } from "./scene";
import { rippleCodes } from "./warp";

const CODE_SPACE = 0x20;

/** Boil noise advances in discrete steps, so frames within a step are identical. */
const BOIL_STEPS_PER_SECOND = 8;

/** Converts base text into a per-cell code-point grid (spaces -> 0). */
export function textToCodes(baseText: string, cols: number, rows: number): Uint32Array {
  const codes = new Uint32Array(cols * rows);
  const lines = baseText.split("\n");
  for (let r = 0; r < rows; r++) {
    const line = lines[r] || "";
    for (let c = 0; c < cols && c < line.length; c++) {
      const code = line.codePointAt(c)!;
      codes[r * cols + c] = code === CODE_SPACE ? 0 : code;
    }
  }
  return codes;
}

/** Inverse of {@link textToCodes}: one string per row, blanks as spaces. */
export function codesToLines(codes: Uint32Array, cols: number, rows: number): string[] {
  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c++) line += String.fromCodePoint(codes[r * cols + c] || CODE_SPACE);
    lines.push(line);
  }
  return lines;
}

/** True when the base glyphs change over time. */
export function isBaseAnimated(ascii: SceneData["ascii"]): boolean {
  return (ascii.boil ?? 0) > 0 || (ascii.rippleAmount ?? 0) > 0;
}

export class BaseLayer {
  /**
   * Bumped whenever the array returned by {@link codesAt} holds new content.
   * The arrays are reused, so compare this rather than identity.
   */
  version = 0;

  private grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  private field: ImageField | null = null;
  private pristine: Uint32Array = new Uint32Array(0);
  private boiled: Uint32Array = new Uint32Array(0);
  private warped: Uint32Array = new Uint32Array(0);
  private config: AsciiConfig = {};
  private ascii: SceneData["ascii"] | null = null;
  /** Identifies the content last returned, so unchanged frames cost nothing. */
  private lastKey = "";
  private boilStep = -1;

  /** Installs a freshly converted picture. */
  set(baseText: string, field: ImageField | null, grid: GridInfo): void {
    this.grid = grid;
    this.field = field;
    this.pristine = textToCodes(baseText, grid.cols, grid.rows);
    this.boilStep = -1;
    this.lastKey = "";
  }

  /** Base glyph codes at `time`. Valid until the next call. */
  codesAt(ascii: SceneData["ascii"], time: number): Uint32Array {
    if (ascii !== this.ascii) {
      this.ascii = ascii;
      this.config = asciiConfigFromScene(ascii);
      this.boilStep = -1;
      this.lastKey = "";
    }
    const { cols, rows } = this.grid;
    const ripple = ascii.rippleAmount ?? 0;
    const boils = (ascii.boil ?? 0) > 0 && this.field !== null;
    const step = boils ? Math.floor(time * BOIL_STEPS_PER_SECOND) : -1;

    let codes = this.pristine;
    if (boils) {
      if (step !== this.boilStep) {
        this.boiled = imageFieldToCodes(this.field!, this.grid, this.config, time, this.boiled);
        this.boilStep = step;
      }
      codes = this.boiled;
    }

    const key = ripple > 0 ? `r${time}` : `b${step}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.version++;
      if (ripple > 0) this.warped = rippleCodes(codes, cols, rows, time, ripple, this.warped);
    }
    return ripple > 0 ? this.warped : codes;
  }
}

/**
 * Hands the converted picture to the effects that read it (typewriter/decode
 * reveal the base text; rain follows image contours). Duck-typed: effects
 * without the hooks are untouched.
 */
export function feedEffects(effects: ActiveEffect[], baseText: string, field: ImageField | null): void {
  for (const { instance } of effects) {
    const hooks = instance as Partial<{
      setBaseText(text: string): void;
      setImageField(field: ImageField | null): void;
    }>;
    hooks.setBaseText?.(baseText);
    hooks.setImageField?.(field);
  }
}
