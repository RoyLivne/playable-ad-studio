import { useEffect, useRef, useState } from "react";
import { Section, type Edit } from "./Panels";
import {
  defaultAudio,
  sounds,
  soundIds,
  type Sound,
  type Mix,
  type Track,
} from "./audioConfig";
import { StudioAudio } from "./audio";
import { saveFile } from "./assets";
import { uid } from "./project";

function Volume({
  label,
  value,
  change,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
}) {
  return (
    <label className="field">
      {label} · {value}%
      <input
        type="range"
        min="0"
        max="100"
        value={value}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
    </label>
  );
}

export function AudioPanel({
  mix,
  edit,
  error,
  playing,
}: {
  mix: Mix;
  edit: Edit;
  error: (s: string) => void;
  playing: boolean;
}) {
  const player = useRef<StudioAudio | null>(null);
  const [active, setActive] = useState<Sound>();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  function stop() {
    player.current?.close();
    player.current = null;
    setActive(undefined);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      player.current?.close();
      player.current = null;
    };
  }, []);
  useEffect(() => {
    if (playing) stop();
  }, [playing]);
  useEffect(() => player.current?.update(mix), [mix]);
  function patch(id: Sound, values: Partial<Track>) {
    edit((p) => ({
      ...p,
      audio: {
        ...p.audio,
        tracks: {
          ...p.audio.tracks,
          [id]: { ...p.audio.tracks[id], ...values },
        },
      },
    }));
  }
  async function replace(id: Sound, file: File) {
    stop();
    setBusy(true);
    try {
      const context = new OfflineAudioContext(1, 1, 44100);
      await context.decodeAudioData(await file.arrayBuffer());
      const key = "audio-" + uid();
      await saveFile(key, file);
      if (mounted.current) patch(id, { file: key, name: file.name });
    } catch {
      error("Could not decode or store this sound. Try a WAV or MP3 file.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function preview(id: Sound) {
    stop();
    if (active === id) return;
    if (!window.AudioContext)
      return error("Audio unavailable in this browser.");
    const session = new StudioAudio(mix, error);
    player.current = session;
    setActive(id);
    await session.preview(id);
    if (player.current === session) stop();
  }
  return (
    <>
      <Section title="Master volume">
        {(["music", "sfx"] as const).map((key) => (
          <Volume
            key={key}
            label={key === "music" ? "Music" : "SFX"}
            value={mix[key]}
            change={(n) =>
              edit((p) => ({ ...p, audio: { ...p.audio, [key]: n } }))
            }
          />
        ))}
        <button
          disabled={busy}
          onClick={() => {
            stop();
            edit((p) => ({ ...p, audio: defaultAudio() }));
          }}
        >
          Restore default audio
        </button>
        {playing && <small>Stop Play Mode to preview sounds.</small>}
      </Section>
      {soundIds.map((id) => {
        const track = mix.tracks[id];
        return (
          <Section key={id} title={sounds[id]}>
            <label className="row">
              <input
                type="checkbox"
                checked={track.enabled}
                onChange={(e) => {
                  if (active === id) stop();
                  patch(id, { enabled: e.target.checked });
                }}
              />{" "}
              Enabled
            </label>
            <small style={{ overflowWrap: "anywhere" }}>
              {track.name ?? id + ".wav"}
            </small>
            <Volume
              label="Volume"
              value={track.volume}
              change={(volume) => patch(id, { volume })}
            />
            <div className="row">
              <button
                disabled={playing || !track.enabled || busy}
                onClick={() => preview(id)}
              >
                {active === id ? "Stop" : "Preview"}
              </button>
              <button
                disabled={busy}
                onClick={(e) =>
                  (
                    e.currentTarget.nextElementSibling as HTMLInputElement
                  ).click()
                }
              >
                Replace
              </button>
              <input
                hidden
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void replace(id, file);
                }}
              />
              {track.file && (
                <button
                  disabled={busy}
                  onClick={() => {
                    stop();
                    patch(id, { file: undefined, name: undefined });
                  }}
                >
                  Reset
                </button>
              )}
            </div>
          </Section>
        );
      })}
    </>
  );
}
