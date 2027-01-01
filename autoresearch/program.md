# Autoresearch Program: mauricegarcia.com Speed Optimization

Adapted from Andrej Karpathy's `autoresearch/program.md` for web performance optimization.

## Objective
Minimize **median LCP (ms)** on `/` (the Living Galaxy default theme) under mobile throttling (390x844, Slow 4G, 4x CPU slowdown) measured across 5 cold-cache runs by `autoresearch/benchmark.mjs`.

Secondary metrics tracked on every run:
- **Total JS transferred (KB)** (`median_js_kb`)
- **Total Blocking Time (ms)** (`median_tbt_ms`)
- **First Contentful Paint (ms)** (`median_fcp_ms`)

## Guardrails (automatic revert on any failure)
1. `npm run verify` must pass (TypeScript typecheck, content validation, unit tests, secret guard, private-name guard).
2. `npm run build` must succeed cleanly.
3. All 10 smoke routes (`/`, `/projects`, `/about`, `/connect`, `/build-log`, `/now`, `/lab`, `/writing`, `/robots.txt`, `/sitemap.xml`) must return HTTP 200.
4. Visual diff of `/` at 390x844 and 1440x900 against baseline must stay <= 3.5%. The Living Galaxy visual appearance must NOT change.

## Rules for Each Experiment
1. Read `autoresearch/results.tsv` to see what has already been tried, what worked, and what was reverted. Never repeat a previously reverted idea unchanged.
2. Propose **ONE** focused, high-leverage hypothesis per iteration.
3. High-leverage areas to inspect on this Next.js 16 site:
   - `app/layout.tsx`: 10 Google fonts loaded via `next/font/google` (only the default Living Galaxy skin needs its fonts preloaded on initial paint; non-default skins' fonts should not block/preload), 11 global CSS imports (skin/cabinet/play/alfie CSS that isn't needed for initial Living Galaxy paint), client components mounted globally (`AlfieAssistant`, `Playground`, `EngagementTracker`, `ActionTracker`, `FloatGuard`, `IntroOverlay`, `GalaxyBackdrop`, `VercelTelemetry`, `Analytics`).
   - `app/page.tsx` and home components: server vs client boundaries, dynamic imports (`next/dynamic` with `ssr: false` or deferred hydration for below-the-fold or interaction-only widgets), `content-visibility: auto` for below-the-fold sections, hero LCP element (`p.lede`) render path.
   - `components/GalaxyBackdrop.tsx`, `components/IntroOverlay.tsx`, `components/AlfieAssistant.tsx`, `components/play/Playground.tsx`: deferring heavy JS/canvas initialization until after first paint / `requestIdleCallback` / user interaction.
   - `next.config.ts`: `experimental.optimizePackageImports`, `compress`, CSS/JS bundling optimizations.
   - CSS critical path: removing render-blocking CSS or unnecessary font preloads while preserving all alternate skins when selected.
4. **Never** remove user-facing features, break alternate skins/identities, delete routes, hardcode fake metrics, or modify anything inside `autoresearch/`.
5. Keep changes minimal, clean, idiomatic TypeScript/React/Next.js.
6. End your response with a single summary line:
   `HYPOTHESIS: <concise one-sentence description of the change>`
