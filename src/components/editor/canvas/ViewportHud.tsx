import { useState, type RefObject } from "react";
import { ArrowCounterClockwiseIcon, ChartLineIcon, MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { useEditorStore } from "@/lib/store";

/** Zoom controls, image and grid size, and the renderer switch. */
export function ViewportInfo({ imgSize, grid, useGl, onToggleGl }: {
  imgSize: { w: number; h: number };
  grid: { cols: number; rows: number };
  useGl: boolean;
  onToggleGl: () => void;
}) {
  const zoom = useEditorStore((s) => s.zoom);
  const setZoom = useEditorStore((s) => s.setZoom);
  const panned = useEditorStore((s) => s.panX !== 0 || s.panY !== 0);
  const setPan = useEditorStore((s) => s.setPan);

  return (
    <div className="viewport-info">
      <button className="zoom-btn" onClick={() => setZoom(zoom - 0.25)} title="Zoom out" aria-label="Zoom out"><MinusIcon size={10} aria-hidden="true" /></button>
      <span aria-live="polite">{Math.round(zoom * 100)}%</span>
      <button className="zoom-btn" onClick={() => setZoom(zoom + 0.25)} title="Zoom in" aria-label="Zoom in"><PlusIcon size={10} aria-hidden="true" /></button>
      {(zoom !== 1 || panned) && (
        <button className="zoom-btn" onClick={() => { setZoom(1); setPan(0, 0); }} title="Reset view" aria-label="Reset view"><ArrowCounterClockwiseIcon size={10} aria-hidden="true" /></button>
      )}
      <span className="viewport-info-details">
        <span className="viewport-info-sep">|</span>
        <span>{imgSize.w} x {imgSize.h}</span>
        <span className="viewport-info-sep">|</span>
        <span>{grid.cols} x {grid.rows} chars</span>
        <span className="viewport-info-sep">|</span>
        <button
          className="gl-toggle-btn"
          onClick={onToggleGl}
          title={useGl ? "WebGL renderer active, click for 2D" : "2D renderer active, click for WebGL"}
          aria-pressed={useGl}
        >
          {useGl ? "GL" : "2D"}
        </button>
      </span>
    </div>
  );
}

/** Frame stats. The render loop writes into `textRef` directly, so updating
 *  them never re-renders the canvas. */
export function PerfHud({ textRef }: { textRef: RefObject<HTMLDivElement | null> }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="perf-hud-wrap">
      <div className="perf-hud perf-hud--chip" data-open={open}>
        <button
          className="perf-toggle-btn"
          onClick={() => setOpen((v) => !v)}
          title="Toggle perf overlay"
          aria-label="Toggle perf overlay"
          aria-pressed={open}
        >
          <ChartLineIcon size={13} />
        </button>
        <div className="perf-panel-clip" aria-hidden={!open}>
          <div className="perf-overlay" ref={textRef}>paused</div>
        </div>
      </div>
    </div>
  );
}
