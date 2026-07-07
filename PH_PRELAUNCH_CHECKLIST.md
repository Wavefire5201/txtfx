# Product Hunt Prelaunch Checklist

Legend: `[ ]` = not started, `[-]` = partial, `[x]` = done

---

## Critical (must fix before launch)

### Landing Page
- [ ] Rebuild landing page — currently a single hero section with one CTA. Needs: feature showcase (screenshots/GIFs), "How it works" (3-4 steps), example gallery, testimonials or "Made with txtfx" section, pricing (even "free"), newsletter signup, proper footer
- [ ] Add demo video/GIF showing the editor in action
- [x] Remove "in development" badge from landing page nav (line 95 in `src/app/page.tsx`)

### SEO & Meta
- [x] Root layout (`src/app/layout.tsx`) needs: `metadataBase`, `openGraph` (type, title, description, siteName, images, locale), `twitter` (card type, site, creator), `robots`, `alternates.canonical`, `keywords`, `creator`
- [x] Landing page is `"use client"` so it can't export metadata — restructure to extract server-renderable metadata (or create a separate layout for `/`)
- [x] Create `src/app/robots.ts` (robots.txt)
- [x] Create `src/app/sitemap.ts` (sitemap.xml)
- [x] Add structured data / JSON-LD (`WebApplication` or `SoftwareApplication` schema) to landing page

### Error Handling
- [x] Create `src/app/error.tsx` — global error boundary
- [x] Create `src/app/global-error.tsx` — root-level error fallback
- [x] Create `src/app/not-found.tsx` — custom 404 page
- [x] Create `src/app/editor/error.tsx` — editor-specific error recovery (WebGL failure, etc.)
- [x] Create `src/app/s/[id]/error.tsx` — share viewer error fallback

### Security
- [x] Add security headers — either `src/middleware.ts` or `next.config.mjs` headers config:
  - `Content-Security-Policy` (at minimum: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src *; frame-ancestors 'none'`)
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN` (exclude `/embed/` routes)
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- [x] Add rate limiting to `GET /api/search` (`src/app/api/search/route.ts`)
- [x] Replace `Math.random()` in `generateId()` with `crypto.randomBytes()` or `crypto.getRandomValues()` (`src/app/api/scenes/route.ts:11`)
- [x] Add server-side magic-byte verification for uploaded images in `src/app/api/upload-url/route.ts`

### Polish
- [x] Add proper favicon, `apple-touch-icon`, and `manifest.json` (currently only Next.js default placeholder SVGs in `public/`)

---

## High

### Onboarding
- [ ] Add "Try with example image" button — on landing page and in editor empty state; bundle a sample image + pre-configured effects so users see something immediately
- [ ] Add a keyboard shortcut help overlay accessible via `?` key (or at minimum a modal showing all shortcuts)
- [ ] Add `title` tooltips on all export options, layer toggles, blend mode, seed button, preset buttons, and effect controls

### Loading States
- [ ] Create `src/app/loading.tsx` — root loading skeleton
- [ ] Create `src/app/s/[id]/loading.tsx` — share page loading skeleton
- [ ] Add `<Suspense>` boundaries around heavy components in editor
- [ ] Add loading spinner/progress bar to export flow (replace text-only "Cancel export N%")
- [ ] Add visual progress indicator during share flow (image upload + render + API call)
- [ ] Add image loading placeholder (spinner or skeleton) between upload and render

### Code Splitting
- [ ] Dynamic-import heavy dependencies: WebGL renderer (`@/engine/gl/renderer`), `gifenc`, `mediabunny`, export worker (`@/engine/export/export.worker`)
- [ ] Lazy-load effect types instead of eager `ALL_EFFECT_TYPES` in `PropertiesPanel.tsx`
- [ ] Lazy-load export presets (`src/engine/export/presets.ts`)

### Accessibility
- [ ] Add `aria-hidden="true"` to ASCII demo `<pre>` on landing page
- [ ] Add `aria-expanded` to panel collapse buttons and effect accordion carets
- [ ] Make upload overlay keyboard-accessible — add `role="button"`, `tabIndex={0}`, and Enter/Space handlers
- [ ] Fix color contrast on dimmed text: `--text-dim` (#7a7a7a on #1a1a1f ≈ 4.4:1, needs 4.5:1)
- [ ] Add `aria-label` to: toast close button, hidden file inputs, color add/remove buttons, effect enable switches, zoom buttons
- [ ] Add `role="menu"` / `role="menuitem"` semantics to export dropdown

### Theme
- [ ] Persist theme preference in `localStorage`
- [ ] Add `prefers-color-scheme` media query support — default to OS preference, fallback to dark
- [ ] Add light mode CSS variables for landing page (`globals.css` currently only has dark mode in `:root`)
- [ ] Fix theme flash — currently always renders dark on server; add script in `<head>` to read localStorage before paint

### Mobile
- [ ] Add hamburger/collapsible nav menu on landing page (currently overflows on narrow screens)
- [ ] Add `padding-bottom: env(safe-area-inset-bottom)` to editor panels for iOS home indicator
- [ ] Reduce landing page hero horizontal padding on mobile (`40px` → `16px` at narrow widths)

### Share Viewer
- [ ] Add social sharing buttons to `/s/[id]` page (Twitter/X copy-paste at minimum)
- [ ] Add "Share on X" action after creating share link in editor

---

## Medium

### Security
- [ ] Set `CRON_SECRET` and `SCENE_RETENTION_DAYS` env vars — scene cleanup cron is currently non-functional (returns 401)
- [ ] Fix `getClientIp()` fallback to `"unknown"` — all requests without proxy headers share one rate limit bucket
- [ ] Add output encoding to `webComponentSnippet()` in `src/player/embed-url.ts` (currently safe because IDs are validated, but no defense-in-depth)
- [ ] Add structured logging (e.g., Pino) and error monitoring (Sentry)

### Content
- [ ] Add no-content moderation mechanism — no way to report/review/remove abusive shared scenes
- [ ] Add `metadataBase` to root layout for canonical URL resolution

### Exports
- [ ] Add export preview — show what the output will look like before export
- [ ] Add estimated time remaining to export progress
- [ ] Add a duration-based size warning for long WebM exports in custom dialog
- [ ] Fix JSON sanitization in `exportStandaloneHTML` (`src/engine/export/html.ts`) — only handles `</` and `<!--`; add handling for `]]>`, `\u2028`, `\u2029`

### Compatibility
- [ ] Polish light mode — contrast/spacing pass in editor and docs
- [ ] Migrate deprecated `@phosphor-icons/react` icon imports
- [ ] Fix mask coordinate alignment bug (center-crop mismatch between ASCII and mask)
- [ ] Add export masking support in HTML runtime
- [ ] Add `latin-ext` font subset for Plus Jakarta Sans and JetBrains Mono

### Docs
- [ ] Update keyboard shortcuts table in `content/docs/index.mdx` — missing S (select), Home, End, Ctrl+Y
- [ ] Update shortcuts cheatsheet in `ToolPanel.tsx` — missing Home and End keys

---

## Low / Nice-to-Have

### Performance
- [ ] Add `<link rel="preconnect">` for R2 public URL origin
- [ ] Add `stale-while-revalidate` cache strategy for scene reads
- [ ] Upgrade rate limiting to sliding window

### Distributions (from IDEAS.md)
- [ ] NPM package `txtfx-player` for embedding scenes in any website
- [ ] Wallpaper Engine web-wallpaper export
- [ ] Lively Wallpaper / Plash compatibility notes + docs
- [ ] Perfect-loop helper for wallpaper/video exports
- [ ] PNG image-sequence (zip) export for After Effects
- [ ] Animated WebP export
- [ ] OBS browser-source preset
- [ ] `npx txtfx` terminal screensaver
- [ ] Sprite-sheet export for game engines

### Editor Tools (from IDEAS.md)
- [ ] Image filters (brightness, contrast, saturation)
- [ ] Color eyedropper
- [ ] Effect brush (paint effects onto specific regions)
- [ ] Text overlay on canvas
- [ ] Batch export (multiple scenes)
- [ ] Zoom to fit / zoom to selection
- [ ] Effect layering blend modes (add, multiply, screen)
- [ ] Per-effect opacity control

### New Effects (from IDEAS.md)
- [ ] Plasma, static/noise, ripple, vortex, dissolve, pixelate
- [ ] Randomized color palettes per burst (firework)

### Technical Debt (from IDEAS.md)
- [ ] Migrate `editor.css` to hybrid Tailwind
- [ ] GL-rendered exports behind a flag
- [ ] Closed-form O(1) timeline seek
- [ ] Service Worker for offline support

---

## Not Applicable / Not for Launch

- User accounts & auth (Medium-Term per IDEAS.md)
- Public gallery with likes/views/search (Medium-Term)
- Social features (comments, following, activity feed)
- Templates / marketplace (Long-Term)
- Teams & collaboration (Long-Term)

---

## Quick Wins (can be done in one session)

1. Add `aria-hidden="true"` to ASCII `<pre>` on landing page
2. Add `aria-expanded` to 3 collapsible panels
3. Add `aria-label` to toast close button
4. Remove "in development" badge
5. Add `robots.ts` and `sitemap.ts`
6. Create `not-found.tsx` page
7. [x] Add `metadataBase` to root layout
8. Persist theme to localStorage
9. Fix `getClientIp()` fallback
10. Add `env(safe-area-inset-bottom)`
