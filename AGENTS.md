<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# txtfx

Turns images into animated ASCII: a seeded effect engine, an editor, and an embeddable player. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing the engine.

## Commands

Package manager is **bun**, never npm.

| Command | Use |
|---|---|
| `bun dev` | Dev server (builds the player bundles first) |
| `bun run check` | Lint, types, all tests |
| `bun run test` | Unit tests (node) |
| `bun run test:browser` | Rendering tests in real Chromium |
| `bun run bench` | Frame cost per effect; compare before and after on an idle machine |
| `bun run media` | Regenerate the README images |

- **Never run bare `bun test`.** It is bun's own runner: no vitest APIs, no browser tests.
- **After changing engine code the player uses, run `bun run build:player`** before browser tests or exporting HTML. The bundle (`src/engine/export/player-bundle.ts`) is generated and gitignored, so a stale one silently tests the old engine.
- Don't run `typecheck` while a build is running: both write `.next/types`.

## Tests

- Golden PNGs are in `src/test/goldens/`. A failure writes `<name>.actual.png` beside the original. For an intentional change, regenerate with `UPDATE_GOLDENS=1 bun run test:browser` and look at the diff before committing. They depend on the machine's font rendering, so CI skips the comparison (`__SKIP_GOLDENS__` in `src/test/pixel.ts`).
- `makeScene()` fixtures set `boil: 0`, because the default boil animates the base text and would make goldens depend on time.
- `src/engine/parity.browser.test.ts` checks that the player and exports honor the same settings as the editor. Add a case when you add a scene setting.
- CI renders with software GL on slow machines. Compare pixels with a small tolerance and count frames instead of measuring rates per second.

## Engine rules

### init() must preserve particle state

Effect `init(grid, params)` is called on EVERY param change (slider drag, toggle, etc). It MUST NOT regenerate random particle state (positions, phases) unless structural params changed.

Pattern:
```typescript
init(grid: GridInfo, params: Record<string, unknown>): void {
  const newCount = (params.count as number) ?? 50;
  const needsRegen = this.particles.length === 0
    || newCount !== this.count
    || grid.cols !== this.grid.cols
    || grid.rows !== this.grid.rows;

  this.grid = grid;           // Store AFTER the check
  this.count = newCount;
  this.glowRadius = ...;      // Always update visual params

  if (needsRegen) {
    this.particles = [...];   // Regenerate from scratch
  }
  // else: particles keep their positions/phases
}
```

**Structural params** (trigger regen): count, grid dimensions, spawn position, density, seed
**Visual params** (hot-update only): colors, glowRadius, speed, intensity, spread

### Determinism contract (seeded effects)

- Effects NEVER call Math.random. Each instance owns a mulberry32 stream
  (`this.rng`), seeded from the injected `__seed` param (hosts inject it via
  `withSeed(params, scene.seed, effectIndex)` from `src/engine/prng.ts`).
- `regen()` re-seeds the rng FIRST, then rebuilds ALL mutable runtime state
  (particles, accumulators, timers, spawn counters). `reset()` = `regen()`.
- Contract: same seed + same update() sequence after reset() => identical
  frames. This powers reproducible exports, scrub-stable previews, identical
  loop passes, and the snapshot tests below.
- Behavior is pinned by `src/test/effect-snapshots/` (per-effect seeded cells;
  regenerate with UPDATE_EFFECT_SNAPSHOTS=1) and `src/test/golden-frames/`
  (compositeFrame text at fixed times; UPDATE_GOLDEN_FRAMES=1). Regenerate
  only for INTENTIONAL behavior changes, and eyeball the diff.

### One implementation per behavior

The editor (`Canvas.tsx`), player (`player.ts`), and exports (`export/video.ts`) must produce the same frame. Put anything that affects how a frame looks in the shared modules and call it from all three:

- `base-layer.ts`: `BaseLayer` (base text, boil, ripple) and `feedEffects`
- `renderer.ts`: `compositeFrame`, and `fastForwardEffects` for seeking
- `player-core.ts`: `FramePacer` for frame rate limits
- `font-size.ts`: text and glow size. A `vw` font size means percent of the **canvas** width, never the window's, so never put it in CSS as is; `measureGrid` sets the px size. Glow radii are multiplied by `grid.glowScale`.
- `src/fonts/scene-font.woff2`: the font scenes are drawn with (JetBrains Mono, trimmed by `scripts/build-scene-font.py`). The editor loads it in `viewport.css` and `build:player` bakes it into every HTML output, because shared pages may not load fonts from other sites. The site's own mono font is a different one, so never draw a scene with `--font-mono`.

### Renderers

WebGL2 (`src/engine/gl/`) is the default: one canvas draws the backdrop, base glyphs, glow, and effect glyphs. Pass it `baseVersion` so unchanged base glyphs aren't uploaded again.

Canvas2D and DOM are the fallback, and the reference that visual tests compare with. The base text is a `<pre>`; effect glyphs and glow are drawn on a canvas above it; cells from `applyToAscii` effects are blanked in the `<pre>` so they don't show twice. A new visual feature has to work in both.

### Animation timing

- `animationTime` (shared ref in store.ts): updated every frame at 60fps. Used by Timeline for smooth playhead.
- Store `currentTime`: only synced on pause/stop. NOT used during playback to avoid React re-render overhead.
- On pause: `wasPlayingRef` + `pauseGuardRef` prevent re-simulation. Effects freeze in place.
- On loop wrap: `simulateToTime()` resets effects and replays them, `dt=0` on wrap frame to prevent double-advance.

## Editor

- Scenes from files, links, or autosave go through `normalizeScene()`. When you add a scene field, give it a default there or handle its absence: old scenes don't have it.
- Undo keeps references to scenes, so never mutate `scene`. Masks are painted in place: call `pushMaskHistory()` before and after, then `bumpMaskVersion()`.
- The compact layout's media query exists in both `lib/use-compact-layout.ts` and `styles/editor/compact.css`. Change them together.
- Use pointer events, not mouse events, for anything draggable.
