import { createEffect } from "./effects";
import type { GridInfo, MaskGrid } from "./effects/types";
import { compositeFrame, collectHoles, fastForwardEffects, holesChanged, punchHoles, type ActiveEffect } from "./renderer";
import { asciiConfigFromScene, gridSampleRect, imageToAscii, measureGrid, sampleImageField, sampleMeanColor } from "./ascii";
import { BaseLayer, feedEffects } from "./base-layer";
import { packRGB } from "./cell-buffer";
import { drawEffectCells } from "./effect-canvas";
import { createPlayerLoop, PlaybackClock, debounce, FramePacer, shouldRun } from "./player-core";
import { withSeed } from "./prng";
import { GlSceneRenderer } from "./gl/renderer";
import { parseCssColorPacked } from "./effects/color-util";
import { normalizeToCanvasSource, type AnyCanvas } from "./canvas-util";
import type { EffectConfig, SceneData } from "./scene";

// The scene data is injected by the export template
declare const SCENE: Omit<SceneData, "effects"> & {
  effects: Array<Omit<EffectConfig, "timeline"> & {
    // Legacy scenes stored timeline.loop instead of timeline.mode
    timeline: { start: number; end: number | null; loop?: boolean; mode?: "continuous" | "one-shot" };
  }>;
};

/** Embeds share the page with other content: cap retina rendering at 2x. */
const MAX_DPR = 2;
/** Longest wait for the scene's web font before measuring with the fallback. */
const FONT_TIMEOUT_MS = 1500;

(function () {
  const A = document.getElementById("A") as HTMLPreElement;
  const F = document.getElementById("F") as HTMLPreElement;
  const G = document.getElementById("G") as HTMLCanvasElement;
  const GLC = document.getElementById("GLC") as HTMLCanvasElement | null;
  const bg = document.getElementById("bg") as HTMLDivElement;
  if (!A || !F) return;

  // WebGL renderer (one canvas replaces bg/base/effects/glow layers).
  // Browsers without WebGL2 keep the DOM+2D-canvas path below.
  let glr: GlSceneRenderer | null = null;
  if (GLC) {
    try {
      glr = new GlSceneRenderer(GLC);
      // A is still MEASURED for the grid (getBoundingClientRect) — hide it with
      // visibility so its geometry survives; display:none would zero the rect.
      A.style.visibility = "hidden";
      F.style.visibility = "hidden";
      for (const el of [G, bg, document.querySelector(".vig") as HTMLElement | null]) {
        if (el) el.style.display = "none";
      }
    } catch {
      glr = null;
      GLC.style.display = "none";
    }
  }

  // Apply styles
  const s = SCENE.ascii;
  const ps = `font-family:${s.fontFamily};line-height:${s.lineHeight};letter-spacing:${s.letterSpacing}`;
  A.setAttribute("style", A.getAttribute("style") + ";" + ps + ";color:" + s.color + ";opacity:" + s.opacity);
  F.setAttribute("style", F.getAttribute("style") + ";" + ps);
  if (SCENE.image.data && bg) {
    bg.style.backgroundImage = `url("${SCENE.image.data}")`;
    bg.style.opacity = String(SCENE.image.opacity ?? 0.86);
  }

  // The grid that fits the container, centered like the editor and exports
  let grid: GridInfo = { cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 };
  function measure() {
    A.style.padding = "0";
    grid = measureGrid(A, SCENE.ascii.fontSize);
    F.style.fontSize = A.style.fontSize;
    A.style.padding = F.style.padding = `${grid.padY}px ${grid.padX}px`;
  }

  // Convert the image with the same code and settings as the editor
  let baseText = "";
  let srcImage: AnyCanvas | null = null;
  let backdropTint = 0x0a0a0e;
  const baseLayer = new BaseLayer();

  function loadImage(cb: () => void) {
    if (!SCENE.image.data) { cb(); return; }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      srcImage = normalizeToCanvasSource(img);
      const [r, g, b] = sampleMeanColor(srcImage);
      backdropTint = packRGB((r * 0.5) | 0, (g * 0.5) | 0, (b * 0.5) | 0) & 0xffffff;
      cb();
    };
    // A missing image must not take the effects down with it
    img.onerror = () => cb();
    img.src = SCENE.image.data;
  }

  function convert() {
    const config = asciiConfigFromScene(SCENE.ascii);
    baseText = srcImage ? imageToAscii(srcImage, grid, config) : "";
    const field = srcImage ? sampleImageField(srcImage, grid, config) : null;
    baseLayer.set(baseText, field, grid);
    feedEffects(activeEffects, baseText, field);
    A.textContent = baseText;
  }

  // Mask: decode the PNG once, then downsample it for each grid
  const emptyMask: MaskGrid = { get: () => 1 };
  let maskGrid: MaskGrid = emptyMask;
  let maskPixels: ImageData | null = null;

  function loadMask(cb: () => void) {
    if (!SCENE.mask?.data) { cb(); return; }
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = img.naturalWidth;
      cv.height = img.naturalHeight;
      const cx = cv.getContext("2d")!;
      cx.drawImage(img, 0, 0);
      maskPixels = cx.getImageData(0, 0, cv.width, cv.height);
      cb();
    };
    img.onerror = () => cb();
    img.src = SCENE.mask.data;
  }

  function buildMaskGrid() {
    if (!maskPixels) return;
    const { data, width: maskW, height: maskH } = maskPixels;
    const { cols, rows } = grid;
    // Average the mask per cell over the same cover-cropped rect the ASCII
    // converter samples, so the regions line up with the picture.
    const { sx, sy, sw, sh } = gridSampleRect(grid, maskW, maskH);
    const cellW = sw / cols;
    const cellH = sh / rows;
    const values = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = Math.floor(sx + c * cellW);
        const y0 = Math.floor(sy + r * cellH);
        const x1 = Math.min(Math.floor(sx + (c + 1) * cellW), maskW);
        const y1 = Math.min(Math.floor(sy + (r + 1) * cellH), maskH);
        let sum = 0, count = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            sum += data[(y * maskW + x) * 4]; // red channel
            count++;
          }
        }
        values[r * cols + c] = count > 0 ? sum / count / 255 : 1;
      }
    }
    maskGrid = {
      get(row: number, col: number): number {
        if (row < 0 || row >= rows || col < 0 || col >= cols) return 1;
        return values[row * cols + col];
      },
    };
  }

  // Init effects from scene config
  let activeEffects: ActiveEffect[] = [];

  function initEffects() {
    activeEffects = [];
    for (let i = 0; i < SCENE.effects.length; i++) {
      const cfg = SCENE.effects[i];
      if (!cfg.enabled) continue;
      try {
        const instance = createEffect(cfg.type);
        instance.init(grid, withSeed(cfg.params || {}, SCENE.seed, i));
        activeEffects.push({
          instance,
          maskRegion: cfg.maskRegion || "both",
          enabled: true,
          timelineStart: cfg.timeline.start,
          timelineEnd: cfg.timeline.end,
          // Legacy scenes stored timeline.loop instead of timeline.mode
          mode: cfg.timeline.mode ?? ((cfg.timeline.loop ?? true) ? "continuous" : "one-shot"),
          applyToAscii: cfg.applyToAscii ?? false,
        });
      } catch { /* unknown effect type -- skip */ }
    }
  }

  // Frame state — DOM writes happen ONLY when content actually changed.
  // (Unconditional textContent writes re-layout the whole <pre> every frame.)
  let baseLines: string[] = [];
  let lastFText = "";
  let prevHoles = new Set<number>();
  let glyphFont = "12px monospace";

  function refreshLayoutCache() {
    glyphFont = getComputedStyle(A).font || `${grid.fontSize}px ${SCENE.ascii.fontFamily}`;
  }

  let glReady = false;
  function configureGl() {
    if (!glr || !GLC) return;
    const wrap = GLC.parentElement!;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    glr.setViewport(rect.width, rect.height, dpr);
    const family = getComputedStyle(A).fontFamily || SCENE.ascii.fontFamily;
    glr.setFont({ fontSize: grid.fontSize, fontFamily: family, charW: grid.charW, charH: grid.charH, dpr });
    glr.setBackdrop(srcImage);
    const parsed = parseCssColorPacked(SCENE.ascii.color) ?? { packed: 0xffdce6ff, alpha: 0.38 };
    glr.setSceneOptions({
      baseColor: parsed.packed,
      baseAlpha: parsed.alpha * (SCENE.ascii.opacity ?? 1),
      blendMode: SCENE.ascii.blendMode || "screen",
      // Image-dim setting over the picture's own dark mean color
      backdropOpacity: SCENE.image.opacity ?? 0.86,
      backdropTint,
    });
    glReady = true;
  }

  function renderFrame(dt: number, t: number) {
    if (glr && glReady) {
      const result = compositeFrame(activeEffects, dt, t, maskGrid, grid, baseText, {
        buildText: false,
        exposeBuffers: true,
        collectCells: false,
      });
      if (result.buffers && !glr.isContextLost()) {
        const baseCodes = baseLayer.codesAt(SCENE.ascii, t);
        glr.renderFrame({ grid, baseCodes, baseVersion: baseLayer.version, composite: result.buffers });
      }
      return;
    }
    const result = compositeFrame(activeEffects, dt, t, maskGrid, grid, baseText, { textExcludesColored: true });

    if (result.text !== lastFText) {
      lastFText = result.text;
      F.textContent = result.text;
    }

    const holes = collectHoles(result.glowCells, result.glowCount, grid.cols);
    if (holesChanged(prevHoles, holes)) {
      prevHoles = holes;
      A.textContent = holes.size > 0 ? punchHoles(baseLines, holes, grid.cols, grid.rows) : baseText;
    }

    if (!G) return;
    if (result.glowCount > 0) {
      const dpr = window.devicePixelRatio || 1;
      const rect = G.parentElement!.getBoundingClientRect();
      const newW = Math.round(rect.width * dpr);
      const newH = Math.round(rect.height * dpr);
      if (G.width !== newW || G.height !== newH) {
        G.width = newW; G.height = newH;
        G.style.width = rect.width + "px"; G.style.height = rect.height + "px";
      }
      const ctx = G.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, rect.width, rect.height);
        drawEffectCells(ctx, result.glowCells, result.glowCount, {
          padLeft: grid.padX ?? 0, padTop: grid.padY ?? 0, charW: grid.charW, charH: grid.charH, font: glyphFont, glowScale: grid.glowScale,
        });
      }
    } else if (G.width !== 0) {
      G.width = 0; G.height = 0;
    }
  }

  // Animation. PlaybackClock excludes hidden/off-screen periods so scene time
  // resumes where it left off; createPlayerLoop guarantees a single rAF chain.
  const clock = new PlaybackClock(performance.now());
  const pacer = new FramePacer(SCENE.playback.fps || 30);
  let lastT = 0;

  function tick() {
    const dur = SCENE.playback.duration;
    const loopPlayback = SCENE.playback.loop;
    const nowMs = performance.now();
    if (!pacer.due(nowMs)) return;

    const el = clock.elapsed(nowMs) / 1000;
    if (!loopPlayback && el >= dur) {
      renderFrame(0, dur);
      playerLoop.stop();
      return;
    }
    const t = loopPlayback && dur > 0 ? el % dur : Math.min(el, dur);
    if (t < lastT - 0.1) {
      // Loop wrap: reset() restores the exact t=0 state (seeded), so every
      // pass of the loop plays identically — no re-randomization.
      for (const fx of activeEffects) fx.instance.reset();
      lastT = 0;
    }
    const dt = Math.min(0.05, Math.abs(t - lastT));
    lastT = t;
    renderFrame(dt, t);
  }

  const playerLoop = createPlayerLoop(tick);
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let intersecting = true;

  // Single decision point for whether the loop runs: reduced motion renders
  // one static frame; hidden tab or off-screen player pauses (and the clock
  // stops with it, so playback resumes seamlessly).
  function gate() {
    if (reducedMotionQuery.matches) {
      playerLoop.stop();
      renderFrame(0, lastT);
      return;
    }
    if (shouldRun(!document.hidden, intersecting)) {
      clock.resume(performance.now());
      playerLoop.start();
    } else {
      clock.pause(performance.now());
      playerLoop.stop();
    }
  }

  /** (Re)builds everything that depends on the container size, playing from `at`. */
  function layout(at: number) {
    measure();
    initEffects();
    convert();
    buildMaskGrid();
    baseLines = baseText ? baseText.split("\n") : [];
    refreshLayoutCache();
    configureGl();
    lastFText = "";
    prevHoles = new Set();
    fastForwardEffects(activeEffects, at, maskGrid);
    lastT = at;
    clock.restart(performance.now() - at * 1000);
    gate();
  }

  document.addEventListener("visibilitychange", gate);
  if (typeof IntersectionObserver !== "undefined") {
    const observer = new IntersectionObserver((entries) => {
      intersecting = entries[0]?.isIntersecting ?? true;
      gate();
    });
    observer.observe(A.parentElement || A);
  }
  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", gate);
  }

  // Resizing keeps the playhead. Phones fire resize whenever the URL bar
  // slides, so ignore events that leave the player's own box unchanged.
  let laidOutSize = "";
  const sizeKey = () => {
    const { width, height } = A.parentElement!.getBoundingClientRect();
    return `${width}x${height}@${window.devicePixelRatio}`;
  };
  const handleResize = debounce(() => {
    const size = sizeKey();
    if (size === laidOutSize) return;
    laidOutSize = size;
    layout(lastT);
  }, 150);

  // Glyphs are measured and rasterized once, so give the web font a chance to
  // arrive first — but never let a slow or blocked font hold up the scene.
  function whenFontReady(cb: () => void) {
    let done = false;
    const once = () => { if (!done) { done = true; cb(); } };
    setTimeout(once, FONT_TIMEOUT_MS);
    if (!document.fonts?.load) { once(); return; }
    document.fonts.load(`700 12px ${SCENE.ascii.fontFamily}`).then(once, once);
  }

  whenFontReady(() => loadImage(() => loadMask(() => {
    laidOutSize = sizeKey();
    layout(0);
    window.addEventListener("resize", handleResize);
  })));
})();
