import { afterEach, expect, it, vi } from "vitest";
import { makeScene, makeTestImageDataUrl } from "@/test/fixtures";
import { RAMP_PRESETS } from "../ascii";
import { createDefaultScene, type SceneData } from "../scene";
import { exportEmbedSnippet } from "./embed";
import { exportStandaloneHTML } from "./html";
import { SCENE_FONT_BASE64 } from "./player-bundle";

// Outputs used to draw with whatever monospace font the viewer had: the editor's
// font was a different one, and shared pages may not load fonts from other sites.

afterEach(() => { document.body.innerHTML = ""; });

function scene(): SceneData {
  const base = makeScene();
  return {
    ...base,
    image: { data: makeTestImageDataUrl(64, 40), width: 64, height: 40, opacity: 1 },
    ascii: { ...base.ascii, fontFamily: createDefaultScene().ascii.fontFamily },
  };
}

async function expectSceneFontLoaded(frame: HTMLIFrameElement) {
  await vi.waitFor(() => {
    const faces = [...frame.contentDocument!.fonts].map((f) => `${f.family.replace(/['"]/g, "")} ${f.weight} ${f.status}`);
    expect(faces).toEqual(["JetBrains Mono 700 loaded"]);
  }, 3000);
}

it("exported HTML brings its font along", async () => {
  const html = exportStandaloneHTML(scene());
  expect(html).not.toMatch(/fonts\.g(oogleapis|static)\.com/);
  const frame = document.createElement("iframe");
  frame.srcdoc = html;
  document.body.append(frame);
  await expectSceneFontLoaded(frame);
});

it("the embed snippet brings its font along", async () => {
  document.body.innerHTML = exportEmbedSnippet(scene()).replace('sandbox="allow-scripts"', "").replace('loading="lazy"', "");
  await expectSceneFontLoaded(document.querySelector("iframe")!);
});

it("the font has every character of the ramp presets and effects", async () => {
  const load = async (family: string, sizeAdjust: string) => {
    const face = new FontFace(family, `url(data:font/woff2;base64,${SCENE_FONT_BASE64})`, { sizeAdjust } as FontFaceDescriptors);
    document.fonts.add(await face.load());
  };
  await Promise.all([load("SceneFont1x", "100%"), load("SceneFont2x", "200%")]);
  const ctx = document.createElement("canvas").getContext("2d")!;
  const width = (char: string, family: string) => {
    ctx.font = `40px ${family}, monospace`;
    return ctx.measureText(char).width;
  };
  // Only characters that come from the font itself double in size
  const has = (char: string) => Math.abs(width(char, "SceneFont2x") - 2 * width(char, "SceneFont1x")) < 0.1;
  expect(has("漢")).toBe(false);
  const chars = new Set(RAMP_PRESETS.map((p) => p.ramp).join("") + createDefaultScene().ascii.ramp + "·│");
  expect([...chars].filter((c) => !has(c))).toEqual([]);
});
