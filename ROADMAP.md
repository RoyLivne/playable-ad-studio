# Implementation milestones

- [x] Scene editor, project model and chicken palette integration.
- [x] Asset workflows, theme presets, mobile UI, lanes and project persistence.

Future work includes the playable runtime, additional original GLBs and ad export.


Verified the production build and exercised the editor in desktop Edge. Browser checks covered scene instance creation/deletion, orthographic mode, lane editing, mobile preview, a GLB import with 15 palette regions, override precedence, and recovery of imported model data after reload.

## Static playable preview milestone

- [x] Library asset renaming, category reassignment and default scale/orientation.
- [x] Separate Asset Editor and portrait 9:16 Playable Preview with a fixed orthographic camera.
- [x] Ordered project lanes generate grass, road, river, start and finish geometry and deterministic prop placements.
- [x] Seven configurable game roles use the supplied GLBs. Bind a role to a library asset or a scene appearance.
- [x] Theme colors, appearance overrides, asset replacements, sun direction and lane changes refresh the preview.
- [x] Existing version-1 projects acquire role defaults while keeping imported asset IDs and scene objects.

Desktop Edge checks verified eleven placements across five starter lanes, role reassignment, lane addition, library renaming, default transform inheritance, reload persistence and legacy migration. Screenshot comparisons verified live chicken-color and ground-theme changes. A bound scene replacement updated the generated character role. Gameplay and animation remain future work.

## Level layout and portrait framing

- [x] Player-relative orthographic camera, edge-to-edge terrain and grid-based model sizing.
- [x] Ten-row starter layout with a chicken Player, three roads, safe grass, three rivers, safe grass and a finish.
- [x] Stable lane IDs, editable lane type, obstacle/platform, direction, speed, spacing, collectible placement and decoration density.
- [x] Immediate static preview updates, instanced terrain markings and soft contact shadows.
- [x] JSON and local draft compatibility for older lane-type arrays.

Verified in desktop Edge: 9:16 canvas, correct default player asset and lane order, all seven lane fields, add/remove/reorder, persisted settings after reload, legacy JSON migration, round-trip placement equivalence, invalid spacing rejection, live chicken and ground recoloring and bound-model replacement. The TypeScript and production builds pass. Real-device mobile performance remains unmeasured.

## First gameplay runtime

- [x] Play, Stop and Restart in portrait Playable Preview; isolated run state.
- [x] Four-direction keyboard and pointer gestures, smooth grid hops, facing, squash/stretch, blocking scenery and course boundaries.
- [x] Orthographic camera tracking through long courses.
- [x] Configured road traffic, periodic recycling, wheel rotation for the supplied truck, and swept gameplay collision bounds.
- [x] Collision and finish feedback, restart, and restoration of the static editor.
- [x] Desktop Edge checks with actual keyboard and emulated touch events, project JSON comparison, and repeatable runtime tests.

River platform movement and water hazards are covered in the following milestone. Physical-device testing remains outstanding.


## River gameplay

- [x] Moving and stationary river platforms with lane-specific asset, direction, speed and spacing.
- [x] Supported landings, drift with the platform, jumps between platforms and onto shore.
- [x] Open-water and out-of-bounds failure states with Restart.
- [x] Runtime regression coverage for both directions, missing logs, replacement platforms, failure before coin pickup, and road collisions.

## Level editor

- [x] Protected Start and Finish, editable interior lanes, duplication, reordering and level reset.
- [x] Configurable grid width, selectable top-down map and shared placements for preview and gameplay.
- [x] Project save/load for the complete course, legacy endpoint recovery and pre-play configuration checks.

Verification: a temporary Edge profile exercised lane creation, duplication, ordering, deletion, width changes and the live preview. The test saved the project, reset the layout, loaded the exported JSON, played the restored course through Finish and stopped with identical project data. Runtime regression coverage also checks width boundaries, legacy migration and invalid hazard configurations.

## Gameplay audio

- [x] Start Web Audio on Play or explicit preview. Loop music, suspend on pause and clear playback on restart, stop or exit.
- [x] Trigger jumps, pickups, log landings, vehicle impacts, splashes, victory and failure. Use one effects channel and sequence impacts before results. Reduce music to one quarter of its current gain during results.
- [x] Audio inspector with master music (25%) and SFX (65%), individual enable and gain, preview, replacement and reset. Project JSON stores settings and local file IDs. Replacement files live in IndexedDB like imported models.
- [x] Check defaults, migration and round trips in the runtime suite. Verify preview, replacement, reload, reset, playback cleanup, event ordering and ducking in desktop Edge.
- [ ] Replace the eight synthesized WAV placeholders with the intended sound pack when available. The original audio folder was absent from both the checkout and origin/main. Check sound balance on a physical phone.
