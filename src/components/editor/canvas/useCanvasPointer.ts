import { useRef, type RefObject } from "react";
import type { IncrementalMaskGrid, MaskDirtyRect } from "@/engine/mask";
import { addObjectPoint } from "@/lib/segment/actions";
import { pushMaskHistory, useEditorStore } from "@/lib/store";
import { pinchView, type Point, type View } from "./view-transform";

interface Options {
  /** The displayed canvas, zoom and pan included. */
  canvasRef: RefObject<HTMLDivElement | null>;
  imgRef: RefObject<HTMLImageElement | null>;
  /** The part of the image the character grid covers, in image pixels. */
  sampleRectRef: RefObject<{ sx: number; sy: number; sw: number; sh: number } | null>;
  incrementalMaskRef: RefObject<IncrementalMaskGrid | null>;
  imgSize: { w: number; h: number };
  displayRect: { w: number; h: number };
  redrawMaskOverlay: (region?: MaskDirtyRect) => void;
}

/** A press that travels less than this is a tap (object select). */
const TAP_SLOP_PX = 10;

function union(a: MaskDirtyRect | null, b: MaskDirtyRect | null): MaskDirtyRect | null {
  if (!a || !b) return a ?? b;
  return {
    x0: Math.min(a.x0, b.x0),
    y0: Math.min(a.y0, b.y0),
    x1: Math.max(a.x1, b.x1),
    y1: Math.max(a.y1, b.y1),
  };
}

/** Mask painting, object taps, panning, and two-finger pinch on the canvas. */
export function useCanvasPointer(options: Options) {
  const { canvasRef, imgRef, sampleRectRef, incrementalMaskRef, imgSize, displayRect, redrawMaskOverlay } = options;
  const brushCircleRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastPaint = useRef<Point | null>(null);
  const painting = useRef(false);
  const pan = useRef<{ from: Point; view: View } | null>(null);
  const tap = useRef<Point | null>(null);
  const pinch = useRef<{ from: [Point, Point]; view: View; center: Point } | null>(null);

  const activeTool = useEditorStore((s) => s.activeTool);
  const isBrush = activeTool === "brush-fg" || activeTool === "brush-bg";

  function toImage(at: Point): (Point & { rx: number; ry: number }) | null {
    if (!canvasRef.current || !imgRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect(); // includes zoom and pan
    if (rect.width === 0 || rect.height === 0) return null;
    const rx = (at.x - rect.left) / rect.width;
    const ry = (at.y - rect.top) / rect.height;
    if (rx < 0 || rx > 1 || ry < 0 || ry > 1) return null;
    const { sx, sy, sw, sh } = sampleRectRef.current ?? { sx: 0, sy: 0, sw: imgSize.w, sh: imgSize.h };
    return { x: Math.floor(sx + rx * sw), y: Math.floor(sy + ry * sh), rx, ry };
  }

  function paintTo(at: Point) {
    const target = toImage(at);
    const { mask, brushSize, maskFeather } = useEditorStore.getState();
    if (!target || !mask) return;
    const value = activeTool === "brush-fg" ? 0 : 255;
    const radiusX = Math.floor(brushSize * (imgSize.w / (displayRect.w || 1)));
    const radiusY = Math.floor(brushSize * (imgSize.h / (displayRect.h || 1)));

    // Stamp along the segment so fast strokes have no gaps
    const from = lastPaint.current ?? target;
    const distance = Math.max(Math.abs(target.x - from.x), Math.abs(target.y - from.y));
    const steps = Math.max(1, Math.ceil(distance / Math.max(1, Math.min(radiusX, radiusY) * 0.4)));
    let dirty: MaskDirtyRect | null = null;
    for (let i = lastPaint.current ? 1 : steps; i <= steps; i++) {
      const x = Math.round(from.x + ((target.x - from.x) * i) / steps);
      const y = Math.round(from.y + ((target.y - from.y) * i) / steps);
      dirty = union(dirty, mask.paintBrush(x, y, radiusX, value, maskFeather, radiusY));
    }
    lastPaint.current = target;
    if (dirty) {
      // Only the touched cells update; maskVersion is bumped once, at stroke end
      incrementalMaskRef.current?.updateRect(dirty);
      redrawMaskOverlay(dirty);
    }
  }

  function endStroke() {
    if (!painting.current) return;
    painting.current = false;
    lastPaint.current = null;
    pushMaskHistory();
    useEditorStore.getState().bumpMaskVersion(); // autosave + full mask grid rebuild
  }

  function moveBrushCircle(at: Point | null) {
    const circle = brushCircleRef.current;
    if (!circle) return;
    circle.style.display = at ? "block" : "none";
    if (!at) return;
    circle.style.left = `${at.x}px`;
    circle.style.top = `${at.y}px`;
  }

  function currentView(): View {
    const { zoom, panX, panY } = useEditorStore.getState();
    return { zoom, panX, panY };
  }

  function relative(at: Point, center: Point): Point {
    return { x: at.x - center.x, y: at.y - center.y };
  }

  function startPinch() {
    if (painting.current) {
      // The first finger was the start of a pinch, not a brush stroke
      endStroke();
      useEditorStore.getState().undo();
    }
    pan.current = null;
    tap.current = null;
    moveBrushCircle(null);
    const [a, b] = [...pointers.current.values()];
    const rect = canvasRef.current!.getBoundingClientRect();
    const view = currentView();
    const center = {
      x: rect.left + rect.width / 2 - view.zoom * view.panX,
      y: rect.top + rect.height / 2 - view.zoom * view.panY,
    };
    pinch.current = { from: [relative(a, center), relative(b, center)], view, center };
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, at);
    if (pointers.current.size === 2) return startPinch();
    if (pointers.current.size > 2 || pinch.current) return;

    if (activeTool === "object-select") {
      tap.current = at;
    } else if (isBrush) {
      pushMaskHistory(); // the state undo returns to
      painting.current = true;
      lastPaint.current = null;
      paintTo(at);
    } else if (activeTool === "pan" || e.pointerType === "touch") {
      pan.current = { from: at, view: currentView() };
    }
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const at = { x: e.clientX, y: e.clientY };
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, at);

    if (pinch.current) {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const { from, view, center } = pinch.current;
      const next = pinchView(view, from, [relative(a, center), relative(b, center)]);
      const store = useEditorStore.getState();
      store.setZoom(next.zoom);
      store.setPan(next.panX, next.panY);
      return;
    }

    if (isBrush) moveBrushCircle(at);
    if (pan.current) {
      const { from, view } = pan.current;
      useEditorStore.getState().setPan(
        view.panX + (at.x - from.x) / view.zoom,
        view.panY + (at.y - from.y) / view.zoom,
      );
    } else if (painting.current) {
      paintTo(at);
    } else if (tap.current && Math.hypot(at.x - tap.current.x, at.y - tap.current.y) > TAP_SLOP_PX) {
      tap.current = null;
    }
  }

  function release(e: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) pinch.current = null;
    pan.current = null;
    endStroke();
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const tapped = tap.current;
    tap.current = null;
    release(e);
    const target = tapped && toImage(tapped);
    if (target && imgRef.current) {
      // Alt/Shift-click marks a point that is NOT part of the object
      void addObjectPoint(imgRef.current, { ...target, positive: !(e.altKey || e.shiftKey) });
    }
  }

  function onPointerCancel(e: React.PointerEvent<HTMLDivElement>) {
    tap.current = null;
    release(e);
  }

  return {
    brushCircleRef,
    isBrush,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onPointerLeave: () => moveBrushCircle(null),
    },
  };
}
