# txtfx Homepage Redesign PRD

Status: Ready for implementation prompt review
Owner: txtfx
Target implementer: Claude Fable 5 (`claude-fable-5`)

## 1. Purpose

Redesign the txtfx homepage so a Product Hunt visitor understands the product within the first few seconds, sees credible examples of the editor output, and has clear paths to try the editor and view docs.

The current homepage is a single hero with one CTA. The new homepage must feel clean, minimal, modern, and low-key. It should not look like a terminal, hacker dashboard, cyberpunk/Matrix page, or generic AI/SaaS template.

## 2. Research Basis: Using Claude Fable 5

Official Anthropic references used:

- Prompting Claude Fable 5: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5
- Claude prompting best practices: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Models overview: https://platform.claude.com/docs/en/about-claude/models/overview
- Claude Fable product page: https://www.anthropic.com/claude/fable

Relevant takeaways:

- Fable 5 is strongest when the task is complex, well-specified, and allowed to run end-to-end with verification.
- Use `high` effort by default. Reserve `xhigh` for the final one-shot implementation if design direction and acceptance criteria are locked.
- Do not use manual thinking budgets. Fable 5 uses adaptive thinking automatically.
- Give the model the reason for the task, not just the task. Explain that the page is for Product Hunt prelaunch conversion and trust.
- Tell it to act once it has enough information, avoid re-litigating already-made decisions, and stop only for genuinely blocking input.
- Require progress and completion claims to be grounded in actual tool results: screenshots, build output, lint output, typecheck output, tests, and file diffs.
- For a visual UI task, require browser screenshots at desktop and mobile sizes and self-review against the PRD.

## 3. Product Context

txtfx turns images into animated ASCII art. Users can drop in an image, convert it to ASCII, layer effects, mask regions, edit timing, export, share, and embed the result.

Core capabilities to communicate:

- Image to ASCII with adjustable visual settings
- Real-time layered effects
- Mask painting for region-specific effects
- Timeline editing and looping
- Export to PNG, GIF, WebM/MP4, APNG, HTML, and embed snippets
- Share links with preview pages
- Free web editor

## 4. Goals

Primary goal: make the homepage convincing enough that a Product Hunt visitor clicks “Open Editor” or continues into the docs.

Secondary goals:

- Make the product visually legible without relying on hacker/terminal tropes.
- Show real or realistic txtfx output above the fold.
- Add enough page depth for launch credibility: feature showcase, how it works, examples, pricing/free note, final CTA, and footer.
- Keep the page fast, responsive, accessible, and aligned with the existing Next.js 16 app.

## 5. Non-Goals

- Do not redesign the editor UI.
- Do not add authentication, accounts, billing, public galleries, newsletter forms, or backend newsletter plumbing.
- Do not introduce a large component library.
- Do not build a generic marketing landing page with vague AI language.
- Do not use Matrix rain, green-on-black terminal styling, cyber grid backgrounds, code rain, neon hacker motifs, or “glitchy developer tool” tropes as the main aesthetic.

## 6. Target Audience

Primary:

- Visual creators, designers, indie hackers, artists, and developers who want a quick way to create animated ASCII visuals from images.

Secondary:

- People browsing Product Hunt who are curious about creative tools and need to understand the product quickly.
- Developers who want embeddable animated ASCII scenes for websites, demos, streams, or social posts.

## 7. Design Direction

Chosen direction:

- Clean, minimal, modern, low-key.
- Dark art-tool feel rather than “developer terminal”.
- Use the product output as the visual personality.
- Dark neutral base palette with restrained muted mint accents. Avoid a one-note green/black palette.
- More editorial/product-studio than SaaS growth page.
- Rounded corners should be modest, around 6-8px.
- Typography should be calm and precise, with display type used only for the hero.
- The first viewport must communicate “txtfx” and show output or workflow, with a hint of the next section visible.

Palette direction:

- Background: soft near-black, charcoal, and deep graphite.
- Text: near-white with clear hierarchy and high contrast.
- Accent: muted mint used sparingly for CTAs, focus states, and small product-output highlights.
- Surfaces: subtle borders and quiet depth. No glowing orbs, Matrix rain, neon grids, or hacker-console styling.

## 8. Homepage Information Architecture

Required sections:

1. Hero
   - H1 should be the product name or literal offer, not a vague tagline.
   - Recommended H1 default: “txtfx turns images into animated ASCII.”
   - Support copy: “Drop in an image, layer motion effects, mask regions, and export a shareable ASCII animation.”
   - Primary CTA: “Open Editor”
   - Secondary CTA: “View Docs” unless a safe generated example flow already exists.
   - Hero visual: hybrid workflow strip combining a refined product-output preview with compact editor/workflow cues. It must not look like Matrix/code rain.

2. Feature Showcase
   - Use 3-4 concrete features with visuals.
   - Feature candidates: Image to ASCII, Layered Effects, Mask Painting, Timeline + Export.
   - Each feature should have one plain-language benefit and one compact visual.

3. How It Works
   - Three or four steps:
     1. Add an image
     2. Tune the ASCII look
     3. Layer effects and masks
     4. Export, share, or embed

4. Example Gallery / Made with txtfx
   - A small grid of output examples.
   - Use tasteful generated or in-code placeholders in the app’s visual language, but label them as examples without implying real user work or testimonials.
   - Avoid fake customer quotes.

5. Pricing / Access
   - Simple free note: “Free to use during launch.”
   - Mention no account required if true.
   - CTA back to editor.

6. Launch CTA / Updates
   - Do not include a newsletter form.
   - Use a simple final CTA back to the editor and docs.

7. Footer
   - Logo/product name
   - Links: Editor, Docs, GitHub
   - Short copyright or launch note
   - take inspiration from https://poolside.ai/ footer logo design

## 9. UX Requirements

- The homepage must be usable as the first screen, not a splash or placeholder.
- CTA labels must be direct and action-oriented.
- On mobile, nav must not overflow. Use a compact simplified nav; add a hamburger only if the nav needs it.
- Text must not overlap or clip at common widths: 320px, 375px, 768px, 1024px, 1440px.
- Avoid cards inside cards.
- Avoid oversized decorative sections that do not explain the product.
- Use real product language, not vague “AI-powered creativity” language.
- Preserve current SEO and JSON-LD behavior.
- Keep `src/app/page.tsx` server-renderable for metadata and JSON-LD.
- Put client-only animation or interaction in client components.

## 10. Technical Requirements

Repo constraints:

- Next.js 16.2.2 App Router. Read relevant docs in `node_modules/next/dist/docs/` before coding.
- React 19, TypeScript, Tailwind 4, CSS in `src/app/globals.css`, existing editor CSS in `src/styles/editor.css`.
- Existing landing split:
  - `src/app/page.tsx`: server component with metadata and JSON-LD.
  - `src/components/LandingPageClient.tsx`: client landing markup.
  - `src/components/LandingAsciiDemo.tsx`: current animated demo.
- Do not break `src/app/opengraph-image.tsx`, `src/app/manifest.json`, robots, sitemap, error pages, or metadata.

Suggested implementation approach:

- Keep `src/app/page.tsx` small and server-rendered.
- Build homepage sections in one or more components under `src/components/`.
- Keep CSS scoped by class prefixes such as `landing-`.
- Use CSS variables for colors and responsive constraints.
- Prefer static, lightweight visuals or existing app-rendered previews over heavyweight runtime dependencies.
- Avoid adding new dependencies unless clearly necessary.

## 11. Content Requirements

Tone:

- Plain, polished, specific.
- Confident but not loud.
- No “revolutionary”, “unlock”, “10x”, “AI magic”, or hype-heavy phrasing.

Default copy:

- Hero H1: “txtfx turns images into animated ASCII.”
- Hero body: “Drop in an image, layer motion effects, mask regions, and export a shareable ASCII animation.”
- Primary CTA: “Open Editor”
- Secondary CTA: “View Docs”
- open source, free etc.
- feel free to make adjustments that will improve this

Feature copy examples:

- “Shape the ASCII look: tune font size, character ramp, gamma, opacity, and blend.”
- “Layer motion effects: add fire, rain, twinkle, scanline, typewriter, and more.”
- “Paint masks: keep effects in the exact regions where they belong.”
- “Export anywhere: save stills, GIFs, WebM/MP4, APNG, HTML, or embed snippets.”

## 12. Acceptance Criteria

Functional:

- Homepage includes all required sections.
- Primary CTA links to `/editor`.
- Docs link points to `/docs`.
- GitHub link remains available.
- No newsletter form or broken form behavior.
- Metadata, JSON-LD, favicon, manifest, robots, and sitemap still build.

Visual:

- First viewport clearly shows txtfx and a product visual.
- The aesthetic is clean/minimal/modern/low-key.
- The page does not read as hacker, Matrix, terminal, cyberpunk, or generic SaaS.
- Responsive layouts are polished at mobile, tablet, and desktop widths.

Accessibility:

- Decorative ASCII/previews use `aria-hidden="true"` when appropriate.
- Interactive elements have accessible labels.
- Contrast meets WCAG AA for body text and controls.
- Keyboard navigation works for nav and CTAs.

Verification:

- `bunx tsc --noEmit`
- `bun run lint`
- `bun run build`
- Browser screenshots at 1440x900, 1024x768, 390x844, and 320x700 (and also iphone 17, macbook air, ipad).
- Manual screenshot review for overlap, clipping, unreadable text, excessive dark-green hacker feel, and broken mobile nav.

## 13. Fable 5 Execution Prompt

Use this prompt after the design questions below are answered. Use `claude-fable-5` with `effort: "high"` by default. Use `effort: "xhigh"` only if this is intended as the final one-shot implementation attempt.

```text
You are a senior product designer and frontend engineer working in the txtfx repository. Your task is to redesign the homepage for Product Hunt prelaunch conversion.

Why this matters: txtfx is close to launch. The current homepage is a single hero, so visitors do not yet understand the product, trust it, or see enough proof to click into the editor. The redesigned homepage must communicate the product clearly, show the creative output, and feel polished in one implementation pass.

Read these files before editing:
- AGENTS.md
- PH_PRELAUNCH_CHECKLIST.md
- README.md
- src/app/page.tsx
- src/components/LandingPageClient.tsx
- src/components/LandingAsciiDemo.tsx
- src/app/globals.css
- src/app/layout.tsx
- node_modules/next/dist/docs/ relevant to App Router metadata/components if needed

Design direction:
- Clean, minimal, modern, low-key.
- Dark art-tool feel.
- Not hacker, not Matrix, not terminal-themed, not cyberpunk.
- Use txtfx output as the visual personality.
- Use a dark neutral palette with muted mint accents.
- Avoid a one-note green/black palette. Keep mint restrained.
- Avoid generic SaaS templates, gradient orb backgrounds, bokeh, oversized marketing cards, and nested cards.
- Keep cards to individual repeated items only.
- Make the product visible in the first viewport, with a hint of the next section visible.
- Hero visual should be a hybrid: polished finished output plus compact workflow/editor cues.
- Use tasteful generated/in-code placeholder examples. Do not imply they are real customer/user examples.

Required homepage sections:
1. Hero with product name/literal offer, short support copy, primary CTA to /editor, secondary CTA to /docs, and a hybrid product/workflow visual.
2. Feature showcase with visuals for Image to ASCII, Layered Effects, Mask Painting, Timeline/Export.
3. How it works in 3-4 steps.
4. Example gallery or Made with txtfx section. Do not fake testimonials.
5. Free/pricing note.
6. Final CTA back to editor/docs. Do not add newsletter/signup.
7. Proper footer with Editor, Docs, GitHub.

Technical constraints:
- Keep src/app/page.tsx server-renderable for metadata and JSON-LD.
- Put client-only animation or interaction in client components.
- Do not break existing metadata, JSON-LD, favicon, manifest, robots, sitemap, or error pages.
- Do not add dependencies unless clearly necessary.
- Use existing project style and focused CSS in src/app/globals.css or small new components.
- Preserve accessibility and responsive behavior.

Autonomy:
- When you have enough information to act, act. Do not ask permission mid-task unless there is destructive work, an irreversible external action, a scope change, or input only the user can provide.
- Do not add features, abstractions, or refactors beyond this homepage redesign.
- Before reporting progress or completion, audit every claim against tool results from this session.

Implementation workflow:
1. Inspect the current homepage and CSS.
2. Make a concise implementation plan.
3. Implement the redesigned homepage end to end.
4. Run `bunx tsc --noEmit`, `bun run lint`, and `bun run build`.
5. Start the dev server if needed and capture screenshots at 1440x900, 1024x768, 390x844, and 320x700.
6. Review screenshots for visual quality, mobile overflow, text clipping, CTA clarity, and whether the page avoids hacker/Matrix vibes.
7. Fix any issues found.
8. Final response: lead with the outcome, list changed files, summarize verification results, and call out any remaining risks.
```

## 14. Locked Design Answers

1. Theme: dark.
2. Product feel: art tool.
3. Accent: muted mint.
4. Hero visual: hybrid workflow/product-output visual.
5. Assets: use tasteful generated or in-code placeholders.
6. Newsletter/signup: omit.

Open optional input: references to emulate or avoid. If no references are provided, proceed from the locked direction above.
