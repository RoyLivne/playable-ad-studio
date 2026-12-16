import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import type { Asset, Category } from "./project";
import { uid } from "./project";
import { modelUrls } from "./catalog";
export const chickenThumb = new URL("./chicken-thumbnail.png", import.meta.url)
  .href;
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const r = indexedDB.open("playable-studio-assets", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
export async function fileFor(id: string): Promise<Blob> {
  const d = await db;
  return new Promise((resolve, reject) => {
    const r = d.transaction("files").objectStore("files").get(id);
    r.onsuccess = () =>
      r.result
        ? resolve(r.result)
        : reject(Error("Missing local asset: " + id));
    r.onerror = () => reject(r.error);
  });
}
export async function saveFile(id: string, file: Blob) {
  const d = await db;
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction("files", "readwrite");
    tx.objectStore("files").put(file, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export async function loadModel(id: string) {
  const loader = new GLTFLoader();
  return (
    modelUrls[id]
      ? await loader.loadAsync(modelUrls[id])
      : await loader.parseAsync(await (await fileFor(id)).arrayBuffer(), "")
  ).scene;
}
export function release(root: T.Object3D) {
  const textures = new Set<T.Texture>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of ([] as T.Material[]).concat(o.material)) {
        for (const t of Object.values(m))
          if (t instanceof T.Texture) textures.add(t);
        m.dispose();
      }
    }
  });
  for (const t of textures) {
    t.dispose();
    if (t.image instanceof ImageBitmap) t.image.close();
  }
}
export async function importAsset(
  file: File,
  category: Category,
): Promise<Asset> {
  const model = /\.glb$/i.test(file.name);
  if (!model && !/\.(png|webp|svg)$/i.test(file.name))
    throw Error("Choose a GLB, PNG, WebP or SVG file.");
  const a: Asset = {
    id: uid(),
    name: file.name.replace(/\.[^.]+$/, ""),
    kind: model ? "model" : "image",
    category: model ? category : "UI",
    regions: {},
    mapping: {},
  };
  if (model) {
    const root = (
      await new GLTFLoader().parseAsync(await file.arrayBuffer(), "")
    ).scene;
    try {
      root.traverse((o) => {
        if (
          o instanceof T.Mesh &&
          typeof o.userData.regionPalette === "string" &&
          o.material.map
        ) {
          const entries = Object.entries(JSON.parse(o.userData.regionPalette));
          if (
            entries.every(
              ([, v]) => typeof v === "string" && /^[0-9a-f]{6}$/i.test(v),
            )
          )
            a.regions = Object.fromEntries(
              entries.map(([k, v]) => [k, "#" + v]),
            );
        }
      });
      const r = new T.WebGLRenderer({ alpha: true, antialias: true });
      try {
        r.setSize(160, 120);
        const scene = new T.Scene();
        scene.add(root, new T.HemisphereLight(0xffffff, 0xc1c5b2, 2));
        const sun = new T.DirectionalLight(0xffffff, 2);
        sun.position.set(2, 3, 4);
        scene.add(sun);
        const box = new T.Box3().setFromObject(root);
        const sphere = box.getBoundingSphere(new T.Sphere());
        const c = new T.PerspectiveCamera(
          35,
          4 / 3,
          0.001,
          Math.max(100, sphere.radius * 20),
        );
        c.position
          .copy(sphere.center)
          .addScaledVector(
            new T.Vector3(0.45, 0.35, 1).normalize(),
            Math.max(0.1, sphere.radius * 3.6),
          );
        c.lookAt(sphere.center);
        r.render(scene, c);
        a.thumb = r.domElement.toDataURL();
      } finally {
        r.dispose();
        r.forceContextLoss();
      }
    } finally {
      release(root);
    }
  } else {
    const url = URL.createObjectURL(file);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 120;
      const k = Math.min(160 / im.width, 120 / im.height);
      c.getContext("2d")!.drawImage(
        im,
        (160 - im.width * k) / 2,
        (120 - im.height * k) / 2,
        im.width * k,
        im.height * k,
      );
      a.thumb = c.toDataURL();
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  await saveFile(a.id, file);
  return a;
}
