"use client";

import { useEffect, useRef } from "react";
import { useEditorStore } from "@/lib/store";
import { createExampleScene } from "@/lib/example-scene";
import { toast } from "@/components/editor/Toast";

const EXAMPLE_PARAM = "example";

/**
 * Treats any non-empty value as truthy (`?example`, `?example=1`, `?example=true`).
 * "0" / "false" are still truthy as strings here — we only want a positive opt-in
 * from the landing page, so this is fine.
 */
function hasExampleFlag(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const v = params.get(EXAMPLE_PARAM);
  return v !== null && v !== "";
}

/**
 * Reads `?example=1` on mount and, if present, loads the bundled example scene
 * into the editor and strips the query param so refreshes don't re-trigger it.
 * Renders nothing. Mount once near the root of the editor tree.
 */
export function EditorBootExample() {
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    if (typeof window === "undefined") return;
    if (!hasExampleFlag(window.location.search)) return;

    ranRef.current = true;
    const { scene, imageUrl: img } = createExampleScene();
    if (!img) {
      toast("Could not load example", "warning");
      return;
    }
    const store = useEditorStore.getState();
    store.setScene(scene);
    store.setImageUrl(img);
    toast("Loaded example scene", "info");

    const url = new URL(window.location.href);
    url.searchParams.delete(EXAMPLE_PARAM);
    const cleaned =
      url.pathname + (url.search ? url.search : "") + url.hash;
    window.history.replaceState(null, "", cleaned);
  }, []);

  return null;
}
