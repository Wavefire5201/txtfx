"use client";

import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({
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
    <html lang="en">
      <body>
        <main className="app-fallback">
          <section className="app-fallback__panel">
            <p className="app-fallback__eyebrow">Error</p>
            <h1>txtfx crashed</h1>
            <p>A root-level error interrupted the app.</p>
            <button className="app-fallback__button" onClick={() => unstable_retry()}>
              Try again
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
