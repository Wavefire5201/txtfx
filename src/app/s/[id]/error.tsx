"use client";

import { useEffect } from "react";

export default function ShareError({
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
        <p className="app-fallback__eyebrow">Share error</p>
        <h1>This scene could not load</h1>
        <p>The scene may be unavailable, or the preview renderer failed.</p>
        <div className="app-fallback__actions">
          <button className="app-fallback__button" onClick={() => unstable_retry()}>
            Try again
          </button>
          <a href="/editor" className="app-fallback__button app-fallback__button--secondary">
            Open Editor
          </a>
        </div>
      </section>
    </main>
  );
}
