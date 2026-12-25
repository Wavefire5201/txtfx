"use client";

import { create } from "zustand";
import { type SceneData, type EffectConfig, createDefaultScene } from "@/engine/scene";
import type { EffectType, MaskRegion } from "@/engine/effects/types";
import { Mask } from "@/engine/mask";
import { saveState } from "@/lib/cache";
import { normalizeScene, uniqueEffectId, type RawScene } from "@/lib/normalize-scene";
import { clearGlowCache } from "@/engine/glow-cache";
import type { SegmentPoint } from "@/lib/segment/protocol";

type Tool = "select" | "brush-fg" | "brush-bg" | "pan" | "object-select";

export type CompactPanel = "tools" | "style" | "effects" | "timeline";

/** An object-select click: image pixels for the model, plus its position
 * relative to the displayed canvas (0..1) for drawing the marker. */
export type ObjectPoint = SegmentPoint & { rx: number; ry: number };

/** Background model work (download / inference) shown in the tool panel. */
export interface SegmentStatus {
  label: string;
  /** 0..1 while downloading, null when indeterminate */
  progress: number | null;
}

interface EditorState {
  // Scene
  scene: SceneData;
  /** Loads a scene from any source; see normalizeScene for what gets repaired. */
  setScene: (scene: RawScene) => void;
  updateAscii: (updates: Partial<SceneData["ascii"]>) => void;
  updateImage: (updates: Partial<SceneData["image"]>) => void;
  updatePlayback: (updates: Partial<SceneData["playback"]>) => void;
  setSeed: (seed: number) => void;

  // Image
  imageUrl: string | null;
  setImageUrl: (url: string) => void;

  // Effects
  addEffect: (type: EffectType) => void;
  removeEffect: (id: string) => void;
  clearEffects: () => void;
  toggleEffect: (id: string) => void;
  updateEffect: (id: string, updates: Partial<EffectConfig>) => void;
  updateEffectParams: (id: string, params: Record<string, unknown>) => void;
  reorderEffect: (fromIndex: number, toIndex: number) => void;

  // Mask
  mask: Mask | null;
  initMask: (width: number, height: number) => void;
  setMask: (mask: Mask) => void;
  /** Drops the mask entirely; the next image starts with a fresh one. */
  clearMask: () => void;
  maskVersion: number;
  bumpMaskVersion: () => void;
  maskFeather: number;
  setMaskFeather: (feather: number) => void;
  brushSize: number;
  setBrushSize: (size: number) => void;
  /** Click points of the object currently being selected (image pixels) */
  objectPoints: ObjectPoint[];
  setObjectPoints: (points: ObjectPoint[]) => void;
  segmentStatus: SegmentStatus | null;
  setSegmentStatus: (status: SegmentStatus | null) => void;

  // Tools
  activeTool: Tool;
  setActiveTool: (tool: Tool) => void;

  // Playback
  playing: boolean;
  currentTime: number;
  setPlaying: (playing: boolean) => void;
  setCurrentTime: (time: number) => void;

  // Layers
  showMask: boolean;
  showAscii: boolean;
  showEffects: boolean;
  showImage: boolean;
  toggleLayer: (layer: "mask" | "ascii" | "effects" | "image") => void;

  // Zoom
  zoom: number;
  setZoom: (zoom: number) => void;

  // Pan
  panX: number;
  panY: number;
  setPan: (x: number, y: number) => void;

  // UI
  expandedEffects: Set<string>;
  toggleExpandEffect: (id: string) => void;

  // Panel collapse
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;

  /** The open tab of the compact (phone/tablet) layout; null = sheet closed. */
  compactPanel: CompactPanel | null;
  setCompactPanel: (panel: CompactPanel | null) => void;

  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;

  // Timeline collapse
  timelineCollapsed: boolean;
  toggleTimeline: () => void;

  // Undo/Redo
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const MAX_HISTORY = 50;
/** Scene edits closer together than this (a slider drag) undo as one step. */
const COALESCE_MS = 400;

interface MaskSnapshot { data: Uint8Array; width: number; height: number }

interface HistoryEntry {
  /** Scenes are updated immutably, so holding the reference is a snapshot. */
  scene: SceneData;
  mask?: MaskSnapshot;
}

let _history: HistoryEntry[] = [];
let _historyIndex = -1;
let _skipHistory = false;
let _lastSceneEditAt = -Infinity;

// Masks are one byte per image pixel (12 MB for a phone photo) and painted in
// place. Entries share a snapshot until the mask actually changes; copying it
// for every scene edit made a slider drag allocate hundreds of megabytes.
let _maskSnapshot: { mask: Mask; version: number; snapshot: MaskSnapshot } | null = null;

function snapshotMask(mask: Mask | null, version: number): MaskSnapshot | undefined {
  if (!mask) return undefined;
  if (_maskSnapshot?.mask !== mask || _maskSnapshot.version !== version) {
    const snapshot = { data: new Uint8Array(mask.data), width: mask.width, height: mask.height };
    _maskSnapshot = { mask, version, snapshot };
  }
  return _maskSnapshot.snapshot;
}

function pushHistory(entry: HistoryEntry) {
  _history = _history.slice(0, _historyIndex + 1); // drop redo states
  _history.push(entry);
  if (_history.length > MAX_HISTORY) _history.shift();
  _historyIndex = _history.length - 1;
}

/** Snapshot the current mask to the history stack (called around paint strokes). */
export function pushMaskHistory() {
  const { scene, mask, maskVersion } = useEditorStore.getState();
  _maskSnapshot = null; // painted in place since the last version bump
  _lastSceneEditAt = -Infinity;
  pushHistory({ scene, mask: snapshotMask(mask, maskVersion) });
  useEditorStore.setState({ canUndo: _historyIndex > 0, canRedo: false });
}

/** Makes the current state the oldest one undo can reach (after loading a scene). */
export function resetHistory() {
  const { scene, mask, maskVersion } = useEditorStore.getState();
  _history = [{ scene, mask: snapshotMask(mask, maskVersion) }];
  _historyIndex = 0;
  _lastSceneEditAt = -Infinity;
  useEditorStore.setState({ canUndo: false, canRedo: false });
}

function restoreHistory(index: number) {
  _historyIndex = index;
  _lastSceneEditAt = -Infinity;
  const { scene, mask } = _history[index];
  _skipHistory = true;
  useEditorStore.setState((s) => ({
    scene,
    mask: mask ? new Mask(mask.width, mask.height, new Uint8Array(mask.data)) : s.mask,
    maskVersion: s.maskVersion + 1,
    canUndo: index > 0,
    canRedo: index < _history.length - 1,
  }));
  _skipHistory = false;
}

function sameEffects(a: SceneData, b: SceneData): boolean {
  return a.effects.length === b.effects.length && a.effects.every((fx, i) => fx.id === b.effects[i].id);
}

/**
 * Lightweight animation time that updates every frame (60fps).
 * Canvas writes this directly; Timeline reads it via rAF.
 * Bypasses React rendering for smooth playhead updates.
 */
export const animationTime = { current: 0 };

export const useEditorStore = create<EditorState>((set) => ({
  scene: createDefaultScene(),
  setScene: (scene) => {
    // Loading a different scene almost always means a different palette — drop
    // sprites cached from the previous scene rather than letting them age out via FIFO.
    clearGlowCache();
    set({ scene: normalizeScene(scene) });
  },
  updateAscii: (updates) =>
    set((s) => ({ scene: { ...s.scene, ascii: { ...s.scene.ascii, ...updates } } })),
  updateImage: (updates) =>
    set((s) => ({ scene: { ...s.scene, image: { ...s.scene.image, ...updates } } })),
  updatePlayback: (updates) =>
    set((s) => ({ scene: { ...s.scene, playback: { ...s.scene.playback, ...updates } } })),
  setSeed: (seed) =>
    set((s) => ({ scene: { ...s.scene, seed: seed >>> 0 } })),

  imageUrl: null,
  setImageUrl: (url) => set({ imageUrl: url }),

  addEffect: (type) =>
    set((s) => {
      const id = uniqueEffectId(type, s.scene.effects.map((e) => e.id));
      const effect: EffectConfig = {
        id,
        type,
        enabled: true,
        maskRegion: "background" as MaskRegion,
        params: {},
        timeline: { start: 0, end: null, mode: "continuous" as const },
        applyToAscii: false,
      };
      const expanded = new Set(s.expandedEffects);
      expanded.add(id);
      return {
        scene: { ...s.scene, effects: [...s.scene.effects, effect] },
        expandedEffects: expanded,
      };
    }),
  removeEffect: (id) =>
    set((s) => ({
      scene: { ...s.scene, effects: s.scene.effects.filter((e) => e.id !== id) },
    })),
  clearEffects: () => {
    clearGlowCache();
    set((s) => ({
      scene: { ...s.scene, effects: [] },
      expandedEffects: new Set<string>(),
    }));
  },
  toggleEffect: (id) =>
    set((s) => ({
      scene: {
        ...s.scene,
        effects: s.scene.effects.map((e) =>
          e.id === id ? { ...e, enabled: !e.enabled } : e
        ),
      },
    })),
  updateEffect: (id, updates) =>
    set((s) => ({
      scene: {
        ...s.scene,
        effects: s.scene.effects.map((e) =>
          e.id === id ? { ...e, ...updates } : e
        ),
      },
    })),
  updateEffectParams: (id, params) =>
    set((s) => ({
      scene: {
        ...s.scene,
        effects: s.scene.effects.map((e) =>
          e.id === id ? { ...e, params: { ...e.params, ...params } } : e
        ),
      },
    })),
  reorderEffect: (fromIndex, toIndex) =>
    set((s) => {
      const effects = [...s.scene.effects];
      const [moved] = effects.splice(fromIndex, 1);
      effects.splice(toIndex, 0, moved);
      return { scene: { ...s.scene, effects } };
    }),

  mask: null,
  initMask: (width, height) => set({ mask: new Mask(width, height) }),
  setMask: (mask) => set((s) => ({ mask, maskVersion: s.maskVersion + 1 })),
  clearMask: () => set((s) => ({ mask: null, maskVersion: s.maskVersion + 1 })),
  maskVersion: 0,
  bumpMaskVersion: () => set((s) => ({ maskVersion: s.maskVersion + 1 })),
  maskFeather: 4,
  setMaskFeather: (feather) => set({ maskFeather: feather }),
  brushSize: 24,
  setBrushSize: (size) => set({ brushSize: size }),
  objectPoints: [],
  setObjectPoints: (points) => set({ objectPoints: points }),
  segmentStatus: null,
  setSegmentStatus: (status) => set({ segmentStatus: status }),

  activeTool: "select",
  // Mask tools need the overlay: without it their strokes are invisible
  setActiveTool: (tool) => set(tool === "select" || tool === "pan" ? { activeTool: tool } : { activeTool: tool, showMask: true }),

  playing: false,
  currentTime: 0,
  setPlaying: (playing) => set({ playing }),
  setCurrentTime: (time) => set({ currentTime: time }),

  showMask: true,
  showAscii: true,
  showEffects: true,
  showImage: true,
  toggleLayer: (layer) =>
    set((s) => {
      if (layer === "mask") return { showMask: !s.showMask };
      if (layer === "ascii") return { showAscii: !s.showAscii };
      if (layer === "effects") return { showEffects: !s.showEffects };
      return { showImage: !s.showImage };
    }),

  zoom: 1,
  setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(4, zoom)) }),

  panX: 0,
  panY: 0,
  setPan: (x, y) => set({ panX: x, panY: y }),

  expandedEffects: new Set<string>(),
  toggleExpandEffect: (id) =>
    set((s) => {
      const expanded = new Set(s.expandedEffects);
      if (expanded.has(id)) expanded.delete(id);
      else expanded.add(id);
      return { expandedEffects: expanded };
    }),

  leftPanelCollapsed: false,
  rightPanelCollapsed: false,
  toggleLeftPanel: () => set((s) => ({ leftPanelCollapsed: !s.leftPanelCollapsed })),
  toggleRightPanel: () => set((s) => ({ rightPanelCollapsed: !s.rightPanelCollapsed })),

  compactPanel: "effects",
  setCompactPanel: (panel) => set({ compactPanel: panel }),

  shortcutsOpen: false,
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),

  timelineCollapsed: false,
  toggleTimeline: () => set((s) => ({ timelineCollapsed: !s.timelineCollapsed })),

  canUndo: false,
  canRedo: false,
  undo: () => {
    if (_historyIndex > 0) restoreHistory(_historyIndex - 1);
  },
  redo: () => {
    if (_historyIndex < _history.length - 1) restoreHistory(_historyIndex + 1);
  },
}));

// Track scene changes for undo/redo
resetHistory();
useEditorStore.subscribe((state, prev) => {
  if (_skipHistory || state.scene === prev.scene) return;
  const entry = { scene: state.scene, mask: snapshotMask(state.mask, state.maskVersion) };
  const now = performance.now();
  // Never fold into the oldest entry: that is the state undo must return to
  const continuesDrag =
    now - _lastSceneEditAt < COALESCE_MS &&
    _historyIndex > 0 && _historyIndex === _history.length - 1 &&
    sameEffects(state.scene, prev.scene);
  if (continuesDrag) _history[_historyIndex] = entry;
  else pushHistory(entry);
  _lastSceneEditAt = now;
  useEditorStore.setState({ canUndo: _historyIndex > 0, canRedo: false });
});

// Auto-save to IndexedDB (debounced) — handles large images that exceed localStorage limits
let saveTimeout: ReturnType<typeof setTimeout>;
useEditorStore.subscribe((state, prevState) => {
  // Only save when scene, imageUrl, or mask changes
  if (state.scene === prevState.scene && state.imageUrl === prevState.imageUrl && state.maskVersion === prevState.maskVersion) return;
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    const m = state.mask;
    saveState({
      scene: state.scene,
      imageUrl: state.imageUrl,
      maskData: m ? m.toBase64() : "",
      maskWidth: m ? m.width : 0,
      maskHeight: m ? m.height : 0,
    });
  }, 1000);
});
