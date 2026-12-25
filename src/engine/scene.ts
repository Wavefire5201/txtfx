import type { EffectType, MaskRegion } from "./effects/types";
import { DEFAULT_FONT_SIZE } from "./font-size";

export interface SceneData {
  version: number;
  /** Base seed for deterministic effects (per-effect streams derive from it). */
  seed?: number;
  image: {
    data: string;
    width: number;
    height: number;
    /** Backdrop image opacity over its dark tint (0-1). Default 0.86. */
    opacity?: number;
  };
  ascii: {
    ramp: string;
    fontSize: string;
    fontFamily: string;
    lineHeight: number;
    letterSpacing: string;
    blendMode: string;
    opacity: number;
    color: string;
    // Conversion controls (all optional — absent in pre-existing scenes; the
    // converter applies the same defaults, see AsciiConfig in ascii.ts).
    /** Tone-curve exponent. Default 1. */
    gamma?: number;
    /** Luminance offset, -1..1. Default 0. */
    brightness?: number;
    /** Contrast around mid-gray, -1..1. Default 0. */
    contrast?: number;
    /** Flip light/dark. Default false. */
    invert?: boolean;
    /** Stretch levels to the full ramp. Default false. */
    autoContrast?: boolean;
    /** Directional edge glyphs. Default false. */
    edges?: boolean;
    /** Edge detection threshold, 0..1. Default 0.35. */
    edgeThreshold?: number;
    /** Ordered dither strength, 0..1. Default 0. */
    dither?: number;
    /** Supersampling factor, 1..4. Default 3. */
    supersample?: number;
    /** Amount of time-based noise (boil), 0..1. Default 0. */
    boil?: number;
    /** Luminance threshold below which cells map to space, 0..1. Default 0. */
    emptyThreshold?: number;
    // Display/animation controls (do NOT re-run image conversion).
    /**
     * Water-ripple amplitude, 0..1. Animates the image's own glyphs (they
     * re-sample at time-displaced coordinates during playback) so the picture
     * itself moves rather than staying frozen. Default 0 (off).
     */
    rippleAmount?: number;
  };
  mask: {
    data: string;
    feather: number;
  };
  effects: EffectConfig[];
  playback: {
    duration: number;
    fps: number;
    loop: boolean;
  };
}

export interface EffectConfig {
  id: string;
  type: EffectType;
  enabled: boolean;
  maskRegion: MaskRegion;
  params: Record<string, unknown>;
  timeline: {
    start: number;
    end: number | null;
    mode: "continuous" | "one-shot";
  };
  applyToAscii: boolean;
}

export function createDefaultScene(): SceneData {
  return {
    version: 1,
    seed: 1,
    image: { data: "", width: 0, height: 0, opacity: 0.86 },
    ascii: {
      ramp: " .`,:;cbaO0%#@",
      fontSize: DEFAULT_FONT_SIZE,
      fontFamily: "'JetBrains Mono', SFMono-Regular, Consolas, monospace",
      lineHeight: 0.78,
      letterSpacing: "0.06em",
      blendMode: "screen",
      opacity: 0.38,
      color: "rgba(220, 230, 255, 0.38)",
      gamma: 1,
      brightness: 0,
      contrast: 0,
      invert: false,
      autoContrast: false,
      edges: false,
      edgeThreshold: 0.35,
      dither: 0.2, // use blue noise dither by default
      supersample: 3,
      boil: 0.15, // add subtle boiling noise by default
    },
    mask: { data: "", feather: 4 },
    effects: [],
    playback: {
      duration: 10,
      fps: 30,
      loop: true,
    },
  };
}

export function serializeScene(scene: SceneData): string {
  return JSON.stringify(scene);
}

export function deserializeScene(json: string): SceneData {
  const data = JSON.parse(json) as SceneData;
  if (!data.version) throw new Error("Invalid scene format");
  return data;
}
