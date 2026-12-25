import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * A fact only the browser knows and that never changes while the page is open.
 * Uses `server` until hydration is done, so the markup matches the server's.
 */
export function useClientValue<T extends string | number | boolean>(read: () => T, server: T): T {
  return useSyncExternalStore(never, read, () => server);
}

const readIsMac = () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

export function useIsMac(): boolean {
  return useClientValue(readIsMac, false);
}
