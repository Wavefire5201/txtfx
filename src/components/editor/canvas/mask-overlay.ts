import type { Mask, MaskDirtyRect } from "@/engine/mask";

interface SampleRect { sx: number; sy: number; sw: number; sh: number }

/** Tints the masked subject green. With a region, only the display pixels that
 *  region covers are redrawn: a brush stroke repaints a few hundred, not all. */
export function drawMaskOverlay(
  canvas: HTMLCanvasElement,
  mask: Mask | null,
  display: { w: number; h: number },
  sample: SampleRect | null,
  region?: MaskDirtyRect,
): void {
  if (display.w === 0 || display.h === 0) return;

  // Canvas sizes are whole pixels; comparing against the fractional display
  // size would never match and force a full redraw on every brush move.
  const width = Math.max(1, Math.round(display.w));
  const height = Math.max(1, Math.round(display.h));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    region = undefined; // resizing cleared the canvas
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (!mask) {
    ctx.clearRect(0, 0, width, height);
    return;
  }

  const scaleX = (sample?.sw ?? mask.width) / width;
  const scaleY = (sample?.sh ?? mask.height) / height;
  const offX = sample?.sx ?? 0;
  const offY = sample?.sy ?? 0;

  let x0 = 0, y0 = 0, x1 = width - 1, y1 = height - 1;
  if (region) {
    x0 = Math.max(0, Math.floor((region.x0 - offX) / scaleX) - 1);
    x1 = Math.min(width - 1, Math.ceil((region.x1 + 1 - offX) / scaleX) + 1);
    y0 = Math.max(0, Math.floor((region.y0 - offY) / scaleY) - 1);
    y1 = Math.min(height - 1, Math.ceil((region.y1 + 1 - offY) / scaleY) + 1);
    if (x0 > x1 || y0 > y1) return;
  }

  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const maskY = Math.floor(offY + (y + y0) * scaleY);
    for (let x = 0; x < w; x++) {
      const value = mask.get(Math.floor(offX + (x + x0) * scaleX), maskY);
      if (value >= 128) continue; // background stays transparent
      const i = (y * w + x) * 4;
      image.data[i] = 125;
      image.data[i + 1] = 239;
      image.data[i + 2] = 160;
      image.data[i + 3] = Math.floor((1 - value / 128) * 80);
    }
  }
  ctx.putImageData(image, x0, y0);
}
