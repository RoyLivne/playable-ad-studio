export const sounds = {
  music: "Background music",
  jump: "Jump",
  coin: "Coin pickup",
  log: "Log landing",
  hit: "Vehicle collision",
  splash: "Water splash",
  victory: "Victory",
  failure: "Failure",
};
export type Sound = keyof typeof sounds;
export const soundIds = Object.keys(sounds) as Sound[];
export type Track = {
  enabled: boolean;
  volume: number;
  file?: string;
  name?: string;
};
export type Mix = { music: number; sfx: number; tracks: Record<Sound, Track> };

export function defaultAudio(): Mix {
  return {
    music: 25,
    sfx: 65,
    tracks: Object.fromEntries(
      soundIds.map((id) => [id, { enabled: true, volume: 100 }]),
    ) as Mix["tracks"],
  };
}

function percent(n: number) {
  return Number.isFinite(n) && n >= 0 && n <= 100;
}
export function validAudio(m: Mix) {
  return (
    !!m &&
    percent(m.music) &&
    percent(m.sfx) &&
    soundIds.every((id) => {
      const t = m.tracks?.[id];
      return (
        t &&
        typeof t.enabled === "boolean" &&
        percent(t.volume) &&
        (t.file === undefined ||
          (typeof t.file === "string" &&
            /^audio-[a-f0-9-]+$/i.test(t.file) &&
            typeof t.name === "string"))
      );
    })
  );
}

export function gain(m: Mix, id: Sound, duck = false) {
  const t = m.tracks[id];
  const master = id === "music" ? m.music * (duck ? 0.25 : 1) : m.sfx;
  return t.enabled ? (master * t.volume) / 10000 : 0;
}
