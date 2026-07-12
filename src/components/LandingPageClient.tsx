"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, GithubLogoIcon, PlayIcon } from "@phosphor-icons/react";
import { LandingAsciiDemo } from "@/components/LandingAsciiDemo";
import { LandingFooterWordmark } from "@/components/LandingFooterWordmark";
import { LandingGalleryTile } from "@/components/LandingGalleryTile";
import { maskTile, rampTile } from "@/lib/landing-ascii";

const GITHUB_URL = "https://github.com/Wavefire5201/txtfx";

const RAMP_TILE = rampTile();
const MASK_TILE = maskTile();

// Live gallery tiles reuse the effects-lab generators (all real editor
// effects now), so "made with txtfx" actually animates the product.
const GALLERY = [
  { id: "plasma", name: "plasma", meta: "interference field" },
  { id: "orbit", name: "orbit", meta: "satellites + trails" },
  { id: "aurora", name: "aurora", meta: "light curtains" },
];

const FEATURES = [
  {
    title: "Image to ASCII",
    body: "Tune font size, character ramp, gamma, opacity, and blend until the conversion looks right.",
  },
  {
    title: "Layered effects",
    body: "Stack twinkle, rain, fire, plasma, aurora, and more — 18 effects, each with its own controls.",
  },
  {
    title: "Mask painting",
    body: "Brush regions directly on the canvas to keep effects exactly where they belong.",
  },
  {
    title: "Timeline and export",
    body: "Schedule effects, loop playback, and export stills, GIF, WebM/MP4, APNG, HTML, or an embed snippet.",
  },
];

const STEPS = [
  {
    title: "Add an image",
    body: "Drop a photo, logo, or render into the editor. It converts to ASCII instantly.",
  },
  {
    title: "Tune the ASCII look",
    body: "Adjust the character ramp, density, and blend until the image reads the way you want.",
  },
  {
    title: "Layer effects and masks",
    body: "Add motion on top, then paint masks so each effect stays in its region.",
  },
  {
    title: "Export, share, or embed",
    body: "Save a still or animation, get a share link, or drop the scene into any site.",
  },
];

const EXPORT_FORMATS = ["PNG", "GIF", "WebM", "MP4", "APNG", "HTML"];

export function LandingPageClient() {
  const [fx, setFx] = useState({ twinkle: true, rain: true, lightning: false });
  const toggleFx = (key: keyof typeof fx) =>
    setFx((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="landing-page">
      <nav className="landing-nav" aria-label="Main">
        <Link href="/" className="landing-logo">
          txtfx
        </Link>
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
        <Link href="/effects" className="landing-nav-link">
          Effects
        </Link>
        <Link href="/docs" className="landing-nav-link">
          Docs
        </Link>
        <Link href="/editor" className="landing-nav-link">
          Editor
        </Link>
      </nav>

      <header className="landing-hero">
        <div className="landing-hero-copy">
          <h1 className="landing-title">
            txtfx turns images into animated&nbsp;ASCII.
          </h1>
          <p className="landing-subtitle">
            Drop in an image, layer motion effects, mask regions, and export a
            shareable ASCII animation.
          </p>
          <div className="landing-cta-row">
            <Link href="/editor?example=1" className="landing-cta">
              <PlayIcon size={14} weight="fill" />
              Try with example
            </Link>
            <Link href="/editor" className="landing-cta-secondary">
              Open empty editor
              <ArrowRightIcon size={14} weight="bold" />
            </Link>
            <Link href="/docs" className="landing-cta-tertiary">
              View Docs
            </Link>
          </div>
          <p className="landing-hero-note">
            <span>Free and open source</span> · <span>No account needed</span>{" "}
            · <span>Runs in your browser</span>
          </p>
        </div>

        <div className="landing-demo-col">
        <div className="landing-demo-panel">
          <div className="landing-demo-head">
            <span className="landing-demo-file">moonrise.png → ascii</span>
            <span className="landing-demo-dims">64×22 · seed 5201</span>
          </div>
          <div className="landing-demo-screen">
            <LandingAsciiDemo enabled={fx} />
          </div>
          <div className="landing-demo-foot">
            <div className="landing-demo-chips">
              {(["twinkle", "rain", "lightning"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={"landing-chip" + (fx[key] ? " is-on" : "")}
                  aria-pressed={fx[key]}
                  onClick={() => toggleFx(key)}
                >
                  {key}
                </button>
              ))}
            </div>
            <div className="landing-demo-timeline" aria-hidden="true">
              <span className="landing-demo-playhead" />
            </div>
            <span className="landing-demo-loop">loop · 8s</span>
          </div>
        </div>
          <div className="landing-demo-hint" aria-hidden="true">
            <svg
              className="landing-demo-hint-arrow"
              viewBox="0 0 96 104"
              width="84"
              height="92"
              fill="none"
            >
              <path
                d="M86 96 C 66 94, 52 84, 48 66 C 45 48, 60 44, 58 58 C 56 70, 40 68, 38 54 C 36 38, 34 24, 26 10"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M26 10 L 18 21 M26 10 L 38 15"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="landing-demo-hint-text">try toggling<br />the effects</span>
          </div>
        </div>
      </header>

      <section className="landing-section" aria-labelledby="features-heading">
        <p className="landing-eyebrow">Features</p>
        <h2 id="features-heading" className="landing-h2">
          Everything between image and animation.
        </h2>
        <div className="landing-feature-grid">
          <article className="landing-feature">
            <div className="landing-feature-visual">
              <pre className="landing-tile-art" aria-hidden="true">
                {RAMP_TILE}
              </pre>
            </div>
            <h3 className="landing-h3">{FEATURES[0].title}</h3>
            <p className="landing-body">{FEATURES[0].body}</p>
          </article>

          <article className="landing-feature">
            <div className="landing-feature-visual">
              <div className="landing-layer-stack" aria-hidden="true">
                <div className="landing-layer is-on">
                  <span className="landing-layer-dot" />
                  twinkle
                  <span className="landing-layer-mode">screen</span>
                </div>
                <div className="landing-layer is-on">
                  <span className="landing-layer-dot" />
                  rain
                  <span className="landing-layer-mode">overlay</span>
                </div>
                <div className="landing-layer">
                  <span className="landing-layer-dot" />
                  lightning
                  <span className="landing-layer-mode">off</span>
                </div>
              </div>
            </div>
            <h3 className="landing-h3">{FEATURES[1].title}</h3>
            <p className="landing-body">{FEATURES[1].body}</p>
          </article>

          <article className="landing-feature">
            <div className="landing-feature-visual">
              <div className="landing-mask-wrap" aria-hidden="true">
                <pre className="landing-tile-art">
                  {MASK_TILE.map((row, i) => (
                    <span key={i}>
                      {row.map((seg, j) =>
                        seg.masked ? (
                          <span key={j} className="landing-mask-region">
                            {seg.text}
                          </span>
                        ) : (
                          seg.text
                        ),
                      )}
                      {"\n"}
                    </span>
                  ))}
                </pre>
                <span className="landing-mask-ring" />
                <span className="landing-mask-cursor" />
              </div>
            </div>
            <h3 className="landing-h3">{FEATURES[2].title}</h3>
            <p className="landing-body">{FEATURES[2].body}</p>
          </article>

          <article className="landing-feature">
            <div className="landing-feature-visual">
              <div className="landing-timeline-mock" aria-hidden="true">
                <div className="landing-track">
                  <span className="landing-track-bar" style={{ left: "4%", width: "58%" }}>
                    twinkle
                  </span>
                </div>
                <div className="landing-track">
                  <span className="landing-track-bar" style={{ left: "26%", width: "44%" }}>
                    rain
                  </span>
                </div>
                <div className="landing-format-row">
                  {EXPORT_FORMATS.map((f) => (
                    <span key={f} className="landing-chip">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <h3 className="landing-h3">{FEATURES[3].title}</h3>
            <p className="landing-body">{FEATURES[3].body}</p>
          </article>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="how-heading">
        <p className="landing-eyebrow">How it works</p>
        <h2 id="how-heading" className="landing-h2">
          Four steps, start to export.
        </h2>
        <ol className="landing-steps">
          {STEPS.map((step, i) => (
            <li key={step.title} className="landing-step">
              <span className="landing-step-num" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="landing-h3">{step.title}</h3>
              <p className="landing-body">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section" aria-labelledby="gallery-heading">
        <p className="landing-eyebrow">Made with txtfx</p>
        <h2 id="gallery-heading" className="landing-h2">
          What the output looks like.
        </h2>
        <p className="landing-section-note">
          Generated examples in the editor&apos;s visual language — not user
          submissions.
        </p>
        <div className="landing-gallery">
          {GALLERY.map((item) => (
            <figure key={item.id} className="landing-gallery-item">
              <LandingGalleryTile
                effectId={item.id}
                label={`Animated ${item.name} example made with txtfx`}
              />
              <figcaption className="landing-gallery-caption">
                <span>{item.name}</span>
                <span className="landing-gallery-meta">{item.meta}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="landing-section landing-access" aria-labelledby="access-heading">
        <p className="landing-eyebrow">Access</p>
        <h2 id="access-heading" className="landing-h2">
          Free and open source.
        </h2>
        <p className="landing-body landing-access-body">
          txtfx is a free, open-source web editor. No account, no install —
          scenes render in your browser and every export is yours to keep.
        </p>
        <div className="landing-cta-row landing-cta-center">
          <Link href="/editor?example=1" className="landing-cta">
            <PlayIcon size={14} weight="fill" />
            Try with example
          </Link>
          <Link href="/editor" className="landing-cta-secondary">
            Open empty editor
            <ArrowRightIcon size={14} weight="bold" />
          </Link>
          <Link href="/docs" className="landing-cta-tertiary">
            View Docs
          </Link>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-row">
          <div className="landing-footer-left">
            <nav className="landing-footer-links" aria-label="Footer">
              <Link href="/editor" className="landing-footer-link">
                Editor
              </Link>
              <Link href="/docs" className="landing-footer-link">
                Docs
              </Link>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="landing-footer-link"
              >
                GitHub
              </a>
            </nav>
            <span className="landing-footer-note">
              © {new Date().getFullYear()} txtfx
            </span>
          </div>
          <LandingFooterWordmark />
        </div>
      </footer>
    </div>
  );
}
