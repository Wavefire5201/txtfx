import type { GridInfo, ImageField } from "./effects/types";
import { createAnyCanvas, get2d, getImageSize, normalizeToCanvasSource, type ImageLike } from "./canvas-util";

const DEFAULT_RAMP = " .`,:;cbaO0%#@";

/**
 * Glyph ramps ordered sparse→dense. Pre-sorted by ink coverage as static
 * constants — runtime glyph rasterization would tie the ordering to the
 * environment's font resolution and break cross-realm export determinism.
 */
export const RAMP_PRESETS: { label: string; ramp: string }[] = [
  { label: "Classic", ramp: DEFAULT_RAMP },
  { label: "Fine", ramp: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$" },
  { label: "Minimal", ramp: " .:-=+*#%@" },
  { label: "Blocks", ramp: " ░▒▓█" },
];

export interface AsciiConfig {
  ramp?: string;
  /** Tone-curve exponent applied to ink density. 1 = linear. */
  gamma?: number;
  /** Luminance offset, -1..1. */
  brightness?: number;
  /** Contrast around mid-gray, -1..1. */
  contrast?: number;
  /** Flip light/dark before mapping to the ramp. */
  invert?: boolean;
  /** Stretch the cell-luminance histogram to the full 0..1 range. */
  autoContrast?: boolean;
  /** Replace strong-gradient cells with directional line glyphs (- \ | /). */
  edges?: boolean;
  /** Normalized gradient magnitude (0..1) above which a cell becomes an edge glyph. */
  edgeThreshold?: number;
  /** Ordered (Bayer 4×4) dither strength, 0..1 — perturbs by up to ±½ ramp step. */
  dither?: number;
  /** Samples per cell axis (1..4). S×S subpixels are averaged per cell. */
  supersample?: number;
  /** Amount of time-based noise (boil), 0..1. */
  boil?: number;
  /** Luminance threshold below which cells map to space, 0..1. */
  emptyThreshold?: number;
}

/** Conversion-relevant subset of `scene.ascii`, in `imageToAscii` config form. */
export function asciiConfigFromScene(a: {
  ramp: string;
  gamma?: number;
  brightness?: number;
  contrast?: number;
  invert?: boolean;
  autoContrast?: boolean;
  edges?: boolean;
  edgeThreshold?: number;
  dither?: number;
  supersample?: number;
}): AsciiConfig {
  return {
    ramp: a.ramp,
    gamma: a.gamma,
    brightness: a.brightness,
    contrast: a.contrast,
    invert: a.invert,
    autoContrast: a.autoContrast,
    edges: a.edges,
    edgeThreshold: a.edgeThreshold,
    dither: a.dither,
    supersample: a.supersample,
    boil: (a as Record<string, unknown>).boil as number | undefined,
    emptyThreshold: (a as Record<string, unknown>).emptyThreshold as number | undefined,
  };
}

export interface AsciiResult {
  text: string;
  grid: GridInfo;
}

/**
 * Measures character dimensions from a container's computed style.
 * Returns cols/rows that fit inside the container.
 */
export function measureGrid(container: HTMLElement): GridInfo {
  const style = getComputedStyle(container);
  const fontSize = parseFloat(style.fontSize);

  // line-height handling: getComputedStyle may return a unitless value (e.g. "0.78"
  // on Firefox) or a pixel value (e.g. "8.58px" on Chrome) or "normal". Normalize
  // to pixels so downstream math is always in consistent units.
  const lineHeightStr = style.lineHeight;
  let lineHeight: number;
  if (lineHeightStr === "normal") {
    lineHeight = fontSize * 1.2; // browser default
  } else {
    const parsed = parseFloat(lineHeightStr);
    if (lineHeightStr.endsWith("px")) {
      lineHeight = parsed;
    } else {
      // Unitless multiplier — convert to pixels
      lineHeight = parsed * fontSize;
    }
  }

  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  const padTop = parseFloat(style.paddingTop) || 0;
  const padBottom = parseFloat(style.paddingBottom) || 0;

  // Measure actual character width by appending a span INSIDE the container
  // (inherits the exact same font context — CSS variables, inherited properties)
  const span = document.createElement("span");
  span.style.position = "absolute";
  span.style.visibility = "hidden";
  span.style.whiteSpace = "pre";
  span.textContent = "X".repeat(20);
  container.appendChild(span);
  const charW = span.getBoundingClientRect().width / 20;
  container.removeChild(span);

  const charH = lineHeight;
  const rect = container.getBoundingClientRect();
  const innerW = rect.width - padLeft - padRight;
  const innerH = rect.height - padTop - padBottom;
  const cols = Math.floor(innerW / charW);
  const rows = Math.floor(innerH / charH);
  const padX = (innerW - cols * charW) / 2;
  const padY = (innerH - rows * charH) / 2;
  return { cols, rows, charW, charH, fontSize, padX, padY };
}

/**
 * The image rectangle the grid actually covers on screen, in image pixels.
 *
 * The backdrop cover-crops the image to the stage (GL + export; the DOM
 * backdrop stretches 100%/100%, but its stage is contain-fit to the image so
 * the rect is the same). The glyph grid covers the stage minus the floor()-fit
 * remainder padding, so the sampler takes the matching sub-rect — this keeps
 * the ASCII layer registered pixel-perfect over the backdrop in every path.
 */
export function gridSampleRect(grid: GridInfo, imgW: number, imgH: number) {
  const { cols, rows } = grid;
  const charW = grid.charW > 0 ? grid.charW : 1;
  const charH = grid.charH > 0 ? grid.charH : 1;
  const padX = grid.padX ?? 0;
  const padY = grid.padY ?? 0;
  const stageW = cols * charW + padX * 2;
  const stageH = rows * charH + padY * 2;

  // Cover-crop to the stage's on-screen aspect
  const imgAspect = imgW / imgH;
  const stageAspect = stageW / stageH;
  let cx = 0, cy = 0, cw = imgW, ch = imgH;
  if (imgAspect > stageAspect) {
    cw = imgH * stageAspect;
    cx = (imgW - cw) / 2;
  } else {
    ch = imgW / stageAspect;
    cy = (imgH - ch) / 2;
  }

  // Grid sub-rect within the stage
  return {
    sx: cx + cw * (padX / stageW),
    sy: cy + ch * (padY / stageH),
    sw: cw * ((cols * charW) / stageW),
    sh: ch * ((rows * charH) / stageH),
  };
}

const BLUE_NOISE_8 = [
  11, 46, 22, 54, 3, 41, 14, 55,
  61, 2, 36, 15, 60, 28, 48, 25,
  27, 50, 9, 62, 7, 53, 19, 39,
  43, 18, 32, 45, 34, 21, 63, 1,
  5, 38, 56, 13, 58, 44, 10, 35,
  52, 24, 8, 42, 26, 6, 49, 23,
  16, 59, 29, 57, 40, 51, 31, 47,
  37, 12, 4, 33, 20, 30, 0, 17
];
const EDGE_GLYPHS = ["-", "\\", "|", "/"];
const TAN_22_5 = 0.41421356237;

/**
 * Converts an image to an ASCII string by sampling luminance per cell.
 *
 * Deterministic: a pure function of (image pixels, grid, config). Supersampled
 * (S×S averaged subpixels per cell), tone-adjusted (auto-levels, brightness,
 * contrast, gamma, invert), optionally edge-aware (Sobel → directional line
 * glyphs) and ordered-dithered (Bayer 4×4 — stateless, no error diffusion).
 */
export function imageToAscii(
  img: ImageLike,
  grid: GridInfo,
  config: AsciiConfig = {}
): string {
  const { cols, rows } = grid;
  if (cols <= 0 || rows <= 0) return "";

  const ramp = config.ramp || DEFAULT_RAMP;
  const gamma = config.gamma ?? 1.0;
  const brightness = config.brightness ?? 0;
  const contrast = config.contrast ?? 0;
  const dither = config.dither ?? 0;
  const S = Math.max(1, Math.min(4, Math.round(config.supersample ?? 3)));

  // Canvas-source draws resample deterministically (image-element sources
  // don't, across realms) — critical for export reproducibility.
  const source = normalizeToCanvasSource(img);
  const { width: imgW, height: imgH } = getImageSize(source);
  const { sx, sy, sw, sh } = gridSampleRect(grid, imgW, imgH);

  const W = cols * S;
  const H = rows * S;
  const ctx = get2d(createAnyCanvas(W, H));
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, W, H);
  const { data } = ctx.getImageData(0, 0, W, H);

  // Per-cell luminance: average the S×S subpixel block
  const lum = new Float64Array(cols * rows);
  for (let y = 0; y < H; y++) {
    const rowBase = ((y / S) | 0) * cols;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const alpha = data[i + 3] / 255;
      lum[rowBase + ((x / S) | 0)] += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * alpha;
    }
  }
  const invSamples = 1 / (255 * S * S);
  for (let i = 0; i < lum.length; i++) lum[i] *= invSamples;

  // Tone pipeline: auto-levels → contrast → brightness → invert, clamped
  if (config.autoContrast) {
    let lo = 1, hi = 0;
    for (let i = 0; i < lum.length; i++) {
      if (lum[i] < lo) lo = lum[i];
      if (lum[i] > hi) hi = lum[i];
    }
    if (hi - lo > 1e-6) {
      const scale = 1 / (hi - lo);
      for (let i = 0; i < lum.length; i++) lum[i] = (lum[i] - lo) * scale;
    }
  }
  if (brightness !== 0 || contrast !== 0 || config.invert) {
    // -1..0 → slope 0..1, 0..1 → slope 1..4
    const slope = contrast >= 0 ? 1 + contrast * 3 : 1 + contrast;
    for (let i = 0; i < lum.length; i++) {
      let v = (lum[i] - 0.5) * slope + 0.5 + brightness;
      if (config.invert) v = 1 - v;
      lum[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
  }

  // Edge pass: Sobel on the cell-luminance grid; strong gradients override the
  // tone ramp with a line glyph oriented along the edge (perpendicular to the
  // gradient). Sign/ratio classification only — no atan2, engine-independent.
  let edgeGlyph: Int8Array | null = null;
  if (config.edges) {
    const threshold = config.edgeThreshold ?? 0.35;
    // Cells are charW×charH px, not square — rescale the vertical gradient so
    // angles classify in visual space (a 45° visual diagonal reads as 45°).
    const aspect = grid.charW > 0 && grid.charH > 0 ? grid.charW / grid.charH : 0.6;
    edgeGlyph = new Int8Array(cols * rows); // 0 = none, else EDGE_GLYPHS[v-1]
    const L = (x: number, y: number) => {
      const cx2 = x < 0 ? 0 : x >= cols ? cols - 1 : x;
      const cy2 = y < 0 ? 0 : y >= rows ? rows - 1 : y;
      return lum[cy2 * cols + cx2];
    };
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const gx =
          (L(x + 1, y - 1) + 2 * L(x + 1, y) + L(x + 1, y + 1)) -
          (L(x - 1, y - 1) + 2 * L(x - 1, y) + L(x - 1, y + 1));
        const gy =
          ((L(x - 1, y + 1) + 2 * L(x, y + 1) + L(x + 1, y + 1)) -
            (L(x - 1, y - 1) + 2 * L(x, y - 1) + L(x + 1, y - 1))) * aspect;
        const mag = Math.sqrt(gx * gx + gy * gy) / 4;
        if (mag < threshold) continue;
        const ax = Math.abs(gx);
        const ay = Math.abs(gy);
        let g: number;
        if (ay <= ax * TAN_22_5) g = 3;      // gradient → horizontal ⇒ edge "|"
        else if (ax <= ay * TAN_22_5) g = 1; // gradient → vertical ⇒ edge "-"
        else g = gx * gy > 0 ? 4 : 2;        // "/" : "\" (screen y grows down)
        edgeGlyph[y * cols + x] = g;
      }
    }
  }

  // Quantize to the ramp (+ optional ordered dither)
  const emptyThreshold = config.emptyThreshold ?? 0;
  const N = ramp.length - 1;
  let out = "";
  for (let y = 0; y < rows; y++) {
    let line = "";
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      const g = edgeGlyph ? edgeGlyph[idx] : 0;
      if (g > 0) {
        line += EDGE_GLYPHS[g - 1];
        continue;
      }
      if (lum[idx] <= emptyThreshold && emptyThreshold > 0) {
        line += " ";
        continue;
      }
      let q = Math.pow(1 - lum[idx], gamma) * N;
      if (dither > 0) q += ((BLUE_NOISE_8[(y & 7) * 8 + (x & 7)] + 0.5) / 64 - 0.5) * dither;
      const qi = Math.floor(q);
      line += ramp[qi < 0 ? 0 : qi > N ? N : qi];
    }
    out += line + "\n";
  }
  return out;
}

/**
 * Samples the source image into a per-cell {@link ImageField} registered to the
 * ASCII grid, so effects can respond to the picture (spawn by brightness, flow
 * along contours). The luminance + tone pipeline is kept identical to
 * {@link imageToAscii} so the field lines up with the glyphs the viewer sees;
 * a Sobel pass then yields per-cell gradients. Deterministic: a pure function
 * of (image pixels, grid, config).
 *
 * NOTE: the luminance/tone block mirrors imageToAscii above — keep them in sync
 * (or extract a shared sampler) if that pipeline changes.
 */
export function sampleImageField(
  img: ImageLike,
  grid: GridInfo,
  config: AsciiConfig = {}
): ImageField {
  const { cols, rows } = grid;
  const n = Math.max(0, cols * rows);
  const lum = new Float32Array(n);
  const gradX = new Float32Array(n);
  const gradY = new Float32Array(n);
  if (cols <= 0 || rows <= 0) return makeImageField(cols, rows, lum, gradX, gradY);

  const S = Math.max(1, Math.min(4, Math.round(config.supersample ?? 3)));
  const brightness = config.brightness ?? 0;
  const contrast = config.contrast ?? 0;

  const source = normalizeToCanvasSource(img);
  const { width: imgW, height: imgH } = getImageSize(source);
  const { sx, sy, sw, sh } = gridSampleRect(grid, imgW, imgH);

  const W = cols * S;
  const H = rows * S;
  const ctx = get2d(createAnyCanvas(W, H));
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, W, H);
  const { data } = ctx.getImageData(0, 0, W, H);

  const tmp = new Float64Array(n);
  for (let y = 0; y < H; y++) {
    const rowBase = ((y / S) | 0) * cols;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const alpha = data[i + 3] / 255;
      tmp[rowBase + ((x / S) | 0)] += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * alpha;
    }
  }
  const invSamples = 1 / (255 * S * S);
  for (let i = 0; i < n; i++) tmp[i] *= invSamples;

  if (config.autoContrast) {
    let lo = 1, hi = 0;
    for (let i = 0; i < n; i++) {
      if (tmp[i] < lo) lo = tmp[i];
      if (tmp[i] > hi) hi = tmp[i];
    }
    if (hi - lo > 1e-6) {
      const scale = 1 / (hi - lo);
      for (let i = 0; i < n; i++) tmp[i] = (tmp[i] - lo) * scale;
    }
  }
  if (brightness !== 0 || contrast !== 0 || config.invert) {
    const slope = contrast >= 0 ? 1 + contrast * 3 : 1 + contrast;
    for (let i = 0; i < n; i++) {
      let v = (tmp[i] - 0.5) * slope + 0.5 + brightness;
      if (config.invert) v = 1 - v;
      tmp[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
  }
  for (let i = 0; i < n; i++) lum[i] = tmp[i];

  // Sobel on the tone-mapped luminance. Rescale the vertical gradient by the
  // cell aspect so contours read in visual space (a 45° visual edge is 45°).
  const aspect = grid.charW > 0 && grid.charH > 0 ? grid.charW / grid.charH : 0.6;
  const L = (x: number, y: number) => {
    const cx = x < 0 ? 0 : x >= cols ? cols - 1 : x;
    const cy = y < 0 ? 0 : y >= rows ? rows - 1 : y;
    return lum[cy * cols + cx];
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const gx =
        (L(x + 1, y - 1) + 2 * L(x + 1, y) + L(x + 1, y + 1)) -
        (L(x - 1, y - 1) + 2 * L(x - 1, y) + L(x - 1, y + 1));
      const gy =
        ((L(x - 1, y + 1) + 2 * L(x, y + 1) + L(x + 1, y + 1)) -
          (L(x - 1, y - 1) + 2 * L(x, y - 1) + L(x + 1, y - 1))) * aspect;
      const idx = y * cols + x;
      gradX[idx] = gx / 4;
      gradY[idx] = gy / 4;
    }
  }

  return makeImageField(cols, rows, lum, gradX, gradY);
}

function makeImageField(
  cols: number,
  rows: number,
  lum: Float32Array,
  gradX: Float32Array,
  gradY: Float32Array
): ImageField {
  const clampR = (r: number) => (r < 0 ? 0 : r >= rows ? rows - 1 : r);
  const clampC = (c: number) => (c < 0 ? 0 : c >= cols ? cols - 1 : c);
  return {
    cols,
    rows,
    lumAt: (r, c) => (cols > 0 && rows > 0 ? lum[clampR(r) * cols + clampC(c)] : 0),
    gradXAt: (r, c) => (cols > 0 && rows > 0 ? gradX[clampR(r) * cols + clampC(c)] : 0),
    gradYAt: (r, c) => (cols > 0 && rows > 0 ? gradY[clampR(r) * cols + clampC(c)] : 0),
  };
}

/**
 * Samples a 32×32 downscale of the image and returns the mean RGB color.
 */
export function sampleMeanColor(img: ImageLike): [number, number, number] {
  const ctx = get2d(createAnyCanvas(32, 32));
  try {
    ctx.drawImage(img, 0, 0, 32, 32);
    const d = ctx.getImageData(0, 0, 32, 32).data;
    let r = 0, g = 0, b = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i]; g += d[i + 1]; b += d[i + 2];
    }
    return [(r / n) | 0, (g / n) | 0, (b / n) | 0];
  } catch {
    return [40, 40, 50];
  }
}

/**
 * Rapidly converts an existing ImageField into an array of Uint32 character codes.
 * Extremely fast (no canvas read, no tone mapping needed), making it suitable
 * for per-frame animation like text "boiling".
 */
export function imageFieldToCodes(
  field: ImageField,
  grid: GridInfo,
  config: AsciiConfig = {},
  time: number = 0,
  out?: Uint32Array
): Uint32Array {
  const { cols, rows } = grid;
  const n = cols * rows;
  if (!out || out.length < n) out = new Uint32Array(n);
  if (n === 0) return out;

  const ramp = config.ramp || DEFAULT_RAMP;
  const gamma = config.gamma ?? 1.0;
  const dither = config.dither ?? 0;
  const boil = config.boil ?? 0;
  const N = ramp.length - 1;

  const rampCodes = new Uint32Array(ramp.length);
  for (let i = 0; i < ramp.length; i++) rampCodes[i] = ramp.codePointAt(i) || 32;
  const EDGE_CODES = new Uint32Array(4);
  for (let i = 0; i < 4; i++) EDGE_CODES[i] = EDGE_GLYPHS[i].codePointAt(0) || 32;

  const hash = (x: number, y: number, t: number) => {
    return (Math.sin(x * 12.9898 + y * 78.233 + t * 37.719) * 43758.5453) % 1;
  };

  const edges = config.edges ?? false;
  const threshold = config.edgeThreshold ?? 0.35;
  const emptyThreshold = config.emptyThreshold ?? 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (edges) {
        const gx = field.gradXAt(y, x);
        const gy = field.gradYAt(y, x);
        const mag = Math.sqrt(gx * gx + gy * gy);
        if (mag >= threshold) {
          const ax = Math.abs(gx);
          const ay = Math.abs(gy);
          let g: number;
          if (ay <= ax * TAN_22_5) g = 3;
          else if (ax <= ay * TAN_22_5) g = 1;
          else g = gx * gy > 0 ? 4 : 2;
          out[idx] = EDGE_CODES[g - 1];
          continue;
        }
      }

      const lum = field.lumAt(y, x);
      if (lum <= emptyThreshold && emptyThreshold > 0) {
        out[idx] = 32; // space character
        continue;
      }

      let q = Math.pow(1 - lum, gamma) * N;
      if (dither > 0) q += ((BLUE_NOISE_8[(y & 7) * 8 + (x & 7)] + 0.5) / 64 - 0.5) * dither;
      if (boil > 0) {
        const noise = hash(x, y, Math.floor(time * 8)) - 0.5;
        q += noise * boil * N * 2.0;
      }
      
      const qi = Math.floor(q);
      out[idx] = rampCodes[qi < 0 ? 0 : qi > N ? N : qi];
    }
  }
  return out;
}
