import { describe, expect, it } from "vitest";
import { cellSize, parseFontSize } from "./font-size";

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

describe("cellSize", () => {
  it("leaves normal text alone", () => {
    expect(cellSize(10, 6.5, 7.8)).toEqual({ charW: 6.5, charH: 7.8 });
  });

  it.each([[-4, 0], [0, -1], [NaN, NaN]])("never returns an empty cell (%s, %s)", (w, h) => {
    const { charW, charH } = cellSize(10, w, h);
    expect(charW).toBeGreaterThanOrEqual(2);
    expect(charH).toBeGreaterThanOrEqual(2);
  });
});
