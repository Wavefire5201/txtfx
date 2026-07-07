"use client";

import { useEffect, useRef } from "react";
import { mulberry32 } from "@/engine/prng";

/**
 * The footer wordmark: a boiling ASCII field with rain streaks, firework
 * bursts, and a moving scan band, clipped to giant "txtfx" glyphs in the
 * real mono font via canvas destination-in compositing. Glyphs are drawn
 * with a squeezed advance so the word clumps, and the baseline sits below
 * the canvas edge so the letters run off the bottom of the page.
 */

const RAMP = " .:;=+xtfLCG08%@";
const BASE_COLOR = "#5a5f68";
const SWEEP_COLOR = "#8a919b";
const MINT = "#8fdcae";
const WORD = "txtfx";
const SQUEEZE = 0.84; // fraction of the mono advance between glyphs
const CROP = 0.06; // fraction of the font size cut off at the bottom
const FW_PERIOD = 2.4; // seconds between firework bursts
const FW_LIFE = 1.5; // seconds a burst stays visible

function monoFamily(): string {
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-jb-mono")
    .trim();
  return v ? `${v}, monospace` : "monospace";
}

interface Drop {
  x: number;
  off: number;
  sp: number;
  len: number;
}

export function LandingFooterWordmark() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let family = "monospace";
    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let fontPx = 0;
    let glyphW = 0;
    let cellW = 7;
    let cellH = 10;
    let phase = new Float32Array(0);
    let speed = new Float32Array(0);
    let drops: Drop[] = [];
    // The glyph mask lives on its own canvas: destination-in intersects per
    // draw call, so five separate fillText calls would erase each other —
    // the mask must land in ONE composite (a single drawImage).
    const maskCanvas = document.createElement("canvas");

    const layout = () => {
      width = wrap.clientWidth;
      if (width < 10) return;
      ctx.font = `800 100px ${family}`;
      const tw1 = ctx.measureText("t").width / 100; // glyph width per 1px of size
      // Word width with squeezed advances: 4 advances + the last glyph.
      const wordW = tw1 * (SQUEEZE * (WORD.length - 1) + 1);
      fontPx = Math.min((width * 0.98) / wordW, 360);
      glyphW = tw1 * fontPx;
      // Ascender band, minus the slice that runs off the bottom edge.
      height = Math.ceil(fontPx * (0.86 - CROP));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Cells scale with the type so strokes always span several cells.
      cellH = Math.max(4, Math.min(10, fontPx / 26));
      cellW = cellH * 0.7;
      cols = Math.ceil(width / cellW);
      rows = Math.ceil(height / cellH);
      const rng = mulberry32(0x7f00);
      phase = new Float32Array(cols * rows);
      speed = new Float32Array(cols * rows);
      for (let i = 0; i < cols * rows; i++) {
        phase[i] = rng() * Math.PI * 2;
        speed[i] = 0.5 + rng() * 1.2;
      }
      drops = Array.from({ length: 36 }, () => ({
        x: rng() * width,
        off: rng() * (height + 40),
        sp: 35 + rng() * 45,
        len: 2 + Math.floor(rng() * 2),
      }));

      // Pre-render the clumped wordmark mask: glyphs drawn with a squeezed
      // advance, baseline below the bottom edge so the word runs off-page.
      maskCanvas.width = canvas.width;
      maskCanvas.height = canvas.height;
      const mctx = maskCanvas.getContext("2d");
      if (mctx) {
        mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        mctx.font = `800 ${fontPx}px ${family}`;
        mctx.textAlign = "left";
        mctx.textBaseline = "alphabetic";
        mctx.fillStyle = "#fff";
        const advance = glyphW * SQUEEZE;
        const totalW = advance * (WORD.length - 1) + glyphW;
        const x0 = (width - totalW) / 2;
        const baseY = height + fontPx * CROP;
        for (let i = 0; i < WORD.length; i++) {
          mctx.fillText(WORD[i], x0 + i * advance, baseY);
        }
      }
    };

    const paintFireworks = (t: number) => {
      const idx = Math.floor(t / FW_PERIOD);
      const local = t - idx * FW_PERIOD;
      if (local > FW_LIFE) return;
      const rng = mulberry32(0xf14e + idx * 7919);
      const cx = width * (0.12 + 0.76 * rng());
      const cy = height * (0.1 + 0.4 * rng());
      const n = 24;
      const reach = height * (0.55 + 0.35 * rng());
      ctx.globalAlpha = Math.max(0, 1 - local / FW_LIFE);
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.4;
        const sp = 0.55 + 0.45 * rng();
        const px = cx + Math.cos(ang) * reach * sp * local * 0.85;
        const py =
          cy +
          Math.sin(ang) * reach * sp * local * 0.55 +
          height * 0.55 * local * local; // gravity
        const ch = local < 0.25 ? "@" : local < 0.6 ? "*" : local < 1 ? "+" : ".";
        ctx.fillText(
          ch,
          Math.round(px / cellW) * cellW,
          Math.round(py / cellH) * cellH,
        );
      }
      ctx.globalAlpha = 1;
    };

    const paint = (t: number) => {
      if (width < 10) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.font = `600 ${cellH}px ${family}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      // Boiling ramp field, with a soft scan band of extra light.
      const sweepX = ((t * 0.1) % 1.5) * cols;
      const sweep: { ch: string; x: number; y: number }[] = [];
      ctx.fillStyle = BASE_COLOR;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const v = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * speed[i] + phase[i]));
          const d = Math.abs(c - sweepX);
          const lit = d < 4 ? (1 - d / 4) * 0.5 : 0;
          const ch = RAMP[Math.floor(Math.min(1, v + lit) * (RAMP.length - 1))];
          if (ch === " ") continue;
          if (lit > 0.12) sweep.push({ ch, x: c * cellW, y: r * cellH });
          else ctx.fillText(ch, c * cellW, r * cellH);
        }
      }
      ctx.fillStyle = SWEEP_COLOR;
      for (const s of sweep) ctx.fillText(s.ch, s.x, s.y);

      // Rain: mint streaks falling through the letters.
      ctx.fillStyle = MINT;
      ctx.globalAlpha = 0.45;
      for (const d of drops) {
        const y = ((d.off + t * d.sp) % (height + 30)) - 15;
        const x = Math.round(d.x / cellW) * cellW;
        for (let k = 0; k < d.len; k++) {
          const py = Math.round((y - k * cellH) / cellH) * cellH;
          if (py < -cellH || py > height) continue;
          ctx.fillText(k === 0 ? "|" : "'", x, py);
        }
      }
      ctx.globalAlpha = 1;

      // Fireworks: one seeded burst per period, bright mint.
      paintFireworks(t);

      // Keep the field only where the wordmark's glyphs are — one composite.
      ctx.globalCompositeOperation = "destination-in";
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(maskCanvas, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    };

    let raf = 0;
    let visible = true;
    let tick = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible || tick++ % 2) return; // 30fps, paused offscreen
      paint((performance.now() - start) / 1000);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      layout();
      paint(reduceMotion ? 3.2 : (performance.now() - start) / 1000);
    });

    document.fonts.ready.then(() => {
      family = monoFamily();
      layout();
      paint(3.2);
      if (!reduceMotion) raf = requestAnimationFrame(loop);
      ro.observe(wrap);
    });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="landing-wordmark"
      role="img"
      aria-label="txtfx wordmark rendered as animated ASCII"
    >
      <canvas ref={canvasRef} className="landing-wordmark-canvas" aria-hidden="true" />
    </div>
  );
}
