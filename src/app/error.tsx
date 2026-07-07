"use client";

import { useEffect } from "react";

export default function Error({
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
        <p className="app-fallback__eyebrow">Error</p>
        <h1>Something went wrong</h1>
        <p>The page failed to render. Try again, or return to the editor.</p>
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
