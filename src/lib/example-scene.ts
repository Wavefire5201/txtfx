import { createDefaultScene, type EffectConfig, type SceneData } from "@/engine/scene";
import { mulberry32 } from "@/engine/prng";

/**
 * The "Try with example" scene, also the README's hero: a ringed planet over
 * lit mountains, with effects passing behind both. The picture is drawn here,
 * not downloaded, and with ASCII in mind: an empty sky, a wide range of
 * brightness, and shapes several characters wide.
 */
const W = 1600;
const H = 900;
const PLANET = { x: W * 0.62, y: H * 0.37, r: H * 0.235, tilt: -0.3 };
/** Ring bands: radius and width relative to the planet, and opacity. */
const RINGS = [[1.42, 0.12, 0.55], [1.63, 0.2, 1], [1.88, 0.14, 0.7]];

type Ctx = CanvasRenderingContext2D;

/** Smooth 1-D noise in 0..1. */
function noise1d(seed: number): (x: number) => number {
  const rng = mulberry32(seed);
  const values = Array.from({ length: 256 }, rng);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return values[i & 255] * (1 - s) + values[(i + 1) & 255] * s;
  };
}

/** Height of a mountain range at every x, as canvas y. */
function ridge(seed: number, base: number, height: number, scale: number): number[] {
  const n = noise1d(seed);
  return Array.from({ length: W + 1 }, (_, x) => {
    const t = (x / W) * scale;
    // Folding the noise at 0.5 turns rounded hills into sharp peaks
    const peak = 1 - Math.abs(n(t) * 2 - 1);
    return H * (base - height * (peak * 0.72 + n(t * 3.1 + 40) * 0.2 + n(t * 9 + 90) * 0.08));
  });
}

const FAR = ridge(23, 0.86, 0.3, 7);
const NEAR = ridge(8, 1.0, 0.27, 5);

function fillBelow(ctx: Ctx, line: number[], fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.moveTo(0, H);
  line.forEach((y, x) => ctx.lineTo(x, y));
  ctx.lineTo(W, H);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** One half of the rings: behind the planet, or in front of it. */
function drawRings(ctx: Ctx, front: boolean, color: (alpha: number) => string): void {
  const { x, y, r, tilt } = PLANET;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(1, 0.24);
  for (const [radius, width, alpha] of RINGS) {
    ctx.beginPath();
    ctx.arc(0, 0, r * radius, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    ctx.lineWidth = r * width;
    ctx.strokeStyle = color(alpha);
    ctx.stroke();
  }
  ctx.restore();
}

function planetDisc(ctx: Ctx): void {
  ctx.beginPath();
  ctx.arc(PLANET.x, PLANET.y, PLANET.r, 0, Math.PI * 2);
}

function drawPlanet(ctx: Ctx): void {
  const { x, y, r, tilt } = PLANET;
  const ringColor = (alpha: number) => `rgba(255,214,160,${alpha})`;
  drawRings(ctx, false, ringColor);
  ctx.save();
  planetDisc(ctx);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const bands = ["#f6c48a", "#d9824f", "#ffe0b0", "#c4603f", "#f2a868", "#ffd9a0", "#b5523f", "#e79a5e"];
  const size = (r * 2.2) / bands.length;
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, -r * 1.1 + i * size, r * 1.3, size * 1.5, 0, 0, Math.PI);
    ctx.rect(-r * 1.3, -r * 1.1 + i * size, r * 2.6, size * 3);
    ctx.fill();
  });
  ctx.rotate(-tilt);
  const light = ctx.createRadialGradient(-r * 0.5, -r * 0.45, r * 0.2, -r * 0.3, -r * 0.25, r * 1.35);
  light.addColorStop(0, "rgba(20,6,40,0)");
  light.addColorStop(0.5, "rgba(20,6,40,0.35)");
  light.addColorStop(1, "rgba(8,3,22,0.97)");
  ctx.fillStyle = light;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  drawRings(ctx, true, ringColor);
}

/** Snowy mountains lit from the left: light runs down the slopes that face it. */
function drawMountains(ctx: Ctx, line: number[], seed: number, lit: string, dark: string, depth: number): void {
  fillBelow(ctx, line, dark);
  const n = noise1d(seed);
  ctx.save();
  ctx.clip(); // to the mountains just filled
  ctx.lineWidth = 5;
  for (let x = 0; x < W + 200; x += 4) {
    const at = (px: number) => line[Math.max(0, Math.min(W, px))];
    const slope = (at(x - 16) - at(x + 16)) / 32;
    const facing = Math.max(0, Math.min(1, slope * 1.3 + 0.05));
    if (facing === 0) continue;
    const length = H * depth * (0.4 + n(x / 26) * 0.9);
    const top = at(x);
    const shade = ctx.createLinearGradient(0, top, 0, top + length);
    shade.addColorStop(0, `rgba(${lit},${facing})`);
    shade.addColorStop(0.55, `rgba(${lit},${facing * 0.45})`);
    shade.addColorStop(1, `rgba(${lit},0)`);
    ctx.strokeStyle = shade;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x - length * 0.35, top + length);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPicture(ctx: Ctx): void {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.85);
  sky.addColorStop(0, "#03040b");
  sky.addColorStop(0.55, "#0d1230");
  sky.addColorStop(1, "#4a2a5e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const rng = mulberry32(5201);
  for (let i = 0; i < 170; i++) {
    ctx.fillStyle = `rgba(214,226,255,${0.2 + rng() * 0.6})`;
    const size = 1.5 + rng() * 2;
    ctx.fillRect(rng() * W, rng() * H * 0.65, size, size);
  }
  drawPlanet(ctx);
  drawMountains(ctx, FAR, 61, "190,200,255", "#17173a", 0.2);
  drawMountains(ctx, NEAR, 77, "160,240,228", "#070b18", 0.26);
}

/** Black where the planet and mountains are, white where effects may show. */
function drawMask(ctx: Ctx): void {
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#000";
  planetDisc(ctx);
  ctx.fill();
  for (const front of [false, true]) drawRings(ctx, front, () => "#000");
  fillBelow(ctx, FAR, "#000");
  fillBelow(ctx, NEAR, "#000");
}

function render(draw: (ctx: Ctx) => void, type: string): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx);
  return canvas.toDataURL(type, 0.9);
}

function effect(type: EffectConfig["type"], params: EffectConfig["params"]): EffectConfig {
  return {
    id: `${type}-1`, type, params, enabled: true, maskRegion: "background", applyToAscii: false,
    timeline: { start: 0, end: null, mode: "continuous" },
  };
}

/** Null if the browser can't draw to a canvas. */
export function createExampleScene(): SceneData | null {
  const picture = render(drawPicture, "image/jpeg");
  const mask = render(drawMask, "image/png");
  if (!picture || !mask) return null;
  const defaults = createDefaultScene();
  return {
    ...defaults,
    seed: 5201,
    image: { data: picture, width: W, height: H, opacity: 0.6 },
    mask: { data: mask, feather: 4 },
    ascii: {
      ...defaults.ascii,
      ramp: " .:-=+*#%@",
      fontSize: "1.2vw",
      lineHeight: 1.1,
      letterSpacing: "0",
      color: "#ffffff",
      opacity: 0.85,
      invert: true, // bright areas get the dense characters
      contrast: 0.25,
      dither: 0.1,
      boil: 0,
    },
    effects: [
      effect("aurora", { height: 0.4, speed: 0.6, colors: ["#5dffb4", "#4fb8ff", "#a06bff"], colorMode: "gradient", glowRadius: 11 }),
      effect("meteor", { intervalMin: 0.5, intervalMax: 1.5, trailLength: 22, colors: ["#ffffff", "#bfe0ff"], glowRadius: 14 }),
      effect("twinkle", { count: 36, speedMin: 0.4, speedMax: 1.8, colors: ["#ffe9c4", "#bcd6ff"], glowRadius: 14 }),
    ],
    playback: { duration: 6, fps: 30, loop: true },
  };
}
