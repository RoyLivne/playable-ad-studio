import { useEffect, useState } from "react";
import { fileFor } from "./assets";
import { modelUrls } from "./catalog";
import { exportParts } from "./exportParts";
import type { Project } from "./project";
import { images } from "./ui";

const cache = new Map<string, Promise<number | null>>();
async function measure(id: string, url?: string) {
  if (!url) return (await fileFor(id)).size;
  if (url.startsWith("data:")) return (await (await fetch(url)).blob()).size;
  const response = await fetch(url, {method: "HEAD"});
  const size = Number(response.headers.get("content-length"));
  if (!response.ok || !size || response.headers.get("content-encoding") ||
      response.headers.get("content-type")?.includes("text/html")) throw Error(id);
  return size;
}

function bytes(id: string, url?: string) {
  const key = url ?? "local:" + id;
  if (!cache.has(key)) cache.set(key, measure(id, url).catch(() => {
    cache.delete(key);
    return null;
  }));
  return cache.get(key)!;
}

const format = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + " MB"
  : n >= 1000 ? (n / 1000).toFixed(1) + " KB" : n + " B";

async function estimate(p: Project) {
  const {models, art, audio, config} = exportParts(p);
  const root = import.meta.env.BASE_URL + "assets/";
  let missing = 0;
  async function sum(ids: Set<string>, url: (id: string) => string | undefined) {
    const sizes = await Promise.all([...ids].map(id => bytes(id, url(id))));
    return sizes.reduce<number>((total, n) => {
      if (n === null) missing++;
      return total + (n ?? 0);
    }, 0);
  }
  const [Models, UI, Audio] = await Promise.all([
    sum(models, id => modelUrls[id]),
    sum(art, id => images.includes(id) ? root + "ui/" + id : undefined),
    sum(audio, id => id.endsWith(".wav") ? root + "audio/" + id : undefined),
  ]);
  return {missing, total: Models + UI + Audio + config, rows: {Models, UI, Audio, Configuration: config}};
}

export function ExportSize({project}: {project: Project}) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof estimate>>>();
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      estimate(project).then(value => { if (active) setResult(value); });
    }, 120);
    return () => { active = false; clearTimeout(timer); };
  }, [project]);
  return <details className="exportSize" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
  }} onKeyDown={e => { if (e.key === "Escape") e.currentTarget.open = false; }}>
    <summary>Export assets &amp; config · {result ?
      (result.missing ? "Partial ≥ " : "≈ ") + format(result.total) : "Measuring…"}</summary>
    {result && <div>
      <strong>Estimated game content</strong>
      {Object.entries(result.rows).map(([name, size]) =>
        <span key={name}>{name}<b>{format(size)}</b></span>)}
      {!!result.missing && <p role="status">{result.missing} file(s) could not be measured. Total is incomplete.</p>}
      Each used file counts once. Includes visible UI and enabled audio. Excludes editor thumbnails, runtime code, compression and packaging.
    </div>}
  </details>;
}

