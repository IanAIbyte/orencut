<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-12-25 | Updated: 2026-12-25 -->

# src

## Purpose
Contains the TypeScript/React Remotion source tree for all 51 OrenCut motion components: the Remotion root registration, the central `MotionClip` composition router, the internal source catalog, demo media fallbacks for rendering legacy scenes without third-party assets, and all 28 scene directories.

## Key Files

| File | Description |
|------|-------------|
| `index.tsx` | Remotion root (`registerRoot(LibraryRoot)`) registering 51 `<Composition id="Motion${clip.id}">` entries from `clips` and `MotionClip`, handling portrait/landscape dimensions and `51`'s custom `nativeWidth`/`nativeHeight` |
| `library.tsx` | Exports `clips`, `MotionClip`, and standalone scene components (`35`–`51`); routes `34`–`51` directly to their parameterized components and slices legacy clips `01`–`33` via `<Sequence from={-entry.window[0]} durationInFrames={entry.window[1]}>` over `scenes['01'..'10']` |
| `catalog.json` | Internal source registry array of all 51 components with `id`, `slot`, `title`, `group`, `fps`, `frames`, `window`, `portrait`, `seconds`, `sources` (file/symbol pointers), and optional `localOnly`, `sourceFormat`, `slug`, `styleKey`, `upstream`, `nativeWidth`/`nativeHeight`, `previewWidth`/`previewHeight` |
| `demo-media.tsx` | Standalone placeholder asset helper exporting `demoAsset(path)` (maps filenames via regex to 10 fallback SVGs under `public/illustrations/`) and `DemoImage` (`<Img>` wrapper absorbing extra media props); currently unimported by scenes `01`–`10` (which reference imported `staticFile()` assets directly) |

## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `auto-edit/` | Full automated video editing Remotion engine, Zod schemas, beat math, presets, and parameterized VFX library (see `auto-edit/AGENTS.md`) |
| `scenes/` | All 28 Remotion scene implementations (`01`–`10` legacy episodes and `34`–`51` standalone components) plus shared `assets.json` (see `scenes/AGENTS.md`) |

## For AI Agents

### Working In This Directory
- **Registering a new component**: Add the scene directory under `src/scenes/<id>/`, export and wire it in `src/library.tsx` (both the `MotionClip` switch and named exports), add its metadata row to `src/catalog.json`, update `../catalog.json` and `../index.html`, add `previews/<id>.{mp4,jpg}`, and wire `studio:<id>` / `render:<id>` scripts in `../package.json`.
- **Two composition entry models**:
  - `src/index.tsx` exposes all 51 clips together (`npm run studio:original` / `render:original`, gated by `scripts/require-visual-assets.mjs`).
  - Standalone scenes `34`–`51` each define their own `src/scenes/<id>/index.tsx` with `registerRoot(...)` so they can be launched independently via `npm run studio:<id>` without importing legacy media.
- **Component 50 dual-mode routing**: In `library.tsx`, `id === '50'` renders `<PersuasionDataWall {...dataWall} />` when `dataWall` props are provided and falls back to `<PersuasionDataWallReference />` otherwise.
- **Component 51 native aspect**: `index.tsx` explicitly reads `clip.nativeWidth` / `clip.nativeHeight` for `id === '51'` instead of the default `1920×1080` / `1080×1920` rule.
- **Keep `src/catalog.json` aligned**: `scripts/build-component-packs.py` reads `src/catalog.json` as its source of truth. Note that components `34`–`51` currently retain `"localOnly": true` here even though root `../catalog.json` publishes them under `studio-v0.3.0`.

### Testing Requirements
- Run `npm run typecheck` (`tsc --noEmit`) from the repository root after any TypeScript edit.
- Launch individual scenes with `npm run studio:<34..51>` or render with `npm run render:<34..51>`.
- Run `npm run studio:original` only after importing the 10 legacy archives via `scripts/import-visual-assets.py`.

### Common Patterns
- Strict TypeScript (`strict: true`, `jsx: "react-jsx"`, `resolveJsonModule: true`).
- Legacy scenes `01`–`10` resolve local media via Remotion `staticFile()` and relative CSS `@font-face` paths into `public/` (restored locally by `scripts/import-visual-assets.py`); `demo-media.tsx` and `scenes/assets.json` remain available as SVG placeholder fallbacks.
- Newer scenes (`34`–`51`) expose strongly typed `*Props` interfaces and often Zod schemas (`schema`) for Remotion Studio visual prop editing.

## Dependencies

### Internal
- `scenes/` — Scene implementations and `scenes/assets.json`
- `../public/illustrations/` — 10 fallback SVG files referenced by `demo-media.tsx`
- Read by `../scripts/build-component-packs.py` and `../test/*.test.mjs`

### External
- `remotion` `4.0.545` — `Composition`, `registerRoot`, `AbsoluteFill`, `Sequence`, `Img`, `staticFile`
- `react` `18.3.1`
- `zod` `4.6.7` (used inside scenes `34`–`51`)
- `@remotion/motion-blur` `4.0.545` (used inside select scenes)

<!-- MANUAL: Any manually added notes below this line are preserved on regeneration -->
