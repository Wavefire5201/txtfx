"use client";

import { FilmStripIcon, PaintBrushIcon, SlidersHorizontalIcon, SparkleIcon } from "@phosphor-icons/react";
import { useEditorStore, type CompactPanel } from "@/lib/store";

const TABS: { id: CompactPanel; label: string; icon: React.ReactNode }[] = [
  { id: "tools", label: "Tools", icon: <PaintBrushIcon size={18} /> },
  { id: "style", label: "Style", icon: <SlidersHorizontalIcon size={18} /> },
  { id: "effects", label: "Effects", icon: <SparkleIcon size={18} /> },
  { id: "timeline", label: "Timeline", icon: <FilmStripIcon size={18} /> },
];

/** Bottom tabs of the compact layout (see styles/editor/compact.css). Pressing
 *  the open tab closes its panel, which gives the canvas the whole screen. */
export function CompactTabs() {
  const panel = useEditorStore((s) => s.compactPanel);
  const setPanel = useEditorStore((s) => s.setCompactPanel);
  return (
    <nav className="compact-tabs" aria-label="Editor panels">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          className="compact-tab"
          aria-pressed={panel === tab.id}
          onClick={() => setPanel(panel === tab.id ? null : tab.id)}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
