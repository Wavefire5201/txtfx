import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Mask } from "@/engine/mask";
import { createDefaultScene } from "@/engine/scene";

vi.mock("@/lib/cache", () => ({ saveState: vi.fn() }));
import { pushMaskHistory, resetHistory, useEditorStore } from "./store";
import { normalizeScene } from "./normalize-scene";

const store = () => useEditorStore.getState();

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Mask.prototype, "toBase64").mockReturnValue(""); // autosave encodes via <canvas>
  store().clearMask();
  store().setScene(createDefaultScene());
  resetHistory();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("undo history", () => {
  it("can undo the very first edit", () => {
    store().addEffect("rain");
    expect(store().canUndo).toBe(true);
    store().undo();
    expect(store().scene.effects).toHaveLength(0);
    store().redo();
    expect(store().scene.effects).toHaveLength(1);
  });

  it("can undo clearing all effects", () => {
    store().addEffect("rain");
    vi.advanceTimersByTime(1000);
    store().clearEffects();
    store().undo();
    expect(store().scene.effects).toHaveLength(1);
  });

  it("undoes a slider drag as one step", () => {
    store().updateAscii({ opacity: 0.5 });
    vi.advanceTimersByTime(1000);
    for (let i = 0; i < 200; i++) {
      store().updateAscii({ gamma: 1 + i / 100 });
      vi.advanceTimersByTime(16);
    }
    store().undo();
    expect(store().scene.ascii).toMatchObject({ opacity: 0.5, gamma: 1 });
    store().undo();
    expect(store().scene.ascii.opacity).toBe(createDefaultScene().ascii.opacity);
  });

  it("keeps quickly added effects as separate steps", () => {
    store().addEffect("rain");
    store().addEffect("snow");
    store().undo();
    expect(store().scene.effects.map((e) => e.type)).toEqual(["rain"]);
  });

  it("copies the mask when it is painted, not on every scene edit", () => {
    const mask = new Mask(64, 64);
    store().setMask(mask);
    resetHistory();
    // Copying a mask starts by reading its pixels
    const pixels = mask.data;
    const read = vi.fn(() => pixels);
    Object.defineProperty(mask, "data", { get: read });
    for (let i = 0; i < 20; i++) {
      store().addEffect("rain");
      vi.advanceTimersByTime(1000);
    }
    expect(read).not.toHaveBeenCalled();
    pushMaskHistory();
    expect(read).toHaveBeenCalled();
  });

  it("restores painted masks", () => {
    const mask = new Mask(8, 8);
    store().setMask(mask);
    resetHistory();
    const before = mask.data[0];
    pushMaskHistory();
    mask.data[0] = 7;
    pushMaskHistory();
    store().bumpMaskVersion();
    store().undo();
    expect(store().mask!.data[0]).toBe(before);
    store().redo();
    expect(store().mask!.data[0]).toBe(7);
  });
});

describe("loading scenes", () => {
  it("gives a new effect an id the restored scene isn't using", () => {
    const scene = createDefaultScene();
    store().addEffect("rain");
    const restored = { ...scene, effects: store().scene.effects };
    store().setScene(restored);
    store().addEffect("rain");
    const ids = store().scene.effects.map((e) => e.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("repairs damaged scenes instead of letting them crash the editor", () => {
    const scene = normalizeScene({
      version: 1,
      effects: [
        { id: "a", type: "from-the-future" as never },
        { id: "b", type: "rain" },
        { id: "b", type: "rain", timeline: { start: 1, end: null, loop: false } },
        { type: "constructor" as never },
        null as never,
      ],
      playback: { duration: Number.NaN, fps: 0, loop: false },
    });
    expect(scene.effects.map((e) => e.type)).toEqual(["rain", "rain"]);
    expect(new Set(scene.effects.map((e) => e.id)).size).toBe(2);
    expect(scene.effects[1].timeline).toEqual({ start: 1, end: null, mode: "one-shot" });
    expect(scene.playback).toEqual({ duration: 10, fps: 1, loop: false });
    expect(scene.ascii.ramp.length).toBeGreaterThan(0);
  });

  it("does not switch on new-scene defaults for old scenes", () => {
    const { boil, dither, fontSize, ...oldAscii } = createDefaultScene().ascii;
    expect([boil, dither, fontSize]).toEqual([0.15, 0.2, "1.3vw"]);
    const scene = normalizeScene({ version: 1, ascii: oldAscii } as never);
    expect(scene.ascii.boil).toBeUndefined();
    expect(scene.ascii.dither).toBeUndefined();
    expect(scene.ascii.fontSize).toBe("0.85vw");
  });

  it("replaces ascii values of the wrong type", () => {
    const defaults = createDefaultScene().ascii;
    const { ascii } = normalizeScene({
      ascii: { fontSize: 5, ramp: null, lineHeight: "x", opacity: NaN, gamma: "2", boil: Infinity, edges: 1, color: "#fff" },
    } as never);
    expect(ascii).toMatchObject({
      fontSize: "0.85vw", ramp: defaults.ramp, lineHeight: defaults.lineHeight, opacity: defaults.opacity, color: "#fff",
    });
    expect(ascii).not.toHaveProperty("gamma");
    expect(ascii).not.toHaveProperty("boil");
    expect(ascii).not.toHaveProperty("edges");
  });
});
