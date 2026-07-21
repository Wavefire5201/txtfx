# Image → ASCII engine: rundown & brainstorm

Handoff notes for improving the image→ASCII conversion.

> **Status (2026-07-07): items 1–5 implemented** in `src/engine/ascii.ts` + `scene.ascii` + PropertiesPanel, covered by `src/engine/ascii.browser.test.ts`; pixel goldens regenerated.
>
> - Alignment fix shipped as full backdrop registration (cover-crop to the *stage* aspect, then sample the grid sub-rect inset by `padX`/`padY`) — matches the GL/export cover backdrop and the DOM `100%/100%` backdrop (whose stage is contain-fit, so same rect). Also fixed: the sampler now draws the `normalizeToCanvasSource` canvas (it previously computed it but drew the raw image element).
> - **A** supersampling (default 3×, `scene.ascii.supersample` 1–4), **B** brightness/contrast/gamma/invert/auto-levels, **D** Sobel edge glyphs (`- \ | /`, aspect-corrected angles, sign/ratio classification — no atan2), **E** ordered Bayer 4×4 dither. All new scene fields optional with backward-compatible defaults; defaults are neutral except supersampling.
> - **C** shipped as static pre-sorted ramp presets (`RAMP_PRESETS`); runtime glyph rasterization was skipped deliberately — coverage order would depend on the realm's font resolution and break export determinism.
> - **F** per-cell color and **G/H** half-blocks/palette remain open (architectural phases below).

## Why we're doing this

The animated effects (orbit, plasma, spiral, aurora, …) look great over the synthetic sample scenes on `/effects`, but over real wallpapers the **base ASCII conversion is too coarse and flat** to give those effects any structure to sit on. Big effects (rain, lightning) read fine over anything; fine/positional effects (orbit, plasma) get lost. The base needs more detail, contrast, and structure.

## Current engine (what exists today)

`src/engine/ascii.ts` → `imageToAscii(img, grid, config)`:

1. `drawImage` the source into a **cols × rows** canvas — i.e. **one pixel sampled per cell**.
2. Per cell: luminance `0.299R+0.587G+0.114B`, then `adjusted = pow(1 - lum, gamma)`, index into a fixed `ramp` string.
3. Returns a plain **monochrome** text string. Base color is a single value (`scene.ascii.color`, default `rgba(220,230,255,0.38)`, opacity 0.38).

Limitations:
- **1 sample/cell** → aliasing, noise, lost detail.
- **Monochrome** → no color from the image; base reads as a faint gray field.
- **Global tone map only** → low-contrast images use a fraction of the ramp → mushy.
- **No structure/edge awareness** → gradients become blobs; no crisp lines.
- **No dithering** → tonal banding.
- **Cover-crop uses the wrong aspect** → the alignment bug below.

Render paths (both must keep working): **WebGL2 glyph-atlas** (now the default, `src/engine/gl/`) and the **Canvas2D/DOM `<pre>` fallback** (the visual-regression oracle). Base text currently renders in a single color in both.

---

## Bug to fix first: ASCII layer is taller/misaligned vs the source image

**Symptom (user-reported):** toggling the source image off shows the ASCII overlay slightly "taller"/magnified relative to where the image was.

**Root cause:** `imageToAscii` (ascii.ts ~line 92) cover-crops with
```ts
const cellAspect = cols / rows;   // assumes SQUARE cells
```
But displayed cells are `charW × charH` (~0.6 : 1 for mono), so the grid's on-screen aspect is `(cols*charW)/(rows*charH)`, **not** `cols/rows`. Meanwhile the backdrop (`bgRef` in `Canvas.tsx`) is painted with `backgroundSize: "100% 100%"` — it stretches the full image to fill the same stage the grid fills. So the ascii is cropped/zoomed to a different region than the backdrop shows.

*Worked example:* 512×512 image, 104×88 grid → `cellAspect = 104/88 = 1.18`, `imgAspect = 1` → the sampler crops ~40px off the top+bottom and magnifies the middle. The backdrop shows the whole square. Result: ASCII content is vertically magnified vs the backdrop.

**Minimal fix:**
```ts
const cellAspect = (cols * grid.charW) / (rows * grid.charH);
```
(`grid` already carries `charW`/`charH`.) Because the backdrop is `100% 100%` over the same stage as the grid, matching the sampled aspect to `(cols*charW)/(rows*charH)` lines them up.

**Nuance to decide:** the backdrop stretches (`100% 100%`) while the grid is `floor()`-fit — so there can still be a sub-cell remainder. If you want pixel-perfect registration, sample the image into the grid using the *same* rectangle the backdrop uses, and (optionally) leave off-image cells blank instead of cover-cropping. Recommend folding this into the sampler rewrite rather than shipping the one-liner alone (it changes pixel goldens — regenerate intentionally).

---

## Brainstorm: improvements (ideas / concepts)

Grouped, with rough effort and how each helps the "effects need a richer base" problem.

### Foundational (cheap, do early)
- **A. Supersample per cell** — render at `cols*S × rows*S`, average S×S per cell (S=2–4). Kills aliasing, recovers detail. Pure, deterministic, cheap. *Everything else benefits from this.*
- **B. Contrast / levels / brightness / invert controls** — auto-levels (stretch histogram to full ramp) + manual sliders. Flat wallpapers suddenly pop and use the whole ramp. Expose `gamma` too (currently internal only). Cheap, big perceived win.
- **C. Coverage-sorted ramps + presets** — rasterize each ramp glyph once, sort by ink coverage so tone is monotonic; ship presets ("classic", "fine", "blocks `░▒▓█`", "lineart"). Cheap, deterministic, removes guesswork from custom ramps.

### The headline feature
- **D. Edge-aware / structure glyphs** — compute gradients (Sobel or Difference-of-Gaussians). Where an edge is strong, replace the ramp char with a **directional line glyph** by gradient angle: `-` `|` `/` `\` (optionally `_ ‾ ( )`). Interiors keep the tone ramp; edges override. This is the classic "good ASCII art" technique and is exactly what gives the base **crisp structure** for fine effects to read against. Medium–high effort, fully deterministic. Controls: edge threshold, edge-glyph on/off, DoG radii.
- **E. Dithering** — ordered/Bayer (stateless, deterministic, cheap — *preferred* for the determinism contract) or error-diffusion (Floyd–Steinberg; still deterministic with a fixed scan order but sequential). Adds fine texture and smooth gradation. Compose D (edges) + tone ramp + E (dither) for a base that has both structure and detail.

### Transformative but architectural
- **F. Per-cell color from the image** — sample average RGB per cell and color each base glyph with it (mode: `mono` / `image color` / `tinted`). Single biggest visual upgrade: flat gray → a real colored ASCII image. **Cost:** the ascii result must carry per-cell color, and **both** render paths need per-cell base colors — GL base-glyph pass + the DOM `<pre>` (today both are one flat color). Also touches `scene.ascii` (new fields), serialization/versioning, and export. Do as its own phase.
- **G. Half-block / block glyphs (`▀▄█▌▐`)** — use upper/lower half-blocks to double vertical resolution → near-pixel-art density. Big detail boost; medium effort (sampling + ramp + renderer glyph set).
- **H. Palette quantization** — map base colors to a small palette (or the active effect palette) so base + effects share a coherent look. Pairs with F.

## Suggested order for fable
1. Alignment sampler fix (+ decide contain-vs-cover registration).
2. **A** supersampling (foundation).
3. **B** contrast/levels + exposed controls (cheap, big wallpaper win).
4. **D** edge-aware glyphs (the feature that makes fine effects read).
5. **E** dithering + **C** coverage ramps (polish).
6. **F** per-cell color (dedicated phase — renderer + scene + export).
7. **G** half-block mode (alternate high-detail path).

## Constraints fable must honor
- **Determinism contract** (see `CLAUDE.md`): conversion must be a pure function of `(image, grid, config)`. No `Math.random`. Prefer ordered/Bayer dithering; if using error diffusion, keep a fixed scan order.
- **Export reproducibility:** `imageToAscii` uses `normalizeToCanvasSource(img)` because image-element draws differ across realms — keep that. Supersample by drawing to a larger canvas then averaging in JS.
- **Two render paths:** WebGL2 glyph-atlas (default) **and** Canvas2D/DOM `<pre>` fallback (the visual oracle). New glyphs and especially per-cell base color must work in **both**. Per-cell base color is the main architectural lift (base is single-color today in both paths).
- **Golden/pixel tests:** `src/test/goldens/` are byte-compared locally (skipped in CI). Any conversion change alters them — regenerate intentionally with `UPDATE_GOLDENS=1 bun run test:browser` and eyeball. Check for ascii unit tests too.
- **Scene format:** new options live in `scene.ascii` (`src/engine/scene.ts`) — add serialization + backward-compatible defaults (bump `version` if needed).
- **Performance:** `regenerate()` (Canvas.tsx) runs on every resize and ASCII-setting change. Supersample + edge detection must stay fast at large grids (100×88+).
- **Package manager is bun; never bare `bun test`.** Verify with `bunx tsc --noEmit`, `bun run lint`, `bun run test`, `bun run test:browser`.

## Key files
- `src/engine/ascii.ts` — the converter (`imageToAscii`, `measureGrid`, `sampleMeanColor`).
- `src/components/editor/Canvas.tsx` — `regenerate()`, backdrop (`bgRef`, `100% 100%`), `computeContainRect()`, the `<pre>` overlay, GL sync.
- `src/engine/gl/` — WebGL2 renderer (base glyph pass lives here).
- `src/engine/scene.ts` — `scene.ascii` shape + defaults.
- `src/components/editor/PropertiesPanel.tsx` — ASCII settings UI (add new controls here).
- `src/test/goldens/`, `src/engine/renderer.test.ts` — visual regression.
