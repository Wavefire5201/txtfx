import { describe, expect, it } from "vitest";
import { MAX_ZOOM, pinchView, type Point, type View } from "./view-transform";

const toScreen = (q: Point, v: View) => ({ x: v.zoom * (q.x + v.panX), y: v.zoom * (q.y + v.panY) });

describe("pinchView", () => {
  const start: View = { zoom: 1.5, panX: 10, panY: -4 };

  it("keeps the content between the fingers under them", () => {
    const content = { x: 100 / 1.5 - 10, y: 50 / 1.5 + 4 }; // shown at (100, 50), the midpoint
    const next = pinchView(start, [{ x: 80, y: 50 }, { x: 120, y: 50 }], [{ x: 100, y: 70 }, { x: 180, y: 70 }]);
    expect(next.zoom).toBeCloseTo(3);
    expect(toScreen(content, next).x).toBeCloseTo(140);
    expect(toScreen(content, next).y).toBeCloseTo(70);
  });

  it("pans without zooming when both fingers move together", () => {
    const next = pinchView(start, [{ x: 0, y: 0 }, { x: 40, y: 0 }], [{ x: 30, y: 15 }, { x: 70, y: 15 }]);
    expect(next).toEqual({ zoom: 1.5, panX: 30, panY: 6 });
  });

  it("clamps zoom and survives fingers starting on one spot", () => {
    const next = pinchView(start, [{ x: 5, y: 5 }, { x: 5, y: 5 }], [{ x: -200, y: 0 }, { x: 200, y: 0 }]);
    expect(next.zoom).toBe(MAX_ZOOM);
    expect(Number.isFinite(next.panX)).toBe(true);
  });
});
