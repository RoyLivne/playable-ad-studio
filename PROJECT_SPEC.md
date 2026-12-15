# Playable Studio, phase 1

A desktop creative editor for authoring a portrait playable-ad configuration. React owns project data and selection. The Three.js viewport synchronizes objects by stable instance ID. IndexedDB owns imported file bytes. JSON references asset IDs and can be consumed by a future independent runtime.

The editor includes asset import and inspection, transform editing, role-based themes, optional per-instance color overrides, sun direction, six fixed mobile UI elements and an ordered lane list. Source GLBs retain their own materials and baked texture information. The built-in chicken uses the supplied palette adapter. Rendering uses one hemisphere and one directional light, without shadow maps or post-processing.

Gameplay, animation tooling, AI services, authentication, cloud storage and ad export are outside phase 1.


## Static preview extension

Asset metadata includes default scale and XYZ orientation in degrees. A project maps seven game roles to stable asset IDs, optionally referencing a scene instance for its current model and color overrides. The lane sequence determines procedural surfaces, markings and prop placement. The preview is rendered on demand in a portrait orthographic frame. Gameplay, motion and collisions remain outside this milestone.

## Level layout refinement

Lane records persist stable IDs, type, obstacle/platform asset override, direction, speed in cells per second, spacing, collectible column and decoration density. Null obstacle selection inherits the lane role and an empty selection disables it. The ten-row starter sequence is Start, Road, Road, Road, Grass, River, River, River, Grass, Finish. The player-relative camera and render-on-demand preview share a one-unit grid with the placement generator. Terrain markings and soft shadows use instanced geometry.

## River gameplay

During Play, river platforms move at the configured lane speed and direction with the configured spacing. Their visible horizontal bounds determine landing support. Riders retain their horizontal offset until they jump. Landing in open water or drifting outside the playable columns ends the run. Restart resets the run and Stop restores the editor preview.

## Level authoring

The Level panel opens the Playable Preview. Courses use 5, 7, 9 or 11 centered columns and one fixed Start and Finish. Interior lanes can be added, duplicated, reordered, retyped or removed. Selecting a row in the top-down map opens its settings. Grass supports vegetation density, Road and River support lane-specific assets and motion, and every row supports collectible placement. Map, 3D preview and gameplay share placement rules.

Project JSON and local drafts include width and ordered lane records. Legacy courses default to seven columns and recover missing or misplaced endpoints on load. Reset restores the starter lanes and width. Play checks for a player, a platform on each river and sufficient vehicle spacing. These checks cover structural problems and do not guarantee that every timing combination is traversable.
