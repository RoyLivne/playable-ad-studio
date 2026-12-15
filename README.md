# Playable Studio

**[Play Meadow Crossing](https://roylivne.github.io/playable-ad-studio/)** · [Open the level editor](https://roylivne.github.io/playable-ad-studio/?view=playable)

Press **Play**, then tap to hop forward or swipe to change direction. On desktop, use the arrow keys or WASD.

Build and play a 3D crossing game in the browser. Edit the lanes, swap GLB models and recolor the scene, then test the same configuration in a portrait preview.

![Playable Studio crossing game](docs/level-default.png)

React and TypeScript manage the editor. Three.js renders the scene, and a separate simulation handles jumps, moving traffic, floating platforms and coin collection.

## Try the starter course

Open **Level** and press **Play**. Guide the chicken through 16 lanes using the arrow keys or swipe gestures. Stop the run to adjust the course and test again.

Requires Node.js 22 and a WebGL 2 browser.

## Run

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Run `npm run build` for TypeScript checking and a production build, then `npm run preview` to inspect it.

## Use the editor

Select a scene object in the viewport or sidebar. Orbit with left drag, pan with right drag and zoom with the wheel. The viewport toolbar switches selection, translation, rotation and scale, and focuses the selected object. Switch Perspective to Isometric for an orthographic view. Inspector rotations use degrees.

Click a library card for its settings, preview or add action. Double-click opens a preview. Import self-contained GLBs or PNG, WebP and SVG images. Model import generates a thumbnail. Select a scene instance to replace its model or delete it. The other supplied reference illustrations are development references.

Themes supports native pickers, HEX entry and named local presets. Chicken regions use the original single-material palette implementation in `chicken-colors.js`. In a model's library settings, assign global roles to supported regions. Instance override > mapped role > original color. Reset an override with the arrow beside its HEX value. Imported models using the same single-mesh regionPalette texture convention can expose their own region names. Other models keep their authored materials.

Environment controls sun direction. UI opens a portrait preview with Gameplay, Victory and Failure modes. Level edits an ordered list of lane types.

## Gameplay interface

Open **UI** and choose a screen above the portrait. Pick an element in the inspector to replace its image, import a file, edit the label and color, adjust size and position, or hide it. Position is measured from the top left in percentages. Font size uses a 360-pixel design width. Select a temporary effect or Resume to see it in the preview. Landing and pickup effects follow the player relative to the preview anchor (50%, 65%).

Use `{coins}`, `{progress}`, `{bonus}`, `{delta}` and `{reason}` in labels. The UI editor displays sample values. Play uses the current run. Victory settings control the displayed bonus and optional HTTP or HTTPS destination for Play Now. Leaving the destination blank replays the course. The bonus does not change the number of collected coins.

## Persistence

The current draft and theme presets are saved in browser local storage. Save project downloads versioned JSON. The project menu creates, loads and resets projects. Imported file bytes are kept in IndexedDB under stable IDs. Reopen from the same browser profile and origin (including port) for imports to resolve. JSON can be transferred independently of the editor, but does not bundle imported files.

## Structure

- `src/project.ts` defines the runtime-readable project schema, starter project and theme resolution.
- `src/assets.ts` manages imports, thumbnails and local asset storage.
- `src/Viewport.tsx` manages the Three.js scene, cameras and controls.
- `src/Panels.tsx` contains property, environment, theme, lane and mobile UI tools.
- `src/App.tsx` integrates the workspace, project actions and library.


## Static playable preview

Switch the viewport selector from **Asset Editor** to **Playable Preview**. The portrait frame uses the level lane order and game roles to generate a static scene. Open **Level → Game roles** to choose a model for each slot, or leave a role unassigned. A library selection uses its theme mappings. A scene appearance additionally follows that instance's color overrides and model replacements. Manual scene positions are independent of preview placement.

Select a library card to rename or recategorize it and change default scale or orientation. New editor instances inherit these defaults. The playable preview fits models to a role-specific size before applying their default scale and orientation. Existing manually placed editor instances retain their transforms.

The seven starter models are local project assets. Other imported files remain in IndexedDB. Role assignments and asset settings are included in project JSON. The runtime-independent placement rules are in `src/layout.ts`.

## Level layout

In **Level**, select a numbered lane to edit it. Each lane has a stable ID. Reordering carries its settings with it. A road inherits the Truck role and a river inherits the Log role unless you choose a specific library model or None. Direction sets the static facing of the asset. Speed is saved in cells per second during play. Spacing is measured in cells, collectible position is a column choice, and density controls decoration candidates where space is available.

One cell is one world unit. Columns run along X and successive rows advance along negative Z. The player starts on the first Start lane, or the first available lane. The camera frames the player and nearby lanes with framing based on course length. Long levels continue beyond the preview frame.

New and reset projects use the 16-lane starter layout. Opening an older project preserves its lane sequence and upgrades its entries to editable lane records.

## Gameplay runtime

Open Playable Preview and select **Play**. Use arrow keys or WASD, tap the portrait to hop forward, or swipe in any cardinal direction. Click the portrait to return keyboard focus after interacting with the editor. Restart starts the same course from its initial state. Stop returns to the live editor preview.

A run owns a temporary copy of the project, the player's grid/jump state, elapsed traffic time and collected coins. Configured road vehicles wrap horizontally; touching a vehicle ends the run. Land on Finish to complete the course. River platforms carry the player in the configured lane direction. Jump to another platform or the bank before drifting beyond the playable columns. Landing in open water ends the run. The camera tracks the player through the configured course. Run `npm test` for runtime regression checks.

