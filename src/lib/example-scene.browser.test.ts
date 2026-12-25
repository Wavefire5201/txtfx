import { expect, it } from "vitest";
import { prepareExportContext } from "@/engine/export/video";
import { createExampleScene } from "./example-scene";

// The example is the first thing people see. It was once a dark picture whose
// empty sky filled with the densest characters.
it("the example has an open sky and a planet effects pass behind", async () => {
  const scene = createExampleScene()!;
  const image = new Image();
  image.src = scene.image.data;
  await image.decode();
  const { baseText, maskGrid, grid } = await prepareExportContext(scene, image, null, 1280, 720);

  const lines = baseText.split("\n");
  const blank = (text: string) => text.split(" ").length - 1;
  const share = blank(lines.join("")) / (grid.cols * grid.rows);
  expect(share).toBeGreaterThan(0.4);
  expect(share).toBeLessThan(0.85);
  // The ramp is used in full, not two or three characters of it
  expect(new Set(baseText.replace(/\s/g, "")).size).toBeGreaterThanOrEqual(8);

  const at = (x: number, y: number) => maskGrid.get(Math.floor(y * grid.rows), Math.floor(x * grid.cols));
  expect(at(0.62, 0.37)).toBeLessThan(0.1); // planet: in front of the effects
  expect(at(0.2, 0.2)).toBeGreaterThan(0.9); // sky
});
