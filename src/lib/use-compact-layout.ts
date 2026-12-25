import { useSyncExternalStore } from "react";

/**
 * When the editor swaps its side panels for a tabbed sheet: phones, portrait
 * tablets, and phones on their side. Keep in sync with styles/editor/compact.css.
 */
const COMPACT_QUERY = "(max-width: 820px), (max-height: 500px) and (pointer: coarse)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(COMPACT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useCompactLayout(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(COMPACT_QUERY).matches, () => false);
}
