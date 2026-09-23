"use client";

import { useEffect, useState } from "react";
import { useEditorStore } from "@/lib/store";
import { clearObjectSelection } from "@/lib/segment/actions";
import { Question as QuestionIcon } from "@phosphor-icons/react";

const ALL_SHORTCUTS = [
  { keys: ["Space"], desc: "Play / Pause" },
  { keys: ["S"], desc: "Select tool" },
  { keys: ["B"], desc: "Foreground brush" },
  { keys: ["N"], desc: "Background brush" },
  { keys: ["V"], desc: "Pan tool" },
  { keys: ["O"], desc: "Object select" },
  { keys: ["Esc"], desc: "Finish selected object" },
  { keys: ["M"], desc: "Toggle mask" },
  { keys: ["["], desc: "Decrease brush size" },
  { keys: ["]"], desc: "Increase brush size" },
  { keys: ["Home"], desc: "Skip to start" },
  { keys: ["End"], desc: "Skip to end" },
  { keys: ["Ctrl", "Z"], desc: "Undo" },
  { keys: ["Ctrl", "Shift", "Z"], desc: "Redo" },
];

export function KeyboardShortcuts() {
  const [overlayOpen, setOverlayOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Toggle help overlay with ? key
      if (e.key === "?" && !e.metaKey && !e.ctrlKey) {
        const tag = (e.target as HTMLElement).tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        e.preventDefault();
        setOverlayOpen((v) => !v);
        return;
      }

      // Ignore if typing in an input
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        useEditorStore.getState().undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        useEditorStore.getState().redo();
        return;
      }

      const store = useEditorStore.getState();

      switch (e.code) {
        case "Space":
          e.preventDefault();
          // If at the end, restart from beginning
          if (!store.playing && store.currentTime >= store.scene.playback.duration - 0.05) {
            store.setCurrentTime(0);
          }
          store.setPlaying(!store.playing);
          break;
        case "KeyS":
          store.setActiveTool("select");
          break;
        case "KeyB":
          store.setActiveTool("brush-fg");
          break;
        case "KeyN":
          store.setActiveTool("brush-bg");
          break;
        case "KeyV":
          store.setActiveTool("pan");
          break;
        case "KeyO":
          store.setActiveTool("object-select");
          break;
        case "Escape":
          if (store.objectPoints.length) clearObjectSelection();
          break;
        case "KeyM":
          store.toggleLayer("mask");
          break;
        case "BracketLeft":
          store.setBrushSize(Math.max(4, store.brushSize - 4));
          break;
        case "BracketRight":
          store.setBrushSize(Math.min(100, store.brushSize + 4));
          break;
        case "Home":
          store.setPlaying(false);
          store.setCurrentTime(0);
          break;
        case "End":
          store.setCurrentTime(store.scene.playback.duration);
          store.setPlaying(false);
          break;
        case "Escape":
          if (overlayOpen) {
            setOverlayOpen(false);
          }
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [overlayOpen]);

  return (
    <>
      {/* Help button in bottom-right corner */}
      <button
        className="keyboard-help-btn"
        onClick={() => setOverlayOpen(true)}
        aria-label="Keyboard shortcuts (?)"
        title="Keyboard shortcuts (?)"
        style={{
          position: "fixed",
          bottom: 16,
          right: 16,
          zIndex: 900,
          width: 32,
          height: 32,
          borderRadius: 8,
          background: "var(--bg-toolbar, #1a1a1f)",
          border: "1px solid var(--border-active, #3a3a45)",
          color: "var(--text-dim, #8a8a8a)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "color 0.12s, background 0.12s, border-color 0.12s",
        }}
      >
        <QuestionIcon size={14} weight="bold" />
      </button>

      {overlayOpen && (
        <div
          className="confirm-overlay"
          onClick={() => setOverlayOpen(false)}
          onKeyDown={(e) => { if (e.key === "Escape") setOverlayOpen(false); }}
        >
          <div
            className="confirm-content"
            style={{ maxWidth: 400 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Keyboard shortcuts"
          >
            <h3 className="confirm-title">Keyboard Shortcuts</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, margin: "12px 0" }}>
              {ALL_SHORTCUTS.map((s) => (
                <div key={s.desc} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                  <span style={{ color: "var(--text, #aaa)" }}>{s.desc}</span>
                  <span className="kbd-group" style={{ gap: 3 }}>
                    {s.keys.map((k) => (
                      <kbd key={k} style={{ 
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "1px 6px",
                        minWidth: 22,
                        height: 22,
                        background: "var(--bg-card, #2a2a30)",
                        border: "1px solid var(--border, #222)",
                        borderRadius: 4,
                        fontFamily: "'SFMono-Regular', Consolas, monospace",
                        fontSize: 11,
                        color: "var(--text-bright, #fff)",
                      }}>
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
            <div className="confirm-actions">
              <button
                className="confirm-btn confirm-btn--cancel"
                onClick={() => setOverlayOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
