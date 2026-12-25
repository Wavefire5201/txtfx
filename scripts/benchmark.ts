/**
 * Engine benchmark: cost of one frame (simulate + composite) per effect, on the
 * path the WebGL renderer uses, plus the scrub and Canvas2D/text paths.
 *
 * Usage: bun run bench [--json]
 *
 * Run it on an idle machine and compare against a run from before your change;
 * absolute numbers vary between computers.
 */
import { createEffect, EFFECT_LABELS } from "../src/engine/effects";
import type { EffectType, GridInfo, MaskGrid } from "../src/engine/effects/types";
import { withSeed } from "../src/engine/prng";
import { compositeFrame, fastForwardEffects, type ActiveEffect, type CompositeOptions } from "../src/engine/renderer";

const GRIDS: [number, number][] = [[160, 60], [400, 200]];
const SAMPLE_MS = 300;
const FRAME_BUDGET_MS = 1000 / 60;
const GL_PATH: CompositeOptions = { buildText: false, exposeBuffers: true, collectCells: false };

const mask: MaskGrid = { get: () => 1 };

interface Result { name: string; grid: string; cells: number; p50: number; p99: number }

function makeEffects(types: EffectType[], grid: GridInfo, baseText: string): ActiveEffect[] {
  return types.map((type, i) => {
    const instance = createEffect(type);
    instance.init(grid, withSeed({}, 1, i));
    (instance as { setBaseText?: (text: string) => void }).setBaseText?.(baseText);
    return {
      instance, maskRegion: "both", enabled: true,
      timelineStart: 0, timelineEnd: null, mode: "continuous", applyToAscii: false,
    };
  });
}

function sample(run: () => void): { p50: number; p99: number } {
  for (let i = 0; i < 100; i++) run(); // JIT warmup; also populates particles
  const times: number[] = [];
  const end = performance.now() + SAMPLE_MS;
  while (performance.now() < end) {
    const start = performance.now();
    run();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return { p50: times[times.length >> 1], p99: times[Math.floor(times.length * 0.99)] };
}

function benchFrames(name: string, types: EffectType[], cols: number, rows: number, options: CompositeOptions): Result {
  const grid: GridInfo = { cols, rows, charW: 7, charH: 12, fontSize: 12 };
  const baseText = Array.from({ length: rows }, () => "#".repeat(cols)).join("\n");
  const effects = makeEffects(types, grid, baseText);
  let time = 0;
  let cells = 0;
  const timing = sample(() => {
    time += 1 / 60;
    cells = compositeFrame(effects, 1 / 60, time, mask, grid, baseText, options).glowCount;
  });
  return { name, grid: `${cols}x${rows}`, cells, ...timing };
}

function benchScrub(cols: number, rows: number): Result {
  const grid: GridInfo = { cols, rows, charW: 7, charH: 12, fontSize: 12 };
  const effects = makeEffects(["rain", "life", "firework"], grid, "");
  const timing = sample(() => {
    for (const fx of effects) fx.instance.reset();
    fastForwardEffects(effects, 8, mask);
  });
  return { name: "scrub to 8s (rain+life+firework)", grid: `${cols}x${rows}`, cells: 0, ...timing };
}

const results: Result[] = [];
for (const [cols, rows] of GRIDS) {
  for (const type of Object.keys(EFFECT_LABELS) as EffectType[]) {
    results.push(benchFrames(type, [type], cols, rows, GL_PATH));
  }
  results.push(benchFrames("plasma, Canvas2D path", ["plasma"], cols, rows, { buildText: false }));
  results.push(benchFrames("plasma, text path", ["plasma"], cols, rows, {}));
  results.push(benchScrub(cols, rows));
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(results, null, 2));
} else {
  console.table(
    results.map((r) => ({
      name: r.name, grid: r.grid, cells: r.cells,
      "p50 ms": +r.p50.toFixed(3), "p99 ms": +r.p99.toFixed(3),
      "60fps budget": `${((r.p99 / FRAME_BUDGET_MS) * 100).toFixed(1)}%`,
    })),
  );
}
