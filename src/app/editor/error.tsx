"use client";

import { useEffect } from "react";

export default function EditorError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="app-fallback">
      <section className="app-fallback__panel">
        <p className="app-fallback__eyebrow">Editor error</p>
        <h1>The editor could not start</h1>
        <p>Reload the editor. If WebGL failed, txtfx can fall back to its canvas renderer after retrying.</p>
        <button className="app-fallback__button" onClick={() => unstable_retry()}>
          Retry editor
        </button>
      </section>
    </main>
  );
}
