import type { Viewport } from "next";
import "@/styles/editor.css";
import { Toolbar } from "@/components/editor/Toolbar";
import { ToolPanel } from "@/components/editor/ToolPanel";
import { Canvas } from "@/components/editor/Canvas";
import { PropertiesPanel } from "@/components/editor/PropertiesPanel";
import { CompactTabs } from "@/components/editor/CompactTabs";
import { Timeline } from "@/components/editor/Timeline";
import { ToastContainer } from "@/components/editor/Toast";
import { KeyboardShortcuts } from "@/components/editor/KeyboardShortcuts";
import { EditorLayout } from "@/components/editor/EditorLayout";
import { EditorBootExample } from "@/components/editor/EditorBootExample";

export const metadata = {
  title: "txtfx - editor",
};

// Draw under notches; the layout pads itself with safe-area insets
export const viewport: Viewport = {
  viewportFit: "cover",
};

export default function EditorPage() {
  return (
    <EditorLayout>
      <EditorBootExample />
      <Toolbar />
      <ToolPanel />
      <Canvas />
      <PropertiesPanel />
      <Timeline />
      <CompactTabs />
      <ToastContainer />
      <KeyboardShortcuts />
    </EditorLayout>
  );
}
