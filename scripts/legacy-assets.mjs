import { copyFile, readFile, writeFile } from "node:fs/promises";

// Pages replaces the whole deployment. Tabs opened before the star update
// still request these URLs when switching views or restarting a run.
const target = "dist/assets/";
await copyFile("Resources/Star Coin Web.glb", target + "Golden Spiral Coin Web-Dzq9G__1.glb");
await copyFile("src/chicken-thumbnail.png", target + "chicken-thumbnail-MhxiKBNg.png");
await copyFile("src/thumbnails/coin.png", target + "coin-BlYWy4Nb.jpg");

// The previous color adapter requires a palette entry for every legacy
// control. The new texture has no pixels of this color, so edits are inert.
const model = await readFile("chicken.glb");
const end = 20 + model.readUInt32LE(12);
const gltf = JSON.parse(model.toString("utf8", 20, end));
const { extras } = gltf.nodes.find(node => node.extras?.regionPalette);
const palette = JSON.parse(extras.regionPalette);
palette.spiral = "efbe9f";
extras.regionPalette = JSON.stringify(palette);
const json = Buffer.from(JSON.stringify(gltf));
const padding = Buffer.alloc((4 - json.length % 4) % 4, 0x20);
const legacy = Buffer.concat([model.subarray(0, 20), json, padding, model.subarray(end)]);
legacy.writeUInt32LE(legacy.length, 8);
legacy.writeUInt32LE(json.length + padding.length, 12);
await writeFile(target + "chicken-BQ3HUkah.glb", legacy);
