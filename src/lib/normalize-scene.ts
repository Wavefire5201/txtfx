import { EFFECT_LABELS } from "@/engine/effects";
import type { EffectType } from "@/engine/effects/types";
import { FALLBACK_FONT_SIZE } from "@/engine/font-size";
import { createDefaultScene, type EffectConfig, type SceneData } from "@/engine/scene";

/** Input of unknown quality: scene files, share links, old autosaves. */
type RawEffect = Partial<Omit<EffectConfig, "timeline">> & {
  // Legacy scenes stored timeline.loop instead of timeline.mode
  timeline?: { start?: number; end?: number | null; mode?: "continuous" | "one-shot"; loop?: boolean };
};
export type RawScene = Partial<Omit<SceneData, "effects">> & { effects?: RawEffect[] };

export function isKnownEffect(type: unknown): type is EffectType {
  return typeof type === "string" && Object.hasOwn(EFFECT_LABELS, type);
}

/** First `<type>-<n>` id not already taken. */
export function uniqueEffectId(type: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  let n = 1;
  while (used.has(`${type}-${n}`)) n++;
  return `${type}-${n}`;
}

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const OPTIONAL_ASCII = {
  gamma: "number", brightness: "number", contrast: "number", edgeThreshold: "number", dither: "number",
  supersample: "number", boil: "number", emptyThreshold: "number", rippleAmount: "number",
  invert: "boolean", autoContrast: "boolean", edges: "boolean",
} as const satisfies { [K in keyof SceneData["ascii"]]?: "number" | "boolean" };

/** Keeps known settings of the right type; required ones fall back to their default. */
function normalizeAscii(raw: unknown, defaults: SceneData["ascii"]): SceneData["ascii"] {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const usable = (value: unknown, type: string) =>
    typeof value === type && (type !== "number" || Number.isFinite(value));
  const { ramp, fontSize, fontFamily, lineHeight, letterSpacing, blendMode, opacity, color } = defaults;
  const ascii: Record<string, unknown> = { ramp, fontSize, fontFamily, lineHeight, letterSpacing, blendMode, opacity, color };
  for (const key of Object.keys(ascii)) {
    if (usable(input[key], typeof ascii[key])) ascii[key] = input[key];
  }
  for (const [key, type] of Object.entries(OPTIONAL_ASCII)) {
    if (usable(input[key], type)) ascii[key] = input[key];
  }
  return ascii as unknown as SceneData["ascii"];
}

/**
 * Makes any scene-shaped object safe to load: fills in missing sections,
 * migrates legacy fields, drops effects this version doesn't know (they would
 * throw on every load), and guarantees unique effect ids.
 *
 * Optional conversion settings stay absent when absent, and a missing font size
 * gets the old default: old scenes must not pick up what new ones start with.
 */
export function normalizeScene(raw: RawScene): SceneData {
  const defaults = createDefaultScene();
  const duration = finite(raw.playback?.duration, defaults.playback.duration);

  const effects: EffectConfig[] = [];
  const ids = new Set<string>();
  for (const fx of Array.isArray(raw.effects) ? raw.effects : []) {
    if (!fx || !isKnownEffect(fx.type)) continue;
    const id = fx.id && !ids.has(fx.id) ? fx.id : uniqueEffectId(fx.type, ids);
    ids.add(id);
    const timeline = fx.timeline ?? {};
    effects.push({
      id,
      type: fx.type,
      enabled: fx.enabled ?? true,
      maskRegion: fx.maskRegion ?? "both",
      params: fx.params ?? {},
      timeline: {
        start: finite(timeline.start, 0),
        end: typeof timeline.end === "number" ? finite(timeline.end, duration) : null,
        mode: timeline.mode ?? (timeline.loop === false ? "one-shot" : "continuous"),
      },
      applyToAscii: fx.applyToAscii ?? false,
    });
  }

  return {
    ...raw,
    version: raw.version ?? defaults.version,
    image: { ...defaults.image, ...raw.image },
    ascii: normalizeAscii(raw.ascii, { ...defaults.ascii, fontSize: FALLBACK_FONT_SIZE }),
    mask: { ...defaults.mask, ...raw.mask },
    effects,
    playback: {
      duration: duration > 0 ? duration : defaults.playback.duration,
      fps: Math.max(1, finite(raw.playback?.fps, defaults.playback.fps)),
      loop: raw.playback?.loop ?? defaults.playback.loop,
    },
  };
}
