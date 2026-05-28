# Overdrive Spline Tool 2
`Overdrive Spline Tool 2 (Designed by MasterAirscrach with code assist from AI)`  
A desktop editor for designing and exporting Anki Overdrive track layouts. Draw spline paths, configure track-encoding data per segment, and export finished layouts as print-ready SVG or PDF files.

---

## What It Does

Anki Overdrive tracks contain optical data strips that cars read to determine their lane position and segment identity. This tool lets you:

- Draw track segments (linear, bezier, quadratic curves) on a millimetre-accurate canvas
- Configure per-segment encoding properties: segment ID, lane count, padding lanes, location IDs
- Visualise the full track encoding pattern at 1:1 scale before printing
- Arrange segments in a hierarchy, parent/unparent elements, and snap endpoints together
- Save/load projects as `.osp2` files
- Export the canvas as an SVG or paginated PDF at 1:1 scale for printing

---

## Usage

### Navigation
| Action | Input |
|---|---|
| Pan | Middle-click drag, or Space + left-click drag |
| Zoom | Scroll wheel |
| Select | Left-click an element |
| Multi-select | Shift + left-click |

### Keyboard Shortcuts
| Key | Action |
|---|---|
| `W` | Translate gizmo |
| `E` | Rotate gizmo |
| `R` | Scale gizmo |
| `Delete` / `Backspace` | Delete selected element |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Redo |
| `Ctrl+D` | Duplicate selected element |
| `Ctrl+S` | Save project |
| `Ctrl+Shift+S` | Save As |
| `Ctrl+O` | Open project |
| `Ctrl+N` | New project |

### Adding Elements
Click **+** in the Hierarchy panel header and choose an element type:
- **Line** — graphical spline (no track encoding); types: Linear, Bezier, Quadratic, Dot
- **Path** — Overdrive track segment with full encoding data; types: Linear, Bezier, Quadratic
- **Transition** — short dashed connector segment (always 10 mm wide, linear)
- **Empty** — group container

### Prefabs
Drag any element from the Hierarchy panel onto the **Prefabs** tab in the Assets panel to save it as a reusable prefab. Prefabs are saved globally (shared across all projects) and persist between app restarts. Double-click a prefab to instantiate it at the camera centre. Right-click to delete.

### Export
Click **Export Mode** in the toolbar to reveal the export panel. Set position and size (or use a quick-size button), then export as **SVG** or **PDF**. PDF output uses CSS `@page` sizing so the document matches the configured paper size exactly at 1:1 scale.

---

## Developer Guide

### Prerequisites
- [Node.js](https://nodejs.org/) 18 or later
- npm 9 or later

### Install Dependencies
```bash
npm install
```

### Run in Development
```bash
npm run dev
```
Opens the app with DevTools attached.

### Run Normally
```bash
npm start
```

### Build TypeScript Only
```bash
npm run build
```
Compiles `src/main.ts` and `src/preload.ts` → `dist/`.

### Watch Mode
```bash
npm run watch
```

### Package for Distribution
```bash
npm run dist:win    # Windows (zip + portable)
npm run dist:mac    # macOS (zip)
npm run dist:linux  # Linux (zip + AppImage)
npm run dist:all    # All platforms
```
Output goes to `builds/`.

### Project Structure
```
src/
  main.ts        — Electron main process (window, IPC, PDF export)
  preload.ts     — Context bridge (exposes safe IPC to renderer)
  electron.d.ts  — Type declarations for window.electronAPI
public/
  index.html     — App shell and SVG canvas
  utilities.js   — UUID, math, DOM helpers
  workspace.js   — Element classes, scene, undo/redo history
  track-generator.js — Track encoding pattern generator
  rendering.js   — SVG rendering, hierarchy panel, inspector UI
  inputs.js      — Keyboard shortcuts, toolbar, menus
  gizmos.js      — Workspace mouse interactions (translate/rotate/scale)
  io.js          — Save/load, prefabs, templates
  app.js         — App initialisation
dist/            — Compiled JS output (gitignored)
builds/          — Packaged distributables (gitignored)
```

### Tech Stack
- **Electron 40** — desktop shell
- **TypeScript 5** — main process and preload only; renderer uses plain JS globals
- **electron-builder 26** — cross-platform packaging
- No bundler, no frontend framework — the renderer is vanilla JS loaded via `<script>` tags

### File Format
Projects are saved as JSON with the extension `.osp2`. The schema version is stored in the `version` field. Prefabs are stored separately in `{userData}/prefabs.json` and are not embedded in project files.
