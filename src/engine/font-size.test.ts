import { describe, expect, it } from "vitest";
import { fitGrid, parseFontSize } from "./font-size";

describe("parseFontSize", () => {
  it("reads vw as percent of the canvas and px as is", () => {
    expect(parseFontSize("0.85vw", 1000)).toBeCloseTo(8.5);
    expect(parseFontSize("12px", 1000)).toBe(12);
  });

  // Shared scenes are untrusted: a tiny font means millions of cells
  it.each(["0.01px", "0.0001vw", "-5px", "0px", "1e-9vw"])("keeps %s from flooding the grid", (size) => {
    expect(parseFontSize(size, 1000)).toBeGreaterThanOrEqual(2);
  });

  it.each([undefined, null, 5, {}, "", "abc", "NaNpx"])("survives %s", (size) => {
    expect(parseFontSize(size as string, 1000)).toBeGreaterThanOrEqual(2);
  });
});

describe("fitGrid", () => {
  it("fits normal text and centers it", () => {
    expect(fitGrid(100, 50, "10px", 6, 8)).toEqual({
      cols: 16, rows: 6, charW: 6, charH: 8, fontSize: 10, padX: 2, padY: 1, glowScale: 1,
    });
  });

  it.each([
    ["0.01px", 0.005, 0.01], ["0.2vw", 0, 0], ["0.2vw", -40, 1e-9], ["4px", NaN, NaN],
  ])("caps the cell count for font %s with cells %s x %s", (size, w, h) => {
    for (const [width, height] of [[390, 300], [1920, 1080], [3840, 2160], [500, 20000]]) {
      const { cols, rows } = fitGrid(width, height, size, w, h);
      expect(cols * rows).toBeGreaterThan(0);
      expect(cols * rows).toBeLessThanOrEqual(500_000);
    }
  });

  it("gives a capped preview the same grid as its export", () => {
    const small = fitGrid(800, 500, "0.2vw", 0, 0);
    const large = fitGrid(3200, 2000, "0.2vw", 0, 0);
    expect([small.cols, small.rows]).toEqual([large.cols, large.rows]);
  });
});
