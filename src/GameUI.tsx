import { useEffect, useState, type CSSProperties } from "react";
import { LocalImage } from "./LocalImage";
import {
  destination,
  effects,
  formatText,
  images,
  parts,
  type Screen,
} from "./ui";
import type { Phase } from "./runtime";
import type { Project } from "./project";
import "./gameUI.css";

type Burst = {
  id: number;
  x: number;
  y: number;
  items: string[];
  delta: number;
};
export type Feedback = {
  phase: Phase;
  coins: number;
  row: number;
  moved: boolean;
  bursts: Burst[];
};
export const initialFeedback: Feedback = {
  phase: "playing",
  coins: 0,
  row: 0,
  moved: false,
  bursts: [],
};
const reasons = {
  hit: "Traffic trouble!",
  water: "Into the water!",
  sweptAway: "Swept away!",
  playing: "",
  finished: "",
};
const source = (file: string) => import.meta.env.BASE_URL + "assets/ui/" + file;

export function GameUI({
  p,
  preview,
  selected,
  feedback,
  paused,
  toggle,
  restart,
  remove,
}: {
  p: Project;
  preview?: Screen;
  selected?: string;
  feedback: Feedback;
  paused: boolean;
  toggle?: () => void;
  restart?: () => void;
  remove: (id: number) => void;
}) {
  const { phase, row, moved, bursts } = feedback;
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    if (phase === "playing") return;
    const timer = setTimeout(() => setEnded(true), 750);
    return () => clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    // Warm the short-lived effects before the first hop.
    if (!preview)
      for (const e of p.ui)
        if (e.visible && images.includes(e.image))
          new Image().src = source(e.image);
  }, [p.ui, preview]);
  const screen =
    preview ??
    (!ended ? "Gameplay" : phase === "finished" ? "Victory" : "Failure");
  const progress = preview
    ? screen === "Victory"
      ? 100
      : 60
    : (100 * row) / Math.max(1, p.lanes.length - 1);
  const values = {
    progress: Math.round(progress),
    coins: preview ? 5 : feedback.coins,
    bonus: p.bonusReward,
    reason: preview ? reasons.hit : reasons[phase],
    delta: 1,
  };
  const showPause = paused || selected === "resume";
  const counter = p.ui.find((e) => e.id === "coins")!;
  const actions: Record<string, (() => void) | undefined> = {
    pause: phase === "playing" && !paused ? toggle : undefined,
    resume: toggle,
    retry: restart,
    play:
      restart &&
      (() => {
        const url = destination(p.playUrl);
        if (url) window.location.assign(url);
        else restart();
      }),
  };
  function renderPart(index: number, burst?: Burst) {
    const e = p.ui[index],
      { id, image } = e;
    if (
      (id === "resume" && !showPause) ||
      !e.visible ||
      parts[index].screen !== screen
    )
      return null;
    if (effects.includes(id) && !burst && selected !== id) return null;
    if ((id === "hand" || id === "hint") && moved) return null;
    const x = e.x + (burst ? burst.x - 50 : 0),
      y = e.y + (burst ? burst.y - 65 : 0);
    const dx =
        counter.x -
        (counter.image === "coin_counter.png" ? 8 * counter.scale : 0) -
        x,
      dy = ((counter.y - y) * 16) / 9;
    const style = {
      left: x + "%",
      top: y + "%",
      width: parts[index].width * e.scale + "%",
      color: e.color,
      fontSize: (e.fontSize * e.scale) / 3.6 + "cqw",
      ...(id === "trail" && {
        "--dx": dx + "cqw",
        "--dy": dy + "cqw",
        "--angle": Math.atan2(dy, dx) + "rad",
      }),
      ...(id === "score" && y < 14 && { "--rise": "10cqw" }),
      "--progress": progress + "%",
    } as CSSProperties;
    const text = formatText(e.text, { ...values, delta: burst?.delta ?? 1 });
    const action = actions[id];
    const art = (
      <>
        {image &&
          (images.includes(image) ? (
            <img draggable={false} src={source(image)} alt="" />
          ) : (
            <LocalImage key={image} id={image} />
          ))}
        {text && <span>{text}</span>}
      </>
    );
    return (
      <div key={id} data-part={id} className="gamePart" style={style}>
        {action ? (
          <button
            aria-label={id === "pause" ? "Pause" : text || parts[index].name}
            onClick={action}
          >
            {art}
          </button>
        ) : (
          <div>{art}</div>
        )}
      </div>
    );
  }
  return (
    <div
      className={"gameUI " + screen + (paused ? " paused" : "")}
      aria-label={screen}
    >
      {p.ui.map((_, i) => renderPart(i))}
      {screen === "Gameplay" &&
        bursts.map((b) => (
          <div
            key={b.id}
            className="burst"
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget) remove(b.id);
            }}
          >
            {b.items.map((id) =>
              renderPart(
                p.ui.findIndex((e) => e.id === id),
                b,
              ),
            )}
          </div>
        ))}
      {showPause && <div className="pauseShade" onClick={toggle} />}
    </div>
  );
}
