import { describe, it, expect, afterEach } from "vitest";
import { asciiConfigFromScene, imageToAscii, measureGrid } from "./ascii";
import { exportStandaloneHTML } from "./export/html";
import { exportStillImage, prepareExportContext, renderFrame } from "./export/video";
import type { SceneData } from "./scene";
import { loadTestImage, makeEffect, makeScene, makeTestImageDataUrl } from "@/test/fixtures";

// ---------------------------------------------------------------------------
// The editor, the embed player, and the exporters must agree on what a scene
// looks like. Each of these once diverged silently from the editor.
// ---------------------------------------------------------------------------

let iframe: HTMLIFrameElement | null = null;
afterEach(() => {
  iframe?.remove();
  iframe = null;
});

async function loadPlayer(scene: SceneData): Promise<Document> {
  const html = exportStandaloneHTML(scene).replace(/<link[^>]*>/g, "");
  iframe = document.createElement("iframe");
  iframe.style.cssText = "width:640px;height:400px;border:0";
  document.body.appendChild(iframe);
  iframe.srcdoc = html;
  await new Promise<void>((resolve) => iframe!.addEventListener("load", () => resolve(), { once: true }));
  return iframe.contentDocument!;
}

async function until(check: () => boolean, timeoutMs = 4000): Promise<boolean> {
  const end = performance.now() + timeoutMs;
  while (performance.now() < end) {
    if (check()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return check();
}

function litPixels(source: CanvasImageSource, w: number, h: number): number {
  const probe = document.createElement("canvas");
  probe.width = w;
  probe.height = h;
  const ctx = probe.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  let lit = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 8) lit++;
  return lit;
}

describe("embed player matches the editor", () => {
  it("applies the scene's tone, edge, dither, and cutoff settings", async () => {
    const scene = makeScene();
    scene.image = { data: makeTestImageDataUrl(320, 200), width: 320, height: 200 };
    Object.assign(scene.ascii, {
      gamma: 1.8, contrast: 0.4, brightness: 0.1, invert: true, edges: true, dither: 0.6, emptyThreshold: 0.15,
    });
    const doc = await loadPlayer(scene);
    const pre = doc.getElementById("A") as HTMLPreElement;
    expect(await until(() => (pre.textContent?.length ?? 0) > 100)).toBe(true);
    const actual = pre.textContent;

    pre.style.padding = "0";
    const expected = imageToAscii(await loadTestImage(320, 200), measureGrid(pre, scene.ascii.fontSize), asciiConfigFromScene(scene.ascii));
    expect(actual).toBe(expected);
  });

  it("still plays effects when the image fails to load", async () => {
    const scene = makeScene({ effects: [makeEffect("plasma", { coverage: 0 })] });
    scene.image = { data: "data:image/png;base64,AAAA", width: 10, height: 10 };
    const doc = await loadPlayer(scene);
    const gl = doc.getElementById("GLC") as HTMLCanvasElement;
    // Sized by the player once playback starts (canvas default is 300x150)
    expect(await until(() => gl.width >= 640)).toBe(true);
  });
});

describe("exports match the editor", () => {
  it("simulates particle effects up to a still's timestamp", async () => {
    const scene = makeScene({
      effects: [makeEffect("rain", { density: 1, imageInfluence: 0, glowRadius: 0 })],
    });
    scene.ascii.opacity = 0;
    const img = await loadTestImage(320, 200);
    const blob = await exportStillImage(scene, img, null, { width: 320, height: 200, time: 2, transparent: true });
    const bitmap = await createImageBitmap(blob);
    expect(litPixels(bitmap, 320, 200)).toBeGreaterThan(50);
  });

  it.each([["boil", { boil: 0.8 }], ["ripple", { rippleAmount: 1 }]])(
    "animates the base text when %s is on",
    async (_name, ascii) => {
      const scene = makeScene();
      Object.assign(scene.ascii, ascii);
      const ec = await prepareExportContext(scene, await loadTestImage(320, 200), null, 320, 200);
      const grab = (t: number) => {
        renderFrame(ec, 0, t);
        return ec.ctx.getImageData(0, 0, 320, 200).data.slice();
      };
      const a = grab(0);
      const b = grab(0.5);
      expect(a.some((v, i) => v !== b[i])).toBe(true);
      // Same time, same picture: the animation is a pure function of time
      const again = grab(0);
      expect(again.every((v, i) => v === a[i])).toBe(true);
    },
  );
});
