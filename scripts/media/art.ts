/**
 * Source pictures for the README demos. Each function runs inside the browser
 * (Playwright serializes it), so it can only use what it defines or receives.
 */
type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export const planet: Draw = (ctx, w, h) => {
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  ctx.fillStyle = "#05060d";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = `rgba(200,215,255,${0.25 + rnd() * 0.6})`;
    ctx.fillRect(rnd() * w, rnd() * h * 0.7, 2 + rnd() * 2, 2 + rnd() * 2);
  }
  const x = w * 0.64, y = h * 0.4, r = h * 0.25;
  const ring = (from: number, to: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.scale(1, 0.26);
    for (const [radius, width, alpha] of [[1.55, 0.2, 0.95], [1.88, 0.26, 0.6]]) {
      ctx.beginPath();
      ctx.arc(0, 0, r * radius, from, to);
      ctx.lineWidth = r * width;
      ctx.strokeStyle = `rgba(255,205,150,${alpha})`;
      ctx.stroke();
    }
    ctx.restore();
  };
  ring(Math.PI, Math.PI * 2);
  const body = ctx.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.1, x, y, r * 1.05);
  body.addColorStop(0, "#fff0d8");
  body.addColorStop(0.45, "#e08a5a");
  body.addColorStop(0.8, "#7a2f55");
  body.addColorStop(1, "#1c0f2c");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ring(0, Math.PI);
  const ridges: [number, number, string, string][] = [
    [0.7, 0.1, "#3d3a78", "#1b1a3d"], [0.79, 0.12, "#2a5f7a", "#0f2436"], [0.9, 0.08, "#173544", "#04090d"],
  ];
  ridges.forEach(([base, amp, top, bottom], n) => {
    const fill = ctx.createLinearGradient(0, h * (base - amp), 0, h);
    fill.addColorStop(0, top);
    fill.addColorStop(1, bottom);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let px = 0; px <= w; px += 4) {
      const t = (px / w) * Math.PI * 2;
      const peak = Math.abs(Math.sin(t * (1.3 + n * 0.7) + n * 2)) * 0.7 + Math.sin(t * 5.3 + n) * 0.18 + Math.sin(t * 13 + n) * 0.07;
      ctx.lineTo(px, h * (base - amp * peak));
    }
    ctx.lineTo(w, h);
    ctx.fill();
  });
};

export const city: Draw = (ctx, w, h) => {
  let s = 77;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#070a18");
  sky.addColorStop(0.7, "#27325c");
  sky.addColorStop(1, "#5b4a78");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (const [layer, wall, light] of [[0.62, "#1a2142", 0.18], [0.42, "#080b18", 0.5]] as [number, string, number][]) {
    for (let x = -20; x < w; ) {
      const bw = w * (0.05 + rnd() * 0.05), bh = h * layer * (0.55 + rnd() * 0.6);
      ctx.fillStyle = wall;
      ctx.fillRect(x, h - bh, bw, bh);
      for (let wy = h - bh + 12; wy < h - 8; wy += 17) {
        for (let wx = x + 8; wx < x + bw - 10; wx += 15) {
          if (rnd() > light) continue;
          ctx.fillStyle = rnd() < 0.25 ? "#8fe3ff" : "#ffd98a";
          ctx.fillRect(wx, wy, 8, 9);
        }
      }
      x += bw + w * 0.006;
    }
  }
};

export const eye: Draw = (ctx, w, h) => {
  ctx.fillStyle = "#050608";
  ctx.fillRect(0, 0, w, h);
  const x = w / 2, y = h / 2, r = h * 0.33;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.08, y);
  ctx.quadraticCurveTo(x, -h * 0.28, w * 0.92, y);
  ctx.quadraticCurveTo(x, h * 1.28, w * 0.08, y);
  ctx.clip();
  const white = ctx.createRadialGradient(x, y, r * 0.8, x, y, w * 0.42);
  white.addColorStop(0, "#9fb0bd");
  white.addColorStop(1, "#2a323a");
  ctx.fillStyle = white;
  ctx.fillRect(0, 0, w, h);
  const iris = ctx.createRadialGradient(x, y, r * 0.3, x, y, r);
  iris.addColorStop(0, "#eaffd0");
  iris.addColorStop(0.45, "#3fd08a");
  iris.addColorStop(0.9, "#0b4a44");
  iris.addColorStop(1, "#02100f");
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    ctx.strokeStyle = i % 2 ? "rgba(0,30,25,.45)" : "rgba(230,255,220,.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42);
    ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    ctx.stroke();
  }
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.34, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#8d9aa6";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, y);
  ctx.quadraticCurveTo(x, -h * 0.28, w * 0.92, y);
  ctx.stroke();
};

export const volcano: Draw = (ctx, w, h) => {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#07060a");
  sky.addColorStop(1, "#4a1512");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const x = w / 2, top = h * 0.42;
  const glow = ctx.createRadialGradient(x, top, 4, x, top, h * 0.45);
  glow.addColorStop(0, "rgba(255,190,90,.95)");
  glow.addColorStop(0.3, "rgba(255,90,30,.45)");
  glow.addColorStop(1, "rgba(255,60,20,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const rock = ctx.createLinearGradient(x - w * 0.3, 0, x + w * 0.35, 0);
  rock.addColorStop(0, "#7c5a58");
  rock.addColorStop(0.5, "#3a2628");
  rock.addColorStop(1, "#120b0f");
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.055, top);
  ctx.quadraticCurveTo(x - w * 0.13, h * 0.8, x - w * 0.44, h);
  ctx.lineTo(x + w * 0.44, h);
  ctx.quadraticCurveTo(x + w * 0.13, h * 0.8, x + w * 0.055, top);
  ctx.fill();
  ctx.strokeStyle = "#ffb04a";
  ctx.lineCap = "round";
  for (const [dx, width] of [[-0.06, 7], [0.01, 13], [0.09, 6]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x + w * dx * 0.35, top + 4);
    ctx.bezierCurveTo(x + w * dx * 0.4, h * 0.6, x + w * dx * 2.1, h * 0.7, x + w * dx * 1.7, h);
    ctx.stroke();
  }
};
