# Architecture

A **scene** is JSON: an image, how to convert it to characters, a list of effects with their timing, a mask, and a seed (`src/engine/scene.ts`). Everything else turns a scene and a time into a frame.

## How a frame gets made

```
image ──► base layer ──► effects ──► composite ──► renderer
          ascii.ts        effects/    renderer.ts   gl/  or  effect-canvas.ts
          base-layer.ts
```

1. **Base layer.** `measureGrid` works out how many characters fit. `imageToAscii` picks a character for each cell from the image's brightness and edges. `BaseLayer` holds the result and animates it when the scene uses boil or ripple.
2. **Effects.** Each effect is a small simulation on the grid. `update(dt, …)` moves it forward and it reports the cells it lights. Some also read the base text or the image (`feedEffects`), which is how rain follows contours.
3. **Composite.** `compositeFrame` advances the effects, applies masks and timing, and merges everything into typed arrays.
4. **Renderer.** WebGL2 draws the backdrop, base characters, glow, and effect characters as instanced quads from a glyph atlas. Base characters are only re-uploaded when they change.

## One engine, three hosts

| Host | Entry point | Draws with |
|---|---|---|
| Editor | `src/components/editor/Canvas.tsx` | WebGL2, or Canvas2D and DOM if unavailable |
| Player (embeds, shared pages, standalone HTML) | `src/engine/player.ts` | the same |
| Exports | `src/engine/export/` in a worker | Canvas2D |

The hosts own the clock and the canvas and nothing else. Anything that decides what a frame looks like belongs in a shared module, otherwise previews, embeds, and exports drift apart. `src/engine/parity.browser.test.ts` guards this.

The player is bundled into a string by `scripts/build-player.ts` so exported HTML can carry it. The output is generated, not committed.

There is also a terminal host, `src/engine/terminal.ts`.

## Determinism

Each effect owns a seeded random stream and never calls `Math.random`. `reset()` returns it to exactly its first frame. Seeking replays fixed steps from there (`fastForwardEffects`), so a given time always shows the same frame, whether you scrubbed to it, played to it, or exported it.

## The app

- `src/app/` has the Next.js routes: the landing page, `/editor`, `/effects`, `/docs`, `/s/[id]` (shared scene), `/embed/[id]` (bare player), and the API.
- `src/lib/store.ts` is the editor's state, with undo history. `normalize-scene.ts` repairs and migrates any scene that comes from outside.
- `src/lib/segment/` runs the masking models in a web worker.
- `src/styles/editor/` holds the editor's styles, one file per area. `compact.css` is the phone and tablet layout.
- `src/player/txtfx-scene.ts` is the `<txtfx-scene>` element.
- `content/docs/` is the user documentation served at `/docs`.
