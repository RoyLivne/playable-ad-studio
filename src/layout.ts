import {
  defaultWidth,
  type Project,
  type GameRole,
  type LaneConfig,
} from "./project";

// X counts columns; row zero is at Z=0 and later rows advance along -Z.
export const cell = 1;
export const sizes: Record<GameRole, number> = {
  chicken: 0.95,
  tree: 1.58,
  bush: 0.73,
  rock: 0.58,
  truck: 1.48,
  log: 2.05,
  coin: 0.44,
};
export const rowZ = (row: number) => -row * cell;
export const startRow = (lanes: LaneConfig[]) =>
  Math.max(
    0,
    lanes.findIndex((l) => l.type === "Start"),
  );
export type Slot = {
  role: GameRole;
  asset?: string;
  x: number;
  z: number;
  yaw: number;
};
// One full period is an integer number of vehicle spacings. The seam stays off-screen.
export function trafficPattern(spacing: number) {
  const count = Math.ceil(16 / spacing);
  return { count, period: count * spacing };
}
export function wrapped(x: number, period: number) {
  return ((((x + period / 2) % period) + period) % period) - period / 2;
}
export function movingSlots(lane: LaneConfig, row: number): Slot[] {
  const role = lane.type === "River" ? "log" : "truck";
  if (lane.obstacle === "") return [];
  const { count, period } = trafficPattern(lane.spacing);
  return Array.from({ length: count }, (_, k) => ({
    role,
    asset: lane.obstacle || undefined,
    x: wrapped(k * lane.spacing + (row % 3) - 1, period),
    z: rowZ(row),
    yaw: ((lane.direction === "right" ? 1 : -1) * Math.PI) / 2,
  }));
}

export function placements(
  lanes: LaneConfig[],
  center = startRow(lanes),
  radius = 17,
  width = defaultWidth,
): Slot[] {
  const slots: Slot[] = [];
  const start = startRow(lanes);
  lanes.forEach((lane, i) => {
    if (Math.abs(i - center) > radius) return;
    const z = rowZ(i);
    function place(role: GameRole, column: number, yaw = 0, asset?: string) {
      slots.push({ role, x: column * cell, z, yaw, asset });
    }
    if (i === start) place("chicken", 0, Math.PI * 0.9);
    const occupied = new Set<number>();
    if (i === start) occupied.add(0);
    const collectible = { none: null, left: -2, center: 0, right: 2 }[
      lane.collectible
    ];
    if (collectible !== null) {
      place("coin", collectible);
      if (i === start && collectible === 0)
        slots[slots.length - 1].z -= cell * 0.42;
      occupied.add(collectible);
    }
    if (lane.type === "Road" || lane.type === "River") {
      slots.push(...movingSlots(lane, i));
      return;
    }
    const edge = Math.floor(width / 2);
    const columns = [3, 5, 2, 4, 1]
      .filter((col) => col <= edge)
      .flatMap((col) => (i % 2 ? [-col, col] : [col, -col]));
    let placed = 0;
    for (const col of columns) {
      if (placed >= lane.density) break;
      if (occupied.has(col)) continue;
      place(
        (["tree", "bush", "rock"] as const)[(i + placed) % 3],
        col,
        placed * 0.6,
      );
      occupied.add(col);
      placed++;
    }
  });
  return slots;
}

export const truckHalfWidth = (scale: number) =>
  0.16 + sizes.truck * 0.41 * scale;
export function levelIssue(p: Project): string | undefined {
  if (!p.bindings?.chicken) return "Assign a Player asset to play.";
  for (const [i, lane] of p.lanes.entries()) {
    if (lane.type === "River" && !(lane.obstacle ?? p.bindings?.log?.asset))
      return `Lane ${i + 1} needs a floating platform.`;
    const truck = lane.obstacle ?? p.bindings?.truck?.asset;
    if (lane.type === "Road" && truck) {
      const scale = p.assets.find((a) => a.id === truck)?.defaultScale ?? 1;
      if (lane.spacing <= 2 * truckHalfWidth(scale))
        return `Increase vehicle spacing in lane ${i + 1} to leave a crossing gap.`;
    }
  }
}

// Orthographic ground-plane framing. Move the target along the camera heading
// so the player's horizontal screen position stays centered at either boundary.
export const cameraDirection = { x: 0.18, y: 1.05, z: 0.79 };
export function courseFrame(rows: number, x: number, z: number) {
  const { x: dx, y: dy, z: dz } = cameraDirection;
  const ground = Math.hypot(dx, dz);
  const vertical = dy / Math.hypot(ground, dy);
  const width = Math.min(5.8, Math.max(3.9, (rows + 2) * 0.52));
  const height = width * 16 / 9;
  const depth = height * dz / (ground * vertical);
  const finishZ = rowZ(rows - 1);
  // At the finish keep the reward in the upper sixth, leaving room above the model.
  const nearFinish = finishZ + depth * 0.32;
  const atStart = -depth * 0.20;
  const targetZ = nearFinish > atStart ? finishZ / 2 :
    Math.max(nearFinish, Math.min(atStart, z + atStart));
  return { width, height, x: x + (targetZ - z) * dx / dz, z: targetZ };
}
