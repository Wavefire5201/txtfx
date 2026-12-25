import { afterEach, describe, expect, it } from "vitest";
import { measureGrid } from "./ascii";
import { prepareExportContext } from "./export/video";
import { loadTestImage, makeScene } from "@/test/fixtures";

// The editor lays text out in the DOM and exports lay it out on a canvas, at
// different sizes. A scene must get the same characters in both.

let box: HTMLElement | null = null;
afterEach(() => box?.remove());

function pre(width: number, height: number, css = ""): HTMLPreElement {
  const { fontFamily, lineHeight, letterSpacing } = makeScene().ascii;
  box = document.createElement("div");
  box.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;${css}`;
  const el = document.createElement("pre");
  el.style.cssText = `position:absolute;inset:0;margin:0;box-sizing:border-box;font-weight:700;` +
    `font-family:${fontFamily};line-height:${lineHeight};letter-spacing:${letterSpacing}`;
  box.appendChild(el);
  document.body.appendChild(box);
  return el;
}

describe("preview and export use the same grid", () => {
  it.each([390, 830, 1100, 1777])("canvas %ipx wide", async (width) => {
    const scene = makeScene();
    scene.ascii.fontSize = "0.85vw";
    const img = await loadTestImage(320, 200);
    const preview = measureGrid(pre(width, width * 0.625), scene.ascii.fontSize);
    for (const out of [1280, 1920]) {
      const { grid } = await prepareExportContext(scene, img, null, out, out * 0.625);
      expect([preview.cols, preview.rows]).toEqual([grid.cols, grid.rows]);
      // Glow covers the same share of the picture
      expect(preview.glowScale! / width).toBeCloseTo(grid.glowScale! / out, 8);
    }
  });

  it("is unaffected by zooming the canvas", () => {
    const plain = measureGrid(pre(830, 500), "12px");
    box!.remove();
    const zoomed = measureGrid(pre(830, 500, "transform:scale(1.5)"), "12px");
    expect(zoomed.cols).toBe(plain.cols);
    expect(zoomed.rows).toBe(plain.rows);
    expect(zoomed.charW).toBeCloseTo(plain.charW, 3);
  });
});
