"use client";

import { useState, useSyncExternalStore } from "react";
import * as Slider from "@radix-ui/react-slider";
import { pushMaskHistory, useEditorStore } from "@/lib/store";
import { useCompactLayout } from "@/lib/use-compact-layout";
import {
  CursorIcon,
  PaintBrushIcon,
  PaintBrushHouseholdIcon,
  HandIcon,
  EyeIcon,
  EyeSlashIcon,
  EraserIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ArrowCounterClockwiseIcon,
  CommandIcon,
  ControlIcon,
  ArrowFatUpIcon,
  CursorClickIcon,
  SparkleIcon,
} from "@phosphor-icons/react";
import { ConfirmDialog } from "./ConfirmDialog";
import { clearObjectSelection, runDetectSubject } from "@/lib/segment/actions";
import { MODEL_DOWNLOAD_MB, preferredDevice } from "@/lib/segment/client";

// Set once the user has agreed to the subject model download; afterwards the
// browser serves it from cache and the confirmation would only be noise.
const SUBJECT_CONSENT_KEY = "txtfx-subject-model-ok";

function readConsent(): boolean {
  try { return localStorage.getItem(SUBJECT_CONSENT_KEY) === "1"; } catch { return false; }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img);
}

const noopSubscribe = () => () => {};
const isMacSnapshot = () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

export function ToolPanel() {
  const [clearMaskOpen, setClearMaskOpen] = useState(false);
  const [subjectConfirm, setSubjectConfirm] = useState<number | null>(null); // download MB
  // Client-only constant; server snapshot is false so hydration stays consistent.
  const isMac = useSyncExternalStore(noopSubscribe, isMacSnapshot, () => false);
  const ModKey = isMac ? <CommandIcon size={10} weight="bold" /> : <ControlIcon size={10} weight="bold" />;
  const ShiftKey = <ArrowFatUpIcon size={10} weight="bold" />;
  const activeTool = useEditorStore((s) => s.activeTool);
  const setActiveTool = useEditorStore((s) => s.setActiveTool);
  const brushSize = useEditorStore((s) => s.brushSize);
  const setBrushSize = useEditorStore((s) => s.setBrushSize);
  const maskFeather = useEditorStore((s) => s.maskFeather);
  const setMaskFeather = useEditorStore((s) => s.setMaskFeather);
  const showMask = useEditorStore((s) => s.showMask);
  const showAscii = useEditorStore((s) => s.showAscii);
  const showEffects = useEditorStore((s) => s.showEffects);
  const showImage = useEditorStore((s) => s.showImage);
  const toggleLayer = useEditorStore((s) => s.toggleLayer);
  const mask = useEditorStore((s) => s.mask);
  const bumpMaskVersion = useEditorStore((s) => s.bumpMaskVersion);
  const compact = useCompactLayout();
  const collapsed = useEditorStore((s) => s.leftPanelCollapsed) && !compact;
  const imageUrl = useEditorStore((s) => s.imageUrl);
  const segmentStatus = useEditorStore((s) => s.segmentStatus);
  const toggleCollapsed = useEditorStore((s) => s.toggleLeftPanel);

  const tools = [
    { id: "select" as const, icon: <CursorIcon size={16} />, title: "Select (S)", name: "Select", shortcut: "S" },
    { id: "brush-fg" as const, icon: <PaintBrushIcon size={16} />, title: "Foreground brush (B)", name: "Subject", shortcut: "B" },
    { id: "brush-bg" as const, icon: <PaintBrushHouseholdIcon size={16} />, title: "Background brush (N)", name: "Backdrop", shortcut: "N" },
    { id: "pan" as const, icon: <HandIcon size={16} />, title: "Pan (V)", name: "Pan", shortcut: "V" },
    { id: "object-select" as const, icon: <CursorClickIcon size={16} />, title: "Object select (O)", name: "Object", shortcut: "O" },
  ];

  async function detectSubject() {
    if (!imageUrl) return;
    runDetectSubject(await loadImage(imageUrl));
  }

  async function handleDetectSubject() {
    if (readConsent()) return detectSubject();
    setSubjectConfirm(MODEL_DOWNLOAD_MB.subject[await preferredDevice()]);
  }

  function handleClearMask() {
    clearObjectSelection();
    if (mask) {
      pushMaskHistory();
      mask.clear(255);
      pushMaskHistory();
      bumpMaskVersion();
    }
  }

  if (collapsed) {
    return (
      <div className="panel panel--collapsed" role="complementary" aria-label="Tools and layers">
        <button
          className="panel-collapse-btn"
          onClick={toggleCollapsed}
          title="Expand panel"
          aria-label="Expand tools panel"
          aria-expanded="false"
        >
          <CaretRightIcon size={12} />
        </button>
        <div className="panel-collapsed-tools">
          {tools.map((t) => (
            <button
              key={t.id}
              className={`tool-btn ${activeTool === t.id ? "tool-btn--active" : ""}`}
              title={t.title}
              aria-label={t.title}
              onClick={() => setActiveTool(t.id)}
            >
              {t.icon}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="panel panel--tools" role="complementary" aria-label="Tools and layers">
      <div className="panel-section">
        <div className="panel-label">
          <span>Tools</span>
          <button
            className="panel-collapse-btn"
            onClick={toggleCollapsed}
            title="Collapse panel"
            aria-label="Collapse tools panel"
            aria-expanded="true"
          >
            <CaretLeftIcon size={12} />
          </button>
        </div>
        <div className="tool-grid">
          {tools.map((t) => (
            <button
              key={t.id}
              className={`tool-btn ${activeTool === t.id ? "tool-btn--active" : ""}`}
              title={t.title}
              aria-label={t.title}
              onClick={() => setActiveTool(t.id)}
            >
              {t.icon}
              <span className="tool-shortcut">{compact ? t.name : t.shortcut}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <div className="panel-label">Mask</div>
        <div className="prop-row">
          <span className="prop-label">Brush size</span>
          <span className="prop-value-group">
            {brushSize !== 24 && (
              <button className="prop-reset-btn" title="Reset to default" onClick={() => setBrushSize(24)}>
                <ArrowCounterClockwiseIcon size={11} />
              </button>
            )}
            <input
              className="prop-value prop-value--input"
              type="text"
              inputMode="numeric"
              aria-label="Brush size"
              value={brushSize}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isNaN(n)) setBrushSize(Math.max(4, Math.min(100, Math.round(n))));
              }}
            />
          </span>
        </div>
        <Slider.Root
          className="slider-root"
          value={[brushSize]}
          min={4}
          max={100}
          step={1}
          onValueChange={([v]) => setBrushSize(v)}
        >
          <Slider.Track className="slider-track">
            <Slider.Range className="slider-range" />
          </Slider.Track>
          <Slider.Thumb className="slider-thumb" aria-label="Brush size" />
        </Slider.Root>
        <div className="prop-row" style={{ marginTop: 8 }}>
          <span className="prop-label">Feather</span>
          <span className="prop-value-group">
            {maskFeather !== 4 && (
              <button className="prop-reset-btn" title="Reset to default" onClick={() => setMaskFeather(4)}>
                <ArrowCounterClockwiseIcon size={11} />
              </button>
            )}
            <input
              className="prop-value prop-value--input"
              type="text"
              inputMode="numeric"
              aria-label="Feather"
              value={maskFeather}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (!Number.isNaN(n)) setMaskFeather(Math.max(0, Math.min(20, Math.round(n))));
              }}
            />
          </span>
        </div>
        <Slider.Root
          className="slider-root"
          value={[maskFeather]}
          min={0}
          max={20}
          step={1}
          onValueChange={([v]) => setMaskFeather(v)}
        >
          <Slider.Track className="slider-track">
            <Slider.Range className="slider-range" />
          </Slider.Track>
          <Slider.Thumb className="slider-thumb" aria-label="Feather" />
        </Slider.Root>

        {activeTool === "object-select" && (
          <p className="mask-hint">{compact
            ? "Tap an object to mask it. Tap again to add to it."
            : "Click an object to mask it. Alt-click excludes a spot. Esc starts a new object."}</p>
        )}
        <button
          className="mask-clear-btn"
          onClick={handleDetectSubject}
          disabled={!imageUrl || !!segmentStatus}
          title="Mask the main subject automatically"
        >
          <SparkleIcon size={12} />
          <span>Detect subject</span>
        </button>
        {segmentStatus && (
          <div className="segment-status" role="status">
            <span>{segmentStatus.label}{segmentStatus.progress !== null ? ` ${Math.round(segmentStatus.progress * 100)}%` : "…"}</span>
            <div className="segment-status-bar" data-indeterminate={segmentStatus.progress === null}>
              <div style={{ width: `${(segmentStatus.progress ?? 1) * 100}%` }} />
            </div>
          </div>
        )}
        <ConfirmDialog
          open={subjectConfirm !== null}
          onOpenChange={(open) => { if (!open) setSubjectConfirm(null); }}
          title="Download subject model"
          description={`Detecting the subject runs a model in your browser. It downloads about ${subjectConfirm ?? ""} MB once, then loads from cache. Your image never leaves your device.`}
          confirmLabel="Download and detect"
          onConfirm={() => {
            try { localStorage.setItem(SUBJECT_CONSENT_KEY, "1"); } catch { /* private mode: ask again next time */ }
            detectSubject();
          }}
        />
        <button className="mask-clear-btn" onClick={() => setClearMaskOpen(true)}>
          <EraserIcon size={12} />
          <span>Clear mask</span>
        </button>
        <ConfirmDialog
          open={clearMaskOpen}
          onOpenChange={setClearMaskOpen}
          title="Clear mask"
          description="This resets the entire mask to background. You can undo it."
          confirmLabel="Clear"
          onConfirm={handleClearMask}
        />
      </div>

      <div className="panel-section">
        <div className="panel-label">Layers</div>
        {[
          { key: "effects" as const, label: "Effects", active: showEffects },
          { key: "mask" as const, label: "Mask overlay", active: showMask },
          { key: "ascii" as const, label: "ASCII Grid", active: showAscii },
        ].map((layer) => (
          <div
            key={layer.key}
            className={`layer-item ${layer.active ? "layer-item--active" : ""}`}
            role="button"
            tabIndex={0}
            aria-pressed={layer.active}
            onClick={() => toggleLayer(layer.key)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleLayer(layer.key); } }}
          >
            <span>{layer.label}</span>
            <span className="layer-vis" aria-hidden="true">
              {layer.active ? <EyeIcon size={14} /> : <EyeSlashIcon size={14} />}
            </span>
          </div>
        ))}
        <div
          key="image"
          className={`layer-item ${showImage ? "layer-item--active" : ""}`}
          role="button"
          tabIndex={0}
          aria-pressed={showImage}
          onClick={() => toggleLayer("image")}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleLayer("image"); } }}
        >
          <span>Source Image</span>
          <span className="layer-vis" aria-hidden="true">
            {showImage ? <EyeIcon size={14} /> : <EyeSlashIcon size={14} />}
          </span>
        </div>
      </div>

      <div className="panel-section panel-section--shortcuts">
        <div className="panel-label">Shortcuts</div>
        <div className="shortcut-list">
          <div className="shortcut-item"><span className="kbd-group"><kbd>Space</kbd></span><span>Play / Pause</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>S</kbd></span><span>Select tool</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>B</kbd></span><span>Foreground brush</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>N</kbd></span><span>Background brush</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>V</kbd></span><span>Pan tool</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>O</kbd></span><span>Object select</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>M</kbd></span><span>Toggle mask</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>[</kbd><kbd>]</kbd></span><span>Brush size</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>Home</kbd></span><span>Skip to start</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>End</kbd></span><span>Skip to end</span></div>
          <div className="shortcut-item" suppressHydrationWarning><span className="kbd-group"><kbd>{ModKey}</kbd><kbd>Z</kbd></span><span>Undo</span></div>
          <div className="shortcut-item" suppressHydrationWarning><span className="kbd-group"><kbd>{ModKey}</kbd><kbd>{ShiftKey}</kbd><kbd>Z</kbd></span><span>Redo</span></div>
          <div className="shortcut-item"><span className="kbd-group"><kbd>?</kbd></span><span>Shortcut help</span></div>
        </div>
      </div>
    </div>
  );
}
