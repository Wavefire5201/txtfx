const STEPS = [1, 2, 5, 10, 15, 30, 60];

/** Round times to label on a timeline ruler, at most ~9 so labels never collide. */
export function timelineTicks(duration: number): number[] {
  const step = STEPS.find((s) => duration / s <= 8) ?? Math.ceil(duration / 8 / 60) * 60;
  return Array.from({ length: Math.floor(duration / step) + 1 }, (_, i) => i * step);
}
