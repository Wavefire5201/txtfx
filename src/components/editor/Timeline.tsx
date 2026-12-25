"use client";

import { useRef, useState, useEffect } from "react";
import { useEditorStore, animationTime } from "@/lib/store";
import { EFFECT_LABELS } from "@/engine/effects";
import { timelineTicks } from "@/lib/timeline-ticks";
import { useCompactLayout } from "@/lib/use-compact-layout";
import type { EffectConfig } from "@/engine/scene";
import { SkipBack as SkipBackIcon, Play as PlayIcon, Pause as PauseIcon, SkipForward as SkipForwardIcon, CaretUp as CaretUpIcon, CaretDown as CaretDownIcon } from "@phosphor-icons/react";

const NUDGE = 0.5; // seconds per arrow key press
const tenths = (t: number) => Math.round(t * 10) / 10;

function formatTime(t: number): string {
  // Round before splitting, or 59.96s would read 00:60.0
  const total = tenths(t);
  const m = Math.floor(total / 60);
  return `${String(m).padStart(2, "0")}:${(total % 60).toFixed(1).padStart(4, "0")}`;
}

/** Number field that applies as you type but lets you clear it to retype. */
function NumberSetting({ label, name, value, min, max, unit, onCommit }: {
  label: string; name: string; value: number; min: number; max: number; unit?: string;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="timeline-setting">
      <span className="timeline-setting-label">{label}</span>
      <input
        type="number"
        className="timeline-setting-input"
        aria-label={name}
        value={draft ?? value}
        min={min}
        max={max}
        step={1}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && n >= min && n <= max) onCommit(n);
        }}
        onBlur={() => {
          const n = Number(draft);
          if (draft && Number.isFinite(n)) onCommit(Math.max(min, Math.min(max, n)));
          setDraft(null);
        }}
      />
      {unit && <span className="timeline-setting-unit">{unit}</span>}
    </label>
  );
}

/** One end of an effect's bar: drag it, or use the arrow keys. */
function TrimHandle({ fx, edge, duration, trackWidth }: {
  fx: EffectConfig; edge: "start" | "end"; duration: number; trackWidth: () => number;
}) {
  const updateEffect = useEditorStore((s) => s.updateEffect);
  const dragRef = useRef<{ x: number; time: number } | null>(null);
  const { start } = fx.timeline;
  const end = fx.timeline.end ?? duration;
  const value = edge === "start" ? start : end;
  const [min, max] = edge === "start" ? [0, end] : [start, duration];

  function moveTo(time: number) {
    const next = tenths(Math.max(min, Math.min(max, time)));
    if (next !== value) updateEffect(fx.id, { timeline: { ...fx.timeline, [edge]: next } });
  }

  return (
    <div
      className={`timeline-bar-handle timeline-bar-handle--${edge}`}
      tabIndex={0}
      role="slider"
      aria-label={`${EFFECT_LABELS[fx.type].label} ${edge} time`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={tenths(value)}
      aria-valuetext={`${value.toFixed(1)}s`}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        moveTo(value + (e.key === "ArrowRight" ? NUDGE : -NUDGE));
      }}
      onPointerDown={(e) => {
        e.stopPropagation(); // not a seek
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { x: e.clientX, time: value };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current) return;
        e.stopPropagation();
        moveTo(dragRef.current.time + ((e.clientX - dragRef.current.x) / trackWidth()) * duration);
      }}
      onLostPointerCapture={() => { dragRef.current = null; }}
    />
  );
}

export function Timeline() {
  const scene = useEditorStore((s) => s.scene);
  const playing = useEditorStore((s) => s.playing);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const currentTime = useEditorStore((s) => s.currentTime);
  const setCurrentTime = useEditorStore((s) => s.setCurrentTime);
  const updatePlayback = useEditorStore((s) => s.updatePlayback);
  const compactPanel = useEditorStore((s) => s.compactPanel);
  const setCompactPanel = useEditorStore((s) => s.setCompactPanel);
  const compact = useCompactLayout();
  const timelineCollapsed = useEditorStore((s) => s.timelineCollapsed);
  const toggleTimeline = useEditorStore((s) => s.toggleTimeline);
  const showTracks = compact ? compactPanel === "timeline" : !timelineCollapsed;
  const rulerRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const timeDisplayRef = useRef<HTMLSpanElement>(null);
  const resumeRef = useRef<boolean | null>(null); // whether a scrub interrupted playback

  const duration = scene.playback.duration;

  // The playhead and clock are written here only, never through JSX: while
  // playing they follow animationTime every frame without a React render, and
  // React would skip or misplace updates to nodes something else has changed.
  useEffect(() => {
    function show(t: number) {
      if (playheadRef.current) playheadRef.current.style.left = `${duration > 0 ? (t / duration) * 100 : 0}%`;
      if (timeDisplayRef.current) timeDisplayRef.current.textContent = `${formatTime(t)} / ${formatTime(duration)}`;
    }
    if (!playing) {
      show(currentTime);
      return;
    }
    let raf = 0;
    const tick = () => {
      show(animationTime.current);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [playing, currentTime, duration, showTracks]);

  function seekTo(clientX: number) {
    const rect = rulerRef.current?.getBoundingClientRect();
    if (!rect?.width) return;
    setCurrentTime(Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * duration);
  }

  function handleScrubStart(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    resumeRef.current = playing;
    if (playing) setPlaying(false);
    seekTo(e.clientX);
  }

  function handleScrubEnd() {
    if (resumeRef.current) setPlaying(true);
    resumeRef.current = null;
  }

  function handleSkipBack() {
    setPlaying(false);
    setCurrentTime(0);
  }

  function handleSkipForward() {
    setCurrentTime(duration);
    setPlaying(false);
  }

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
        <span className="timeline-time" ref={timeDisplayRef} />
        <div className="toolbar-spacer" />
        <NumberSetting
          label="Duration" name="Duration in seconds" unit="s" min={1} max={120}
          value={duration}
          onCommit={(n) => updatePlayback({ duration: n })}
        />
        <NumberSetting
          label="FPS" name="Frames per second" min={1} max={120}
          value={scene.playback.fps}
          onCommit={(n) => updatePlayback({ fps: Math.round(n) })}
        />
        <button
          className="timeline-btn timeline-btn-collapse"
          onClick={compact ? () => setCompactPanel(showTracks ? null : "timeline") : toggleTimeline}
          title={showTracks ? "Collapse timeline" : "Expand timeline"}
          aria-label={showTracks ? "Collapse timeline" : "Expand timeline"}
          aria-expanded={showTracks}
        >
          {showTracks ? <CaretDownIcon size={14} /> : <CaretUpIcon size={14} />}
        </button>
      </div>

      {showTracks && <div className="timeline-tracks">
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

        <div
          className="timeline-bars"
          ref={rulerRef}
          onPointerDown={handleScrubStart}
          onPointerMove={(e) => { if (resumeRef.current !== null) seekTo(e.clientX); }}
          onLostPointerCapture={(e) => { if (e.target === e.currentTarget) handleScrubEnd(); }}
        >
          {/* Ruler ticks */}
          <div className="timeline-ruler">
            {timelineTicks(duration).map((t) => (
              <span key={t} className="timeline-tick" style={{ left: `${(t / duration) * 100}%` }}>
                {t}s
              </span>
            ))}
          </div>

          {/* Playhead */}
          <div
            ref={playheadRef}
            className="timeline-playhead"
          >
            <div className="timeline-playhead-head" />
            <div className="timeline-playhead-line" />
          </div>

          {/* Effect bars */}
          {scene.effects.map((fx) => {
            // A shorter duration can leave an effect starting or ending past it
            const startPct = Math.min(100, (fx.timeline.start / duration) * 100);
            const endPct = Math.min(100, ((fx.timeline.end ?? duration) / duration) * 100);
            const handleProps = { fx, duration, trackWidth: () => rulerRef.current?.clientWidth || 1 };
            return (
              <div key={fx.id} className="timeline-bar">
                <div
                  className={`timeline-bar-fill ${!fx.enabled ? "timeline-bar-fill--disabled" : ""}`}
                  style={{ width: `${Math.max(0, endPct - startPct)}%`, marginLeft: `${startPct}%` }}
                >
                  <TrimHandle edge="start" {...handleProps} />
                  <TrimHandle edge="end" {...handleProps} />
                </div>
              </div>
            );
          })}
        </div>
      </div>}
    </div>
  );
}
