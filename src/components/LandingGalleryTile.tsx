"use client";

import { useEffect, useRef } from "react";
import { SHOWCASE_COLS, SHOWCASE_ROWS, SHOWCASE_EFFECTS } from "@/lib/showcase-effects";

/**
 * A live, looping ASCII tile for the "Made with txtfx" gallery — same
 * base/fx two-layer rendering the effects lab uses. Each tile runs its own
 * rAF at 30fps, pauses when scrolled offscreen, and freezes to a single
 * frame under prefers-reduced-motion. Takes an effect id (serializable) and
 * resolves the generator itself so client→client props stay plain.
 */
export function LandingGalleryTile({
  effectId,
  label,
}: {
  effectId: string;
  label: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLPreElement>(null);
  const fxRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const baseEl = baseRef.current;
    const fxEl = fxRef.current;
    if (!root || !baseEl || !fxEl) return;

    const def = SHOWCASE_EFFECTS.find((e) => e.id === effectId);
    if (!def) return;
    const frame = def.create(SHOWCASE_COLS, SHOWCASE_ROWS);
    const paint = (t: number) => {
      const { base, fx } = frame(t);
      baseEl.textContent = base;
      fxEl.textContent = fx;
    };
    paint(2.5); // a settled first frame for SSR/hydration and reduced motion

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let visible = true;
    let tick = 0;
    const start = performance.now();
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { rootMargin: "80px" },
    );
    io.observe(root);

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible || tick++ % 2) return; // 30fps, paused offscreen
      paint((performance.now() - start) / 1000);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [effectId]);

  return (
    <div ref={rootRef} className="landing-gallery-canvas" role="img" aria-label={label}>
      <pre ref={baseRef} className="landing-gallery-base" aria-hidden="true" />
      <pre ref={fxRef} className="landing-gallery-fx" aria-hidden="true" />
    </div>
  );
}
