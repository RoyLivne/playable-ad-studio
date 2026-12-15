import { NumberField, Section, type Edit } from "./Panels";
import {
  gameRoles,
  type Asset,
  type Vec,
  type Project,
  type Binding,
} from "./project";
export function DefaultTransform({
  asset,
  update,
}: {
  asset: Asset;
  update: (p: Partial<Asset>) => void;
}) {
  return (
    <>
      <label className="field">
        Default scale
        <NumberField
          label="Default scale"
          value={asset.defaultScale ?? 1}
          onChange={(n) => {
            if (n > 0) update({ defaultScale: n });
          }}
        />
      </label>
      <div className="vector">
        <label>Default orientation (degrees)</label>
        <div>
          {["X", "Y", "Z"].map((axis, i) => (
            <span key={axis}>
              <b>{axis}</b>
              <NumberField
                label={"Default orientation " + axis}
                value={asset.orientation?.[i] ?? 0}
                onChange={(n) => {
                  const orientation = [
                    ...(asset.orientation ?? [0, 0, 0]),
                  ] as Vec;
                  orientation[i] = n;
                  update({ orientation });
                }}
              />
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
export function RoleAssignments({ p, edit }: { p: Project; edit: Edit }) {
  return (
    <Section title="Game roles">
      {gameRoles.map((role) => {
        const b = p.bindings?.[role];
        return (
          <label
            key={role === "chicken" ? "Player" : role}
            className="field roleField"
          >
            {role === "chicken" ? "Player" : role}
            <select
              aria-label={(role === "chicken" ? "Player" : role) + " role"}
              value={
                b
                  ? b.instance
                    ? "instance:" + b.instance
                    : "asset:" + b.asset
                  : ""
              }
              onChange={(e) => {
                const value = e.target.value;
                let binding: Binding | undefined;
                if (value.startsWith("instance:")) {
                  const o = p.objects.find((o) => o.id === value.slice(9))!;
                  binding = { asset: o.asset, instance: o.id };
                }
                if (value.startsWith("asset:"))
                  binding = { asset: value.slice(6) };
                edit((p) => {
                  const bindings = { ...p.bindings };
                  if (binding) bindings[role] = binding;
                  else delete bindings[role];
                  return { ...p, bindings };
                });
              }}
            >
              <option value="">Unassigned</option>
              <optgroup label="Library assets">
                {p.assets
                  .filter((a) => a.kind === "model")
                  .map((a) => (
                    <option key={a.id} value={"asset:" + a.id}>
                      {a.name}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Scene appearances">
                {p.objects.map((o) => (
                  <option key={o.id} value={"instance:" + o.id}>
                    {o.name} · scene
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
        );
      })}
    </Section>
  );
}
