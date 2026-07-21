# Product Hunt Prelaunch Checklist

Legend: `[ ]` = not started, `[-]` = partial, `[x]` = done, `[~]` = skipped (not for launch)

---

## Critical (must fix before launch)

### Landing Page
- [x] Rebuild landing page — feature showcase, "How it works" (4 steps), example gallery, "Made with txtfx", pricing ("Free and open source"), proper footer
- [ ] Add demo video/GIF showing the editor in action
- [x] Remove "in development" badge from landing page nav

### SEO & Meta
- [x] Root layout: `metadataBase`, `openGraph`, `twitter`, `robots`, `keywords`, `creator`, `manifest`, `icons`
- [x] Landing page server component (`page.tsx`) + client component (`LandingPageClient.tsx`) split for metadata
- [x] `robots.ts` (robots.txt)
- [x] `sitemap.ts` (sitemap.xml)
- [x] JSON-LD `SoftwareApplication` structured data on landing page

### Error Handling
- [x] `src/app/error.tsx` — global error boundary
- [x] `src/app/global-error.tsx` — root-level error fallback
- [x] `src/app/not-found.tsx` — custom 404 page
- [x] `src/app/editor/error.tsx` — editor-specific error recovery
- [x] `src/app/s/[id]/error.tsx` — share viewer error fallback

### Security
- [x] Security headers via `src/middleware.ts`: CSP, X-Content-Type-Options, X-Frame-Options, HSTS, Referrer-Policy, Permissions-Policy
- [x] Rate limiting on `GET /api/search`
- [x] `generateId()` uses `crypto.getRandomValues()` (not `Math.random()`)
- [x] Server-side magic-byte verification for uploaded images

### Polish
- [x] Proper favicon, `apple-touch-icon`, and `manifest.json`

---

## High

### Onboarding
- [x] "Try with example" button in editor empty state — gradient image + twinkle + rain effects preloaded
- [-] "Try with example" button on landing page (not yet — would need a demo image shortcut)
- [x] Keyboard shortcut help overlay accessible via `?` key
- [-] Tooltips on export options, effect controls — `title` attributes exist but no rich tooltip component

### Loading States
- [x] `src/app/loading.tsx` — root loading skeleton with spinner
- [ ] `src/app/s/[id]/loading.tsx` — share page loading skeleton
- [ ] `<Suspense>` boundaries around heavy editor components
- [x] Loading spinner in export button during export (replaces text-only "Cancel export N%")
- [x] Loading spinner in share button during share flow
- [ ] Image loading placeholder (spinner or skeleton) between upload and render

### Code Splitting
- [x] Dynamic-import `GlSceneRenderer` (`@/engine/gl/renderer`) — loaded on-demand in GL lifecycle useEffect
- [ ] Dynamic-import `gifenc` and `mediabunny` via lazy export client imports
- [ ] Lazy-load effect types instead of eager `ALL_EFFECT_TYPES` in `PropertiesPanel.tsx`
- [ ] Lazy-load export presets (`src/engine/export/presets.ts`)

### Accessibility
- [x] `aria-hidden="true"` on ASCII demo `<pre>` and decorative elements on landing page
- [x] `aria-expanded` on panel collapse buttons (ToolPanel, PropertiesPanel)
- [x] `aria-expanded` on effect card headers
- [x] Upload overlay keyboard-accessible — `role="button"`, `tabIndex={0}`, `onKeyDown` handlers
- [x] Fix color contrast on dimmed text (bumped `--text-dim` from #7a7a7a to #8a8a8a in dark mode, light mode contrast also improved)
- [x] `aria-label` on: toast close button, hidden file inputs, color add/remove buttons, effect enable switches, zoom buttons
- [x] `role="menu"` / `role="menuitem"` semantics on export dropdown
- [x] `aria-expanded` / `aria-haspopup="menu"` on export dropdown toggle

### Theme
- [x] Persist theme preference in `localStorage` (`txtfx-theme` key)
- [x] `prefers-color-scheme` media query support — defaults to OS preference, falls back to dark
- [x] Light mode CSS variables for landing page (`html.light-mode .landing` overrides in `globals.css`)
- [x] Anti-flash script in `<head>` — reads localStorage before first paint

### Mobile
- [ ] Hamburger/collapsible nav menu on landing page — nav links wrap at 960px but don't collapse to hamburger
- [x] `padding-bottom: env(safe-area-inset-bottom)` on editor panels and toast container
- [x] Landing page responsive padding (already handled via `clamp()` and media queries in `globals.css`)

### Share Viewer
- [x] "Share on X" button on `/s/[id]` viewer page
- [ ] "Share on X" action after creating a share link in the editor toolbar

---

## Medium

### Security
- [x] `CRON_SECRET` / `SCENE_RETENTION_DAYS` — env vars handled (fail closed); configure in Vercel env to enable
- [x] `getClientIp()` fallback — already fixed: hash-based anonymous fingerprint instead of `"unknown"`
- [x] Output encoding in `webComponentSnippet()` — HTML entity encoding for id and base attributes
- [~] Structured logging / error monitoring (Sentry) — skipped; infrastructure setup, not code change

### Content
- [~] Content moderation mechanism — skipped; needs auth system first
- [x] `metadataBase` already set in root layout

### Exports
- [~] Export preview — skipped; major feature
- [ ] Add estimated time remaining to export progress
- [x] Duration-based size warning for WebM exports (>50MB or >60s at 720p+ shows amber warning)
- [x] JSON sanitization in `exportStandaloneHTML` — now handles `]]>`, `\u2028`, `\u2029` in addition to `</` and `<!--`

### Compatibility
- [x] Light mode polish — `app-fallback` class gets light CSS variables; editor light mode variables already existed
- [x] Migrate deprecated `@phosphor-icons/react` imports — all ~60 icons migrated to `*Icon` suffix (Canvas, Toolbar, ToolPanel, PropertiesPanel, Timeline, Toast, Select, KeyboardShortcuts)
- [x] Fix mask coordinate alignment bug — exported `gridSampleRect` from ascii.ts; updated `Mask.toGrid`, `IncrementalMaskGrid`, Canvas overlay/painting coords, video export pipeline, and standalone player mask decoder
- [x] Export masking in HTML runtime — confirmed already works end-to-end (full pipeline: scene→export→player→compositor)
- [x] `latin-ext` font subset for Plus Jakarta Sans

### Docs
- [x] Keyboard shortcuts table in `content/docs/index.mdx` — already had Home, End, Ctrl+Y, Ctrl+Z, Ctrl+Shift+Z
- [x] Shortcuts cheatsheet in `ToolPanel.tsx` — added Home, End, and ? (help) keys

---

## Low / Nice-to-Have

### Performance
- [x] `<link rel="preconnect">` for R2 public URL origin (in root layout)
- [x] Scene read cache — already uses `IMMUTABLE` (1-year max-age), optimal for immutable scene data
- [x] Rate limiting upgraded — 10-minute sub-windows (was 1-hour), ~6x more granular burst protection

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
