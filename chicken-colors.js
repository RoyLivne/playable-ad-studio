import { CanvasTexture } from 'three';

// Call once after GLTFLoader has loaded chicken.glb.
export function createChickenColors(scene) {
  // The fitted eye meshes use independent PBR colors, outside the body atlas.
  const eyeMaterials = new Map();
  let mesh;
  scene.traverse(object => {
    if (!object.isMesh) return;
    if (object.userData.regionPalette) mesh = object;
    const region = object.userData.eyeRegion;
    if (region && object.material.color) {
      if (!eyeMaterials.has(region)) eyeMaterials.set(region, new Set());
      eyeMaterials.get(region).add(object.material);
    }
  });
  if (!mesh) throw new Error('Chicken color regions are missing.');
  const palette = JSON.parse(mesh.userData.regionPalette);
  const source = mesh.material.map;
  const canvas = document.createElement('canvas');
  canvas.width = source.image.width;
  canvas.height = source.image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source.image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const regions = new Map(Object.entries(palette).map(([name, hex]) =>
    [parseInt(hex, 16), name]));
  const offsets = new Map(Object.keys(palette).map(name => [name, []]));
  for (let i = 0; i < pixels.data.length; i += 4) {
    const key = pixels.data[i] * 65536 + pixels.data[i + 1] * 256 + pixels.data[i + 2];
    const name = regions.get(key);
    if (name !== undefined) offsets.get(name).push(i);
  }
  const texture = new CanvasTexture(canvas);
  for (const key of ['flipY', 'colorSpace', 'minFilter', 'magFilter', 'wrapS', 'wrapT', 'channel']) {
    texture[key] = source[key];
  }
  mesh.material.map = texture;
  return function setRegionColor(name, hex) {
    if (!offsets.has(name)) throw new Error('Unknown chicken region: ' + name);
    if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Expected #RRGGBB.');
    if (eyeMaterials.has(name)) {
      for (const material of eyeMaterials.get(name)) material.color.set(hex);
      return;
    }
    const color = parseInt(hex.slice(1), 16);
    for (const i of offsets.get(name)) {
      pixels.data[i] = color >> 16;
      pixels.data[i + 1] = (color >> 8) & 255;
      pixels.data[i + 2] = color & 255;
    }
    ctx.putImageData(pixels, 0, 0);
    texture.needsUpdate = true;
  };
}
