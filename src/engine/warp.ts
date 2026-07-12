/**
 * "The image itself moves" warps: re-sample a static glyph-code grid at
 * time-displaced coordinates so the ASCII picture animates — its own glyphs
 * shift — instead of staying frozen after conversion. A pure, deterministic
 * function of (codes, time, params). Nearest-neighbour: cells are discrete, so
 * there's nothing to interpolate.
 */

/**
 * Water-like ripple. Each output cell samples the source grid at an offset
 * driven by a few crossing sine waves, so the picture undulates as if printed
 * on moving water. `amount` (0..1) scales the maximum displacement. Writes into
 * `out` (reused across frames to avoid per-frame allocation) and returns it;
 * the caller must keep the returned reference in case it had to grow.
 */
export function rippleCodes(
  src: Uint32Array,
  cols: number,
  rows: number,
  time: number,
  amount: number,
  out: Uint32Array,
): Uint32Array {
  const n = cols * rows;
  if (out.length < n) out = new Uint32Array(n);
  if (amount <= 0) {
    out.set(src.subarray(0, n));
    return out;
  }

  // Max displacement in cells. Rows are scaled down because monospace cells are
  // ~1:2 (tall), so equal *visual* sway needs less row than column offset.
  const ampX = amount * 2.2;
  const ampY = amount * 1.1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx =
        ampX * Math.sin(c * 0.2 + r * 0.12 + time * 1.7) +
        ampX * 0.4 * Math.sin(r * 0.5 - time * 1.1);
      const dy =
        ampY * Math.cos(c * 0.16 - r * 0.1 - time * 1.3) +
        ampY * 0.4 * Math.sin(c * 0.4 + time * 0.9);
      const sc = Math.round(c + dx);
      const sr = Math.round(r + dy);
      out[r * cols + c] =
        sr >= 0 && sr < rows && sc >= 0 && sc < cols ? src[sr * cols + sc] : 0;
    }
  }
  return out;
}
