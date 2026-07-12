/**
 * Generates a small example scene for onboarding — a procedural moonrise
 * image with subtle twinkle and rain effects.  The image is deliberately
 * crafted to produce appealing ASCII when the editor converts it: a bright
 * moon, a ridgeline with a lit crest, dark sky, and grain texture.
 *
 * Used by the "Try with example" button in the editor and the landing page
 * deep-link (`/editor?example=1`).
 */
import type { SceneData } from "@/engine/scene";

/**
 * Mulberry32 PRNG — same algorithm as the engine, seeded deterministically
 * so the example image is identical on every load.
 */
function mulberry32(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createExampleScene(): { scene: SceneData; imageUrl: string } {
  const w = 800;
  const h = 600;

  const canvas =
    typeof document !== "undefined" ? document.createElement("canvas") : null;
  let dataUrl = "";

  if (canvas) {
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const rng = mulberry32(5201);

      // --- sky ---
      ctx.fillStyle = "#0c0c11";
      ctx.fillRect(0, 0, w, h);

      // --- faint haze band in the sky (gives the ASCII sky a subtle gradient) ---
      const haze = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      haze.addColorStop(0, "rgba(30,30,50,0)");
      haze.addColorStop(0.6, "rgba(30,30,50,0.15)");
      haze.addColorStop(1, "rgba(30,30,50,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h * 0.55);

      // --- ridge (dark hill silhouette) ---
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const ridgeY =
          h * 0.58 +
          Math.sin(t * Math.PI * 2 * 0.7 + 0.6) * h * 0.035 +
          Math.sin(t * Math.PI * 2 * 1.7 + 1.7) * h * 0.015;
        ctx.lineTo(x, ridgeY);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = "#1a1a22";
      ctx.fill();

      // --- ridge crest highlight (thin bright line) ---
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const ridgeY =
          h * 0.58 +
          Math.sin(t * Math.PI * 2 * 0.7 + 0.6) * h * 0.035 +
          Math.sin(t * Math.PI * 2 * 1.7 + 1.7) * h * 0.015;
        if (x === 0) ctx.moveTo(x, ridgeY);
        else ctx.lineTo(x, ridgeY);
      }
      ctx.strokeStyle = "rgba(180,180,210,0.18)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // --- ridge body texture (faint vertical shading) ---
      for (let x = 0; x < w; x += 3) {
        const t = x / w;
        const ridgeY =
          h * 0.58 +
          Math.sin(t * Math.PI * 2 * 0.7 + 0.6) * h * 0.035 +
          Math.sin(t * Math.PI * 2 * 1.7 + 1.7) * h * 0.015;
        const depth = h - ridgeY;
        const shade = Math.floor(20 + rng() * 15);
        ctx.fillStyle = `rgb(${shade},${shade},${shade + 6})`;
        ctx.fillRect(x, ridgeY, 2, depth);
      }

      // --- moon ---
      const moonCx = w * 0.72;
      const moonCy = h * 0.27;
      const moonR = w * 0.045;

      // outer glow
      const glow = ctx.createRadialGradient(
        moonCx, moonCy, moonR * 0.5,
        moonCx, moonCy, moonR * 4,
      );
      glow.addColorStop(0, "rgba(220,225,255,0.18)");
      glow.addColorStop(0.5, "rgba(180,190,230,0.06)");
      glow.addColorStop(1, "rgba(180,190,230,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(moonCx, moonCy, moonR * 4, 0, Math.PI * 2);
      ctx.fill();

      // moon disc
      const moonGrad = ctx.createRadialGradient(
        moonCx, moonCy, 0,
        moonCx, moonCy, moonR,
      );
      moonGrad.addColorStop(0, "#e8ecf8");
      moonGrad.addColorStop(0.6, "#c8cfe8");
      moonGrad.addColorStop(1, "#a0a8c8");
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(moonCx, moonCy, moonR, 0, Math.PI * 2);
      ctx.fill();

      // --- scattered stars (bright pixels in the sky above the ridge) ---
      for (let i = 0; i < 60; i++) {
        const sx = rng() * w;
        const sy = rng() * h * 0.54;
        const brightness = 0.3 + rng() * 0.5;
        const size = rng() < 0.15 ? 2 : 1;
        ctx.fillStyle = `rgba(200,210,240,${brightness})`;
        ctx.fillRect(Math.floor(sx), Math.floor(sy), size, size);
      }

      // --- grain noise (everywhere, gives the ASCII texture) ---
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const noise = (rng() - 0.5) * 12;
        d[i] = Math.max(0, Math.min(255, d[i] + noise));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + noise));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + noise));
      }
      ctx.putImageData(imgData, 0, 0);

      dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    }
  }

  const scene: SceneData = {
    version: 1,
    seed: 5201,
    image: {
      data: "",
      width: w,
      height: h,
      opacity: 0.92,
    },
    ascii: {
      ramp: " .,·:-=+*#%@",
      fontSize: "0.85vw",
      fontFamily: "JetBrains Mono, monospace",
      lineHeight: 1.28,
      letterSpacing: "0",
      blendMode: "screen",
      opacity: 0.45,
      color: "#ffffff",
      gamma: 1.05,
      brightness: 0,
      contrast: 0.08,
      supersample: 3,
    },
    playback: { duration: 10, fps: 30, loop: true },
    effects: [
      {
        id: "twinkle-example",
        type: "twinkle",
        enabled: true,
        maskRegion: "both" as const,
        applyToAscii: true,
        timeline: { start: 0, end: null, mode: "continuous" as const },
        params: {
          count: 14,
          speedMin: 0.4,
          speedMax: 1.8,
          bigChance: 0.25,
          colors: ["#b8c4f0"],
          colorMode: "random",
          glowRadius: 14,
        },
      },
      {
        id: "rain-example",
        type: "rain",
        enabled: true,
        maskRegion: "background" as const,
        applyToAscii: false,
        timeline: { start: 0, end: null, mode: "continuous" as const },
        params: {
          density: 0.12,
          speedMin: 12,
          speedMax: 30,
          wind: 0,
          colors: ["#88aadd"],
          colorMode: "random",
          glowRadius: 8,
        },
      },
    ],
    mask: { data: "", feather: 4 },
  };

  return { scene, imageUrl: dataUrl };
}
