import { describe, it, expect } from "vitest";
import { CellBuffer } from "./cell-buffer";
import { createEffect } from "./effects";
import type { EffectType, GridInfo, MaskGrid } from "./effects/types";
import { withSeed } from "./prng";
import { compositeFrame, fastForwardEffects, type ActiveEffect } from "./renderer";

// Optimized paths must be indistinguishable from the straightforward ones.

const MASK: MaskGrid = { get: (r, c) => ((r + c) % 3 === 0 ? 0 : 1) };
const makeGrid = (cols: number, rows: number): GridInfo => ({ cols, rows, charW: 7, charH: 12, fontSize: 12 });

function activeEffects(types: EffectType[], grid: GridInfo): ActiveEffect[] {
  return types.map((type, i) => {
    const instance = createEffect(type);
    instance.init(grid, withSeed({}, 7, i));
    return {
      instance, maskRegion: i % 2 ? "both" : "background", enabled: true,
      timelineStart: 0, timelineEnd: null, mode: "continuous", applyToAscii: false,
    };
  });
}

// Odd and even sizes: the radial symmetry differs between them
const SIZES: [number, number][] = [[40, 20], [41, 21], [40, 21], [1, 1], [3, 50]];

describe("plasma", () => {
  it.each(SIZES)("equals the per-cell formula on a %ix%i grid", (cols, rows) => {
    const params = { scale: 0.31, speed: 1.3, coverage: 0, __seed: 5 };
    const fx = createEffect("plasma");
    fx.init(makeGrid(60, 30), params); // re-init must rebuild the tables
    fx.init(makeGrid(cols, rows), params);
    const out = new CellBuffer();
    fx.update(0, 2.37, MASK, out);

    const t = 2.37 * 1.3 + (5 / 997) * Math.PI * 2;
    const s = 0.31;
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const raw =
          Math.sin(c * s + t) + Math.sin(r * s * 1.7 - t * 0.8) + Math.sin((c + r) * s * 0.6 + t * 0.5) +
          Math.sin(Math.hypot(c - cols / 2, (r - rows / 2) * 0.9) * s - t);
        expect(out.brightness[i++]).toBe(0.35 + (0.5 + raw / 8) * 0.65);
      }
    }
    expect(out.length).toBe(cols * rows);
  });
});

describe("spiral", () => {
  it.each(SIZES)("equals the per-cell formula on a %ix%i grid", (cols, rows) => {
    const fx = createEffect("spiral");
    fx.init(makeGrid(60, 30), { arms: 2, tightness: 0.55, __seed: 5 });
    fx.init(makeGrid(cols, rows), { arms: 3, tightness: 0.4, __seed: 5 }); // both are cached terms
    const out = new CellBuffer();
    fx.update(0, 1.9, MASK, out);

    const t = 1.9 * 2 + (5 / 983) * Math.PI * 2;
    const maxR = Math.min(cols, rows) * 0.55;
    const expected: number[][] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = c - cols / 2;
        const dy = (r - rows / 2) * 2;
        const d = Math.hypot(dx, dy);
        if (d < 1.2 || d > maxR) continue;
        const arm = Math.sin(Math.atan2(dy, dx) * 3 - d * 0.4 + t);
        if (arm >= 0.7) expected.push([r, c, 0.4 + ((arm - 0.7) / 0.3) * 0.6]);
      }
    }
    const actual = Array.from({ length: out.length }, (_, i) => [out.rows[i], out.cols[i], out.brightness[i]]);
    expect(actual).toEqual(expected);
  });
});

describe("compositor", () => {
  const types: EffectType[] = ["rain", "matrix", "firework", "life", "typewriter"];

  it("fast-forwarding leaves effects in the same state as compositing every step", () => {
    const grid = makeGrid(60, 30);
    const fast = activeEffects(types, grid);
    const slow = activeEffects(types, grid);
    const target = 3.21;
    fastForwardEffects(fast, target, MASK);
    const step = Math.max(1 / 30, target / 60);
    for (let t = 0; t < target; ) {
      const dt = Math.min(step, target - t);
      compositeFrame(slow, dt, t, MASK, grid);
      t += dt;
    }
    const a = compositeFrame(fast, 0, target, MASK, grid);
    const snapshot = { text: a.text, cells: structuredClone(a.glowCells.slice(0, a.glowCount)) };
    const b = compositeFrame(slow, 0, target, MASK, grid);
    expect(snapshot.cells.length).toBeGreaterThan(0);
    expect(snapshot).toEqual({ text: b.text, cells: b.glowCells.slice(0, b.glowCount) });
  });

  it("reports the same count and buffers without materializing cells", () => {
    const grid = makeGrid(60, 30);
    const run = (collectCells: boolean) => {
      const fx = activeEffects(types, grid);
      fastForwardEffects(fx, 2, MASK);
      const { glowCount, buffers } = compositeFrame(fx, 0, 2, MASK, grid, undefined, { exposeBuffers: true, collectCells });
      return { glowCount, buffers: structuredClone(buffers) };
    };
    const lean = run(false);
    expect(lean.glowCount).toBeGreaterThan(0);
    expect(lean).toEqual(run(true));
  });
});
