import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { createChickenColors } from "../chicken-colors.js";
import { loadModel, release } from "./assets";
import { regionColor, type Project, type Instance, type Vec } from "./project";
export type Mode = "select" | "translate" | "rotate" | "scale";
type Props = {
  project: Project;
  selected: string;
  mode: Mode;
  iso: boolean;
  focus: number;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<Instance>) => void;
  error: (message: string) => void;
};
export function Viewport(props: Props) {
  const host = useRef<HTMLDivElement>(null),
    latest = useRef(props);
  latest.current = props;
  const update = useRef<() => void>(() => {});
  useEffect(() => {
    const el = host.current!;
    let r: T.WebGLRenderer;
    try {
      r = new T.WebGLRenderer({ antialias: true });
    } catch {
      latest.current.error(
        "WebGL is unavailable. Enable hardware acceleration to use the viewport.",
      );
      return;
    }
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    el.appendChild(r.domElement);
    const scene = new T.Scene();
    scene.background = new T.Color("#22292b");
    scene.fog = new T.FogExp2("#22292b", 0.052);
    const pers = new T.PerspectiveCamera(34, 1, 0.02, 1000),
      ortho = new T.OrthographicCamera(-3, 3, 3, -3, 0.02, 1000);
    let camera: T.PerspectiveCamera | T.OrthographicCamera = pers;
    pers.position.set(1.6, 1.95, 4.75);
    const orbit = new OrbitControls(camera, r.domElement);
    orbit.target.set(0, 0.85, 0);
    orbit.maxPolarAngle = Math.PI * 0.49;
    orbit.enableDamping = true;
    const tr = new TransformControls(camera, r.domElement);
    tr.setSize(0.76);
    scene.add(tr.getHelper());
    let dragging = false;
    tr.addEventListener("dragging-changed", (e) => {
      dragging = !!e.value;
      orbit.enabled = !dragging;
      if (!dragging && tr.object) {
        const g = tr.object;
        latest.current.onChange(g.userData.instance, {
          position: g.position.toArray() as Vec,
          scale: g.scale.toArray() as Vec,
          rotation: [g.rotation.x, g.rotation.y, g.rotation.z].map(
            T.MathUtils.radToDeg,
          ) as Vec,
        });
      }
    });
    const hemi = new T.HemisphereLight(0xfff8ed, 0xbcbdab, 2.0),
      sun = new T.DirectionalLight(0xfff2df, 2.2);
    scene.add(hemi, sun);
    const ground = new T.Mesh(
      new T.PlaneGeometry(200, 200),
      new T.MeshStandardMaterial({ color: "#262d30", roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.14;
    scene.add(ground);
    const grid = new T.GridHelper(120, 160, "#65716b", "#505958");
    grid.position.y = -0.13;
    scene.add(grid);
    const stage = new T.Mesh(
      new T.CylinderGeometry(1.48, 1.52, 0.12, 80),
      new T.MeshStandardMaterial({ roughness: 0.95 }),
    );
    stage.position.y = -0.075;
    scene.add(stage);
    const line = new T.Box3Helper(new T.Box3(), new T.Color("#b5f37a"));
    line.visible = false;
    scene.add(line);
    (line.material as T.LineBasicMaterial).transparent = true;
    (line.material as T.LineBasicMaterial).opacity = 0.48;
    type Entry = {
      asset: string;
      g: T.Group;
      set?: (k: string, c: string) => void;
      colors: Record<string, string>;
      ready: boolean;
    };
    const entries = new Map<string, Entry>();
    let dead = false,
      lastFocus = 0,
      frame = 0;
    function focus(g: T.Group) {
      const b = new T.Box3().setFromObject(g);
      if (b.isEmpty()) return;
      const s = b.getBoundingSphere(new T.Sphere());
      const dir = camera.position.clone().sub(orbit.target).normalize();
      orbit.target.copy(s.center);
      camera.position
        .copy(s.center)
        .addScaledVector(dir, Math.max(0.2, s.radius) * 3.6);
      ortho.zoom = 2.2 / Math.max(0.2, s.radius * 1.35);
      ortho.updateProjectionMatrix();
      orbit.update();
    }
    function sync() {
      const p = latest.current;
      for (const [id, e] of entries) {
        if (
          !p.project.objects.some((o) => o.id === id && o.asset === e.asset)
        ) {
          if (tr.object === e.g) tr.detach();
          scene.remove(e.g);
          release(e.g);
          entries.delete(id);
        }
      }
      for (const o of p.project.objects) {
        const a = p.project.assets.find((a) => a.id === o.asset)!;
        let e = entries.get(o.id);
        if (!e) {
          const g = new T.Group();
          g.userData.instance = o.id;
          scene.add(g);
          e = { asset: a.id, g, colors: {}, ready: false };
          entries.set(o.id, e);
          const entry = e;
          loadModel(a.id)
            .then((model) => {
              if (dead || entries.get(o.id) !== entry) {
                release(model);
                return;
              }
              g.add(model);
              if (Object.keys(a.regions).length)
                entry.set = createChickenColors(model);
              entry.ready = true;
              sync();
            })
            .catch((err) => {
              if (!dead) latest.current.error(String(err));
            });
        }
        e.g.visible = o.visible;
        if (!dragging) {
          e.g.position.fromArray(o.position);
          e.g.rotation.set(...(o.rotation.map(T.MathUtils.degToRad) as Vec));
          e.g.scale.fromArray(o.scale);
        }
        if (e.set)
          for (const k of Object.keys(a.regions)) {
            const c = regionColor(p.project, o, a, k);
            if (e.colors[k] !== c) {
              if (e.colors[k] || c !== a.regions[k]) e.set(k, c);
              e.colors[k] = c;
            }
          }
      }
      const next = p.iso ? ortho : pers;
      if (camera !== next) {
        next.position.copy(camera.position);
        if (p.iso) {
          const distance = camera.position.distanceTo(orbit.target);
          next.position
            .copy(orbit.target)
            .addScaledVector(new T.Vector3(1, 1, 1).normalize(), distance);
          ortho.zoom =
            4.4 / (2 * distance * Math.tan(T.MathUtils.degToRad(17)));
          ortho.updateProjectionMatrix();
        }
        camera = next;
        orbit.object = next;
        tr.camera = next;
        orbit.update();
      }
      const selected = entries.get(p.selected);
      if (selected?.g.visible && p.mode !== "select") {
        tr.setMode(p.mode);
        tr.attach(selected.g);
      } else tr.detach();
      if (lastFocus !== p.focus && selected?.ready) {
        focus(selected.g);
        lastFocus = p.focus;
      }
      stage.material.color
        .set(p.project.theme.palette.Ground)
        .lerp(new T.Color("#7d8d78"), 0.8);
      const az = T.MathUtils.degToRad(p.project.sun.azimuth),
        h = T.MathUtils.degToRad(p.project.sun.elevation);
      sun.position.set(
        Math.cos(h) * Math.sin(az),
        Math.sin(h),
        Math.cos(h) * Math.cos(az),
      );
    }
    update.current = sync;
    sync();
    const resize = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      r.setSize(w, h);
      pers.aspect = w / h;
      pers.updateProjectionMatrix();
      ortho.left = (-2.2 * w) / h;
      ortho.right = (2.2 * w) / h;
      ortho.top = 2.2;
      ortho.bottom = -2.2;
      ortho.updateProjectionMatrix();
    });
    resize.observe(el);
    let down: T.Vector2 | null = null;
    const start = (e: PointerEvent) => {
      down =
        e.button === 0 && !tr.axis ? new T.Vector2(e.clientX, e.clientY) : null;
    };
    const end = (e: PointerEvent) => {
      if (
        !down ||
        down.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 4 ||
        dragging ||
        tr.axis
      )
        return;
      const rect = r.domElement.getBoundingClientRect();
      const ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((e.clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      const hit = ray.intersectObjects(
        [...entries.values()].filter((e) => e.g.visible).map((e) => e.g),
        true,
      )[0];
      let obj = hit?.object;
      while (obj && !obj.userData.instance) obj = obj.parent!;
      latest.current.onSelect(obj?.userData.instance ?? "");
    };
    r.domElement.addEventListener("pointerdown", start);
    r.domElement.addEventListener("pointerup", end);
    function draw() {
      frame = requestAnimationFrame(draw);
      orbit.update();
      const e = entries.get(latest.current.selected);
      line.visible = !!(e?.ready && e.g.visible);
      if (line.visible) line.box.setFromObject(e!.g);
      r.render(scene, camera);
    }
    draw();
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      orbit.dispose();
      tr.detach();
      scene.remove(tr.getHelper());
      tr.dispose();
      for (const e of entries.values()) release(e.g);
      release(ground);
      release(stage);
      grid.dispose();
      line.dispose();
      r.dispose();
      r.domElement.remove();
    };
  }, []);
  useEffect(
    () => update.current(),
    [props.project, props.selected, props.mode, props.iso, props.focus],
  );
  return <div className="canvas" ref={host} />;
}
