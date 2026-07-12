import { describe, it, expect } from "vitest";
import { imageToAscii, RAMP_PRESETS } from "./ascii";
import type { GridInfo } from "./effects/types";

// ---------------------------------------------------------------------------
// Deterministic converter tests on synthetic canvases. All geometry is chosen
// so cell boundaries align exactly with drawn shapes (no resampling bleed).
// The default ramp is " .`,:;cbaO0%#@": white → " ", black → "@".
// ---------------------------------------------------------------------------

function makeImage(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  draw(ctx);
  return c;
}

function grid(cols: number, rows: number, charW: number, charH: number, padX = 0, padY = 0): GridInfo {
  return { cols, rows, charW, charH, fontSize: 10, padX, padY };
}

function lines(text: string): string[] {
  return text.split("\n").slice(0, -1); // drop trailing empty from final \n
}

describe("imageToAscii", () => {
  it("is a pure function of (image, grid, config)", () => {
    const img = makeImage(60, 100, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 60, 100);
      grad.addColorStop(0, "#000");
      grad.addColorStop(1, "#fff");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 60, 100);
    });
    const g = grid(10, 10, 6, 10);
    const cfg = { edges: true, dither: 0.8, autoContrast: true, gamma: 1.3 };
    expect(imageToAscii(img, g, cfg)).toBe(imageToAscii(img, g, cfg));
  });

  it("registers non-square cells against the backdrop (alignment bug)", () => {
    // Stage 60×100 (charW 6 ≠ charH 10), image matches the stage aspect →
    // no crop. Black band at image y 40–60 must land exactly on rows 4–5.
    // The old sampler assumed square cells (aspect cols/rows = 1), cropped
    // the top/bottom and vertically magnified the band.
    const img = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 40, 60, 20);
    });
    const out = lines(imageToAscii(img, grid(10, 10, 6, 10)));
    expect(out[4]).toBe("@".repeat(10));
    expect(out[5]).toBe("@".repeat(10));
    for (const r of [0, 1, 2, 8, 9]) expect(out[r]).toBe(" ".repeat(10));
  });

  it("insets sampling by the centering padding (padX/padY)", () => {
    // Stage 66×110 with padX 3 / padY 5; the grid's first cell covers stage
    // px x∈[3,9), y∈[5,15). A black rect exactly there → only cell (0,0) inks.
    const img = makeImage(66, 110, (ctx) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(3, 5, 6, 10);
    });
    const out = lines(imageToAscii(img, grid(10, 10, 6, 10, 3, 5)));
    expect(out[0][0]).toBe("@");
    expect(out[0][1]).toBe(" ");
    expect(out[1][0]).toBe(" ");
  });

  it("cover-crops to the stage aspect when the image is wider", () => {
    // Stage 60×100 (aspect 0.6), image 120×100 → crop to x∈[30,90).
    // Black stripe at x 0–30 lies fully outside the crop → all blank.
    const img = makeImage(120, 100, (ctx) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 30, 100);
    });
    const out = lines(imageToAscii(img, grid(10, 10, 6, 10)));
    for (const row of out) expect(row).toBe(" ".repeat(10));
  });

  it("invert flips light and dark", () => {
    const black = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 60, 100);
    });
    const g = grid(10, 10, 6, 10);
    expect(lines(imageToAscii(black, g))[0]).toBe("@".repeat(10));
    expect(lines(imageToAscii(black, g, { invert: true }))[0]).toBe(" ".repeat(10));
  });

  it("auto levels stretches a low-contrast image to the full ramp", () => {
    // Top half 40% gray, bottom half 60% gray (rgb 102 / 153 — exact /255)
    const img = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "rgb(102,102,102)";
      ctx.fillRect(0, 0, 60, 50);
      ctx.fillStyle = "rgb(153,153,153)";
      ctx.fillRect(0, 50, 60, 50);
    });
    const g = grid(10, 10, 6, 10);
    const plain = lines(imageToAscii(img, g));
    expect(plain[0][0]).not.toBe("@");
    expect(plain[9][0]).not.toBe(" ");
    const stretched = lines(imageToAscii(img, g, { autoContrast: true }));
    expect(stretched[0]).toBe("@".repeat(10)); // darker half → densest glyph
    expect(stretched[9]).toBe(" ".repeat(10)); // lighter half → blank
  });

  it("brightness and contrast shift the tone mapping", () => {
    const mid = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "rgb(128,128,128)";
      ctx.fillRect(0, 0, 60, 100);
    });
    const g = grid(10, 10, 6, 10);
    expect(lines(imageToAscii(mid, g, { brightness: 1 }))[0]).toBe(" ".repeat(10));
    expect(lines(imageToAscii(mid, g, { brightness: -1 }))[0]).toBe("@".repeat(10));
    // Full negative contrast collapses everything to mid-gray → one uniform glyph
    const flat = lines(imageToAscii(mid, g, { contrast: -1 }));
    const uniq = new Set(flat.join(""));
    expect(uniq.size).toBe(1);
  });

  it("edge glyphs: vertical boundary → |, horizontal → -", () => {
    const g = grid(10, 10, 6, 10);
    const vert = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 30, 100); // left half black
    });
    const vOut = lines(imageToAscii(vert, g, { edges: true }));
    for (const row of vOut) {
      expect(row[4]).toBe("|");
      expect(row[5]).toBe("|");
      expect(row[2]).toBe("@"); // interior keeps the tone ramp
      expect(row[8]).toBe(" ");
    }
    const horiz = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 60, 50); // top half black
    });
    const hOut = lines(imageToAscii(horiz, g, { edges: true }));
    expect(hOut[4]).toBe("-".repeat(10));
    expect(hOut[5]).toBe("-".repeat(10));
    expect(hOut[2]).toBe("@".repeat(10));
  });

  it("edge glyphs: diagonal boundaries map to \\ and / in screen space", () => {
    // Square cells so a 45° image diagonal is a 45° visual diagonal.
    const g = grid(10, 10, 8, 8);
    const down = makeImage(80, 80, (ctx) => {
      // Black below the top-left → bottom-right diagonal
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(80, 80);
      ctx.lineTo(0, 80);
      ctx.closePath();
      ctx.fill();
    });
    const dOut = lines(imageToAscii(down, g, { edges: true }));
    // Sample boundary cells away from the corners
    expect(dOut[4][4]).toBe("\\");
    expect(dOut[5][5]).toBe("\\");
    const up = makeImage(80, 80, (ctx) => {
      // Black below the bottom-left → top-right diagonal
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.moveTo(80, 0);
      ctx.lineTo(0, 80);
      ctx.lineTo(80, 80);
      ctx.closePath();
      ctx.fill();
    });
    const uOut = lines(imageToAscii(up, g, { edges: true }));
    expect(uOut[4][5]).toBe("/");
    expect(uOut[5][4]).toBe("/");
  });

  it("ordered dither breaks a flat tone into a deterministic mix of adjacent steps", () => {
    // rgb 124 → ink 0.514 → ramp index 6.68: dither pushes cells to 6 or 7
    const img = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "rgb(124,124,124)";
      ctx.fillRect(0, 0, 60, 100);
    });
    const g = grid(10, 10, 6, 10);
    const flat = lines(imageToAscii(img, g)).join("");
    expect(new Set(flat).size).toBe(1);
    const dithered = imageToAscii(img, g, { dither: 1 });
    const uniq = new Set(lines(dithered).join(""));
    expect(uniq.size).toBe(2);
    expect(imageToAscii(img, g, { dither: 1 })).toBe(dithered);
  });

  it("falls back to the default ramp when given an empty ramp", () => {
    const img = makeImage(60, 100, () => {});
    const out = imageToAscii(img, grid(10, 10, 6, 10), { ramp: "" });
    expect(out).not.toContain("undefined");
    expect(lines(out)[0]).toBe(" ".repeat(10));
  });

  it("supersampling averages sub-cell detail instead of point-sampling", () => {
    // 50% black/white checker at sub-cell scale → every cell averages to ~50%
    const img = makeImage(60, 100, (ctx) => {
      ctx.fillStyle = "#000";
      for (let y = 0; y < 100; y += 2) {
        for (let x = y % 4 === 0 ? 0 : 2; x < 60; x += 4) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    });
    const out = lines(imageToAscii(img, grid(10, 10, 6, 10), { supersample: 4 })).join("");
    expect(out).not.toContain("@");
    expect(out).not.toContain(" ");
  });

  it("ramp presets are sparse→dense and start blank", () => {
    for (const p of RAMP_PRESETS) {
      expect(p.ramp.length).toBeGreaterThanOrEqual(2);
      expect(p.ramp[0]).toBe(" ");
    }
  });
});
