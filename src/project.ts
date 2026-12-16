import { defaultAudio, validAudio, type Mix } from "./audioConfig";
import { defaultUI, images, migrateUI, parts, type ElementConfig } from "./ui";
export type { ElementConfig } from "./ui";
export const roles = [
  "Primary",
  "Secondary",
  "Ground",
  "Reward",
  "Accent",
] as const;
export type Role = (typeof roles)[number];
export type Palette = Record<Role, string>;
export const defaults: Palette = {
  Primary: "#1DB6F2",
  Secondary: "#2A7327",
  Ground: "#8ABF3B",
  Reward: "#F2BE5C",
  Accent: "#D97014",
};
export const categories = [
  "Characters",
  "Environment",
  "Obstacles",
  "Rewards",
  "UI",
] as const;
export type Category = (typeof categories)[number];
export type Asset = {
  id: string;
  name: string;
  category: Category;
  kind: "model" | "image";
  thumb?: string;
  defaultScale?: number;
  orientation?: Vec;
  regions: Record<string, string>;
  mapping: Record<string, Role>;
};
export type Vec = [number, number, number];
export type Instance = {
  id: string;
  asset: string;
  name: string;
  position: Vec;
  rotation: Vec;
  scale: Vec;
  visible: boolean;
  overrides: Record<string, string>;
};
export const laneTypes = ["Start", "Grass", "Road", "River", "Finish"] as const;
export type Lane = (typeof laneTypes)[number];
export const levelWidths = [5, 7, 9, 11];
export const defaultWidth = 7;
export interface Project {
  audio: Mix;
  levelWidth: number;
  version: 1;
  bindings?: Bindings;
  name: string;
  assets: Asset[];
  objects: Instance[];
  theme: { name: string; palette: Palette };
  sun: { azimuth: number; elevation: number };
  lanes: LaneConfig[];
  ui: ElementConfig[];
  bonusReward: number;
  playUrl: string;
}
export const uid = () => crypto.randomUUID();
export function instance(a: Asset): Instance {
  return {
    id: uid(),
    asset: a.id,
    name: a.name,
    position: [0, 0, 0],
    rotation: [...(a.orientation ?? [0, 0, 0])] as Vec,
    scale: [1, 1, 1].map(() => a.defaultScale ?? 1) as Vec,
    visible: true,
    overrides: {},
  };
}
const chicken: Asset = {
  id: "studio.chicken",
  name: "Chicken",
  category: "Characters",
  kind: "model",
  mapping: { feet: "Accent" },
  regions: Object.fromEntries(
    Object.entries({
      body: "fff0e9",
      wings: "ffede5",
      comb: "ed2140",
      wattle: "e82c35",
      feet: "ffae31",
      beak: "ffb738",
      mouth: "681e14",
      tongue: "ed6260",
      brows: "592f27",
      eyeWhite: "fff8f4",
      iris: "72432e",
      pupil: "322324",
      eyeGlint: "ffffff",
    }).map(([k, v]) => [k, "#" + v]),
  ),
};
export function fresh(name = "Meadow crossing"): Project {
  return prepareProject({
    version: 1,
    name,
    assets: [structuredClone(chicken)],
    objects: [instance(chicken)],
    theme: { name: "Candy Pop", palette: { ...defaults } },
    sun: { azimuth: 35, elevation: 52 },
    levelWidth: defaultWidth,
    lanes: defaultLayout(),
    audio: defaultAudio(),
    ui: defaultUI(),
    bonusReward: 50,
    playUrl: "",
  });
}
export function regionColor(
  p: Project,
  o: Instance | undefined,
  a: Asset,
  k: string,
) {
  return o?.overrides[k] ?? p.theme.palette[a.mapping[k]] ?? a.regions[k];
}
export function valid(p: Project) {
  const hex = (s: unknown) => typeof s === "string" && /^#[\da-f]{6}$/i.test(s);
  const vec = (v: Vec) =>
    Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  try {
    return (
      p.version === 1 &&
      typeof p.name === "string" &&
      typeof p.theme.name === "string" &&
      roles.every((r) => hex(p.theme.palette[r])) &&
      [p.sun.azimuth, p.sun.elevation].every(Number.isFinite) &&
      Array.isArray(p.assets) &&
      new Set(p.assets.map((a) => a.id)).size === p.assets.length &&
      p.assets.every(
        (a) =>
          typeof a.id === "string" &&
          typeof a.name === "string" &&
          (a.defaultScale === undefined ||
            (Number.isFinite(a.defaultScale) && a.defaultScale > 0)) &&
          (a.orientation === undefined || vec(a.orientation)) &&
          categories.includes(a.category) &&
          ["model", "image"].includes(a.kind) &&
          Object.values(a.regions).every(hex) &&
          Object.values(a.mapping).every((v) => roles.includes(v)),
      ) &&
      new Set(p.objects.map((o) => o.id)).size === p.objects.length &&
      p.objects.every(
        (o) =>
          typeof o.name === "string" &&
          typeof o.visible === "boolean" &&
          p.assets.some((a) => a.id === o.asset && a.kind === "model") &&
          [o.position, o.rotation, o.scale].every(vec) &&
          Object.values(o.overrides).every(hex),
      ) &&
      (p.bindings === undefined ||
        (p.bindings !== null &&
          typeof p.bindings === "object" &&
          !Array.isArray(p.bindings) &&
          Object.entries(p.bindings).every(
            ([k, b]) =>
              gameRoles.includes(k as GameRole) &&
              p.assets.some((a) => a.id === b.asset && a.kind === "model") &&
              (!b.instance ||
                p.objects.some(
                  (o) => o.id === b.instance && o.asset === b.asset,
                )),
          ))) &&
      (p.levelWidth === undefined || levelWidths.includes(p.levelWidth)) &&
      (p.audio === undefined || validAudio(p.audio)) &&
      validLanes(p.lanes, p.assets) &&
      Array.isArray(p.ui) &&
      ((p.ui.length === 6 &&
        p.ui.every(
          (e) =>
            !("id" in e) && typeof (e as { name: string }).name === "string",
        )) ||
        (p.ui.length === parts.length &&
          parts.every((part) => p.ui.some((e) => e.id === part.defaults.id)) &&
          p.ui.every(
            (e) => Number.isFinite(e.fontSize) && e.fontSize > 0 && e.scale > 0,
          ))) &&
      (p.bonusReward === undefined ||
        (Number.isSafeInteger(p.bonusReward) && p.bonusReward >= 0)) &&
      (p.playUrl === undefined || typeof p.playUrl === "string") &&
      p.ui.every(
        (e) =>
          typeof e.image === "string" &&
          typeof e.text === "string" &&
          typeof e.visible === "boolean" &&
          [e.x, e.y, e.scale].every(Number.isFinite) &&
          hex(e.color) &&
          (!e.image ||
            images.includes(e.image) ||
            p.assets.some((a) => a.id === e.image && a.kind === "image")),
      )
    );
  } catch {
    return false;
  }
}
export const gameRoles = [
  "chicken",
  "tree",
  "bush",
  "rock",
  "truck",
  "log",
  "coin",
] as const;
export type GameRole = (typeof gameRoles)[number];
export type Binding = { asset: string; instance?: string };
export type Bindings = Partial<Record<GameRole, Binding>>;
const catalog = [
  ["tree", "Pine tree", "Environment"],
  ["bush", "Flowering bush", "Environment"],
  ["rock", "Rock", "Environment"],
  ["truck", "Delivery truck", "Obstacles"],
  ["log", "Floating log", "Obstacles"],
  ["coin", "Star coin", "Rewards"],
] as const;

export function prepareProject(p: Project): Project {
  const rows = p.lanes.map((lane, i) =>
    typeof lane === "string" ? makeLane(lane, i) : lane,
  );
  const start = rows.find((l) => l.type === "Start") ?? makeLane("Start");
  const finish = rows.find((l) => l.type === "Finish") ?? makeLane("Finish");
  const interior = rows
    .filter((l) => l !== start && l !== finish)
    .map((l) =>
      l.type === "Start" || l.type === "Finish"
        ? { ...l, type: "Grass" as const }
        : l,
    );
  p = {
    ...p,
    audio: p.audio ?? defaultAudio(),
    ui: migrateUI(p.ui),
    bonusReward: p.bonusReward ?? 50,
    playUrl: p.playUrl ?? "",
    levelWidth: p.levelWidth ?? defaultWidth,
    lanes: [start, ...interior, finish],
  };
  // Older drafts have a painted outline control. Keep all other palette
  // assignments, including the eyeWhite (sclera) and iris overrides.
  const bundled = p.assets.find((a) => a.id === chicken.id);
  if (bundled && "eyeOutline" in bundled.regions) {
    delete bundled.regions.eyeOutline;
    delete bundled.mapping.eyeOutline;
    for (const o of p.objects)
      if (o.asset === chicken.id) delete o.overrides.eyeOutline;
  }
  if (bundled && "spiral" in bundled.regions) {
    delete bundled.regions.spiral;
    delete bundled.mapping.spiral;
    for (const o of p.objects)
      if (o.asset === chicken.id) delete o.overrides.spiral;
    if (p.theme.name.endsWith(" Inspired") && p.theme.name.startsWith("Dice ")) p.theme.name = "Candy Pop";
  }
  const coin = p.assets.find((a) => a.id === "studio.coin");
  if (coin?.name === "Spiral coin") coin.name = "Star coin";
  if (p.bindings) return p;
  const assets = [...p.assets];
  const bindings: Bindings = {};
  for (const role of gameRoles) {
    const id = "studio." + role;
    const imported = assets.find(
      (a) =>
        a.kind === "model" &&
        !a.id.startsWith("studio.") &&
        new RegExp(role === "tree" ? "tree|evergreen|pine" : role, "i").test(
          a.name,
        ),
    );
    const asset =
      role === "chicken" && assets.some((a) => a.id === id)
        ? id
        : (imported?.id ?? id);
    if (!assets.some((a) => a.id === id) && role !== "chicken") {
      const [, name, category] = catalog.find((row) => row[0] === role)!;
      assets.push({
        id,
        name,
        category,
        kind: "model",
        regions: {},
        mapping: {},
      });
    }
    if (assets.some((a) => a.id === asset)) {
      const obj = p.objects.find((o) => o.asset === asset);
      bindings[role] = obj ? { asset, instance: obj.id } : { asset };
    }
  }
  return { ...p, assets, bindings };
}

export interface LaneConfig {
  id: string;
  type: Lane;
  /** null uses the lane type default role; empty string disables the obstacle. */
  obstacle: string | null;
  direction: "left" | "right";
  speed: number;
  spacing: number;
  collectible: "none" | "left" | "center" | "right";
  density: number;
}
export function makeLane(type: Lane, index = 0): LaneConfig {
  return {
    id: uid(),
    type,
    obstacle: null,
    direction: index % 2 ? "right" : "left",
    speed: type === "Road" ? 2 : type === "River" ? 1 : 0,
    spacing: type === "River" ? 4 : 5,
    collectible:
      type === "Finish" ? "center" : type === "Grass" ? "right" : "none",
    density: type === "Start" || type === "Grass" || type === "Finish" ? 2 : 0,
  };
}
export function defaultLayout() {
  // Each crossing is separated by a bank where the player can line up the next jump.
  const course: [Lane, LaneConfig["collectible"], number?, number?][] = [
    ["Start", "none"],
    ["Grass", "center"],
    ["Road", "none", 1.8, 5],
    ["Road", "left", 2.2, 5],
    ["Grass", "right"],
    ["River", "none", 0.95, 4],
    ["River", "center", 1.1, 4],
    ["Grass", "left"],
    ["Road", "none", 2, 5],
    ["Road", "center", 2.4, 4],
    ["Road", "none", 2.1, 5],
    ["Grass", "right"],
    ["River", "none", 1.15, 4],
    ["River", "left", 1, 4],
    ["Grass", "none"],
    ["Finish", "center"],
  ];
  const crossings = { Road: 0, River: 0 };
  return course.map(([type, collectible, speed, spacing], i) => {
    const lane = makeLane(type, i);
    if (type === "Road" || type === "River")
      lane.direction = crossings[type]++ % 2 ? "left" : "right";
    return {
      ...lane,
      collectible,
      speed: speed ?? lane.speed,
      spacing: spacing ?? lane.spacing,
    };
  });
}
function validLanes(lanes: LaneConfig[], assets: Asset[]) {
  if (!Array.isArray(lanes)) return false;
  const ids = new Set<string>();
  return lanes.every((l) => {
    if (typeof l === "string") return laneTypes.includes(l as Lane);
    if (!l || typeof l.id !== "string" || !l.id || ids.has(l.id)) return false;
    ids.add(l.id);
    return (
      laneTypes.includes(l.type) &&
      (l.obstacle === null ||
        l.obstacle === "" ||
        assets.some((a) => a.kind === "model" && a.id === l.obstacle)) &&
      ["left", "right"].includes(l.direction) &&
      Number.isFinite(l.speed) &&
      l.speed >= 0 &&
      Number.isInteger(l.spacing) &&
      l.spacing >= 1 &&
      ["none", "left", "center", "right"].includes(l.collectible) &&
      Number.isInteger(l.density) &&
      l.density >= 0 &&
      l.density <= 3
    );
  });
}
