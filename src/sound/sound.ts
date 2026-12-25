import { clamp } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import { MARK } from "#/rules/index.ts";
import type { Cue } from "#/rules/index.ts";
import type { Eye } from "#/stage/index.ts";
import { Feeler } from "./feeler.ts";
import { Maestro } from "./maestro.ts";
import type { Place } from "./maestro.ts";
import { Pantry } from "./pantry.ts";
import { Rig } from "./rig.ts";
import type { Bus } from "./rig.ts";

export type Tap =
  | "press"
  | "pick"
  | "ready"
  | "back"
  | "deny"
  | "join"
  | "count"
  | "print"
  | "stamp";

const TAPS: Record<Tap, number> = {
  press: 520,
  pick: 620,
  ready: 780,
  back: 390,
  deny: 240,
  join: 700,
  count: 460,
  print: 900,
  stamp: 200,
};

interface Voice {
  gain: number;
  pan: number;
  at: number;
}

const EVERY = 60;
const GESTURES = ["pointerup", "touchend", "click", "keydown"] as const;

export class Sound {
  readonly #open: () => BaseAudioContext;
  readonly #pantry = new Pantry();
  readonly #feeler = new Feeler();
  readonly #share: Record<Bus, number> = { music: 1, effects: 1 };
  readonly #last = new Map<string, number>();
  #context: BaseAudioContext | undefined;
  #rig: Rig | undefined;
  #maestro: Maestro | undefined;
  #out: GainNode | undefined;
  #noise: AudioBuffer | undefined;
  #boil: GainNode | undefined;
  #place: Place = "front";

  constructor(
    open: () => BaseAudioContext = () => new AudioContext({ latencyHint: "interactive" }),
  ) {
    this.#open = open;
    void this.#pantry.want("front");
    for (const name of GESTURES)
      window.addEventListener(name, () => this.wake(), { capture: true, passive: true });
    setInterval(() => this.step(), EVERY);
  }

  wake(): void {
    if (this.#context) {
      if (this.#context instanceof AudioContext) void this.#context.resume();
      return;
    }
    const session = "audioSession" in navigator ? navigator.audioSession : undefined;
    if (session) (session as { type: string }).type = "playback";
    const context = this.#open();
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = noise.getChannelData(0);
    let seed = 7;
    for (let at = 0; at < data.length; at++) {
      seed = (seed * 16807) % 2147483647;
      data[at] = (seed / 2147483647) * 2 - 1;
    }
    this.#context = context;
    this.#rig = new Rig(context);
    this.#maestro = new Maestro(this.#rig, this.#pantry);
    this.#out = this.#rig.front;
    this.#noise = noise;
    this.#mix();
    this.#maestro.enter(this.#place);
    this.#simmer();
  }

  step(): void {
    if (this.#context?.state === "running" || this.#context instanceof OfflineAudioContext)
      this.#maestro?.step();
  }

  stocked(): Promise<void> {
    return this.#pantry.settled();
  }

  get score(): string {
    return this.#maestro?.score ?? "";
  }

  #mix(): void {
    for (const bus of ["music", "effects"] as const) this.#rig?.level(bus, this.#share[bus]);
  }

  level(bus: Bus, share: number): void {
    this.#share[bus] = share;
    this.#mix();
  }

  #simmer(): void {
    const context = this.#context!;
    const source = context.createBufferSource();
    source.buffer = this.#noise!;
    source.loop = true;
    source.playbackRate.value = 0.55;
    const low = context.createBiquadFilter();
    low.type = "bandpass";
    low.frequency.value = 420;
    low.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(low).connect(gain).connect(this.#out!);
    source.start();
    this.#boil = gain;
  }

  #tone(voice: Voice, from: number, to: number, secs: number, shape: OscillatorType): void {
    const context = this.#context!;
    const tone = context.createOscillator();
    tone.type = shape;
    tone.frequency.setValueAtTime(from, voice.at);
    tone.frequency.exponentialRampToValueAtTime(Math.max(20, to), voice.at + secs);
    this.#shape(tone, voice, secs);
    tone.start(voice.at);
    tone.stop(voice.at + secs + 0.02);
  }

  #hiss(voice: Voice, from: number, to: number, secs: number, sharp: number): void {
    const context = this.#context!;
    const source = context.createBufferSource();
    source.buffer = this.#noise!;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = sharp;
    filter.frequency.setValueAtTime(from, voice.at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), voice.at + secs);
    source.connect(filter);
    this.#shape(filter, voice, secs);
    source.start(voice.at, Math.random() * 1.5, secs + 0.05);
  }

  #shape(node: AudioNode, voice: Voice, secs: number): void {
    const context = this.#context!;
    const gain = context.createGain();
    gain.gain.setValueAtTime(voice.gain, voice.at);
    gain.gain.exponentialRampToValueAtTime(0.0006, voice.at + secs);
    const pan = context.createStereoPanner();
    pan.pan.value = voice.pan;
    node.connect(gain).connect(pan).connect(this.#out!);
  }

  #wood(voice: Voice, pitch: number): void {
    this.#tone(voice, pitch, pitch * 0.92, 0.09, "triangle");
    this.#tone({ ...voice, gain: voice.gain * 0.4 }, pitch * 2.76, pitch * 2.6, 0.04, "sine");
  }

  #plop(voice: Voice, size: number): void {
    this.#tone(voice, 190 / size, 620 / size, 0.1 + size * 0.05, "sine");
    this.#hiss({ ...voice, gain: voice.gain * 0.5 }, 2400 / size, 500, 0.14 + size * 0.1, 0.9);
  }

  #drum(voice: Voice, deep: number): void {
    this.#tone(voice, 150 * deep, 46 * deep, 0.42, "sine");
    this.#hiss({ ...voice, gain: voice.gain * 0.35 }, 900, 200, 0.08, 0.7);
  }

  #allowed(name: string, wait: number): boolean {
    const now = this.#context!.currentTime;
    if (now - (this.#last.get(name) ?? -1) < wait) return false;
    this.#last.set(name, now);
    return true;
  }

  #voice(x: number, z: number, ear: Pick<Eye, "project">, gain: number): Voice {
    const spot = ear.project(x, 0, z);
    const wide = window.innerWidth;
    const off = (spot.x / wide) * 2 - 1;
    const far = Math.max(0, Math.abs(off) - 1) + (spot.seen ? 0 : 0.6);
    return {
      gain: gain * clamp(1 - far * 0.7, 0, 1),
      pan: clamp(off * 0.7, -0.9, 0.9),
      at: this.#context!.currentTime,
    };
  }

  #cue(cue: Cue, scene: Scene, ear: Pick<Eye, "project">): void {
    const own = "by" in cue && cue.by === scene.you;
    const mine = "to" in cue && cue.to === scene.you;
    if (cue.kind === "hit") {
      if (!own && !mine && !this.#allowed("hit", 0.05)) return;
      const voice = this.#voice(cue.x, cue.z, ear, own || mine ? 0.42 : 0.12);
      if (voice.gain < 0.01) return;
      this.#wood(voice, cue.heavy ? 260 : 410 + Math.random() * 60);
      if (cue.heavy) this.#drum({ ...voice, gain: voice.gain * 0.9 }, 1.1);
    } else if (cue.kind === "splash") {
      if (this.#allowed("splash", 0.04))
        this.#plop(this.#voice(cue.x, cue.z, ear, 0.3), clamp(cue.size / 2.4, 0.7, 2));
    } else if (cue.kind === "pop") {
      if (this.#allowed("pop", 0.03)) this.#plop(this.#voice(cue.x, cue.z, ear, 0.24), 0.7);
    } else if (cue.kind === "release") {
      const voice = this.#voice(cue.x, cue.z, ear, own ? 0.3 : 0.16);
      if (cue.act === "attack") this.#hiss(voice, 700, 2600, 0.11, 1.4);
      else if (cue.act === "dive") this.#plop(voice, 1.3);
      else if (cue.act === "ult") this.#drum({ ...voice, gain: 0.7 }, 0.8);
      else this.#hiss(voice, 400, 3200, 0.22, 1.1);
    } else if (cue.kind === "fall") {
      this.#drum(this.#voice(cue.x, cue.z, ear, 0.8), 0.7);
      this.#plop(this.#voice(cue.x, cue.z, ear, 0.5), 2);
    } else if (cue.kind === "done" && mine) {
      const at = this.#context!.currentTime;
      const notes = cue.done === "prime" ? [784, 988, 1175] : cue.done === "over" ? [330, 277] : [];
      notes.forEach((note, step) => {
        this.#tone({ gain: 0.2, pan: 0, at: at + step * 0.09 }, note, note, 0.34, "triangle");
      });
    } else if (cue.kind === "level" && mine) {
      const at = this.#context!.currentTime;
      [659, 880].forEach((note, step) => {
        this.#tone({ gain: 0.14, pan: 0, at: at + step * 0.07 }, note, note, 0.26, "triangle");
      });
    } else if (cue.kind === "hashi") {
      const voice = this.#voice(cue.x, cue.z, ear, 0.6);
      if (cue.stage === "seek" || cue.stage === "lock") {
        this.#wood(voice, 720);
        this.#wood({ ...voice, at: voice.at + 0.12 }, 720);
      } else if (cue.stage === "snap") {
        this.#wood({ ...voice, gain: 0.8 }, 520);
        this.#plop(voice, 2);
      }
    } else if (cue.kind === "break")
      this.#drum({ gain: 1, pan: 0, at: this.#context!.currentTime }, 0.6);
    else if (cue.kind === "phase") {
      const at = this.#context!.currentTime;
      for (const step of [0, 0.22, 0.38]) this.#drum({ gain: 0.7, pan: 0, at: at + step }, 0.9);
    }
  }

  hear(scene: Scene, ear: Pick<Eye, "project">): void {
    if (!this.#context || !this.#maestro) return;
    this.#maestro.hear(scene, this.#feeler.feel(scene));
    for (const cue of scene.cues) this.#cue(cue, scene, ear);
    if (this.#place !== "match") return;
    const under = scene.me && scene.me.marks & MARK.dive ? 0.02 : 0.05;
    this.#boil!.gain.setTargetAtTime(
      scene.flow.phase === "shime" ? under * 2.2 : under,
      this.#context.currentTime,
      0.2,
    );
  }

  enter(place: Place): void {
    this.#place = place;
    this.#maestro?.enter(place);
    if (this.#context && place !== "match")
      this.#boil!.gain.setTargetAtTime(0, this.#context.currentTime, 0.3);
  }

  tap(tap: Tap): void {
    if (!this.#context) return;
    const voice = { gain: 0.22, pan: 0, at: this.#context.currentTime };
    this.#wood(voice, TAPS[tap]);
  }

  hush(on: boolean): void {
    if (!(this.#context instanceof AudioContext)) return;
    if (on) void this.#context.suspend();
    else void this.#context.resume();
  }
}
