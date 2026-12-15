# Playable Studio

This repository contains a React, TypeScript and Three.js editor for portrait playable ads. The first playable is Meadow Crossing. A designer can change the course, models and colors and play the result without editing source code. Keep the existing editor design and configuration-driven workflow when extending it.

## Start on another computer

Open the repository root in Codex. Check `git status -sb` and recent commits for changes since this handoff. Use Node.js 22, npm and a WebGL 2 browser. From a fresh clone run:

```sh
npm ci
npm run dev
```

Use the address Vite prints. The local root opens the asset editor. Append `?view=playable` for the full editor with the playable preview or `?view=demo` for the standalone game. Press **Play**, then use arrows or WASD, tap to hop forward or swipe in any direction. Click the portrait to restore keyboard focus after editing.

- [Public game](https://roylivne.github.io/playable-ad-studio/) opens a fresh starter project.
- [Public editor](https://roylivne.github.io/playable-ad-studio/?view=playable) uses the visitor's local draft.
- Pushing to `main` runs `.github/workflows/pages.yml`. Reproduce the Pages build with `npm run build -- --base=/playable-ad-studio/`. Keep asset URLs compatible with this subpath.

## How the project fits together

- **Project state** — `src/App.tsx` owns the editor and save/load actions. `src/project.ts` defines version 1 data, defaults, validation and migration. Preserve stable asset, instance and lane IDs. Older projects can contain plain lane names. Check both `valid` and `prepareProject` when changing the schema.
- **Storage** — The draft and theme presets live in browser storage. Imported files live in IndexedDB and project JSON references their IDs. Git contains the bundled models listed in `src/catalog.ts`. A clone has no browser drafts. Save project JSON on the original computer and retain original imported files. Loading JSON on a different origin can fail if referenced IDs are absent. Reimporting a file can assign a new ID.
- **Assets** — `src/assets.ts`, `src/AssetSettings.tsx` and `src/Viewport.tsx` handle imports, model defaults and scene editing. Preserve default scale, orientation and role bindings. The chicken uses a single material with color regions in `chicken-colors.js`. Instance overrides take priority over theme mappings, then original colors.
- **Level** — `src/Panels.tsx` edits lanes and shows the top-down map. `src/layout.ts` shares placements, traffic patterns, bounds checks and camera framing. Each cell is one world unit. Columns follow X and forward travel follows negative Z. Keep the map, preview and simulation aligned.
- **Game** — `src/PlayablePreview.tsx` renders the 9:16 orthographic scene and handles input. `GameRun` in `src/runtime.ts` simulates a temporary project copy. Restart creates a fresh run. Stop restores the editable scene. Keep run state out of saved projects.

## Current behavior and regression checks

The starter has 16 lanes and seven columns. Width options are 5, 7, 9 and 11. Start and Finish are fixed. Interior grass, road and river rows support duplication, reordering and type changes. The course alternates traffic and log directions, with safe banks and a finish coin. Earlier ten-row descriptions in the milestone documents describe a previous version. Use **Level → Reset to default level** only on a disposable draft or after saving the current layout.

Run `npm test` for the runtime suite and `npm run build` for TypeScript and production bundling. For interactive changes also check the following in a browser:

1. Edit a lane, change an asset or color, save and reload. Compare the map with the preview. Play, restart and stop, then verify the saved configuration is intact.
2. Press forward during a sideways road hop. Keyboard and touch call `requestMove`, which remembers the latest direction during a 0.24-second jump. The next hop starts after landing checks. Calling `move` directly from input would drop that press.
3. Ride a log in each direction, then jump to shore. `src/logFooting.ts` samples the model surface at the landing offset. Check that the feet stay on the log, water and drifting off the grid end the run, and vehicle collisions still register.
4. Check the camera on short and extended courses. It follows the player near the lower third and stops advancing near Finish. Verify the reward and player remain visible.

## Where to resume

The next useful check is a physical-phone playtest before further visual polish. Measure load time, responsiveness during quick direction changes, log contact and completion time. The target is about 20–30 seconds. Earlier simulations took about 12 seconds directly and 19.4 seconds with five coins. Human pacing and mobile performance remain unverified. Record results before tuning the starter course. See [PROJECT_SPEC.md](PROJECT_SPEC.md) and [ROADMAP.md](ROADMAP.md) for milestone history.
