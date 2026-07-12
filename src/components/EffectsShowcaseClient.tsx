"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRightIcon, GithubLogoIcon } from "@phosphor-icons/react";
import {
  SHOWCASE_CATEGORIES,
  SHOWCASE_COLS,
  SHOWCASE_EFFECTS,
  SHOWCASE_ROWS,
  type FrameFn,
  type ShowcaseEffectDef,
} from "@/lib/showcase-effects";

const GITHUB_URL = "https://github.com/Wavefire5201/txtfx";

interface CardRuntime {
  frame: FrameFn;
  baseEl: HTMLPreElement;
  fxEl: HTMLPreElement;
  visible: boolean;
}

function EffectCard({
  def,
  register,
}: {
  def: ShowcaseEffectDef;
  register: (id: string, els: { baseEl: HTMLPreElement; fxEl: HTMLPreElement; root: HTMLElement }) => void;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const baseRef = useRef<HTMLPreElement>(null);
  const fxRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (rootRef.current && baseRef.current && fxRef.current) {
      register(def.id, {
        baseEl: baseRef.current,
        fxEl: fxRef.current,
        root: rootRef.current,
      });
    }
  }, [def.id, register]);

  return (
    <article ref={rootRef} className="showcase-card" id={def.id}>
      <div
        className="showcase-screen"
        role="img"
        aria-label={`Animated preview of the ${def.name} effect`}
      >
        <div className="landing-demo-canvas">
          <pre ref={baseRef} className="showcase-base" aria-hidden="true" />
          <pre ref={fxRef} className="showcase-fx" aria-hidden="true" />
        </div>
      </div>
      <div className="showcase-card-text">
        <h3 className="landing-h3">
          {def.name}
          {def.inEditor ? (
            <span className="showcase-badge">in editor</span>
          ) : (
            <span className="showcase-card-id">{def.id}</span>
          )}
        </h3>
        <p className="landing-body">{def.tagline}</p>
      </div>
    </article>
  );
}

export function EffectsShowcaseClient() {
  const runtimes = useRef<Map<string, CardRuntime>>(new Map());
  const observer = useRef<IntersectionObserver | null>(null);
  const rootLookup = useRef<Map<Element, CardRuntime>>(new Map());

  const register = useRef(
    (id: string, els: { baseEl: HTMLPreElement; fxEl: HTMLPreElement; root: HTMLElement }) => {
      const def = SHOWCASE_EFFECTS.find((e) => e.id === id);
      if (!def || runtimes.current.has(id)) return;
      const rt: CardRuntime = {
        frame: def.create(SHOWCASE_COLS, SHOWCASE_ROWS),
        baseEl: els.baseEl,
        fxEl: els.fxEl,
        visible: false,
      };
      runtimes.current.set(id, rt);
      rootLookup.current.set(els.root, rt);
      observer.current?.observe(els.root);
      // First paint so offscreen cards aren't blank anchors.
      const { base, fx } = rt.frame(2.5);
      rt.baseEl.textContent = base;
      rt.fxEl.textContent = fx;
    },
  ).current;

  useEffect(() => {
    observer.current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const rt = rootLookup.current.get(entry.target);
          if (rt) rt.visible = entry.isIntersecting;
        }
      },
      { rootMargin: "80px" },
    );
    for (const [root, ] of rootLookup.current) observer.current.observe(root);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return () => observer.current?.disconnect();
    }

    let raf = 0;
    let tick = 0;
    const start = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      // 30fps is plenty for character animation and halves the work.
      if (tick++ % 2) return;
      const t = (performance.now() - start) / 1000;
      for (const rt of runtimes.current.values()) {
        if (!rt.visible) continue;
        const { base, fx } = rt.frame(t);
        rt.baseEl.textContent = base;
        rt.fxEl.textContent = fx;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      observer.current?.disconnect();
    };
  }, []);

  return (
    <div className="landing-page">
      <nav className="landing-nav" aria-label="Main">
        <Link href="/" className="landing-logo">
          txtfx
        </Link>
        <span className="showcase-nav-tag">effects lab</span>
        <div className="landing-nav-spacer" />
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="landing-nav-link landing-nav-icon"
          aria-label="txtfx on GitHub"
        >
          <GithubLogoIcon size={19} weight="regular" />
        </a>
        <Link href="/docs" className="landing-nav-link">
          Docs
        </Link>
        <Link href="/editor" className="landing-nav-link">
          Editor
        </Link>
      </nav>

      <header className="showcase-header">
        <p className="landing-eyebrow">Effects lab</p>
        <h1 className="landing-h2 showcase-title">
          Every effect, running live.
        </h1>
        <p className="landing-body showcase-intro">
          A gallery of txtfx effects rendered in real time over the same sample
          scene. The ones marked <span className="showcase-badge">in editor</span>{" "}
          are in the effect selector right now — the rest are experiments still
          on the workbench. Every one is seeded and deterministic (no{" "}
          <code>Math.random</code>), so what you see here is exactly what
          exports.
        </p>
        <p className="showcase-legend" aria-hidden="true">
          <span className="showcase-legend-gray">gray = base / image layer</span>
          <span className="showcase-legend-mint">mint = effect glyph layer</span>
        </p>
      </header>

      {SHOWCASE_CATEGORIES.map((cat) => {
        const items = SHOWCASE_EFFECTS.filter((e) => e.category === cat.key);
        return (
          <section
            key={cat.key}
            className="landing-section showcase-section"
            aria-labelledby={`cat-${cat.key}`}
          >
            <h2 id={`cat-${cat.key}`} className="showcase-cat-title">
              {cat.title}
              <span className="showcase-cat-count">{items.length}</span>
            </h2>
            <p className="landing-section-note">{cat.blurb}</p>
            <div className="showcase-grid">
              {items.map((def) => (
                <EffectCard key={def.id} def={def} register={register} />
              ))}
            </div>
          </section>
        );
      })}

      <section className="landing-section showcase-outro">
        <p className="landing-body">
          The in-editor effects are ready to use now — open one over your own
          image, tune it, and export. The experiments are next in line.
        </p>
        <div className="landing-cta-row">
          <Link href="/editor" className="landing-cta">
            Open Editor
            <ArrowRightIcon size={16} weight="bold" />
          </Link>
          <Link href="/" className="landing-cta-secondary">
            Back to home
          </Link>
        </div>
      </section>
    </div>
  );
}
