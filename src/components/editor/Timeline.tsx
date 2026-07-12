"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import { useEditorStore, animationTime } from "@/lib/store";
import { EFFECT_LABELS } from "@/engine/effects";
import { SkipBack as SkipBackIcon, Play as PlayIcon, Pause as PauseIcon, SkipForward as SkipForwardIcon, CaretUp as CaretUpIcon, CaretDown as CaretDownIcon } from "@phosphor-icons/react";

export function Timeline() {
  const scene = useEditorStore((s) => s.scene);
  const playing = useEditorStore((s) => s.playing);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const currentTime = useEditorStore((s) => s.currentTime);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const updatePlayback = useEditorStore((s) => s.updatePlayback);
  const updateEffect = useEditorStore((s) => s.updateEffect);
  const timelineCollapsed = useEditorStore((s) => s.timelineCollapsed);
  const toggleTimeline = useEditorStore((s) => s.toggleTimeline);
  const rulerRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const timeDisplayRef = useRef<HTMLSpanElement>(null);
  const [dragging, setDragging] = useState<{ id: string; edge: "start" | "end" | "move"; startX: number; origStart: number; origEnd: number | null } | null>(null);

  function formatTime(t: number): string {
    const m = Math.floor(t / 60);
    const s = (t % 60).toFixed(1);
    return `${String(m).padStart(2, "0")}:${s.padStart(4, "0")}`;
  }

  const duration = scene.playback.duration;
  const ticks = Array.from({ length: Math.ceil(duration / 2) + 1 }, (_, i) => i * 2);
  const playheadPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Smooth playhead: update DOM directly via rAF while playing, bypassing React renders
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    function tick() {
      const t = animationTime.current;
      const dur = useEditorStore.getState().scene.playback.duration;
      if (playheadRef.current && dur > 0) {
        playheadRef.current.style.left = `${(t / dur) * 100}%`;
      }
      if (timeDisplayRef.current) {
        const m = Math.floor(t / 60);
        const s = (t % 60).toFixed(1);
        timeDisplayRef.current.textContent = `${String(m).padStart(2, "0")}:${s.padStart(4, "0")} / ${formatTime(dur)}`;
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const seekTo = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const ruler = rulerRef.current;
      if (!ruler) return;
      const rect = ruler.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, x / rect.width));
      setCurrentTime(pct * duration);
    },
    [duration, setCurrentTime]
  );

  function handleRulerMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    const wasPlaying = playing;
    if (wasPlaying) setPlaying(false);
    seekTo(e);
    const handleMove = (ev: MouseEvent) => {
      const ruler = rulerRef.current;
      if (!ruler) return;
      const rect = ruler.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, x / rect.width));
      setCurrentTime(pct * duration);
    };
    const handleUp = () => {
      document.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseup", handleUp);
      if (wasPlaying) setPlaying(true);
    };
    document.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseup", handleUp);
  }

  function handleSkipBack() {
    setPlaying(false);
    setCurrentTime(0);
  }

  function handleSkipForward() {
    setCurrentTime(duration);
    setPlaying(false);
  }

  useEffect(() => {
    if (!dragging) return;
    const ruler = rulerRef.current;
    if (!ruler) return;

    const handleMove = (e: MouseEvent) => {
      const rect = ruler.getBoundingClientRect();
      const deltaX = e.clientX - dragging.startX;
      const deltaPct = deltaX / rect.width;
      const deltaTime = deltaPct * duration;

      if (dragging.edge === "start") {
        const newStart = Math.max(0, Math.min(dragging.origEnd ?? duration, dragging.origStart + deltaTime));
        updateEffect(dragging.id, { timeline: { start: Math.round(newStart * 10) / 10, end: dragging.origEnd, mode: "continuous" } });
      } else if (dragging.edge === "end") {
        const newEnd = Math.max(dragging.origStart, Math.min(duration, (dragging.origEnd ?? duration) + deltaTime));
        updateEffect(dragging.id, { timeline: { start: dragging.origStart, end: Math.round(newEnd * 10) / 10, mode: "continuous" } });
      }
    };

    const handleUp = () => setDragging(null);
    document.addEventListener("mousemove", handleMove);
    document.addEventListener("mouseup", handleUp);
    return () => {
      document.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseup", handleUp);
    };
  }, [dragging, duration, updateEffect]);

  return (
    <div className="timeline" role="region" aria-label="Timeline">
      <div className="timeline-controls">
        <button className="timeline-btn" onClick={handleSkipBack} title="Skip to start" aria-label="Skip to start">
          <SkipBackIcon size={14} weight="fill" />
        </button>
        <button
          className="timeline-btn timeline-btn-play"
          onClick={() => {
            if (!playing && currentTime >= duration - 0.05) {
              setCurrentTime(0);
            }
            setPlaying(!playing);
          }}
          title={playing ? "Pause" : "Play"}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <PauseIcon size={16} weight="fill" /> : <PlayIcon size={16} weight="fill" />}
        </button>
        <button className="timeline-btn" onClick={handleSkipForward} title="Skip to end" aria-label="Skip to end">
          <SkipForwardIcon size={14} weight="fill" />
        </button>
        <span className="toolbar-sep">|</span>
        <span className="timeline-time" ref={timeDisplayRef}>
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        <div className="toolbar-spacer" />
        <span className="timeline-setting">
          <label className="timeline-setting-label">Duration</label>
          <input
            type="number"
            className="timeline-setting-input"
            aria-label="Duration in seconds"
            value={scene.playback.duration}
            min={1}
            max={120}
            step={1}
            onChange={(e) => updatePlayback({ duration: Math.max(1, Number(e.target.value) || 10) })}
          />
          <span className="timeline-setting-unit">s</span>
        </span>
        <span className="timeline-setting">
          <label className="timeline-setting-label">FPS</label>
          <input
            type="number"
            className="timeline-setting-input"
            aria-label="Frames per second"
            value={scene.playback.fps}
            min={1}
            max={120}
            step={1}
            onChange={(e) => updatePlayback({ fps: Math.max(1, Math.min(120, Number(e.target.value) || 30)) })}
          />
        </span>
        <button className="timeline-btn" onClick={toggleTimeline} title={timelineCollapsed ? "Expand timeline" : "Collapse timeline"}>
          {timelineCollapsed ? <CaretUpIcon size={14} /> : <CaretDownIcon size={14} />}
        </button>
      </div>

      {!timelineCollapsed && <div className="timeline-tracks">
        <div className="timeline-labels">
          {scene.effects.length === 0 && (
            <div className="timeline-label timeline-label--disabled" style={{ fontStyle: "italic" }}>
              No effects
            </div>
          )}
          {scene.effects.map((fx) => {
            const meta = EFFECT_LABELS[fx.type];
            return (
              <div
                key={fx.id}
                className={`timeline-label ${!fx.enabled ? "timeline-label--disabled" : ""}`}
              >
                {meta.label}
              </div>
            );
          })}
        </div>

        <div className="timeline-bars" ref={rulerRef} onMouseDown={handleRulerMouseDown}>
          {/* Ruler ticks */}
          <div className="timeline-ruler">
            {ticks.map((t) => (
              <span key={t} className="timeline-tick">
                {t}s
              </span>
            ))}
          </div>

          {/* Playhead */}
          <div
            ref={playheadRef}
            className="timeline-playhead"
            style={{ left: `${playheadPercent}%` }}
          >
            <div className="timeline-playhead-head" />
            <div className="timeline-playhead-line" />
          </div>

          {/* Effect bars */}
          {scene.effects.map((fx) => {
            const startPct = (fx.timeline.start / duration) * 100;
            const endPct = fx.timeline.end ? (fx.timeline.end / duration) * 100 : 100;
            const widthPct = endPct - startPct;

            const NUDGE = 0.5; // seconds per arrow key press
            const meta = EFFECT_LABELS[fx.type];
            return (
              <div key={fx.id} className="timeline-bar">
                <div
                  className={`timeline-bar-fill ${!fx.enabled ? "timeline-bar-fill--disabled" : ""}`}
                  style={{ width: `${widthPct}%`, marginLeft: `${startPct}%` }}
                >
                  <div
                    className="timeline-bar-handle timeline-bar-handle--start"
                    tabIndex={0}
                    role="slider"
                    aria-label={`${meta.label} start time`}
                    aria-valuemin={0}
                    aria-valuemax={fx.timeline.end ?? duration}
                    aria-valuenow={Math.round(fx.timeline.start * 10) / 10}
                    aria-valuetext={`${fx.timeline.start.toFixed(1)}s`}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        const delta = e.key === "ArrowRight" ? NUDGE : -NUDGE;
                        const newStart = Math.max(0, Math.min(fx.timeline.end ?? duration, fx.timeline.start + delta));
                        updateEffect(fx.id, { timeline: { start: Math.round(newStart * 10) / 10, end: fx.timeline.end, mode: "continuous" } });
                      }
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const startX = e.clientX;
                      setDragging({ id: fx.id, edge: "start", startX, origStart: fx.timeline.start, origEnd: fx.timeline.end });
                    }}
                  />
                  <div
                    className="timeline-bar-handle timeline-bar-handle--end"
                    tabIndex={0}
                    role="slider"
                    aria-label={`${meta.label} end time`}
                    aria-valuemin={fx.timeline.start}
                    aria-valuemax={duration}
                    aria-valuenow={Math.round((fx.timeline.end ?? duration) * 10) / 10}
                    aria-valuetext={`${(fx.timeline.end ?? duration).toFixed(1)}s`}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        const delta = e.key === "ArrowRight" ? NUDGE : -NUDGE;
                        const newEnd = Math.max(fx.timeline.start, Math.min(duration, (fx.timeline.end ?? duration) + delta));
                        updateEffect(fx.id, { timeline: { start: fx.timeline.start, end: Math.round(newEnd * 10) / 10, mode: "continuous" } });
                      }
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const startX = e.clientX;
                      setDragging({ id: fx.id, edge: "end", startX, origStart: fx.timeline.start, origEnd: fx.timeline.end });
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>}
    </div>
  );
}
