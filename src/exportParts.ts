import { placements } from "./layout";
import { soundIds } from "./audioConfig";
import type { Project } from "./project";

export function exportParts(p: Project) {
  // Cover the entire course, including lanes outside the camera's render window.
  const models = new Set<string>();
  for (const s of placements(p.lanes, 0, Infinity, p.levelWidth)) {
    const id = s.asset ?? p.bindings?.[s.role]?.asset;
    if (id) models.add(id);
  }
  const art = new Set(p.ui.filter(e => e.visible && e.image).map(e => e.image));
  const audio = new Set(soundIds.filter(id => p.audio.tracks[id].enabled)
    .map(id => p.audio.tracks[id].file ?? id + ".wav"));
  const used = new Set([...models, ...art]);
  const config = JSON.stringify({
    ...p,
    assets: p.assets.filter(a => used.has(a.id)).map(({thumb, ...asset}) => asset),
    objects: p.objects.filter(o => Object.values(p.bindings ?? {}).some(b => b.instance === o.id)),
  });
  return { models, art, audio, config: new TextEncoder().encode(config).length };
}
