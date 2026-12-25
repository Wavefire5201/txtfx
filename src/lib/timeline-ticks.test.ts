import { describe, expect, it } from "vitest";
import { timelineTicks } from "./timeline-ticks";

describe("timelineTicks", () => {
  it("uses round steps", () => {
    expect(timelineTicks(10)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(timelineTicks(1)).toEqual([0, 1]);
    expect(timelineTicks(11)).toEqual([0, 2, 4, 6, 8, 10]);
  });
  it("stays readable at any duration", () => {
    for (let d = 1; d <= 4000; d += 7) {
      const ticks = timelineTicks(d);
      expect(ticks.length).toBeLessThanOrEqual(9);
      expect(ticks.at(-1)).toBeLessThanOrEqual(d);
    }
  });
});
