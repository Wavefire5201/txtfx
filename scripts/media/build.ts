/**
 * Regenerates the README media in docs/media by driving the real editor:
 * open a scene, export it, take the screenshots.
 *
 * Usage: bun run build && bun run start &   then   bun run media [base-url]
 * Needs ffmpeg with libwebp, and Playwright's Chromium.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { DEMOS, type Demo } from "./scenes";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = join(import.meta.dir, "../../docs/media");
const WIDTH = 1600;
const HEIGHT = 800;

function run(command: string, args: string[]) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${command} failed:\n${result.stderr}`);
}

async function openDemo(page: Page, demo: Demo): Promise<void> {
  const image = await page.evaluate(([source, w, h]) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const draw = new Function(`return (${source})`)() as Demo["draw"];
    draw(canvas.getContext("2d")!, w as number, h as number);
    return canvas.toDataURL("image/png");
  }, [demo.draw.toString(), WIDTH, HEIGHT] as const);

  const mask = demo.subject && await page.evaluate(([{ circle: [x, y, r], below }, w, h]) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // background
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#000"; // subject
    if (below) ctx.fillRect(0, below * h, w, h);
    ctx.beginPath();
    ctx.arc(x * w, y * h, r * h, 0, Math.PI * 2);
    ctx.fill();
    return canvas.toDataURL("image/png");
  }, [demo.subject, WIDTH, HEIGHT] as const);

  const scene = {
    ...demo.scene,
    image: { ...demo.scene.image, data: image, width: WIDTH, height: HEIGHT },
    mask: { data: mask ?? "", feather: 4 },
  };
  await page.getByLabel("Open scene file").setInputFiles({
    name: `${demo.name}.txtfx`,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(scene)),
  });
  await page.locator(".viewport-canvas").waitFor();
  await page.waitForTimeout(1200);
}

async function editor(browser: Browser, options: Parameters<Browser["newContext"]>[0] = {}): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", ...options });
  const page = await context.newPage();
  await page.goto(`${BASE}/editor`);
  await page.locator(".upload-overlay").waitFor();
  return page;
}

async function exportDemo(browser: Browser, demo: Demo, tmp: string): Promise<void> {
  const page = await editor(browser);
  await openDemo(page, demo);
  await page.getByLabel("Export", { exact: true }).click();
  const download = page.waitForEvent("download", { timeout: 120_000 });
  await page.getByRole("menuitem", { name: "WebM High Quality" }).click();
  const video = join(tmp, `${demo.name}.webm`);
  await (await download).saveAs(video);
  await page.context().close();

  const hero = demo.name === "hero";
  run("ffmpeg", [
    "-y", "-i", video, "-vf", `fps=${hero ? 15 : 12},scale=${hero ? 1100 : 640}:-1:flags=lanczos`,
    "-c:v", "libwebp_anim", "-quality", hero ? "62" : "55", "-compression_level", "6", "-loop", "0", "-an",
    join(OUT, `${demo.name}.webp`),
  ]);
  console.log(`${demo.name}.webp`);
}

async function screenshots(browser: Browser, tmp: string): Promise<void> {
  const save = async (page: Page, name: string) => {
    const png = join(tmp, `${name}.png`);
    await page.getByText("Scene loaded").waitFor({ state: "hidden", timeout: 10_000 });
    await page.screenshot({ path: png });
    run("ffmpeg", ["-y", "-i", png, "-c:v", "libwebp", "-quality", "82", join(OUT, `${name}.webp`)]);
    await page.context().close();
    console.log(`${name}.webp`);
  };
  const desktop = await editor(browser, { deviceScaleFactor: 1.5 });
  await openDemo(desktop, DEMOS[0]);
  await desktop.keyboard.press("m"); // hide the mask overlay
  await save(desktop, "editor");

  const phone = await editor(browser, { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await openDemo(phone, DEMOS[0]);
  await phone.keyboard.press("m");
  await save(phone, "phone");
}

const tmp = mkdtempSync(join(tmpdir(), "txtfx-media-"));
const browser = await chromium.launch();
try {
  await Promise.all(DEMOS.map((demo) => exportDemo(browser, demo, tmp)));
  await screenshots(browser, tmp); // alone, so the frame counter shows a real number
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true });
}
