import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronDown,
  RotateCcw,
  Plus,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
} from "lucide-react";
import { placements, levelIssue } from "./layout";
export {LocalImage} from "./LocalImage";
import {parts,images,destination,effects,type Screen} from "./ui";
import {
  defaults,
  roles,
  levelWidths,
  defaultWidth,
  defaultLayout,
  uid,
  makeLane,
  type LaneConfig,
  regionColor,
  type Project,
  type Instance,
  type Asset,
  type ElementConfig,
  type Vec,
  type Palette,
  type Lane,
} from "./project";
export type Edit = (fn: (p: Project) => Project) => void;
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details open>
      <summary>
        <ChevronDown size={13} />
        {title}
      </summary>
      <div className="section">{children}</div>
    </details>
  );
}
export function ColorField({
  name,
  value,
  onChange,
  reset,
}: {
  name: string;
  value: string;
  onChange: (s: string) => void;
  reset?: () => void;
}) {
  const [draft, set] = useState(value);
  useEffect(() => set(value), [value]);
  return (
    <div className="colorRow">
      <span>{name}</span>
      <div className="hex">
        <input
          aria-label={name + " color"}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          aria-label={name + " HEX"}
          value={draft.toUpperCase()}
          onChange={(e) => {
            set(e.target.value);
            if (/^#[\da-f]{6}$/i.test(e.target.value)) onChange(e.target.value);
          }}
          onBlur={() => set(value)}
        />
      </div>
      {reset && (
        <button className="icon" title="Restore theme color" onClick={reset}>
          <RotateCcw size={13} />
        </button>
      )}
    </div>
  );
}
export function NumberField({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
}) {
  return (
    <input
      aria-label={label}
      type="number"
      step="any"
      key={Number(value.toFixed(3))}
      defaultValue={Number(value.toFixed(3))}
      onBlur={(e) => {
        const n = e.currentTarget.valueAsNumber;
        if (Number.isFinite(n)) onChange(n);
        else e.currentTarget.value = String(value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}
export function Inspector({
  o,
  a,
  p,
  change,
  replace,
  remove,
}: {
  o: Instance;
  a: Asset;
  p: Project;
  change: (x: Partial<Instance>) => void;
  replace: () => void;
  remove: () => void;
}) {
  return (
    <>
      <div className="objectTitle">
        <div className="cubeMark">◇</div>
        <div>
          <strong>{o.name}</strong>
          <small>
            {a.category.slice(0, -1) === "Character" ? "Character" : a.category}{" "}
            instance
          </small>
        </div>
        <button
          className="icon"
          onClick={() => change({ visible: !o.visible })}
          title={o.visible ? "Hide object" : "Show object"}
        >
          {o.visible ? <Eye size={16} /> : <EyeOff size={16} />}
        </button>
      </div>
      <Section title="Object">
        <label className="field">
          Name
          <input
            value={o.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <label className="field">
          Asset reference
          <div className="ref">
            <span>⬡</span>
            {a.name}.glb<button onClick={replace}>Replace</button>
          </div>
        </label>
      </Section>
      <Section title="Transform">
        {(["position", "rotation", "scale"] as const).map((key) => (
          <div key={key} className="vector">
            <label>{key}</label>
            <div>
              {o[key].map((v, i) => (
                <span key={i}>
                  <b>{"XYZ"[i]}</b>
                  <NumberField
                    label={key + " " + "XYZ"[i]}
                    value={v}
                    onChange={(n) => {
                      const values = [...o[key]] as Vec;
                      values[i] = n;
                      change({ [key]: values });
                    }}
                  />
                </span>
              ))}
            </div>
          </div>
        ))}
        <button
          className="link"
          onClick={() =>
            change({
              position: [0, 0, 0],
              rotation: [0, 0, 0],
              scale: [1, 1, 1],
            })
          }
        >
          <RotateCcw size={12} />
          Reset transform
        </button>
      </Section>
      {Object.keys(a.regions).length > 0 && (
        <Section title="Color regions">
          {Object.keys(a.regions).map((k) => (
            <ColorField
              key={k}
              name={
                a.id === "studio.chicken" && k === "eyeWhite"
                  ? "sclera"
                  : k.replace(/([A-Z])/g, " $1")
              }
              value={regionColor(p, o, a, k)}
              onChange={(v) =>
                change({ overrides: { ...o.overrides, [k]: v } })
              }
              reset={
                k in o.overrides
                  ? () => {
                      const overrides = { ...o.overrides };
                      delete overrides[k];
                      change({ overrides });
                    }
                  : undefined
              }
            />
          ))}
        </Section>
      )}
      <button className="danger" onClick={remove}>
        <Trash2 size={14} />
        Delete instance
      </button>
    </>
  );
}
export function Themes({ p, edit }: { p: Project; edit: Edit }) {
  const [name, setName] = useState(""),
    [presets, setPresets] = useState<Record<string, Palette>>(() => {
      try {
        return JSON.parse(localStorage.getItem("studio-presets") || "{}");
      } catch {
        return {};
      }
    });
  return (
    <>
      <Section title="Theme palette">
        <h3>{p.theme.name}</h3>
        {roles.map((r) => (
          <ColorField
            key={r}
            name={r}
            value={p.theme.palette[r]}
            onChange={(v) =>
              edit((p) => ({
                ...p,
                theme: { ...p.theme, palette: { ...p.theme.palette, [r]: v } },
              }))
            }
          />
        ))}
        <button
          className="link"
          onClick={() =>
            edit((p) => ({
              ...p,
              theme: { name: "Dice Dreams Inspired", palette: { ...defaults } },
            }))
          }
        >
          <RotateCcw size={13} />
          Reset to default
        </button>
      </Section>
      <Section title="Presets">
        <label className="field">
          Preset name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Custom theme"
          />
        </label>
        <button
          disabled={!name.trim()}
          onClick={() => {
            const title = name.trim(),
              next = { ...presets, [title]: p.theme.palette };
            localStorage.setItem("studio-presets", JSON.stringify(next));
            setPresets(next);
            edit((p) => ({ ...p, theme: { ...p.theme, name: title } }));
            setName("");
          }}
        >
          Save preset
        </button>
        {Object.keys(presets).length > 0 && (
          <label className="field">
            Load preset
            <select
              value=""
              onChange={(e) => {
                const name = e.target.value;
                edit((p) => ({
                  ...p,
                  theme: { name, palette: { ...presets[name] } },
                }));
              }}
            >
              <option value="">Choose preset…</option>
              {Object.keys(presets).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        )}
      </Section>
    </>
  );
}
export function Sun({ p, edit }: { p: Project; edit: Edit }) {
  return (
    <Section title="Sun direction">
      {(["azimuth", "elevation"] as const).map((k) => (
        <label className="field" key={k}>
          Sun {k}
          <output>{p.sun[k]}°</output>
          <input
            type="range"
            min={k === "azimuth" ? -180 : 0}
            max={k === "azimuth" ? 180 : 90}
            value={p.sun[k]}
            onChange={(e) =>
              edit((p) => ({
                ...p,
                sun: { ...p.sun, [k]: Number(e.target.value) },
              }))
            }
          />
        </label>
      ))}
      <button
        onClick={() =>
          edit((p) => ({ ...p, sun: { azimuth: 35, elevation: 52 } }))
        }
      >
        Reset sun direction
      </button>
    </Section>
  );
}
export function Lanes({ p, edit }: { p: Project; edit: Edit }) {
  const [kind, setKind] = useState<Lane>("Grass"),
    [selection, select] = useState(p.lanes[0]?.id);
  const current = p.lanes.find((l) => l.id === selection) ?? p.lanes[0];
  const kinds = ["Grass", "Road", "River"] as const;
  const moving = current.type === "Road" || current.type === "River";
  const boundary = current.type === "Start" || current.type === "Finish";
  const issue = levelIssue(p);
  const cells = new Map<string, string[]>();
  for (const slot of placements(p.lanes, 0, Infinity, p.levelWidth)) {
    if (!(slot.asset || p.bindings?.[slot.role])) continue;
    const key = Math.round(-slot.z) + "," + slot.x;
    cells.set(key, [...(cells.get(key) ?? []), slot.role]);
  }
  function update(patch: Partial<LaneConfig>) {
    edit((p) => ({
      ...p,
      lanes: p.lanes.map((l) => (l.id === current.id ? { ...l, ...patch } : l)),
    }));
  }
  function move(id: string, offset: number) {
    edit((p) => {
      const lanes = [...p.lanes],
        i = lanes.findIndex((l) => l.id === id),
        j = i + offset;
      if (i <= 0 || i >= lanes.length - 1 || j <= 0 || j >= lanes.length - 1)
        return p;
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      return { ...p, lanes };
    });
  }
  return (
    <>
      <Section title="Level layout">
        <label className="field">
          Width (cells)
          <select
            value={p.levelWidth}
            onChange={(e) => {
              const levelWidth = Number(e.target.value);
              edit((p) => ({ ...p, levelWidth }));
            }}
          >
            {levelWidths.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
        <div className="levelMap" aria-label="Top-down level layout">
          {p.lanes.map((lane, i) => (
            <button
              key={lane.id}
              aria-label={`Select lane ${i + 1}: ${lane.type}`}
              aria-pressed={current.id === lane.id}
              data-terrain={lane.type}
              onClick={() => select(lane.id)}
            >
              <small>{i + 1}</small>
              {Array.from({ length: p.levelWidth }, (_, j) => {
                const roles =
                  cells.get(i + "," + (j - Math.floor(p.levelWidth / 2))) ?? [];
                const symbol = {
                  chicken: "P",
                  tree: "♣",
                  bush: "♣",
                  rock: "◆",
                  coin: "●",
                  truck: "▣",
                  log: "▬",
                } as Record<string, string>;
                return (
                  <span key={j} title={roles.join(", ")}>
                    {roles.map((r) => symbol[r]).join("") || "·"}
                  </span>
                );
              })}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            if (
              window.confirm("Reset the lanes and width to the default level?")
            )
              edit((p) => ({
                ...p,
                lanes: defaultLayout(),
                levelWidth: defaultWidth,
              }));
          }}
        >
          Reset to default level
        </button>
        {issue && <small role="status">{issue}</small>}
      </Section>
      <Section title="Lane sequence">
        {p.lanes.map((l, i) => (
          <div
            className={
              "lane laneEntry " + (current?.id === l.id ? "selectedLane" : "")
            }
            key={l.id}
          >
            <button
              className="laneSelect"
              aria-pressed={current?.id === l.id}
              onClick={() => select(l.id)}
            >
              <small>{String(i + 1).padStart(2, "0")}</small>
              {l.type}
            </button>
            <button
              title="Move up"
              disabled={i <= 1 || i === p.lanes.length - 1}
              onClick={() => move(l.id, -1)}
            >
              <ArrowUp />
            </button>
            <button
              title="Move down"
              disabled={!i || i >= p.lanes.length - 2}
              onClick={() => move(l.id, 1)}
            >
              <ArrowDown />
            </button>
            <button
              title="Duplicate lane"
              disabled={!i || i === p.lanes.length - 1}
              onClick={() => {
                const copy = { ...l, id: uid() };
                edit((p) => ({
                  ...p,
                  lanes: [
                    ...p.lanes.slice(0, i + 1),
                    copy,
                    ...p.lanes.slice(i + 1),
                  ],
                }));
                select(copy.id);
              }}
            >
              <Copy />
            </button>
            <button
              disabled={!i || i === p.lanes.length - 1}
              title="Remove lane"
              onClick={() =>
                edit((p) => ({
                  ...p,
                  lanes: p.lanes.filter((v) => v.id !== l.id),
                }))
              }
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <div className="row">
          <select
            aria-label="New lane type"
            value={kind}
            onChange={(e) => setKind(e.target.value as Lane)}
          >
            {kinds.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <button
            onClick={() => {
              const l = makeLane(kind, p.lanes.length);
              edit((p) => ({
                ...p,
                lanes: [
                  ...p.lanes.slice(0, -1),
                  l,
                  p.lanes[p.lanes.length - 1],
                ],
              }));
              select(l.id);
            }}
          >
            <Plus size={14} />
            Add lane
          </button>
        </div>
      </Section>
      {current && (
        <Section title={"Lane " + (p.lanes.indexOf(current) + 1) + " settings"}>
          <label className="field">
            Lane type
            <select
              disabled={boundary}
              value={current.type}
              onChange={(e) =>
                update({
                  ...makeLane(e.target.value as Lane, p.lanes.indexOf(current)),
                  id: current.id,
                  collectible: current.collectible,
                })
              }
            >
              {(boundary ? [current.type] : kinds).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {moving && (
            <>
              <label className="field">
                Obstacle / platform
                <select
                  value={current.obstacle ?? "@role"}
                  onChange={(e) =>
                    update({
                      obstacle:
                        e.target.value === "@role" ? null : e.target.value,
                    })
                  }
                >
                  <option value="@role">
                    Lane default ·{" "}
                    {current.type === "Road"
                      ? "Truck"
                      : current.type === "River"
                        ? "Log"
                        : "None"}
                  </option>
                  {current.type !== "River" && <option value="">None</option>}
                  {p.assets
                    .filter((a) => a.kind === "model")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field">
                Direction
                <select
                  value={current.direction}
                  onChange={(e) =>
                    update({
                      direction: e.target.value as LaneConfig["direction"],
                    })
                  }
                >
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <label className="field">
                Speed (cells / second)
                <input
                  key={current.id + ":speed" + current.speed}
                  type="number"
                  min="0"
                  step=".25"
                  defaultValue={current.speed}
                  onBlur={(e) => {
                    const v = e.target.valueAsNumber;
                    if (Number.isFinite(v) && v >= 0) update({ speed: v });
                    else e.target.value = String(current.speed);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                />
              </label>
              <label className="field">
                Spacing (cells)
                <input
                  key={current.id + ":spacing" + current.spacing}
                  type="number"
                  min="1"
                  step="1"
                  defaultValue={current.spacing}
                  onBlur={(e) => {
                    const v = e.target.valueAsNumber;
                    if (Number.isInteger(v) && v >= 1) update({ spacing: v });
                    else e.target.value = String(current.spacing);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                />
              </label>
            </>
          )}
          <label className="field">
            Collectible placement
            <select
              value={current.collectible}
              onChange={(e) =>
                update({
                  collectible: e.target.value as LaneConfig["collectible"],
                })
              }
            >
              {["none", "left", "center", "right"].map((v) => (
                <option key={v} value={v}>
                  {v[0].toUpperCase() + v.slice(1)}
                </option>
              ))}
            </select>
          </label>
          {!moving && (
            <label className="field">
              Decoration density
              <select
                value={current.density}
                onChange={(e) => update({ density: +e.target.value })}
              >
                {["None", "Low", "Medium", "High"].map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
        </Section>
      )}
    </>
  );
}
export function UIEditor({
  screen,
  i,
  set,
  p,
  edit,
  addImage,
}: {
  p: Project;
  edit: Edit;
  screen: Screen;
  i: number;
  set: (i: number) => void;
  addImage: (i: number) => void;
}) {
  const e = p.ui[i];
  function change(patch: Partial<ElementConfig>) {
    edit((p) => ({
      ...p,
      ui: p.ui.map((v, j) => (i === j ? { ...v, ...patch } : v)),
    }));
  }
  return (
    <Section title="Mobile interface">
      {screen === "Victory" && (
        <>
          <label className="field">
            Bonus reward
            <NumberField
              label="Bonus reward"
              value={p.bonusReward}
              onChange={(n) =>
                edit((p) => ({
                  ...p,
                  bonusReward: Math.min(
                    Number.MAX_SAFE_INTEGER,
                    Math.max(0, Math.round(n)),
                  ),
                }))
              }
            />
          </label>
          <label className="field">
            Play Now URL
            <input
              type="url"
              placeholder="Leave blank to replay"
              value={p.playUrl}
              onChange={(ev) => {
                const playUrl = ev.target.value;
                edit((p) => ({ ...p, playUrl }));
              }}
            />
          </label>
          {p.playUrl && !destination(p.playUrl) && (
            <small>
              Enter an HTTP or HTTPS URL. Otherwise Play Now restarts the level.
            </small>
          )}
        </>
      )}
      <label className="field">
        Element
        <select value={i} onChange={(e) => set(+e.target.value)}>
          {parts.map(
            (e, i) =>
              e.screen === screen && (
                <option key={e.name} value={i}>
                  {e.name}
                </option>
              ),
          )}
        </select>
      </label>
      <label className="field">
        Text
        <input
          value={e.text}
          onChange={(ev) => change({ text: ev.target.value })}
        />
      </label>
      <small>{"{coins} · {progress} · {bonus} · {delta} · {reason}"}</small>
      <ColorField
        name="Text"
        value={e.color}
        onChange={(color) => change({ color })}
      />
      {effects.includes(e.id) && (
        <small>
          Position follows the player. X 50 and Y 65 mark the landing point.
        </small>
      )}
      {(["fontSize", "x", "y", "scale"] as const).map((k) => (
        <label className="field" key={k}>
          {k === "fontSize"
            ? "Font size"
            : k === "scale"
              ? "Scale"
              : k.toUpperCase() + " position (%)"}
          <NumberField
            label={k}
            value={e[k]}
            onChange={(v) =>
              change({
                [k]: k === "scale" || k === "fontSize" ? Math.max(0.01, v) : v,
              })
            }
          />
        </label>
      ))}
      <label className="field">
        Image
        <select
          value={e.image}
          onChange={(ev) => change({ image: ev.target.value })}
        >
          <option value="">No image</option>
          <optgroup label="Studio artwork">
            {images.map((image) => (
              <option key={image} value={image}>
                {image}
              </option>
            ))}
          </optgroup>
          {p.assets
            .filter((a) => a.kind === "image")
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </select>
      </label>
      <button onClick={() => addImage(i)}>Import image</button>
      <button onClick={() => change(parts[i].defaults)}>Reset element</button>
      <label className="check">
        <input
          type="checkbox"
          checked={e.visible}
          onChange={(ev) => change({ visible: ev.target.checked })}
        />
        Visible
      </label>
    </Section>
  );
}
