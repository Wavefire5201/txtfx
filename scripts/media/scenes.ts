import { createDefaultScene, type EffectConfig, type SceneData } from "../../src/engine/scene";
import type { EffectType, MaskRegion } from "../../src/engine/effects/types";
import * as art from "./art";

export interface Demo {
  name: string;
  draw: (typeof art)[keyof typeof art];
  scene: SceneData;
  /** What effects set to "background" stay behind, as fractions of the frame:
   *  a circle [x, y, radius / height]. */
  subject?: { circle: [number, number, number] };
}

const DURATION = 5;

function effect(type: EffectType, params: Record<string, unknown>, maskRegion: MaskRegion = "both"): EffectConfig {
  return {
    id: `${type}-1`, type, enabled: true, maskRegion, params, applyToAscii: false,
    timeline: { start: 0, end: null, mode: "continuous" },
  };
}

function scene(seed: number, effects: EffectConfig[], ascii: Partial<SceneData["ascii"]> = {}): SceneData {
  const base = createDefaultScene();
  return {
    ...base,
    seed,
    effects,
    image: { ...base.image, opacity: 0.4 },
    // Night scenes: bright areas get the dense glyphs (invert), and the text is
    // large enough to read as characters at README width
    ascii: {
      ...base.ascii,
      ramp: " .:-=+*#%@", fontSize: "1.3vw", lineHeight: 1.12, letterSpacing: "0",
      color: "#ffffff", opacity: 0.8, invert: true, dither: 0.08, boil: 0, contrast: 0.2, ...ascii,
    },
    playback: { duration: DURATION, fps: 20, loop: true },
  };
}

/** The hero isn't here: it is the editor's own example (src/lib/example-scene.ts). */
export const DEMOS: Demo[] = [
  {
    name: "storm",
    draw: art.city,
    scene: scene(12, [
      effect("rain", { density: 0.35, speedMin: 22, speedMax: 46, wind: 2, colors: ["#9fd0ff"], glowRadius: 7 }),
      effect("lightning", { interval: 1.6, colors: ["#e6f0ff"], glowRadius: 26 }),
    ]),
  },
  {
    name: "matrix",
    draw: art.eye,
    subject: { circle: [0.5, 0.5, 0.34] },
    scene: scene(3, [effect("matrix", { density: 0.5, colors: ["#5dff9b"], glowRadius: 10 }, "background")]),
  },
  {
    name: "volcano",
    draw: art.volcano,
    scene: scene(9, [
      effect("custom-emitter", {
        chars: "*+.o", spawnRate: 60, direction: -90, spread: 34, speed: 26, gravity: 14, lifetime: 2.6,
        spawnX: 0.5, spawnY: 0.42, colors: ["#ffd27a", "#ff7a3c"], glowRadius: 16,
      }),
      effect("fire", { intensity: 0.5, height: 0.25, glowRadius: 14 }),
    ]),
  },
];
