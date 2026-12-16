import { fileFor } from "./assets";
import { gain, soundIds, sounds, type Mix, type Sound } from "./audioConfig";
import type { GameRun } from "./runtime";

// One user-activated context per session. Closing it cancels pending playback too.
export class StudioAudio {
  private context = new AudioContext();
  private buffers = new Map<Sound, Promise<AudioBuffer | undefined>>();
  private voices = new Map<Sound, AudioBufferSourceNode>();
  private ducked = false;
  private lastJump: GameRun["jump"] = null;
  private sequence = 0;

  constructor(
    private mix: Mix,
    private error: (message: string) => void,
  ) {
    this.pause(false);
  }
  pause(paused: boolean) {
    const ctx = this.context;
    if (ctx.state === "closed") return;
    void (paused ? ctx.suspend() : ctx.resume()).catch(() => {
      if (ctx.state !== "closed")
        this.error("Could not change audio playback.");
    });
  }
  close() {
    this.sequence++;
    for (const source of this.voices.values()) source.stop();
    this.voices.clear();
    if (this.context.state !== "closed") void this.context.close();
  }
  private async load(id: Sound) {
    try {
      const file = this.mix.tracks[id].file;
      const blob = file
        ? await fileFor(file)
        : await (
            await fetch(
              import.meta.env.BASE_URL + "assets/audio/" + id + ".wav",
            )
          ).blob();
      return await this.context.decodeAudioData(await blob.arrayBuffer());
    } catch {
      if (this.context.state !== "closed")
        this.error(
          "Cannot play " + sounds[id] + ". Replace or reset this sound.",
        );
    }
  }
  private volumes = new Map<Sound, GainNode>();
  update(mix: Mix) {
    const old = this.mix;
    this.mix = mix;
    for (const id of this.buffers.keys()) {
      if (old.tracks[id].file === mix.tracks[id].file) continue;
      this.voices.get(id)?.stop();
      this.buffers.set(id, this.load(id));
      if (id === "music") void this.play(id, true);
    }
    for (const [id, node] of this.volumes)
      node.gain.setTargetAtTime(
        gain(mix, id, this.ducked),
        this.context.currentTime,
        0.025,
      );
  }
  start() {
    for (const id of soundIds) this.buffers.set(id, this.load(id));
    void this.play("music", true);
  }
  private async play(id: Sound, loop = false) {
    if (!loop && !gain(this.mix, id)) return;
    const token = id === "music" ? 0 : ++this.sequence;
    const pending = this.buffers.get(id) ?? this.load(id);
    const buffer = await pending;
    if (this.buffers.has(id) && this.buffers.get(id) !== pending) return;
    const ctx = this.context;
    if (!buffer || ctx.state === "closed" || (token && token !== this.sequence))
      return;
    for (const [key, old] of this.voices)
      if (key === id || (key !== "music" && id !== "music")) old.stop();
    const source = ctx.createBufferSource();
    const volume = ctx.createGain();
    volume.gain.value = gain(this.mix, id, this.ducked);
    this.volumes.set(id, volume);
    source.buffer = buffer;
    source.loop = loop;
    source.connect(volume).connect(ctx.destination);
    this.voices.set(id, source);
    await new Promise<void>((resolve) => {
      source.onended = () => {
        if (this.voices.get(id) === source) {
          this.voices.delete(id);
          this.volumes.delete(id);
        }
        resolve();
      };
      source.start();
    });
  }
  preview(id: Sound) {
    return this.play(id);
  }

  frame(run: GameRun, landed: boolean, coins: number) {
    const started = run.jump && run.jump !== this.lastJump;
    this.lastJump = run.jump;
    if (this.ducked) return;
    if (run.phase !== "playing") {
      this.ducked = true;
      this.update(this.mix);
      const won = run.phase === "finished";
      const impact = won
        ? coins
          ? "coin"
          : undefined
        : run.phase === "hit"
          ? "hit"
          : "splash";
      void this.finish(impact, won ? "victory" : "failure");
    } else if (coins) void this.play("coin");
    else if (started) void this.play("jump");
    else if (landed && run.project.lanes[run.row].type === "River")
      void this.play("log");
  }
  private async finish(impact: Sound | undefined, result: Sound) {
    if (impact) await this.play(impact);
    if (this.context.state !== "closed") await this.play(result);
  }
}
