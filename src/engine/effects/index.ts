import type { AsciiEffect, EffectType } from "./types";
import { TwinkleEffect } from "./twinkle";
import { MeteorEffect } from "./meteor";
import { RainEffect } from "./rain";
import { SnowEffect } from "./snow";
import { FireEffect } from "./fire";
import { MatrixEffect } from "./matrix";
import { ScanlineEffect } from "./scanline";
import { GlitchEffect } from "./glitch";
import { TypewriterEffect } from "./typewriter";
import { DecodeEffect } from "./decode";
import { FireworkEffect } from "./firework";
import { CustomEmitterEffect } from "./custom-emitter";
import { PlasmaEffect } from "./plasma";
import { AuroraEffect } from "./aurora";
import { LifeEffect } from "./life";
import { SpiralEffect } from "./spiral";
import { OrbitEffect } from "./orbit";
import { LightningEffect } from "./lightning";

const EFFECT_CONSTRUCTORS: Record<EffectType, new () => AsciiEffect> = {
  twinkle: TwinkleEffect,
  meteor: MeteorEffect,
  rain: RainEffect,
  snow: SnowEffect,
  fire: FireEffect,
  matrix: MatrixEffect,
  scanline: ScanlineEffect,
  glitch: GlitchEffect,
  typewriter: TypewriterEffect,
  decode: DecodeEffect,
  firework: FireworkEffect,
  "custom-emitter": CustomEmitterEffect,
  plasma: PlasmaEffect,
  aurora: AuroraEffect,
  life: LifeEffect,
  spiral: SpiralEffect,
  orbit: OrbitEffect,
  lightning: LightningEffect,
};

export function createEffect(type: EffectType | string): AsciiEffect {
  // Migration: "waves" was replaced by "scanline"
  const resolved = type === "waves" ? "scanline" : type;
  const Ctor = EFFECT_CONSTRUCTORS[resolved as EffectType];
  if (!Ctor) throw new Error(`Unknown effect type: ${type}`);
  return new Ctor();
}

export const EFFECT_LABELS: Record<EffectType, { label: string; icon: string }> = {
  twinkle: { label: "Twinkle Stars", icon: "\u2B50" },
  meteor: { label: "Meteors", icon: "\u2604\uFE0F" },
  rain: { label: "Rain", icon: "\uD83C\uDF27" },
  snow: { label: "Snow", icon: "\u2744\uFE0F" },
  fire: { label: "Fire", icon: "\uD83D\uDD25" },
  matrix: { label: "Matrix Rain", icon: "\uD83D\uDFE2" },
  scanline: { label: "Scanline", icon: "\uD83D\uDCFA" },
  glitch: { label: "Glitch", icon: "\u26A1" },
  typewriter: { label: "Typewriter", icon: "\u2328\uFE0F" },
  decode: { label: "Decode", icon: "\uD83D\uDD13" },
  firework: { label: "Firework", icon: "\uD83C\uDF86" },
  "custom-emitter": { label: "Custom Emitter", icon: "\u2699\uFE0F" },
  plasma: { label: "Plasma", icon: "\uD83C\uDF0A" },
  aurora: { label: "Aurora", icon: "\uD83C\uDF0C" },
  life: { label: "Game of Life", icon: "\uD83E\uDDEC" },
  spiral: { label: "Spiral", icon: "\uD83C\uDF00" },
  orbit: { label: "Orbit", icon: "\uD83E\uDE90" },
  lightning: { label: "Lightning", icon: "\u26A1" },
};

export { type AsciiEffect, type EffectType, type EffectCell, type GridInfo, type MaskGrid } from "./types";
