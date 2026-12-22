import { ExportSize } from "./ExportSize";
import { AudioPanel } from "./AudioPanel";
import { screens, parts } from "./ui";
import { modelUrls, thumbnails } from "./catalog";
import { PlayablePreview } from "./PlayablePreview";
import { RoleAssignments, DefaultTransform } from "./AssetSettings";
import { prepareProject } from "./project";
import { useEffect, useRef, useState } from "react";
import {
  Volume2,
  Aperture,
  Box,
  Boxes,
  Palette,
  Bird,
  Trees,
  TrafficCone,
  Coins,
  Layers3,
  PanelsTopLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Upload,
  Download,
  FolderOpen,
  RotateCcw,
  MousePointer2,
  Move,
  Rotate3D,
  Scaling,
  Focus,
  Search,
  SlidersHorizontal,
  EyeOff,
  X,
  ScanLine,
} from "lucide-react";
import {
  fresh,
  instance,
  valid,
  categories,
  roles,
  type Project,
  type Asset,
  type Category,
  type Instance,
  type Role,
} from "./project";
import { fileFor, importAsset, chickenThumb } from "./assets";
import { Viewport, type Mode } from "./Viewport";
import {
  Section,
  Inspector,
  Themes,
  Sun,
  Lanes,
  UIEditor,
  LocalImage,
} from "./Panels";
const nav = [
  ["Assets", Boxes],
  ["Themes", Palette],
  ["Character", Bird],
  ["Environment", Trees],
  ["Obstacles", TrafficCone],
  ["Rewards", Coins],
  ["Level", Layers3],
  ["UI", PanelsTopLeft],
  ["Audio", Volume2],
] as const;
type Page = (typeof nav)[number][0];
const sets: Partial<Record<Page, Category>> = {
  Character: "Characters",
  Environment: "Environment",
  Obstacles: "Obstacles",
  Rewards: "Rewards",
  UI: "UI",
};
const tools = [
  ["select", MousePointer2, "Select"],
  ["translate", Move, "Move"],
  ["rotate", Rotate3D, "Rotate"],
  ["scale", Scaling, "Scale"],
] as const;
const storage = "playable-studio-project-v1";
function initial() {
  try {
    const p = JSON.parse(localStorage.getItem(storage) || "null");
    if (valid(p)) return prepareProject(p);
  } catch {}
  return fresh();
}
type Dialog =
  | "import"
  | "replace"
  | "preview"
  | "new"
  | "reset"
  | "image"
  | null;
export default function App() {
  const [p, set] = useState<Project>(initial),
    [playing, setPlaying] = useState(false),
    [uiIndex, setUIIndex] = useState(0),
    screen = parts[uiIndex].screen,
    [page, pageSet] = useState<Page>("Assets"),
    [selected, select] = useState(p.objects[0]?.id || ""),
    [assetId, pick] = useState(p.assets[0]?.id || ""),
    [mode, setMode] = useState<Mode>("select"),
    [playable, setPlayable] = useState(
      () =>
        new URLSearchParams(window.location.search).get("view") === "playable",
    ),
    [iso, setIso] = useState(false),
    [focus, setFocus] = useState(0),
    [filter, setFilter] = useState<Category | "All">("All"),
    [query, setQuery] = useState(""),
    [dialog, modal] = useState<Dialog>(null),
    [menu, setMenu] = useState(false),
    [error, notify] = useState(""),
    [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false),
    [importCat, cat] = useState<Category>("Characters"),
    [file, setFile] = useState<File | null>(null),
    [newName, setNewName] = useState(""),
    [insTab, tab] = useState<"object" | "asset">("object");
  const jsonInput = useRef<HTMLInputElement>(null),
    uiTarget = useRef(-1);
  const o = p.objects.find((i) => i.id === selected),
    a = p.assets.find((a) => a.id === o?.asset),
    asset = p.assets.find((a) => a.id === assetId);
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify(p));
      setSaved(true);
    } catch {
      setSaved(false);
      notify("Local save unavailable. Download your project JSON.");
    }
  }, [p]);
  function patch(id: string, x: Partial<Instance>) {
    set((p) => ({
      ...p,
      objects: p.objects.map((o) => (o.id === id ? { ...o, ...x } : o)),
      bindings: Object.fromEntries(
        Object.entries(p.bindings ?? {}).map(([k, b]) => [
          k,
          b.instance === id && x.asset ? { ...b, asset: x.asset } : b,
        ]),
      ),
    }));
  }
  function sceneSelect(id: string) {
    select(id);
    tab("object");
    const obj = p.objects.find((o) => o.id === id);
    if (obj) pick(obj.asset);
  }
  function go(pg: Page) {
    pageSet(pg);
    if (pg === "Level" || pg === "Audio") setPlayable(true);
    setFilter(sets[pg] || "All");
    setQuery("");
    tab("object");
  }
  function add(a: Asset) {
    setPlayable(false);
    const item = instance(a);
    if (p.objects.length) item.position[0] = p.objects.length * 1.6;
    set((p) => ({ ...p, objects: [...p.objects, item] }));
    sceneSelect(item.id);
    pick(a.id);
    pageSet("Assets");
    modal(null);
    setFocus((f) => f + 1);
  }
  function importDialog(image = -1) {
    uiTarget.current = image;
    cat(image >= 0 ? "UI" : sets[page] || "Characters");
    setFile(null);
    modal(image >= 0 ? "image" : "import");
  }
  async function submitImport() {
    if (!file) return;
    setBusy(true);
    try {
      const a = await importAsset(file, importCat);
      const i = uiTarget.current;
      set((p) => ({
        ...p,
        assets: [...p.assets, a],
        ui: p.ui.map((e, j) => (i === j ? { ...e, image: a.id } : e)),
      }));
      pick(a.id);
      setFilter("All");
      setQuery("");
      tab("asset");
      modal(null);
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  function reset(next: Project) {
    set(next);
    setPlayable(false);
    select(next.objects[0]?.id || "");
    pick(next.assets[0]?.id || "");
    go("Assets");
    modal(null);
    setMode("select");
  }
  function save() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = (p.name || "project") + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function load(f?: File) {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!valid(data)) throw Error("Invalid project configuration.");
      for (const a of data.assets) if (!modelUrls[a.id]) await fileFor(a.id);
      reset(prepareProject(data));
    } catch (e) {
      notify(String(e));
    }
  }
  function updateAsset(x: Partial<Asset>) {
    set((p) => ({
      ...p,
      assets: p.assets.map((a) => (a.id === assetId ? { ...a, ...x } : a)),
    }));
  }
  const list = p.assets.filter(
    (a) =>
      (filter === "All" || filter === a.category) &&
      a.name.toLowerCase().includes(query.toLowerCase()),
  );
  const preview =
    asset && asset.kind === "model"
      ? { ...p, objects: [{ ...instance(asset), id: "preview" }] }
      : null;
  const panel =
    page === "Audio"
      ? "Audio settings"
      : page === "Themes"
        ? "Theme settings"
        : page === "UI"
          ? "UI properties"
          : page === "Level"
            ? "Level configuration"
            : page === "Environment"
              ? "Environment"
              : "Inspector";
  return (
    <div className="studio">
      <header>
        <div className="brand">
          <span className="logo">
            <Aperture size={23} />
          </span>
          Playable<span className="brandLight">Studio</span>
        </div>
        <div className="projectMenu">
          <button onClick={() => setMenu(!menu)}>
            <FolderOpen size={15} />
            {p.name}
            <ChevronDown size={13} />
          </button>
          {menu && (
            <div className="dropdown">
              {[
                ["New project", Plus],
                ["Load project", FolderOpen],
                ["Reset project", RotateCcw],
              ].map(([label, Icon]: any) => (
                <button
                  key={label}
                  onClick={() => {
                    setMenu(false);
                    if (label === "Load project") jsonInput.current?.click();
                    else {
                      setNewName("");
                      modal(label === "New project" ? "new" : "reset");
                    }
                  }}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="headerRight">
          <span className="saved">
            <i />
            {saved ? "Saved locally" : "Local project"}
          </span>
          <button className="primary" onClick={save}>
            <Download size={15} />
            Save project
          </button>
        </div>
        <input
          hidden
          ref={jsonInput}
          type="file"
          accept=".json"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </header>
      <aside className="nav">
        <div className="eyebrow">WORKSPACE</div>
        {nav.map(([n, Icon]) => (
          <button
            className={page === n ? "active" : ""}
            onClick={() => go(n)}
            key={n}
          >
            <Icon size={17} />
            {n}
          </button>
        ))}
        <div className="navBottom">
          <div className="eyebrow">
            SCENE OBJECTS <span>{p.objects.length}</span>
          </div>
          {p.objects.map((obj) => (
            <button
              key={obj.id}
              className={"sceneItem " + (selected === obj.id ? "current" : "")}
              onClick={() => {
                pageSet("Assets");
                sceneSelect(obj.id);
              }}
            >
              {obj.visible ? <Box size={14} /> : <EyeOff size={14} />}
              <span>{obj.name}</span>
            </button>
          ))}
        </div>
        <div className="navFoot">
          <Aperture size={16} />
          Studio editor <small>v0.1</small>
        </div>
      </aside>
      <main>
        <div className="viewHeader">
          <div>
            <div className="crumb">
              Workspace <ChevronRight size={12} /> {page}
            </div>
            <h1>
              {page === "UI"
                ? "Mobile preview"
                : playable
                  ? "Playable Preview"
                  : "Asset Editor"}
            </h1>
          </div>
          <div className="viewModes">
            {page === "UI" && (
              <select
                aria-label="Preview screen"
                value={screen}
                onChange={(e) =>
                  setUIIndex(
                    parts.findIndex((part) => part.screen === e.target.value),
                  )
                }
              >
                {screens.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
            {page !== "UI" && (
              <select
                aria-label="Viewport mode"
                value={playable ? "playable" : "editor"}
                onChange={(e) => setPlayable(e.target.value === "playable")}
              >
                <option value="editor">Asset Editor</option>
                <option value="playable">Playable Preview</option>
              </select>
            )}
            {page !== "UI" && !playable && (
              <button className="projection" onClick={() => setIso(!iso)}>
                <Box size={15} />
                {iso ? "Isometric" : "Perspective"}
                <ChevronDown size={12} />
              </button>
            )}
          </div>
        </div>
        <div className="view">
          {page === "UI" ? (
            <PlayablePreview
              key="ui"
              project={p}
              error={notify}
              preview={screen}
              selected={p.ui[uiIndex].id}
            />
          ) : playable ? (
            <PlayablePreview
              project={p}
              error={notify}
              onPlaying={setPlaying}
            />
          ) : (
            <>
              <Viewport
                project={p}
                selected={selected}
                mode={mode}
                iso={iso}
                focus={focus}
                onSelect={sceneSelect}
                onChange={patch}
                error={notify}
              />
              <div className="tools">
                {tools.map(([id, Icon, label]) => (
                  <button
                    key={id}
                    title={label}
                    aria-label={label}
                    className={mode === id ? "on" : ""}
                    onClick={() => setMode(id)}
                  >
                    <Icon size={17} />
                  </button>
                ))}
                <i />
                <button
                  title="Focus selected"
                  disabled={!o}
                  onClick={() => setFocus((f) => f + 1)}
                >
                  <Focus size={17} />
                </button>
              </div>
              <div className="viewTag">
                <span />
                3D VIEW
              </div>
              <div className="viewFoot">
                <span>
                  <MousePointer2 size={12} />
                  Drag to orbit
                </span>
                <span>Scroll to zoom</span>
                <span>Right-drag to pan</span>
              </div>
            </>
          )}
        </div>
        <div className="library">
          <div className="libHead">
            <div>
              <div className="eyebrow">PROJECT RESOURCES</div>
              <h2>Asset library</h2>
            </div>
            <div className="libActions">
              <label className="search">
                <Search size={14} />
                <input
                  aria-label="Search assets"
                  placeholder="Search assets…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <button onClick={() => importDialog()}>
                <Upload size={14} />
                Import asset
              </button>
            </div>
          </div>
          <div className="filters">
            {(["All", ...categories] as const).map((c) => (
              <button
                key={c}
                className={filter === c ? "chosen" : ""}
                onClick={() => setFilter(c)}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="cards">
            {list.map((a) => (
              <button
                className={"assetCard " + (assetId === a.id ? "picked" : "")}
                key={a.id}
                onClick={() => {
                  pick(a.id);
                  tab("asset");
                  pageSet("Assets");
                }}
                onDoubleClick={() => {
                  pick(a.id);
                  modal("preview");
                }}
              >
                <div className="thumb">
                  <img
                    src={a.thumb || thumbnails[a.id] || chickenThumb}
                    alt=""
                  />
                  <small>{a.kind === "model" ? "GLB" : "IMG"}</small>
                </div>
                <div className="cardName">
                  {a.name}
                  <span>{a.category}</span>
                </div>
              </button>
            ))}
            <button className="importTile" onClick={() => importDialog()}>
              <Plus size={21} />
              <span>Import asset</span>
            </button>
          </div>
        </div>
      </main>
      <aside className="inspector">
        <div className="insHead">
          <SlidersHorizontal size={16} />
          <strong>{panel}</strong>
        </div>
        {page === "Audio" ? (
          <AudioPanel
            mix={p.audio}
            edit={set}
            error={notify}
            playing={playing}
          />
        ) : page === "Themes" ? (
          <Themes p={p} edit={set} />
        ) : page === "UI" ? (
          <UIEditor
            key={screen}
            screen={screen}
            i={uiIndex}
            set={setUIIndex}
            p={p}
            edit={set}
            addImage={importDialog}
          />
        ) : page === "Level" ? (
          <>
            <Lanes p={p} edit={set} />
            <RoleAssignments p={p} edit={set} />
          </>
        ) : (
          <>
            {page === "Environment" && <Sun p={p} edit={set} />}{" "}
            {insTab === "asset" && asset ? (
              <Section title="Library asset">
                <label className="field">
                  Asset name
                  <input
                    key={asset.id + asset.name}
                    defaultValue={asset.name}
                    onBlur={(e) => {
                      const name = e.target.value.trim();
                      if (name) updateAsset({ name });
                      else e.target.value = asset.name;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                  />
                </label>
                {asset.kind === "model" && (
                  <DefaultTransform asset={asset} update={updateAsset} />
                )}
                <label className="field">
                  Category
                  <select
                    value={asset.category}
                    onChange={(e) =>
                      updateAsset({ category: e.target.value as Category })
                    }
                  >
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <div className="row">
                  <button onClick={() => modal("preview")}>
                    <ScanLine size={14} />
                    Preview
                  </button>
                  {asset.kind === "model" && (
                    <button onClick={() => add(asset)}>
                      <Plus size={14} />
                      Add to scene
                    </button>
                  )}
                </div>
                {Object.keys(asset.regions).length > 0 && (
                  <details>
                    <summary>Theme role mapping</summary>
                    {Object.keys(asset.regions).map((k) => (
                      <label className="field" key={k}>
                        {k}
                        <select
                          value={asset.mapping[k] || ""}
                          onChange={(e) => {
                            const m = { ...asset.mapping };
                            if (e.target.value) m[k] = e.target.value as Role;
                            else delete m[k];
                            updateAsset({ mapping: m });
                          }}
                        >
                          <option value="">Original color</option>
                          {roles.map((r) => (
                            <option key={r}>{r}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </details>
                )}
              </Section>
            ) : o && a ? (
              <Inspector
                o={o}
                a={a}
                p={p}
                change={(x) => patch(o.id, x)}
                replace={() => modal("replace")}
                remove={() => {
                  set((p) => ({
                    ...p,
                    objects: p.objects.filter((v) => v.id !== o.id),
                    bindings: Object.fromEntries(
                      Object.entries(p.bindings ?? {}).map(([k, b]) => [
                        k,
                        b.instance === o.id ? { asset: b.asset } : b,
                      ]),
                    ),
                  }));
                  select("");
                }}
              />
            ) : (
              <div className="empty">
                Select a scene object or library asset.
              </div>
            )}
          </>
        )}
      </aside>
      <footer>
        <span>
          <i /> Editor ready
        </span>
        <span>
          <Box size={12} />
          {p.objects.length} {p.objects.length === 1 ? "object" : "objects"}
          <b>·</b>
          {p.assets.length} {p.assets.length === 1 ? "asset" : "assets"}
        </span>
        <ExportSize project={p} />
      </footer>
      {error && (
        <div role="alert" className="toast">
          {error}
          <button onClick={() => notify("")} title="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}
      {dialog && (
        <div className="shade">
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modalHead">
              <h2>
                {
                  {
                    import: "Import asset",
                    image: "Import UI image",
                    replace: "Replace model",
                    preview: asset?.name || "Asset preview",
                    new: "New project",
                    reset: "Reset project",
                  }[dialog]
                }
              </h2>
              <button title="Close" disabled={busy} onClick={() => modal(null)}>
                <X size={16} />
              </button>
            </div>
            {(dialog === "import" || dialog === "image") && (
              <>
                <label className="field">
                  Local file
                  <input
                    type="file"
                    accept={
                      dialog === "image"
                        ? ".png,.webp,.svg"
                        : ".glb,.png,.webp,.svg"
                    }
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </label>
                {dialog === "import" && (
                  <label className="field">
                    Model category
                    <select
                      value={importCat}
                      onChange={(e) => cat(e.target.value as Category)}
                    >
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  className="primary"
                  disabled={!file || busy}
                  onClick={submitImport}
                >
                  <Upload size={14} />
                  {busy ? "Importing…" : "Import"}
                </button>
              </>
            )}
            {dialog === "replace" &&
              p.assets
                .filter((a) => a.kind === "model")
                .map((a) => (
                  <button
                    key={a.id}
                    onClick={() => {
                      if (o)
                        patch(o.id, {
                          asset: a.id,
                          name: a.name,
                          overrides: {},
                        });
                      modal(null);
                    }}
                  >
                    <Box size={15} />
                    {a.name}
                  </button>
                ))}
            {dialog === "preview" && asset && (
              <>
                <div className="previewBox">
                  {preview ? (
                    <Viewport
                      project={preview}
                      selected="preview"
                      iso={false}
                      mode="select"
                      focus={1}
                      onSelect={() => {}}
                      onChange={() => {}}
                      error={notify}
                    />
                  ) : (
                    <LocalImage id={asset.id} />
                  )}
                </div>
                {asset.kind === "model" && (
                  <button className="primary" onClick={() => add(asset)}>
                    <Plus size={14} />
                    Add to scene
                  </button>
                )}
              </>
            )}
            {dialog === "new" && (
              <>
                <label className="field">
                  Project name
                  <input
                    placeholder="Untitled project"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                </label>
                <p>
                  Creating a project replaces this local draft. Save a JSON copy
                  to keep it.
                </p>
                <button
                  className="primary"
                  onClick={() =>
                    reset(fresh(newName.trim() || "Untitled project"))
                  }
                >
                  Create project
                </button>
              </>
            )}
            {dialog === "reset" && (
              <>
                <p>
                  Restore the starter scene and default theme? This replaces
                  your current local draft.
                </p>
                <button
                  className="primary"
                  onClick={() => reset(fresh(p.name))}
                >
                  Reset project
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

