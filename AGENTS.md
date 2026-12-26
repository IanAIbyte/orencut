<!-- Generated: 2026-12-25 | Updated: 2026-12-25 -->

# orencut

## Purpose
OrenCut is a 51-component silent motion-graphics library, browser-based preview/export Studio, and local OpenFilm editing workbench built on React and Remotion 4. Components `01`–`33` are extracted time-windows from 10 multi-segment Remotion episode projects (`src/scenes/01`–`10`), while components `34`–`51` are standalone parameterized Remotion scenes (chart packs, visual reference, 12 Shotcraft-derived effects, Persuasion Data Wall, and TalkCraft Split Compare Slider). End users can preview, customize overlays (or counter values for component `27`), and locally encode H.264 MP4s in Chrome/Edge via Mediabunny WebCodecs, or download self-contained offline component ZIPs.

## Key Files

| File | Description |
|------|-------------|
| `package.json` | Root ESM package manifest (`orencut`), Remotion/React/Zod/TypeScript dependencies, and `studio`, `typecheck`, `studio:original`, `render:original`, plus per-scene `studio:34..51`, `render:34..51`, and `still:38..49,51` scripts |
| `package-lock.json` | Locked root dependency tree (also bundled into exported standalone Remotion component ZIPs) |
| `tsconfig.json` | Strict TypeScript configuration (`ES2022`, `Bundler` resolution, `react-jsx`, `noEmit: true`) covering `src/` |
| `catalog.json` | Public Studio catalog (`schemaVersion: 1`, `release: "studio-v0.3.0"`) listing all 51 components, dimensions, fps/frames, `mode`, editable `inputs`, and `previewUrl`/`studioUrl`/`downloadUrl` |
| `studio.html` | OrenCut Studio three-pane web UI (component library, stage/transport, inspector/export); also injected into by `workbench/shell.mjs` and packaged into offline ZIPs |
| `index.html` | Light-theme standalone gallery page containing inline `<script id="catalog-data">` JSON (consumed by both the gallery UI and `workbench/shell.mjs`) |
| `visual-archives.json` | SHA-256 pins and archive prefixes for the 10 legacy episode ZIPs (`01`–`10`) used by `scripts/import-visual-assets.py` |
| `SKILL.md` | Agent skill definition (`orencut`) documenting catalog lookup and browser automation export via `window.orencutStudio` |
| `STUDIO-API.md` | Reference for `catalog.json` URLs and browser automation methods (`window.orencutStudio.downloadMp4` / `renderMp4`) |
| `VISUAL-ASSETS.md` | Maintainer guide for importing original fonts, images, and silent video for legacy scenes `01`–`10` into local `public/` |
| `README.md` | Repository overview, category table, Codex installation instructions, and Studio workflow (currently still mentions 33 components from v0.2.0 while catalogs contain 51) |
| `LICENSE` | MIT license for OrenCut (also bundled into offline component ZIPs) |
| `NOTICE` | MIT attribution notice (`Copyright (c) 2026 FredTalk`) for original scene code (also bundled into offline component ZIPs) |
| `.gitignore` | Ignores `node_modules/`, `out/`, `.remotion/`, `public/`, `licenses/`, `visual-assets.lock.json`, `downloads/*.zip`, `workbench/node_modules/`, `workbench/workspace/`, and `workbench/.check-*/` |
| `.nojekyll` | Disables Jekyll processing on GitHub Pages |

## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `src/` | Remotion entrypoint, `MotionClip` composition router, internal `src/catalog.json`, demo media fallbacks, end-to-end `auto-edit/` VFX engine, and all 28 scene directories (see `src/AGENTS.md`) |
| `studio-assets/` | Zero-build browser Studio runtime, canvas/WebCodecs H.264 renderer, vendored Mediabunny 1.66.4, styles, and avatar (see `studio-assets/AGENTS.md`) |
| `scripts/` | AutoEdit CLI/planner (`auto-edit.mjs`, `auto-edit-planner.mjs`), audio beat analyzer (`analyze-beats.py`), Shotcraft asset sync (`sync-shotcraft-assets.mjs`), Studio HTTP server, offline ZIP builder, and legacy asset importer (see `scripts/AGENTS.md`) |
| `workbench/` | Local OpenFilm 0.5.2 editing workbench wrapping Studio on `127.0.0.1:4184` with HTTP security checks and Playwright E2E suite (see `workbench/AGENTS.md`) |
| `test/` | Node `node:test` intake tests validating catalog registration for components `34` and `36` (see `test/AGENTS.md`) |
| `previews/` | 51 silent `.mp4` clips and 51 `.jpg` posters (`01`–`51`) used by Studio, gallery, offline ZIPs, and workbench (see `previews/AGENTS.md`) |
| `source/` | Generated static HTML syntax-highlighted source viewer pages for legacy scenes `01`–`10` linked from `index.html` (see `source/AGENTS.md`) |
| `downloads/` | Allowlist for locally served component ZIPs (`local-zip-allowlist.json`) and storage directory for gitignored `orencut-NN.zip` packs (see `downloads/AGENTS.md`) |
| `docs/` | Showcase GIFs and gallery screenshot referenced by `README.md` (see `docs/AGENTS.md`) |
| `public/` | Gitignored Remotion static asset root served via `staticFile()`; holds 10 force-tracked fallback SVGs in `public/illustrations/` (`app`, `code`, `cover`, `dashboard`, `data-dark`, `document`, `map`, `phone`, `photo`, `timeline`) plus locally imported media for legacy and standalone scenes |
| `out/` | Gitignored local render and promotional video output directory (not tracked in source control) |

## For AI Agents

### Working In This Directory
- **Catalog synchronization**: Three files must stay aligned whenever components are added or updated: `src/catalog.json` (Remotion source definitions), `catalog.json` (public Studio manifest), and `index.html` (`<script id="catalog-data">`). `workbench/shell.mjs` validates at startup that `catalog.json` and `index.html` have identical component IDs and valid `previews/` paths.
- **Current v0.3.0 metadata drift**: Root `catalog.json` publishes all 51 components under `studio-v0.3.0` (omitting `localOnly`), whereas `src/catalog.json` still marks `34`–`51` with `"localOnly": true`, `scripts/build-component-packs.py` still pins `release = 'studio-v0.2.0'`, and `test/` asserts the earlier `localOnly: true` / `downloads/` state. Verify intent before reconciling these.
- **Preserve HTML injection markers**: `studio.html` contains exact string markers matched by `workbench/shell.mjs` (`insertOnce`) and `<!-- standalone data -->` replaced by `scripts/build-component-packs.py`. Changing `studio.html` markup without updating both files will break packaging or workbench launch.
- **Silent-by-default contract**: Studio exports and `previews/*.mp4` are silent (`audio: false`). Legacy visual imports strip all audio tracks via FFmpeg stream-copy.
- **Gitignored media**: Do not assume `public/` contains imported scene media on a fresh checkout; only `public/illustrations/*.svg` are tracked.

### Testing Requirements
- Run `npm run typecheck` (`tsc --noEmit`) after any TypeScript edits under `src/`.
- Run `npm test` (`node --test test/*.test.mjs`) to validate catalog intake assertions (`34`, `36`) and the AutoEdit pipeline (`auto-edit.test.mjs`).
- Run `npm run auto-edit:demo` or `npm run auto-edit:studio` to render/preview the automated editing pipeline.
- Run `npm run studio` to serve Studio locally at `http://127.0.0.1:4173/` (configurable via `ORENCUT_PORT`).
- For workbench verification (after `cd workbench && npm ci`), run `npm test` (HTTP/security checks) or `npm run test:e2e` (headless Chrome E2E).

### Common Patterns
- Root uses Node ESM (`"type": "module"`) with zero bundler for the web UI (`studio-assets/`, `workbench/`) and Remotion CLI/Webpack bundling for `src/`.
- Two-digit zero-padded string IDs (`"01"`–`"51"`) identify components consistently across catalogs, `previews/`, `downloads/orencut-NN.zip`, and `src/scenes/`.
- Standalone Remotion scenes (`34`–`51`) have dedicated `src/scenes/<id>/index.tsx` entrypoints wired to `studio:<id>` and `render:<id>` scripts in `package.json`, while also being routable through `src/library.tsx` (`MotionClip`).

## Dependencies

### Internal
- `index.html` → references `previews/`, `studio.html`, and `source/`
- `studio.html` → loads `studio-assets/` and fetches `catalog.json` and `previews/`
- `scripts/serve-studio.mjs` → serves `studio.html`, `catalog.json`, `previews/`, `studio-assets/`, and allowlisted `downloads/orencut-NN.zip`
- `scripts/build-component-packs.py` → reads `src/catalog.json`, `studio.html`, `studio-assets/`, `previews/`, `src/scenes/`, `public/`, `package.json`, `tsconfig.json`, `LICENSE`, `NOTICE`
- `workbench/` → overlays `studio.html`, reads `catalog.json`, `index.html`, `downloads/local-zip-allowlist.json`, `previews/`, and `studio-assets/` via `workbench/orencut-library` symlink (`..`)

### External
- `remotion` / `@remotion/cli` / `@remotion/motion-blur` `4.0.545` — Programmatic video rendering and Remotion Studio
- `react` / `react-dom` `18.3.1` — Scene component rendering
- `zod` `4.6.7` — Editable props schema definitions for parameterized scenes
- `typescript` `5.7.2` — Static type checking (`src/`)
- `Mediabunny` `1.66.4` (vendored in `studio-assets/mediabunny.js`, MPL-2.0) — In-browser WebCodecs H.264 MP4 muxing/encoding
- `openfilm` `0.5.2` (in `workbench/package.json`) — Embedded native timeline editor
- Python 3, `ffmpeg`, `ffprobe` — Used by `scripts/import-visual-assets.py` and `scripts/build-component-packs.py`

<!-- MANUAL: Any manually added notes below this line are preserved on regeneration -->
