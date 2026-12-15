import { cell, movingSlots, wrapped, trafficPattern, truckHalfWidth, placements, rowZ, sizes, startRow, type Slot } from "./layout";
import type { Project } from "./project";

export type Move = "forward" | "back" | "left" | "right";
const steps = {
  forward: [0, 1],
  back: [0, -1],
  left: [-1, 0],
  right: [1, 0],
} as const;
const jumpSeconds = 0.24;

export type Phase = "playing" | "hit" | "water" | "sweptAway" | "finished";

export class GameRun {
  readonly project: Project;
  row: number;
  col = 0;
  x = 0;
  z: number;
  yaw = Math.PI;
  height = 0;
  stretch = 1;
  time = 0;
  phase: Phase = "playing";
  jump: {
    x: number;
    z: number;
    row: number;
    col: number;
    elapsed: number;
    startHeight: number;
    targetHeight: number;
  } | null = null;
  private support: Slot | null = null;
  private riverSlots = new Map<number, Slot[]>();
  readonly platformBounds = new Map<
    number,
    { width: number; deck: number; heightAt?: (offset:number)=>number }
  >();
  private blockers = new Set<string>();
  readonly collected = new Set<string>();
  constructor(project: Project) {
    this.project = structuredClone(project);
    this.row = startRow(project.lanes);
    this.z = rowZ(this.row);
    project.lanes.forEach((lane, row) => {
      if (lane.type === "River")
        this.riverSlots.set(
          row,
          movingSlots(lane, row).filter((s) => this.asset(s)),
        );
    });
    for (const slot of placements(project.lanes, this.row, Infinity, project.levelWidth)) {
      if (["tree", "rock", "bush"].includes(slot.role) && this.asset(slot))
        this.blockers.add(slot.x + "," + slot.z);
    }
  }
  asset(slot: Slot) {
    return slot.asset ?? this.project.bindings?.[slot.role]?.asset;
  }
  private deck(row: number, x = this.x, support = this.support,time=this.time) {
    const logs = this.riverSlots.get(row);
    if (!logs?.length) return 0;
    const profile = this.platformBounds.get(row);
    if (!profile?.heightAt) return profile?.deck ?? 0.3;
    const log =
      support ??
      logs.reduce((a, b) =>
        Math.abs(x - this.laneObjectX(a,time)) <= Math.abs(x - this.laneObjectX(b,time))
          ? a
          : b,
      );
    return profile.heightAt(x-this.laneObjectX(log,time));
  }
  slots(center: number) {
    const lanes = this.project.lanes;
    const result = placements(lanes, center, 17, this.project.levelWidth);
    if (!result.some(s => s.role === "chicken"))
      result.push({ role: "chicken", x: 0, z: rowZ(startRow(lanes)), yaw: Math.PI });
    return result;
  }
  private queuedMove: Move | null = null;

  requestMove(direction: Move) {
    if (this.phase !== "playing") return;
    if (this.jump) this.queuedMove = direction;
    else this.move(direction);
  }

  move(direction: Move) {
    if (this.phase !== "playing" || this.jump) return false;
    const [dx, dr] = steps[direction],
      col = this.col + dx,
      row = this.row + dr;
    if (
      Math.abs(col) > Math.floor(this.project.levelWidth / 2) ||
      row < 0 ||
      row >= this.project.lanes.length ||
      this.blockers.has(col * cell + "," + rowZ(row))
    )
      return false;
    this.jump = {
      x: this.x,
      z: this.z,
      row,
      col,
      elapsed: 0,
      startHeight: this.height,
      targetHeight: this.deck(row,col*cell,null,this.time+jumpSeconds),
    };
    this.support = null;
    this.yaw = Math.atan2(dx, -dr);
    return true;
  }
  laneObjectX(slot: Slot,time=this.time) {
    const lane = this.project.lanes[Math.round(-slot.z / cell)];
    if (
      !(
        (slot.role === "truck" && lane?.type === "Road") ||
        (slot.role === "log" && lane?.type === "River")
      )
    )
      return slot.x;
    const speed = lane.speed * (lane.direction === "right" ? 1 : -1);
    return wrapped(
      slot.x + time * speed,
      trafficPattern(lane.spacing).period,
    );
  }
  tick(dt: number) {
    if (this.phase !== "playing") return;
    const oldX = this.x,
      oldZ = this.z,
      oldTime = this.time;
    if (this.jump && dt > jumpSeconds - this.jump.elapsed + 1e-9) {
      const remaining = jumpSeconds - this.jump.elapsed;
      this.tick(remaining);
      this.tick(dt - remaining);
      return;
    }
    this.time += dt;
    const j = this.jump;
    if (j) {
      j.elapsed += dt;
      const t = Math.min(1, j.elapsed / jumpSeconds),
        smooth = t * t * (3 - 2 * t);
      this.x = j.x + (j.col * cell - j.x) * smooth;
      this.z = j.z + (rowZ(j.row) - j.z) * smooth;
      this.height =
        j.startHeight * (1 - smooth) +
        j.targetHeight * smooth +
        0.41 * Math.sin(Math.PI * t);
      this.stretch =
        1 +
        0.16 * Math.sin(Math.PI * t) -
        0.13 * Math.sin(2 * Math.PI * t) ** 2;
      if (t === 1) {
        this.col = j.col;
        this.row = j.row;
        this.jump = null;
        this.height = j.targetHeight;
        this.stretch = 1;
      }
    }
    // Sweep relative positions against repeating vehicle boxes to catch fast traffic.
    for (
      let row = Math.max(0, Math.floor(-Math.max(oldZ, this.z)));
      row <=
      Math.min(
        this.project.lanes.length - 1,
        Math.ceil(-Math.min(oldZ, this.z)),
      );
      row++
    ) {
      const lane = this.project.lanes[row],
        id = lane.obstacle ?? this.project.bindings?.truck?.asset;
      if (lane.type !== "Road" || !id) continue;
      const dz = this.z - oldZ,
        center = rowZ(row),
        halfDepth = 0.44;
      let enter = 0,
        exit = 1;
      if (Math.abs(dz) < 1e-9) {
        if (Math.abs(oldZ - center) > halfDepth) continue;
      } else {
        const a = (center - halfDepth - oldZ) / dz,
          b = (center + halfDepth - oldZ) / dz;
        enter = Math.max(0, Math.min(a, b));
        exit = Math.min(1, Math.max(a, b));
        if (enter > exit) continue;
      }
      const speed = lane.speed * (lane.direction === "right" ? 1 : -1),
        offset = (row % 3) - 1;
      const relative = (t: number) =>
        oldX + (this.x - oldX) * t - offset - speed * (oldTime + dt * t);
      const a = relative(enter),
        b = relative(exit);
      const scale =
        this.project.assets.find((a) => a.id === id)?.defaultScale ?? 1;
      const halfWidth = truckHalfWidth(scale);
      if (
        Math.ceil((Math.min(a, b) - halfWidth) / lane.spacing) <=
        Math.floor((Math.max(a, b) + halfWidth) / lane.spacing)
      ) {
        this.phase = "hit";
        return;
      }
    }
    if (!this.jump) {
      const lane = this.project.lanes[this.row],
        col = { none: null, left: -2, center: 0, right: 2 }[lane.collectible];
      if (lane.type === "River") {
        if (this.support) {
          this.x += lane.speed * (lane.direction === "right" ? 1 : -1) * dt;
          this.col = Math.round(this.x / cell);
          if (Math.abs(this.x) > Math.floor(this.project.levelWidth / 2) * cell) {
            this.phase = "sweptAway";
            return;
          }
        } else {
          this.support =
            this.riverSlots.get(this.row)?.find((slot) => {
              const scale =
                this.project.assets.find((a) => a.id === this.asset(slot))
                  ?.defaultScale ?? 1;
              const width =
                this.platformBounds.get(this.row)?.width ?? sizes.log * scale;
              return Math.abs(this.x - this.laneObjectX(slot)) <= width * 0.46;
            }) ?? null;
          if (!this.support) {
            this.phase = "water";
            this.height = 0;
            return;
          }
          this.height = this.deck(this.row);
        }
      }
      if (this.project.bindings?.coin && this.col === col)
        this.collected.add(lane.id);
      if (lane.type === "Finish") this.phase = "finished";
      if (this.queuedMove !== null) {
        const next = this.queuedMove;
        this.queuedMove = null;
        this.move(next);
      }
    }
  }
}

