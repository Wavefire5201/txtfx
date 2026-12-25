# Contributing

Thanks for helping. Small fixes can go straight to a pull request; for anything larger, open an issue first so we can agree on the shape.

## Set up

```bash
bun install
bun dev
bunx playwright install chromium   # once, for the browser tests
```

Use Bun, not npm. `bun dev` also builds the embed player, which tests and exports import, so run it (or `bun run build:player && bun run build:embed`) once before testing.

## Check your change

| Command | What it does |
|---|---|
| `bun run check` | Lint, types, and all tests |
| `bun run test` | Unit tests only, about 2 seconds |
| `bun run test:browser` | Rendering tests in real Chromium |
| `bun run bench` | Cost of one frame for every effect |

Don't run plain `bun test`: that is Bun's own test runner, and it can't run these.

If a test compares against a stored image or snapshot and your change was meant to alter it, regenerate and look at the difference before committing:

| Stored in | Regenerate with |
|---|---|
| `src/test/goldens/` | `UPDATE_GOLDENS=1 bun run test:browser` |
| `src/test/effect-snapshots/` | `UPDATE_EFFECT_SNAPSHOTS=1 bun run test` |
| `src/test/golden-frames/` | `UPDATE_GOLDEN_FRAMES=1 bun run test` |

Golden images depend on the machine's font rendering, so CI skips that comparison. Run the browser tests locally when you touch rendering.

## Add an effect

1. Write the class in `src/engine/effects/`, using a small one like `orbit.ts` as a model. Follow the two rules below.
2. Register it in `src/engine/effects/index.ts` and add its type to `types.ts`. TypeScript points out anywhere else that needs it.
3. Describe it in `content/docs/effects.mdx`.
4. Run `UPDATE_EFFECT_SNAPSHOTS=1 bun run test` to record its frames.

**Never call `Math.random`.** Use the effect's own seeded stream. The same seed and the same updates must give the same frames.

**`init()` runs on every slider move.** Keep particles where they are unless something structural changed, such as the count, the grid size, or the seed.

[AGENTS.md](AGENTS.md) has both rules in full, with code.

## Pull requests

Use [Conventional Commits](https://www.conventionalcommits.org): `feat(engine): add ripple effect`. For visual changes, add a before and after.
