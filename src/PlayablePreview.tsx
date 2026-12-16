import { StudioAudio } from "./audio";
import { GameUI, initialFeedback } from "./GameUI";
import { feedbackItems, type Screen } from "./ui";
import { logFooting } from "./logFooting";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { createChickenColors } from "../chicken-colors.js";
import { loadModel, release } from "./assets";
import { regionColor, type Project, type GameRole, type Vec } from "./project";

import {
  cameraDirection,
  courseFrame,
  levelIssue,
  placements,
  cell,
  rowZ,
  startRow,
  sizes,
} from "./layout";
import { GameRun, type Move } from "./runtime";
import type { Slot } from "./layout";

type PreviewProps = {
  onPlaying?: (playing: boolean) => void;
  preview?: Screen;
  selected?: string;
  project: Project;
  error: (message: string) => void;
};
export function PlayablePreview({
  project,
  error,
  preview,
  selected,
  onPlaying,
}: PreviewProps) {
  const [round, nextRound] = useState(0),
    [run, setRun] = useState<GameRun | null>(null),
    [status, setStatus] = useState("");
  const audio = useRef<StudioAudio | null>(null);
  useEffect(
    () => () => {
      audio.current?.close();
      onPlaying?.(false);
    },
    [onPlaying],
  );
  useEffect(() => audio.current?.update(project.audio), [project.audio]);
  function stop() {
    audio.current?.close();
    audio.current = null;
    onPlaying?.(false);
    setRun(null);
  }
  const issue = levelIssue(project);
  function start(source: Project) {
    setStatus("Loading models…");
    audio.current?.close();
    audio.current = null;
    try {
      audio.current = new StudioAudio(project.audio, error);
      audio.current.start();
    } catch {
      error("Audio unavailable in this browser.");
    }
    onPlaying?.(true);
    nextRound((r) => r + 1);
    setRun(new GameRun(source));
  }
  return (
    <div className={"gamePreview" + (run ? " inRun" : "")}>
      <PreviewScene
        key={run ? round : 0}
        preview={preview}
        selected={selected}
        restart={run ? () => start(run.project) : undefined}
        project={run?.project ?? project}
        error={error}
        run={run}
        audio={audio.current}
        report={setStatus}
      />
      {!preview && (
        <div className="runToolbar">
          <span>{run ? "Play Mode" : "Edit Mode"}</span>
          {run ? (
            <>
              <button onClick={() => start(run.project)}>Restart</button>
              <button onClick={stop}>Stop</button>
            </>
          ) : (
            <button
              className="primary"
              disabled={!!issue}
              title={issue}
              onClick={() => start(project)}
            >
              Play
            </button>
          )}
        </div>
      )}
      {run && status && (
        <aside className="runHint" role="status">
          {status}
        </aside>
      )}
    </div>
  );
}
function PreviewScene({
  preview,
  selected,
  restart,
  project,
  error,
  run,
  audio,
  report,
}: PreviewProps & {
  audio: StudioAudio | null;
  restart?: () => void;
  run: GameRun | null;
  report: (s: string) => void;
}) {
  const [feedback, setFeedback] = useState(initialFeedback);
  const pause = useRef(false);
  const [paused, setPaused] = useState(false);
  const canvasHost = useRef<HTMLDivElement>(null);
  function toggle() {
    pause.current = !pause.current;
    audio?.pause(pause.current);
    setPaused(pause.current);
    host.current?.focus({ preventScroll: true });
  }
  const host = useRef<HTMLDivElement>(null),
    latest = useRef(project);
  latest.current = project;
  const refresh = useRef<() => void>(() => {});
  useEffect(() => {
    const el = host.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch {
      error("WebGL is unavailable for Playable Preview.");
      if (run) report("WebGL unavailable · Stop to return to editing");
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    canvasHost.current!.appendChild(renderer.domElement);
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-3, 3, 5, -5, 0.1, 1000);
    scene.add(new T.HemisphereLight(0xfffaee, 0xafbda9, 2));
    const sun = new T.DirectionalLight(0xfff1d6, 2.3);
    scene.add(sun);
    const terrain = new T.Group(),
      props = new T.Group();
    scene.add(terrain, props);
    const cube = new T.BoxGeometry(1, 1, 1);
    const surfaceMat = new T.MeshStandardMaterial({ roughness: 0.94 });
    const stamp = document.createElement("canvas");
    stamp.width = stamp.height = 48;
    const ctx = stamp.getContext("2d")!,
      gradient = ctx.createRadialGradient(24, 24, 2, 24, 24, 24);
    gradient.addColorStop(0, "rgba(18,31,30,.39)");
    gradient.addColorStop(0.6, "rgba(18,31,30,.22)");
    gradient.addColorStop(1, "rgba(18,31,30,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 48, 48);
    const shadowMap = new T.CanvasTexture(stamp),
      shadowGeo = new T.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    });
    let surfaces: T.InstancedMesh | undefined,
      shadows: T.InstancedMesh | undefined;
    const tiles: {
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      d: number;
      color: T.ColorRepresentation;
    }[] = [];
    const blobs: { x: number; z: number; w: number; d: number }[] = [];
    const transform = new T.Object3D();
    type Model = {
      id: string;
      source?: T.Object3D;
      size?: number;
      set?: (k: string, v: string) => void;
      colors: Record<string, string>;
    };
    const models = new Map<string, Model>();
    let disposed = false,
      frame = 0;
    const actors: {
      slot: Slot;
      node: T.Group;
      shadow: number;
      wheels: T.Object3D[];
      radius: number;
    }[] = [];
    let cameraX = 0,
      cameraZ = run?.z ?? 0,
      region = run?.row ?? 0,
      ready = false,
      loadFailed = false,
      animation = 0,
      lastTime = 0;
    const direction = new T.Vector3(
      cameraDirection.x,
      cameraDirection.y,
      cameraDirection.z,
    ).normalize();
    const target = new T.Vector3();
    function positionCamera(x: number, z: number) {
      const frame = courseFrame(latest.current.lanes.length, x, z);
      if (camera.right !== frame.width / 2) {
        camera.left = -frame.width / 2;
        camera.right = frame.width / 2;
        camera.top = frame.height / 2;
        camera.bottom = -frame.height / 2;
        camera.updateProjectionMatrix();
      }
      target.set(frame.x, 0, frame.z);
      camera.position.copy(target).addScaledVector(direction, 26);
      camera.lookAt(target);
    }
    function draw() {
      renderer.render(scene, camera);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    }
    function box(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: T.ColorRepresentation,
    ) {
      tiles.push({ x, y, z, w, h, d, color });
    }
    function sync() {
      const p = latest.current,
        palette = p.theme.palette;
      actors.length = 0;
      props.clear();
      terrain.clear();
      surfaces?.dispose();
      shadows?.dispose();
      tiles.length = 0;
      blobs.length = 0;
      const profiles = new Map<string, ReturnType<typeof logFooting>>();
      const slots = run
        ? run.slots(region)
        : placements(p.lanes, undefined, undefined, p.levelWidth);
      const keyFor = (role: GameRole, asset?: string) =>
        asset ? "asset:" + asset : "role:" + role;
      for (const [key, model] of models) {
        if (
          !slots.some(
            (s) =>
              keyFor(s.role, s.asset) === key &&
              (s.asset ?? p.bindings?.[s.role]?.asset) === model.id,
          )
        ) {
          if (model.source) release(model.source);
          models.delete(key);
        }
      }
      const tint = (hex: string, amount: number) =>
        new T.Color(hex).multiplyScalar(amount);
      scene.background = new T.Color(palette.Primary).lerp(
        new T.Color("#d6e8df"),
        0.83,
      );
      const az = T.MathUtils.degToRad(p.sun.azimuth),
        elev = T.MathUtils.degToRad(p.sun.elevation);
      sun.position.set(
        Math.cos(elev) * Math.sin(az),
        Math.sin(elev),
        Math.cos(elev) * Math.cos(az),
      );
      const start = run ? region : startRow(p.lanes),
        playerZ = rowZ(start);
      // Two view-heights of overdraw keep even a one-row level edge-to-edge.
      box(0, -0.13, playerZ, 40, 0.2, 42, palette.Ground);
      for (let i = start - 13; i <= start + 16; i++) {
        const lane = p.lanes[i],
          z = rowZ(i),
          water = lane?.type === "River",
          road = lane?.type === "Road";
        box(
          0,
          -0.055,
          z,
          30,
          0.11,
          cell + 0.002,
          water
            ? tint(palette.Primary, i % 2 ? 0.91 : 1)
            : road
              ? "#49515a"
              : tint(palette.Ground, i % 2 ? 1 : 0.95),
        );
        if (road && p.lanes[i + 1]?.type === "Road") {
          for (let x = -9; x <= 9; x += 1.5)
            box(x, 0.004, z - 0.49, 0.72, 0.008, 0.045, "#e6dec0");
        }
        if (water) {
          for (let j = -7; j <= 7; j += 2)
            box(
              j + (i % 2),
              0.004,
              z + (j % 3) * 0.12,
              0.29,
              0.008,
              0.032,
              tint(palette.Primary, 1.4),
            );
        } else if (!road) {
          for (let x = -8; x <= 8; x += 2)
            box(
              x + (i % 2) * 0.5,
              0.003,
              z + 0.24,
              0.13,
              0.006,
              0.048,
              tint(palette.Ground, 0.86),
            );
        }
        if (lane?.type === "Finish") {
          for (let tile = 0; tile < 2 * p.levelWidth; tile++) {
            const x = -p.levelWidth / 2 + tile / 2 + 0.25;
            for (let band = 0; band < 2; band++)
              box(
                x,
                0.006,
                z + 0.4 - band * 0.17,
                0.5,
                0.012,
                0.17,
                (tile + band) % 2 ? palette.Secondary : "#fff5d5",
              );
          }
        }
      }
      surfaces = new T.InstancedMesh(cube, surfaceMat, tiles.length);
      tiles.forEach((t, i) => {
        transform.position.set(t.x, t.y, t.z);
        transform.scale.set(t.w, t.h, t.d);
        transform.updateMatrix();
        surfaces!.setMatrixAt(i, transform.matrix);
        surfaces!.setColorAt(i, new T.Color(t.color));
      });
      terrain.add(surfaces);
      for (const slot of slots) {
        const { role, asset, x, z, yaw } = slot;
        const key = keyFor(role, asset);
        const binding =
            !asset || p.bindings?.[role]?.asset === asset
              ? p.bindings?.[role]
              : undefined,
          a = p.assets.find((a) => a.id === (asset ?? binding?.asset));
        if (!a) continue;
        let entry = models.get(key);
        if (!entry) {
          const pending: Model = { id: a.id, colors: {} };
          models.set(key, pending);
          loadModel(a.id)
            .then((source) => {
              if (disposed || models.get(key) !== pending) {
                release(source);
                return;
              }
              pending.source = source;
              const dim = new T.Box3()
                .setFromObject(source)
                .getSize(new T.Vector3());
              pending.size = Math.max(dim.x, dim.y, dim.z, 0.001);
              if (Object.keys(a.regions).length)
                pending.set = createChickenColors(source);
              schedule();
            })
            .catch((e) => {
              if (disposed || models.get(key) !== pending) return;
              const message = `Could not load ${a.name}`;
              if (run) {
                ready = false;
                loadFailed = true;
                report(`${message} · Restart to retry`);
              }
              error(
                `${message}. ${e instanceof Error ? e.message : String(e)}`,
              );
            });
          continue;
        }
        if (!entry.source) continue;
        const style = p.objects.find((o) => o.id === binding?.instance);
        for (const [k, original] of Object.entries(a.regions)) {
          const color = regionColor(p, style, a, k);
          if (color !== (entry.colors[k] ?? original)) entry.set?.(k, color);
          entry.colors[k] = color;
        }
        const holder = new T.Group(),
          orient = new T.Group();
        orient.add(entry.source.clone(true));
        holder.add(orient);
        orient.rotation.set(
          ...((a.orientation ?? [0, 0, 0]).map(T.MathUtils.degToRad) as Vec),
        );
        holder.rotation.y = yaw;
        holder.scale.setScalar(
          (sizes[role] * (a.defaultScale ?? 1)) / entry.size!,
        );
        const bounds = new T.Box3().setFromObject(holder),
          center = bounds.getCenter(new T.Vector3());
        holder.position.set(x - center.x, -bounds.min.y + 0.012, z - center.z);
        if (role === "coin") holder.position.y += 0.12;
        const pivot = new T.Group();
        pivot.position.set(x, 0, z);
        holder.position.x -= x;
        holder.position.z -= z;
        pivot.add(holder);
        props.add(pivot);
        if (run) {
          const wheels: T.Object3D[] = [];
          if (role === "truck")
            holder.traverse((o) => {
              if (/^Wheel(Front|Rear)/.test(o.name)) wheels.push(o);
            });
          actors.push({
            slot,
            node: pivot,
            shadow: blobs.length,
            wheels,
            radius: Math.max(0.05, 0.36 * holder.scale.x),
          });
        }
        const size = bounds.getSize(new T.Vector3());
        if (run && role === "log") {
          const profileKey = key + ":" + yaw;
          let profile = profiles.get(profileKey);
          if (!profile) {
            profile = logFooting(pivot, x, z, size.x, size.y, 0.012);
            profiles.set(profileKey, profile);
          }
          run.platformBounds.set(Math.round(-z / cell), profile);
        }
        blobs.push({
          x: x + 0.055,
          z: z + 0.05,
          w: size.x * 1.08,
          d: Math.max(0.22, size.z) * 1.12,
        });
      }
      if (blobs.length) {
        shadows = new T.InstancedMesh(shadowGeo, shadowMat, blobs.length);
        blobs.forEach((b, i) => {
          transform.position.set(b.x, 0.011, b.z);
          transform.scale.set(b.w, 1, b.d);
          transform.updateMatrix();
          shadows!.setMatrixAt(i, transform.matrix);
        });
        terrain.add(shadows);
      }
      positionCamera(run ? cameraX : 0, run ? cameraZ : playerZ);
      el.dataset.models = String(props.children.length);
      el.dataset.lanes = String(p.lanes.length);
      draw();
    }
    let burstID = 0,
      moved = false;
    function animate(now: number) {
      if (!run || disposed || loadFailed) return;
      const dt = document.hidden
        ? 0
        : Math.min(0.06, Math.max(0, (now - (lastTime || now)) / 1000));
      lastTime = now;
      if (pause.current) {
        animation = requestAnimationFrame(animate);
        return;
      }
      const loaded =
        actors.some((a) => a.slot.role === "chicken") &&
        [...models.values()].every((m) => m.source);
      if (loaded && !ready) {
        ready = true;
        report("");
      }
      if (ready && loaded) {
        const previous = run.phase,
          jump = run.jump,
          count = run.collected.size;
        run.tick(dt);
        for (const { slot, node, shadow, wheels, radius } of actors) {
          if (slot.role === "chicken") {
            node.position.set(run.x, run.height, run.z);
            node.rotation.y = run.yaw - slot.yaw;
            node.scale.set(
              1 / Math.sqrt(run.stretch),
              run.stretch,
              1 / Math.sqrt(run.stretch),
            );
          } else if (slot.role === "truck" || slot.role === "log") {
            node.position.x = run.laneObjectX(slot);
            const lane = run.project.lanes[Math.round(-slot.z / cell)];
            if (lane.type === "Road")
              for (const wheel of wheels)
                wheel.rotation.x = (run.time * lane.speed) / radius;
          } else if (slot.role === "coin") {
            node.visible = !run.collected.has(
              run.project.lanes[Math.round(-slot.z / cell)].id,
            );
          }
          const b = blobs[shadow];
          transform.position.set(
            node.position.x + 0.055,
            0.011,
            node.position.z + 0.05,
          );
          transform.scale.set(node.visible ? b.w : 0, 1, b.d);
          transform.updateMatrix();
          shadows?.setMatrixAt(shadow, transform.matrix);
        }
        if (shadows) {
          shadows.instanceMatrix.needsUpdate = true;
          shadows.frustumCulled = false;
        }
        const ease = 1 - Math.exp(-8 * dt);
        cameraZ += (run.z - cameraZ) * ease;
        cameraX += (run.x - cameraX) * ease;
        positionCamera(cameraX, cameraZ);
        if (Math.abs(run.row - region) >= 5) {
          region = run.row;
          schedule();
        }
        draw();
        const delta = run.collected.size - count;
        // A queued move can start a new jump during the same tick as landing.
        const landed = !!jump && jump !== run.jump;
        audio?.frame(run, landed, delta);
        if (landed || delta || previous !== run.phase || (!moved && jump)) {
          moved = moved || !!jump;
          const items = feedbackItems(run, landed, delta);
          const point = new T.Vector3(run.x, run.height, run.z).project(camera);
          const burst = {
            id: ++burstID,
            x: 50 * (1 + point.x),
            y: 50 * (1 - point.y),
            items,
            delta,
          };
          const state = {
            row: run.row,
            coins: run.collected.size,
            phase: run.phase,
            moved,
          };
          setFeedback((old) => ({
            ...state,
            bursts: items.length ? [...old.bursts, burst] : old.bursts,
          }));
        }
      }
      if (run.phase === "playing") animation = requestAnimationFrame(animate);
    }
    const keys: Record<string, Move> = {
      ArrowUp: "forward",
      w: "forward",
      ArrowDown: "back",
      s: "back",
      ArrowLeft: "left",
      a: "left",
      ArrowRight: "right",
      d: "right",
    };
    function keydown(e: KeyboardEvent) {
      if (!run || pause.current || !ready || e.ctrlKey || e.metaKey || e.altKey)
        return;
      const direction = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (direction) {
        e.preventDefault();
        if (!e.repeat) run.requestMove(direction);
      }
    }
    let touch: { id: number; x: number; y: number } | null = null;
    function down(e: PointerEvent) {
      if (
        !run ||
        pause.current ||
        !(e.target instanceof HTMLCanvasElement) ||
        !e.isPrimary ||
        e.button !== 0
      )
        return;
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      touch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    function up(e: PointerEvent) {
      if (!run || pause.current || !ready || touch?.id !== e.pointerId) return;
      const dx = e.clientX - touch.x,
        dy = e.clientY - touch.y;
      touch = null;
      run.requestMove(
        Math.max(Math.abs(dx), Math.abs(dy)) < 18
          ? "forward"
          : Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? "right"
              : "left"
            : dy > 0
              ? "back"
              : "forward",
      );
    }
    function cancel() {
      touch = null;
    }
    if (run) {
      el.focus({ preventScroll: true });
      el.addEventListener("keydown", keydown);
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", cancel);
      animation = requestAnimationFrame(animate);
    }
    refresh.current = schedule;
    const resize = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth || 1, el.clientHeight || 1, false);
      draw();
    });
    resize.observe(el);
    sync();
    return () => {
      disposed = true;
      cancelAnimationFrame(animation);
      el.removeEventListener("keydown", keydown);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      cancelAnimationFrame(frame);
      resize.disconnect();
      for (const m of models.values()) if (m.source) release(m.source);
      cube.dispose();
      surfaces?.dispose();
      shadows?.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowMap.dispose();
      surfaceMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      refresh.current = () => {};
    };
  }, [error, run, report]);
  // Typing UI labels should not rebuild the 3D level.
  useEffect(
    () => refresh.current(),
    [
      project.lanes,
      project.levelWidth,
      project.theme,
      project.objects,
      project.sun,
      project.assets,
      project.bindings,
    ],
  );
  return (
    <div className="playableArea">
      <div
        className={"portraitScene" + (run ? " runningScene" : "")}
        tabIndex={run ? 0 : -1}
        ref={host}
        aria-label={
          run ? "Interactive game" : "Static portrait playable preview"
        }
      >
        <div className="canvasHost" ref={canvasHost} />
        {(preview || run) && (
          <GameUI
            p={project}
            preview={preview}
            selected={selected}
            feedback={feedback}
            paused={paused}
            toggle={run ? toggle : undefined}
            restart={restart}
            remove={(id) =>
              setFeedback((f) => ({
                ...f,
                bursts: f.bursts.filter((b) => b.id !== id),
              }))
            }
          />
        )}
      </div>
      {!project.lanes.length && (
        <span className="noLanes">
          Add a lane in Level to populate the preview.
        </span>
      )}
    </div>
  );
}
