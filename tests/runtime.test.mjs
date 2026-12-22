import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
});
after(() => server.close());
const { GameRun } = await server.ssrLoadModule("/src/runtime.ts");
const { fresh, makeLane } = await server.ssrLoadModule("/src/project.ts");
function project(types) {
  const p = fresh();
  p.lanes = types.map(makeLane);
  return p;
}
function hop(game, direction) {
  assert.equal(game.move(direction), true);
  game.tick(0.24);
}
test("jump lock, interpolation, bounds and static blockers", () => {
  const p = project(["Start", "Grass"]);
  const g = new GameRun(p);
  assert.equal(g.move("back"), false);
  assert.equal(g.move("right"), true);
  assert.equal(g.move("forward"), false);
  g.tick(0.12);
  assert.ok(g.height > 0 && g.x > 0 && g.x < 1);
  g.tick(0.12);
  hop(g, "right");
  assert.equal(g.move("right"), false);
  hop(g, "left");
  hop(g, "left");
  p.lanes[0].density = 0;
  const open = new GameRun(p);
  for (let i = 0; i < 3; i++) hop(open, "left");
  assert.equal(open.move("left"), false);
});
test("road traffic follows direction, spacing and wrap period", () => {
  const p = project(["Start", "Road"]);
  const lane = p.lanes[1];
  lane.spacing = 3;
  lane.speed = 2;
  lane.direction = "left";
  const g = new GameRun(p);
  const cars = g.slots(0).filter((s) => s.role === "truck");
  assert.equal(cars.length, 6);
  const car = cars.find((c) => c.x === 0);
  g.tick(0.25);
  assert.equal(g.laneObjectX(car), -0.5);
  g.tick(8.75);
  assert.equal(g.laneObjectX(car), 0);
  lane.direction = "right";
  const right = new GameRun(p);
  right.tick(0.25);
  assert.equal(right.laneObjectX(car), 0.5);
});
test("a fast vehicle crossing between frames hits the player", () => {
  const p = project(["Start", "Road"]);
  p.lanes[1].speed = 1000;
  const g = new GameRun(p);
  g.row = 1;
  g.z = -1;
  g.x = 2;
  g.tick(0.06);
  assert.equal(g.phase, "hit");
  assert.equal(g.move("back"), false);
});
test("long courses, backward hops and finish preserve the input project", () => {
  const p = project(["Start", ...Array(24).fill("Grass"), "Finish"]);
  const saved = JSON.stringify(p);
  const g = new GameRun(p);
  hop(g, "forward");
  hop(g, "back");
  for (let i = 1; i < p.lanes.length; i++) hop(g, "forward");
  assert.equal(g.phase, "finished");
  assert.ok(g.slots(g.row).some((s) => s.z === -25));
  assert.equal(JSON.stringify(p), saved);
});

test("a rider follows a log in either direction and can jump to shore", () => {
  for (const direction of ["left", "right"]) {
    const p = project(["Start", "River", "Finish"]);
    p.lanes[1].direction = direction;
    p.lanes[1].speed = 1;
    const g = new GameRun(p),
      log = g.slots(0).find((s) => s.role === "log" && s.x === 0);
    hop(g, "forward");
    assert.equal(g.phase, "playing");
    assert.ok(g.height > 0);
    const offset = g.x - g.laneObjectX(log);
    g.tick(0.7);
    assert.ok(Math.abs(g.x - g.laneObjectX(log) - offset) < 1e-9);
    hop(g, "forward");
    assert.equal(g.phase, "finished");
    assert.equal(g.height, 0);
  }
});
test("unsupported river landing fails before coin collection, with or without logs", () => {
  for (const obstacle of ["", null]) {
    const p = project(["Start", "River", "Finish"]);
    p.lanes[1].obstacle = obstacle;
    p.lanes[1].speed = 0;
    p.lanes[1].collectible = "right";
    const g = new GameRun(p);
    hop(g, "right");
    hop(g, "right");
    hop(g, "forward");
    assert.equal(g.phase, "water");
    assert.equal(g.collected.size, 0);
    assert.equal(g.move("forward"), false);
    assert.equal(new GameRun(p).phase, "playing");
  }
});
test("carrying out of bounds ends the run before a log can recycle the rider", () => {
  const p = project(["Start", "River", "Finish"]);
  p.lanes[1].direction = "right";
  p.lanes[1].speed = 1;
  const g = new GameRun(p);
  hop(g, "forward");
  g.tick(3.01);
  assert.equal(g.phase, "sweptAway");
  assert.equal(g.move("back"), false);
});
test("a stationary replacement supports a landing and a jump onto an adjacent platform", () => {
  const p = project(["Start", "River", "River", "Finish"]);
  delete p.bindings.log;
  for (const lane of p.lanes.slice(1, 3)) {
    lane.obstacle = "studio.rock";
    lane.speed = 0;
  }
  const g = new GameRun(p);
  g.platformBounds.set(2, { width: 2.5, deck: 0.2 });
  hop(g, "forward");
  g.tick(2);
  assert.equal(g.x, 0);
  hop(g, "forward");
  assert.equal(g.phase, "playing");
  assert.equal(g.height, 0.2);
});
test("the chicken rides at the shipped log surface height in both directions", async () => {
  const T = await import("three");
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const { readFile } = await import("node:fs/promises");
  const { logFooting } = await server.ssrLoadModule("/src/logFooting.ts");
  const file = await readFile("Resources/Log/base_basic_shaded.glb");
  const length = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString("utf8", 20, 20 + length));
  // Exercise the actual mesh and node transforms without a browser texture decoder.
  for (const mesh of gltf.meshes)
    for (const primitive of mesh.primitives) delete primitive.material;
  gltf.buffers[0].uri =
    "data:application/octet-stream;base64," +
    file.subarray(28 + length).toString("base64");
  globalThis.ProgressEvent ??= class ProgressEvent {};
  const source = (await new GLTFLoader().parseAsync(JSON.stringify(gltf), ""))
    .scene;
  for (const sign of [-1, 1]) {
    const model = new T.Group();
    model.add(source.clone(true));
    model.rotation.y = (sign * Math.PI) / 2;
    const bounds = new T.Box3().setFromObject(model),
      size = bounds.getSize(new T.Vector3());
    model.scale.setScalar(2.05 / Math.max(size.x, size.y, size.z));
    bounds.setFromObject(model);
    bounds.getSize(size);
    const center = bounds.getCenter(new T.Vector3());
    model.position.set(-center.x, 0.012 - bounds.min.y, -1 - center.z);
    model.updateMatrixWorld(true);
    const profile = logFooting(model, 0, -1, size.x, size.y, 0.012);
    const p = project(["Start", "River"]);
    p.lanes[1].speed = 1;
    p.lanes[1].direction = sign === 1 ? "right" : "left";
    const g = new GameRun(p);
    g.platformBounds.set(1, profile);
    hop(g, "forward");
    const offset = -sign * 0.24;
    const ray = new T.Raycaster();
    ray.ray.direction.set(0, -1, 0);
    const top = Math.max(
      ...[-0.07, 0, 0.07].map((dz) => {
        ray.ray.origin.set(offset, size.y + 1, -1 + dz);
        return ray.intersectObject(model, true)[0].point.y;
      }),
    );
    assert.ok(
      Math.abs(g.height + 0.012 - top) < 0.025,
      JSON.stringify({ sign, height: g.height, top, phase: g.phase }),
    );
    const landed = g.height;
    g.tick(0.4);
    assert.ok(Math.abs(landed - g.height) < 1e-6);
  }
});



test("edited level survives project export/import and drives play", async () => {
  const { valid, prepareProject } = await server.ssrLoadModule("/src/project.ts");
  const { levelIssue, placements } = await server.ssrLoadModule("/src/layout.ts");
  const p = project(["Start", "Road", "River", "Finish"]);
  p.levelWidth = 9;
  p.lanes[1].obstacle = "";
  Object.assign(p.lanes[2], { obstacle: "studio.log", speed: 0, spacing: 6, collectible: "center" });
  p.lanes.forEach(lane => lane.density = 0);
  const json = JSON.stringify(p);
  const imported = JSON.parse(json);
  assert.ok(valid(imported));
  const loaded = prepareProject(imported);
  assert.deepEqual(loaded, p);
  assert.equal(levelIssue(loaded), undefined);
  const g = new GameRun(loaded);
  assert.deepEqual(g.slots(0), placements(loaded.lanes, 0, 17, 9));
  for (let i = 0; i < 4; i++) hop(g, "right");
  assert.equal(g.move("right"), false);
  for (let i = 0; i < 4; i++) hop(g, "left");
  hop(g, "forward");
  hop(g, "right");
  hop(g, "forward");
  hop(g, "forward");
  assert.equal(g.phase, "finished");
  assert.equal(JSON.stringify(loaded), json);
  loaded.lanes[2].obstacle = "";
  assert.match(levelIssue(loaded), /floating platform/);
  loaded.lanes[1].obstacle = "studio.truck";
  loaded.lanes[1].spacing = 1;
  assert.match(levelIssue(loaded), /crossing gap/);
  loaded.levelWidth = 6;
  assert.equal(valid(loaded), false);
  delete loaded.levelWidth;
  loaded.lanes = ["Grass", "Start", "Start"];
  assert.ok(valid(loaded));
  const migrated = prepareProject(loaded);
  assert.equal(migrated.levelWidth, 7);
  assert.deepEqual(migrated.lanes.map(l => l.type), ["Start","Grass","Grass","Finish"]);
});

test("starter course alternates each hazard and has a finish reward", () => {
  const lanes = fresh().lanes;
  assert.equal(lanes.length, 16);
  for (const type of ["Road", "River"]) {
    const crossing = lanes.filter(l => l.type === type);
    assert.ok(crossing.length >= 4);
    crossing.slice(1).forEach((lane, i) => assert.notEqual(lane.direction, crossing[i].direction));
  }
  assert.equal(lanes.at(-1).collectible, "center");
  assert.ok(lanes.filter(l => l.collectible !== "none").length >= 6);
});

test("portrait camera keeps the player readable across edited course lengths", async () => {
  const T = await import("three");
  const { courseFrame, cameraDirection: d } = await server.ssrLoadModule("/src/layout.ts");
  const direction = new T.Vector3(d.x, d.y, d.z).normalize();
  for (const rows of [2, 4, 8, 16, 30]) {
    let previous = Infinity;
    for (let row = 0; row <= rows - 1; row += 0.25) {
      const f = courseFrame(rows, 2, -row);
      const cam = new T.OrthographicCamera(-f.width/2, f.width/2, f.height/2, -f.height/2, .1, 100);
      const target = new T.Vector3(f.x, 0, f.z);
      cam.position.copy(target).addScaledVector(direction, 26);
      cam.lookAt(target); cam.updateMatrixWorld();
      const foot = new T.Vector3(2, 0, -row).project(cam);
      const head = new T.Vector3(2, .95, -row).project(cam);
      assert.ok(Math.abs(foot.x) < 1e-6 && foot.y > -.8 && head.y < .96);
      assert.ok(f.z <= previous && (previous === Infinity || previous - f.z <= .250001));
      if (rows >= 16 && row === 3) assert.ok(foot.y < -.32 && foot.y > -.48);
      if (rows >= 8 && row === rows-1) assert.ok(foot.y > .5);
      previous = f.z;
    }
  }
});

test("forward input during a sideways road hop launches on landing", () => {
  const p = project(["Start", "Road", "Grass"]);
  p.lanes[1].speed = 0.5;
  const g = new GameRun(p);
  hop(g, "left");
  hop(g, "forward");
  g.requestMove("left");
  g.tick(0.1);
  g.requestMove("right");
  g.requestMove("forward");
  g.tick(0.16);
  assert.equal(g.phase, "playing");
  assert.equal(g.row, 1);
  assert.equal(g.col, -2);
  assert.equal(g.jump.row, 2);
  assert.ok(g.jump.elapsed > 0);
  g.tick(0.23);
  assert.equal(g.row, 2);
  assert.equal(g.jump, null);
});

test("all screen parts round-trip independently with bundled and imported images", async () => {
  const { valid, prepareProject } =
    await server.ssrLoadModule("/src/project.ts");
  const { images, parts } = await server.ssrLoadModule("/src/ui.ts");
  const { readdirSync } = await import("node:fs");
  assert.deepEqual(
    [...images].sort(),
    readdirSync("public/assets/ui")
      .filter((n) => n.endsWith(".png"))
      .sort(),
  );
  const p = fresh();
  p.bonusReward = 123;
  p.playUrl = "https://example.org/play";
  p.assets.push({
    id: "custom",
    kind: "image",
    category: "UI",
    name: "Imported",
    regions: {},
    mapping: {},
  });
  for (const [i, e] of p.ui.entries()) {
    assert.ok(!e.image || images.includes(e.image));
    Object.assign(e, {
      x: i,
      y: 80 - i,
      scale: 1.25,
      visible: i % 2 === 0,
      color: "#ffabcd",
      fontSize: i + 10,
      text: "Custom {coins} " + i,
      image: i % 2 ? "gem.png" : "custom",
    });
  }
  assert.equal(p.ui.length, parts.length);
  const saved = JSON.parse(JSON.stringify(p));
  saved.ui.reverse();
  assert.ok(valid(saved));
  assert.deepEqual(prepareProject(saved), p);
  saved.ui[0].image = "missing";
  assert.equal(valid(saved), false);
  saved.ui[0] = saved.ui[1];
  assert.equal(valid(saved), false);
});

test("legacy UI keeps edits and upgrades static counters to live labels", async () => {
  const { valid, prepareProject } =
    await server.ssrLoadModule("/src/project.ts");
  const p = fresh();
  delete p.playUrl;
  delete p.bonusReward;
  p.ui = [
    "My logo",
    "012",
    "40%",
    "Tap to hop",
    "Go!",
    "Thanks for playing",
  ].map((text, i) => ({
    name: String(i),
    x: 20,
    y: 23,
    scale: 1,
    text,
    color: "#ffffff",
    visible: i !== 5,
    image: "",
  }));
  assert.ok(valid(p));
  const updated = prepareProject(p);
  assert.ok(valid(updated));
  const text = (id) => updated.ui.find((e) => e.id === id).text;
  assert.equal(text("logo"), "My logo");
  assert.equal(text("coins"), "{coins}");
  assert.equal(text("progress"), "{progress}%");
  assert.equal(text("play"), "Go!");
  assert.equal(text("winTitle"), "LEVEL COMPLETE!");
});

test("feedback distinguishes pickups, dry land, traffic and river failures", async () => {
  const { feedbackItems, formatText, destination } =
    await server.ssrLoadModule("/src/ui.ts");
  const run = new GameRun(project(["Start", "Grass", "Finish"]));
  run.project.lanes[1].collectible = "center";
  hop(run, "forward");
  assert.deepEqual(feedbackItems(run, true, run.collected.size), [
    "dust",
    "sparkles",
    "score",
    "trail",
  ]);
  assert.deepEqual(feedbackItems(run, true, 0), ["dust"]);
  run.project.lanes[1].type = "River";
  assert.deepEqual(feedbackItems(run, true, 0), []);
  for (const phase of ["water", "sweptAway", "hit"]) {
    run.phase = phase;
    assert.deepEqual(
      feedbackItems(run, false, 0),
      phase === "hit" ? [] : ["splash"],
    );
  }
  assert.equal(
    formatText("{coins} + {bonus} / {progress}% / +{delta} / {reason}", {
      coins: 4,
      bonus: 32,
      progress: 65,
      delta: 1,
      reason: "Water",
    }),
    "4 + 32 / 65% / +1 / Water",
  );
  assert.equal(destination("javascript:alert(1)"), undefined);
  assert.equal(destination(""), undefined);
  assert.equal(
    destination("https://example.org/play"),
    "https://example.org/play",
  );
});

test("audio mix defaults, ducking, validation and project round trip", async () => {
  const { valid, prepareProject } = await server.ssrLoadModule("/src/project.ts");
  const { gain, soundIds } = await server.ssrLoadModule("/src/audioConfig.ts");
  const { readFile } = await import("node:fs/promises");
  const p = fresh();
  assert.equal(gain(p.audio, "music"), .25);
  assert.equal(gain(p.audio, "music", true), .0625);
  for (const id of soundIds) {
    const wav = await readFile("public/assets/audio/" + id + ".wav");
    assert.equal(wav.toString("ascii", 8, 12), "WAVE");
    if (id !== "music") assert.equal(gain(p.audio, id, true), .65);
  }
  Object.assign(p.audio.tracks.jump, { file: "audio-ab12", name: "hop.wav", volume: 40 });
  p.audio.tracks.splash.enabled = false;
  p.audio.sfx = 50;
  assert.equal(gain(p.audio, "jump"), .2);
  assert.equal(gain(p.audio, "splash"), 0);
  const saved = JSON.parse(JSON.stringify(p));
  assert.ok(valid(saved));
  assert.deepEqual(prepareProject(saved).audio, p.audio);
  saved.audio.music = 101;
  assert.equal(valid(saved), false);
  delete saved.audio;
  assert.ok(valid(saved));
  assert.deepEqual(prepareProject(saved).audio, fresh().audio);
});

test("export estimate counts unique active files across the full course", async () => {
  const { exportParts } = await server.ssrLoadModule("/src/exportParts.ts");
  const p = project(["Start", ...Array(20).fill("Grass"), "Road", "Road", "Finish"]);
  p.lanes[21].obstacle = p.lanes[22].obstacle = "custom";
  p.audio.tracks.music.enabled = false;
  p.ui[0].image = "hidden";
  p.ui[0].visible = false;
  const parts = exportParts(p);
  assert.ok(parts.models.has("custom"));
  assert.ok(!parts.models.has("studio.truck"));
  assert.ok(!parts.audio.has("music.wav"));
  assert.ok(!parts.art.has("hidden"));
  p.assets[0].thumb = "x".repeat(10000);
  assert.equal(exportParts(p).config, parts.config);
});
