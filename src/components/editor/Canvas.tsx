"use client";

import { useRef, useEffect, useLayoutEffect, useCallback, useState } from "react";
import { useEditorStore, animationTime } from "@/lib/store";
import { openImageFile } from "@/lib/open-image";
import { useClientValue } from "@/lib/use-client-value";
import type { IncrementalMaskGrid, MaskDirtyRect } from "@/engine/mask";
import { measureGrid, imageToAscii, sampleImageField, sampleMeanColor, asciiConfigFromScene, gridSampleRect } from "@/engine/ascii";
import { BaseLayer, feedEffects } from "@/engine/base-layer";
import { createEffect } from "@/engine/effects";
import { compositeFrame, fastForwardEffects, collectHoles, holesChanged, punchHoles, type ActiveEffect, type GlowCell } from "@/engine/renderer";
import { drawEffectCells, type EffectCanvasLayout } from "@/engine/effect-canvas";
import type { GridInfo, MaskGrid, ImageField } from "@/engine/effects/types";
import { withSeed } from "@/engine/prng";
import { FramePacer, whenFontReady } from "@/engine/player-core";
import type { GlSceneRenderer } from "@/engine/gl/renderer";
import { packRGB } from "@/engine/cell-buffer";
import { parseColor } from "@/engine/export/video";
import { UploadSimpleIcon } from "@phosphor-icons/react";
import { toast } from "./Toast";
import { clearObjectSelection, warmObjectSelect } from "@/lib/segment/actions";
import { EmptyState } from "./canvas/EmptyState";
import { drawMaskOverlay } from "./canvas/mask-overlay";
import { useCanvasPointer } from "./canvas/useCanvasPointer";
import { useRestoreScene } from "./canvas/useRestoreScene";
import { PerfHud, ViewportInfo } from "./canvas/ViewportHud";

const EMPTY_MASK: MaskGrid = { get: () => 1 };

// scene.ascii fields that change the conversion output (color/opacity/blend
// are style-only, applied via refs without regenerating)
const CONVERSION_KEYS = [
  "ramp", "gamma", "brightness", "contrast", "invert", "autoContrast",
  "edges", "edgeThreshold", "dither", "supersample", "emptyThreshold",
] as const;

const readGlOffInUrl = () => new URLSearchParams(window.location.search).get("gl") === "0";

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const asciiRef = useRef<HTMLPreElement>(null);
  const glowCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskOverlayRef = useRef<HTMLCanvasElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const perfTextRef = useRef<HTMLDivElement>(null);

  const imageUrl = useEditorStore((s) => s.imageUrl);
  // Fine-grained selectors: Canvas only re-renders when these specific fields change.
  // ASCII visual props (opacity, blendMode, color, etc.) are applied via refs elsewhere
  // to bypass React re-renders during slider drags.
  const sceneEffects = useEditorStore((s) => s.scene.effects);
  const sceneSeed = useEditorStore((s) => s.scene.seed);
  const imageOpacity = useEditorStore((s) => s.scene.image.opacity ?? 0.86);
  const playbackDuration = useEditorStore((s) => s.scene.playback.duration);
  const playbackLoop = useEditorStore((s) => s.scene.playback.loop);
  const playbackFps = useEditorStore((s) => s.scene.playback.fps);
  const showAscii = useEditorStore((s) => s.showAscii);
  const showEffects = useEditorStore((s) => s.showEffects);
  const showMask = useEditorStore((s) => s.showMask);
  const showImage = useEditorStore((s) => s.showImage);
  const playing = useEditorStore((s) => s.playing);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const currentTime = useEditorStore((s) => s.currentTime);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const activeTool = useEditorStore((s) => s.activeTool);
  const brushSize = useEditorStore((s) => s.brushSize);
  const initMask = useEditorStore((s) => s.initMask);
  const maskVersion = useEditorStore((s) => s.maskVersion);
  const objectPoints = useEditorStore((s) => s.objectPoints);
  const zoom = useEditorStore((s) => s.zoom);
  const panX = useEditorStore((s) => s.panX);
  const panY = useEditorStore((s) => s.panY);

  const [grid, setGrid] = useState<GridInfo>({ cols: 0, rows: 0, charW: 0, charH: 0, fontSize: 0 });
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [displayRect, setDisplayRect] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [draggingOver, setDraggingOver] = useState(false);
  // WebGL2 is the default renderer; it falls back to 2D automatically if the
  // context can't be created (see the GL lifecycle effect below). ?gl=0 forces
  // the 2D path, and the HUD button flips between them live.
  const glOffInUrl = useClientValue(readGlOffInUrl, false);
  const [glChoice, setGlChoice] = useState<boolean | null>(null);
  const useGl = glChoice ?? !glOffInUrl;

  const imgRef = useRef<HTMLImageElement | null>(null);
  const effectsRef = useRef<ActiveEffect[]>([]);
  const asciiTextRef = useRef<string>("");
  const fieldRef = useRef<ImageField | null>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef(0);
  const lastTimeRef = useRef(0);
  const lastRenderedTimeRef = useRef(0);
  const maskGridRef = useRef<MaskGrid>(EMPTY_MASK);
  const incrementalMaskRef = useRef<IncrementalMaskGrid | null>(null);
  const wasPlayingRef = useRef(false);
  const pauseGuardRef = useRef(0);
  const perfFrames = useRef(0);
  const perfLastUpdate = useRef(0);
  const perfCells = useRef(0);
  const perfGlow = useRef(0);
  // Cached computed style of the base <pre> — reading getComputedStyle every
  // frame forces a style recalc. Invalidated when font metrics/padding change.
  const preStyleRef = useRef<{ font: string; padLeft: number; padTop: number } | null>(null);
  const prevHolesRef = useRef<Set<number>>(new Set());
  const basePunchedRef = useRef(false);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const bgTintRef = useRef(0);
  const glRendererRef = useRef<GlSceneRenderer | null>(null);
  const baseLayerRef = useRef(new BaseLayer());
  const sampleRectRef = useRef<{ sx: number; sy: number; sw: number; sh: number } | null>(null);
  // Bumped per GL renderer: it is created asynchronously, before or after the
  // image and layout are known, so every input re-syncs when it appears
  const [glEpoch, setGlEpoch] = useState(0);
  // Bumped once GL is configured for a new grid, so a paused canvas redraws
  const [glFontVersion, setGlFontVersion] = useState(0);
  const [fontReady, setFontReady] = useState(false);

  useRestoreScene();

  // Rebuild effects when scene effects change
  useEffect(() => {
    const configs = sceneEffects;
    const prev = effectsRef.current;

    // Check if we can reuse existing instances (same types in same order)
    const canReuse = prev.length === configs.length &&
      configs.every((cfg, i) => prev[i] && prev[i].instance.type === cfg.type);

    if (canReuse) {
      // Update params — effects handle init() gracefully (only reset on structural changes)
      effectsRef.current = configs.map((cfg, i) => {
        const existing = prev[i];
        if (grid.cols > 0) existing.instance.init(grid, withSeed(cfg.params, sceneSeed, i));
        return {
          ...existing,
          maskRegion: cfg.maskRegion,
          enabled: cfg.enabled,
          timelineStart: cfg.timeline.start,
          timelineEnd: cfg.timeline.end,
          mode: cfg.timeline.mode ?? "continuous",
          applyToAscii: cfg.applyToAscii ?? false,
        };
      });
    } else {
      // Types changed — recreate all instances
      effectsRef.current = configs.map((cfg, i) => {
        const instance = createEffect(cfg.type);
        if (grid.cols > 0) instance.init(grid, withSeed(cfg.params, sceneSeed, i));
        return {
          instance,
          maskRegion: cfg.maskRegion,
          enabled: cfg.enabled,
          timelineStart: cfg.timeline.start,
          timelineEnd: cfg.timeline.end,
          mode: cfg.timeline.mode ?? "continuous",
          applyToAscii: cfg.applyToAscii ?? false,
        };
      });
    }
    if (asciiTextRef.current) feedEffects(effectsRef.current, asciiTextRef.current, fieldRef.current);
  }, [sceneEffects, sceneSeed, grid]);

  const computeContainRect = useCallback(() => {
    const container = containerRef.current;
    if (!container || !imgRef.current) return;
    const vp = container.getBoundingClientRect();
    const imgW = imgRef.current.naturalWidth;
    const imgH = imgRef.current.naturalHeight;
    if (imgW === 0 || imgH === 0 || vp.width === 0 || vp.height === 0) return;
    const imgAspect = imgW / imgH;
    const vpAspect = vp.width / vp.height;

    let w, h;
    if (imgAspect > vpAspect) {
      w = vp.width;
      h = vp.width / imgAspect;
    } else {
      h = vp.height;
      w = vp.height * imgAspect;
    }

    const x = (vp.width - w) / 2;
    const y = (vp.height - h) / 2;
    setDisplayRect({ x, y, w, h });
  }, []);

  const regenerate = useCallback(() => {
    const img = imgRef.current;
    const pre = asciiRef.current;
    if (!img || !pre) return;

    // Reset padding before measuring so previous centering padding doesn't shrink the grid
    pre.style.padding = "0";

    const g = measureGrid(pre, useEditorStore.getState().scene.ascii.fontSize);
    setGrid(g);

    // Center the grid within the container by applying remainder padding
    pre.style.padding = `${g.padY}px ${g.padX}px`;
    preStyleRef.current = null; // font/padding changed — re-read on next frame

    const cfg = asciiConfigFromScene(useEditorStore.getState().scene.ascii);
    const text = imageToAscii(img, g, cfg);
    pre.textContent = text;
    asciiTextRef.current = text;
    fieldRef.current = sampleImageField(img, g, cfg);
    basePunchedRef.current = false;
    prevHolesRef.current = new Set();

    baseLayerRef.current.set(text, fieldRef.current, g);
    feedEffects(effectsRef.current, text, fieldRef.current);
    // Stable identity: conversion params (ramp included) are read fresh from
    // the store; their changes regenerate via the scene.ascii subscription.
  }, []);

  // Load image
  useEffect(() => {
    if (!imageUrl) return;
    const img = new Image();
    // Only set crossOrigin for remote URLs — data URLs don't need it and it can cause issues
    if (!imageUrl.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onerror = () => {
      console.warn("Failed to load image:", imageUrl.slice(0, 100));
      toast("Couldn't load this scene's image", "warning");
    };
    img.onload = () => {
      imgRef.current = img;
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });

      // Initialize mask if needed
      const store = useEditorStore.getState();
      if (!store.mask || store.mask.width !== img.naturalWidth || store.mask.height !== img.naturalHeight) {
        initMask(img.naturalWidth, img.naturalHeight);
      }

      if (bgRef.current) {
        bgRef.current.style.backgroundImage = `url("${imageUrl}")`;
        const [r, g, b] = sampleMeanColor(img);
        bgRef.current.style.backgroundColor = `rgb(${(r * 0.5) | 0}, ${(g * 0.5) | 0}, ${(b * 0.5) | 0})`;
        bgTintRef.current = packRGB((r * 0.5) | 0, (g * 0.5) | 0, (b * 0.5) | 0);
      }

      computeContainRect(); // regenerates once the new size is on screen
    };
    img.src = imageUrl;
    // computeContainRect/initMask are stable per render and only run
    // inside onload; re-running this effect for them would re-load the image.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl]);

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(computeContainRect);
    obs.observe(el);
    return () => obs.disconnect();
  }, [computeContainRect]);

  // Re-generate ASCII when display rect changes (after computeContainRect commits)
  useEffect(() => {
    if (displayRect.w > 0 && displayRect.h > 0 && imgRef.current) {
      regenerate();
    }
  }, [displayRect, regenerate]);

  // Measure again once the scene's font has loaded; the WebGL glyphs wait for it
  useEffect(() => {
    let cancelled = false;
    whenFontReady(useEditorStore.getState().scene.ascii.fontFamily, () => {
      if (cancelled) return;
      setFontReady(true);
      regenerate();
    });
    return () => { cancelled = true; };
  }, [regenerate]);

  // Apply ASCII visual styles via store subscription + refs (bypasses React re-renders).
  // useLayoutEffect so it runs synchronously before regenerate() ever measures the pre.
  // imageUrl in deps: the pre only exists when imageUrl is set, so we need to re-run
  // this effect after the pre is mounted to set its initial inline styles.
  useLayoutEffect(() => {
    function apply(ascii: ReturnType<typeof useEditorStore.getState>["scene"]["ascii"]) {
      const a = asciiRef.current;
      if (a) {
        a.style.color = ascii.color;
        a.style.opacity = String(ascii.opacity);
        // Blend mode applies to the static ASCII pre only — it blends with the bg image below
        a.style.mixBlendMode = ascii.blendMode;
        a.style.fontFamily = ascii.fontFamily;
        // Font size depends on the canvas size: measureGrid sets it
        a.style.lineHeight = String(ascii.lineHeight);
        a.style.letterSpacing = ascii.letterSpacing;
      }
      preStyleRef.current = null; // styles changed — re-read on next frame
    }
    // Apply whenever the pre is (re)mounted
    apply(useEditorStore.getState().scene.ascii);
    // Subscribe to future changes without causing Canvas re-renders
    return useEditorStore.subscribe((state, prev) => {
      if (state.scene.ascii !== prev.scene.ascii) {
        const oldA = prev.scene.ascii;
        const newA = state.scene.ascii;
        apply(newA);
        // If font metrics or conversion params changed, re-measure grid and regenerate ASCII text
        const metricsChanged = newA.fontFamily !== oldA.fontFamily || newA.fontSize !== oldA.fontSize || newA.lineHeight !== oldA.lineHeight || newA.letterSpacing !== oldA.letterSpacing;
        const convChanged = CONVERSION_KEYS.some((k) => newA[k] !== oldA[k]);
        if (metricsChanged || convChanged) {
          // Defer regenerate to next frame so the inline styles are applied first
          requestAnimationFrame(regenerate);
        }
      }
    });
  }, [imageUrl, regenerate]);

  // GL renderer lifecycle: create/dispose with the toggle; keep font,
  // backdrop, viewport, and scene options in sync.
  useEffect(() => {
    if (!useGl) {
      glRendererRef.current?.dispose();
      glRendererRef.current = null;
      return;
    }
    const canvas = glCanvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    import("@/engine/gl/renderer").then((mod) => {
      if (cancelled) return;
      try {
        glRendererRef.current = new mod.GlSceneRenderer(canvas!);
      } catch (err) {
        console.warn("[txtfx] WebGL2 unavailable, staying on 2D renderer:", err);
        setGlChoice(false);
        return;
      }
      if (cancelled) {
        glRendererRef.current?.dispose();
        glRendererRef.current = null;
        return;
      }
      setGlEpoch((v) => v + 1); // the sync effects below configure it
    });
    return () => {
      cancelled = true;
      glRendererRef.current?.dispose();
      glRendererRef.current = null;
    };
  }, [useGl, imageUrl]);

  // Sync GL inputs — each in its own effect with REAL deps. (A dep-less
  // version of this ran on every perf-HUD re-render and rebuilt the glyph
  // atlas twice a second, costing ~2fps in GL mode.)
  const syncGlOptions = useCallback(() => {
    const renderer = glRendererRef.current;
    if (!renderer) return;
    const ascii = useEditorStore.getState().scene.ascii;
    const parsed = parseColor(ascii.color) ?? [220, 230, 255, 0.38];
    renderer.setSceneOptions({
      baseColor: packRGB(parsed[0], parsed[1], parsed[2]),
      baseAlpha: useEditorStore.getState().showAscii ? parsed[3] * (ascii.opacity ?? 1) : 0,
      blendMode: ascii.blendMode || "screen",
      // Image-dim setting: image at `opacity` over the dark mean-color tint
      backdropOpacity: useEditorStore.getState().scene.image.opacity ?? 0.86,
      backdropTint: bgTintRef.current,
    });
  }, []);

  useEffect(() => {
    const renderer = glRendererRef.current;
    if (!useGl || !renderer || displayRect.w === 0) return;
    renderer.setViewport(displayRect.w, displayRect.h, window.devicePixelRatio || 1);
  }, [useGl, glEpoch, displayRect]);

  useEffect(() => {
    const renderer = glRendererRef.current;
    if (!useGl || !renderer || !fontReady || grid.cols === 0 || !asciiRef.current) return;
    const family = getComputedStyle(asciiRef.current).fontFamily || "monospace";
    renderer.setFont({
      fontSize: grid.fontSize,
      fontFamily: family,
      charW: grid.charW,
      charH: grid.charH,
      dpr: window.devicePixelRatio || 1,
    });
    setGlFontVersion((v) => v + 1);
  }, [useGl, glEpoch, grid, fontReady]);

  useEffect(() => {
    const renderer = glRendererRef.current;
    if (!useGl || !renderer || !imgRef.current) return;
    renderer.setBackdrop(showImage ? imgRef.current : null);
  }, [useGl, glEpoch, showImage, imageUrl, displayRect]);

  useEffect(() => {
    if (!useGl) return;
    syncGlOptions();
    // Keep GL options live for slider drags (which bypass React via the store)
    return useEditorStore.subscribe((state, prev) => {
      if (
        state.scene.ascii !== prev.scene.ascii ||
        state.scene.image !== prev.scene.image ||
        state.showAscii !== prev.showAscii
      ) {
        syncGlOptions();
      }
    });
  }, [useGl, glEpoch, showAscii, displayRect, syncGlOptions]);

  /** One frame through whichever renderer is active. */
  function renderComposite(dt: number, now: number) {
    const currentMask = maskGridRef.current;
    if (useGl && glRendererRef.current) {
      const renderer = glRendererRef.current;
      const result = compositeFrame(effectsRef.current, dt, now, currentMask, grid, asciiTextRef.current, {
        buildText: false,
        exposeBuffers: true,
        collectCells: false,
      });
      perfCells.current = result.glowCount;
      if (result.buffers && !renderer.isContextLost()) {
        const baseLayer = baseLayerRef.current;
        const baseCodes = baseLayer.codesAt(useEditorStore.getState().scene.ascii, now);
        renderer.renderFrame({
          grid, baseCodes, baseVersion: baseLayer.version, composite: result.buffers, showEffects,
        });
      }
      return;
    }
    const result = compositeFrame(effectsRef.current, dt, now, currentMask, grid, asciiTextRef.current, { buildText: false });
    perfCells.current = result.glowCount;
    renderGlow(result.glowCells, result.glowCount);
  }

  // (Re)build the mask grid on structural changes (clear, undo, restore,
  // grid/image resize). Brush strokes update it incrementally in paintStroke
  // and only bump maskVersion at stroke END — the full O(image) rebuild per
  // pointermove was what made painting on large images laggy.
  useEffect(() => {
    const m = useEditorStore.getState().mask;
    if (m && grid.cols > 0 && imgSize.w > 0) {
      const sr = gridSampleRect(grid, imgSize.w, imgSize.h);
      sampleRectRef.current = sr;
      incrementalMaskRef.current = m.createIncrementalGrid(grid, imgSize.w, imgSize.h, sr);
      maskGridRef.current = incrementalMaskRef.current;
    }
  }, [maskVersion, grid, imgSize]);

  const redrawMaskOverlay = useCallback((region?: MaskDirtyRect) => {
    if (!maskOverlayRef.current) return;
    drawMaskOverlay(maskOverlayRef.current, useEditorStore.getState().mask, displayRect, sampleRectRef.current, region);
  }, [displayRect]);

  // Full overlay redraw on structural changes (toggle, stroke end, resize)
  useEffect(() => {
    redrawMaskOverlay();
  }, [showMask, maskVersion, displayRect, redrawMaskOverlay]);

  // Fast-forward effects from time 0 to targetTime by simulating in steps
  function simulateToTime(targetTime: number) {
    // Read CURRENT configs from store, not from stale closure.
    // The animation loop's tick() captures this function from an old render,
    // so sceneEffects might be outdated if the user changed params during playback.
    const state = useEditorStore.getState();
    const configs = state.scene.effects;
    // Re-init with current params, then reset to the exact seeded t=0 state —
    // the subsequent fixed-step replay is fully deterministic, so scrubbing
    // to the same time always shows the same frame.
    for (let i = 0; i < effectsRef.current.length && i < configs.length; i++) {
      effectsRef.current[i].instance.init(grid, withSeed(configs[i].params, state.scene.seed, i));
      effectsRef.current[i].instance.reset();
    }
    if (asciiTextRef.current) feedEffects(effectsRef.current, asciiTextRef.current, fieldRef.current);

    fastForwardEffects(effectsRef.current, targetTime, maskGridRef.current);
  }

  function getEffectLayout(): EffectCanvasLayout | null {
    const pre = asciiRef.current;
    if (!pre) return null;
    if (!preStyleRef.current) {
      const style = getComputedStyle(pre);
      preStyleRef.current = {
        font: style.font || `${grid.fontSize}px monospace`,
        padLeft: parseFloat(style.paddingLeft) || 0,
        padTop: parseFloat(style.paddingTop) || 0,
      };
    }
    const cached = preStyleRef.current;
    return {
      padLeft: cached.padLeft,
      padTop: cached.padTop,
      charW: grid.charW,
      charH: grid.charH,
      font: cached.font,
      glowScale: grid.glowScale,
    };
  }

  function renderGlow(glowCells: GlowCell[], count: number) {
    const canvas = glowCanvasRef.current;
    if (!canvas) return;
    if (displayRect.w === 0 || displayRect.h === 0) return;
    const pre = asciiRef.current;

    const dpr = window.devicePixelRatio || 1;
    const w = displayRect.w;
    const h = displayRect.h;
    const newW = Math.round(w * dpr);
    const newH = Math.round(h * dpr);
    if (canvas.width !== newW || canvas.height !== newH) {
      canvas.width = newW;
      canvas.height = newH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // applyToAscii cells punch holes in the base <pre>. Diffed: the DOM is
    // only touched on frames where the hole set actually changed.
    const holes = showEffects ? collectHoles(glowCells, count, grid.cols) : new Set<number>();
    if (holesChanged(prevHolesRef.current, holes)) {
      prevHolesRef.current = holes;
      if (pre && asciiTextRef.current) {
        if (holes.size > 0) {
          pre.textContent = punchHoles(asciiTextRef.current.split("\n"), holes, grid.cols, grid.rows);
          basePunchedRef.current = true;
        } else if (basePunchedRef.current) {
          pre.textContent = asciiTextRef.current;
          basePunchedRef.current = false;
        }
      }
    }

    if (count === 0 || !showEffects) return;

    // All effect glyphs render on the canvas (same as the export pipeline) —
    // the old per-cell <span> + text-shadow DOM overlay was the editor's
    // single largest frame cost.
    const layout = getEffectLayout();
    if (layout) drawEffectCells(ctx, glowCells, count, layout);
  }

  // Animation loop
  useEffect(() => {
    if (!playing) {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      return;
    }
    // Respect reduced-motion: render a single static frame instead of animating
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      if (grid.cols > 0) renderComposite(0, currentTime);
      return;
    }
    wasPlayingRef.current = true;
    let isMounted = true;

    // Resume from current position without re-simulating (effects already have correct state)
    const resumeFrom = useEditorStore.getState().currentTime;
    startTimeRef.current = performance.now() - resumeFrom * 1000;
    lastTimeRef.current = resumeFrom;
    perfFrames.current = 0;
    perfLastUpdate.current = performance.now();

    const duration = playbackDuration;
    const loop = playbackLoop;
    const pacer = new FramePacer(playbackFps); // 0 = uncapped (vsync)

    function tick() {
      try {
        const wallNow = performance.now();
        if (!pacer.due(wallNow)) {
          animRef.current = requestAnimationFrame(tick);
          return;
        }

        const elapsed = (wallNow - startTimeRef.current) / 1000;
        let now = elapsed;
        if (loop && duration > 0) {
          now = elapsed % duration;
        }

        // Detect loop wrap and re-initialize effects
        let loopWrapped = false;
        if (now < lastTimeRef.current) {
          simulateToTime(now);
          loopWrapped = true;
        }

        if (!loop && now > duration) {
          useEditorStore.getState().setPlaying(false);
          useEditorStore.getState().setCurrentTime(duration);
          return;
        }

        const dt = loopWrapped ? 0 : Math.min(0.05, Math.abs(now - lastTimeRef.current));
        lastTimeRef.current = now;
        lastRenderedTimeRef.current = now;
        animationTime.current = now;

        if (grid.cols > 0) {
          const renderStart = performance.now();
          renderComposite(dt, now);
          perfGlow.current += performance.now() - renderStart;
        }

        // Update perf overlay (~2x/sec to avoid overhead)
        perfFrames.current++;
        const perfNow = performance.now();
        if (perfNow - perfLastUpdate.current > 500) {
          const fps = Math.round(perfFrames.current / ((perfNow - perfLastUpdate.current) / 1000));
          // render = actual simulate+draw cost; the rest of the frame interval is idle/vsync
          const renderMs = (perfGlow.current / perfFrames.current).toFixed(1);
          perfFrames.current = 0;
          perfGlow.current = 0;
          perfLastUpdate.current = perfNow;
          if (perfTextRef.current) {
            perfTextRef.current.textContent = `${fps} fps · render ${renderMs}ms · ${perfCells.current} cells`;
          }
        }
      } catch (err) {
        console.error("[txtfx] animation tick error:", err);
      }

      // ALWAYS schedule next frame, even on error, so one bad frame doesn't kill the loop
      animRef.current = requestAnimationFrame(tick);
    }

    const perfLabel = perfTextRef.current;
    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      if (perfLabel) perfLabel.textContent = "paused";
      // Sync store to exact last rendered time when stopping playback.
      // This runs before the paused effect, so currentTime will be accurate.
      if (isMounted) {
        setCurrentTime(lastRenderedTimeRef.current);
        animationTime.current = lastRenderedTimeRef.current;
      }
      isMounted = false;
    };
    // currentTime/simulateToTime/renderGlow/setCurrentTime are read via refs or
    // store getState inside the loop; depending on them would restart the
    // animation loop every frame and break resume-from-pause.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, grid, playbackDuration, playbackLoop, playbackFps, useGl]);

  // When scrubbing while paused or editing effects while paused, re-render.
  useEffect(() => {
    if (playing) return;
    if (grid.cols <= 0) return;

    // Just transitioned from playing → paused: effects already have correct state
    // from the last animation frame. Don't re-simulate. Guard subsequent renders
    // caused by the store time sync in the animation loop cleanup.
    if (wasPlayingRef.current) {
      wasPlayingRef.current = false;
      pauseGuardRef.current = 2;
      return;
    }
    if (pauseGuardRef.current > 0) {
      pauseGuardRef.current--;
      return;
    }

    // Only re-simulate if time actually changed (user scrubbed).
    // Effect-param changes (toggle applyToAscii, color tweak) should just re-render
    // at the current time without re-simulating, which would re-randomize state.
    const timeDelta = Math.abs(currentTime - lastRenderedTimeRef.current);
    if (timeDelta > 0.01) {
      simulateToTime(currentTime);
      lastRenderedTimeRef.current = currentTime;
    }

    // Re-render current state (dt=0 so no state advancement)
    renderComposite(0, currentTime);
    // renderGlow/simulateToTime are recreated each render but behaviorally
    // stable; including them would re-simulate (and re-randomize) on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, currentTime, grid, sceneEffects, useGl, glFontVersion]);

  // A seed reroll re-randomizes every effect's stream. Re-simulate to the
  // current playhead so the preview updates in place — otherwise the effects
  // snap back to their t=0 state (the rebuild effect re-inits them) and only
  // "jump" to the correct frame on the next timeline scrub.
  const prevSeedRef = useRef(sceneSeed);
  useEffect(() => {
    if (prevSeedRef.current === sceneSeed) return;
    prevSeedRef.current = sceneSeed;
    if (grid.cols <= 0 || effectsRef.current.length === 0) return;
    const t = playing ? animationTime.current : currentTime;
    simulateToTime(t);
    lastRenderedTimeRef.current = t;
    // When playing, the running tick() advances from this freshly-simulated
    // state on its next frame; when paused, draw it now.
    if (!playing) renderComposite(0, t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneSeed, grid, playing]);

  // Auto-play when effects are added
  useEffect(() => {
    if (sceneEffects.length > 0 && imageUrl && !playing) {
      setPlaying(true);
    }
    // Deliberately NOT depending on `playing`: this should fire only when an
    // effect is added or the image changes, not re-trigger on pause.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneEffects.length, imageUrl]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (useEditorStore.getState().scene.effects.length > 0) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  // Object select: download the model and encode the image ahead of the first
  // click. Leaving the tool or changing image finishes the current object.
  useEffect(() => {
    if (activeTool !== "object-select") return;
    const img = imgRef.current;
    if (img && imgSize.w > 0) warmObjectSelect(img);
    return () => clearObjectSelection();
  }, [activeTool, imageUrl, imgSize]);

  // Drag and drop
  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDraggingOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDraggingOver(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDraggingOver(false);

    void openImageFile(e.dataTransfer.files?.[0]);
  }

  const { brushCircleRef, isBrush, handlers } = useCanvasPointer({
    canvasRef, imgRef, sampleRectRef, incrementalMaskRef, imgSize, displayRect, redrawMaskOverlay,
  });
  const cursor = activeTool === "pan" ? "grab"
    : isBrush ? "none"
    : activeTool === "object-select" ? "crosshair"
    : undefined;
  const brushDiameter = Math.round(brushSize * 2 * zoom);

  return (
    <main
      id="viewport"
      className="viewport"
      ref={containerRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{ cursor }}
    >
      {draggingOver && (
        <div className="drop-overlay">
          <UploadSimpleIcon size={48} weight="thin" />
          <div className="drop-overlay-text">Drop image here</div>
        </div>
      )}

      {!imageUrl ? (
        <EmptyState />
      ) : (
        <div
          ref={canvasRef}
          className="viewport-canvas"
          style={{
            position: "absolute",
            left: displayRect.x,
            top: displayRect.y,
            width: displayRect.w,
            height: displayRect.h,
            transform: `scale(${zoom}) translate(${panX}px, ${panY}px)`,
            transformOrigin: "center center",
          }}
          {...handlers}
        >
          <div
            ref={bgRef}
            className="hero-bg"
            style={{
              position: "absolute",
              inset: 0,
              backgroundSize: "100% 100%",
              backgroundPosition: "center",
              opacity: imageOpacity,
              visibility: showImage && !useGl ? "visible" : "hidden",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `
                radial-gradient(at left top, rgba(0,0,0,0.45), transparent 50%),
                radial-gradient(at right top, rgba(0,0,0,0.45), transparent 50%),
                radial-gradient(at left bottom, rgba(0,0,0,0.45), transparent 50%),
                radial-gradient(at right bottom, rgba(0,0,0,0.45), transparent 50%)
              `,
            }}
          />
          <pre
            ref={asciiRef}
            className="ascii-overlay"
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 2,
              visibility: showAscii && !useGl ? "visible" : "hidden",
            }}
          />
          <canvas
            ref={glowCanvasRef}
            className="ascii-glow"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              zIndex: 4,
              pointerEvents: "none",
              visibility: showEffects && !useGl ? "visible" : "hidden",
            }}
          />
          <canvas
            ref={glCanvasRef}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              zIndex: 2,
              pointerEvents: "none",
              visibility: useGl ? "visible" : "hidden",
            }}
          />
          <canvas
            ref={maskOverlayRef}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              zIndex: 5,
              pointerEvents: "none",
              visibility: showMask ? "visible" : "hidden",
            }}
          />
          {activeTool === "object-select" && objectPoints.map((p, i) => (
            <div
              key={i}
              className={`object-point ${p.positive ? "object-point--include" : "object-point--exclude"}`}
              aria-hidden="true"
              style={{ left: `${p.rx * 100}%`, top: `${p.ry * 100}%` }}
            />
          ))}
        </div>
      )}

      {imageUrl && (
        <ViewportInfo imgSize={imgSize} grid={grid} useGl={useGl} onToggleGl={() => setGlChoice(!useGl)} />
      )}
      <PerfHud textRef={perfTextRef} />
      {isBrush && (
        <div
          ref={brushCircleRef}
          className="brush-circle"
          aria-hidden="true"
          style={{
            width: brushDiameter,
            height: brushDiameter,
          }}
        />
      )}
    </main>
  );
}
