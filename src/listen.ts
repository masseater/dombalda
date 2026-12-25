import { Match } from "#/reel/index.ts";
import type { Card, Trial } from "#/reel/index.ts";
import { TICKS } from "#/rules/index.ts";
import { Sound } from "#/sound/index.ts";
import type { Bite } from "#/sound/index.ts";
import { Stage } from "#/stage/index.ts";

const RATE = 48_000;
const QUANTUM = 128;
const WARM = 60;
const VIEW = [320, 180] as const;

interface Wish {
  card?: Card;
  trial?: Trial;
  you: number;
  from: number;
  secs: number;
  fps: number;
  music: number;
  effects: number;
}

interface Moment {
  at: number;
  tick: number;
  phase: string;
  cues: string[];
  bites: Bite[];
}

function wavOf(buffer: AudioBuffer): Blob {
  const sides = [buffer.getChannelData(0), buffer.getChannelData(1)] as const;
  const data = new Float32Array(buffer.length * 2);
  for (let at = 0; at < buffer.length; at++) {
    data[at * 2] = sides[0][at]!;
    data[at * 2 + 1] = sides[1][at]!;
  }
  const head = new DataView(new ArrayBuffer(44));
  const write = (at: number, text: string) => {
    for (let step = 0; step < text.length; step++) head.setUint8(at + step, text.charCodeAt(step));
  };
  write(0, "RIFF");
  head.setUint32(4, 36 + data.byteLength, true);
  write(8, "WAVEfmt ");
  head.setUint32(16, 16, true);
  head.setUint16(20, 3, true);
  head.setUint16(22, 2, true);
  head.setUint32(24, RATE, true);
  head.setUint32(28, RATE * 8, true);
  head.setUint16(32, 8, true);
  head.setUint16(34, 32, true);
  write(36, "data");
  head.setUint32(40, data.byteLength, true);
  return new Blob([head.buffer, data.buffer], { type: "audio/wav" });
}

class Recital {
  readonly moments: Moment[] = [];
  readonly sound: Sound;
  readonly #stage: Stage;
  readonly #match: Match;
  readonly #you: number;
  #bites: Bite[] = [];
  #share = 1;

  constructor(stage: Stage, match: Match, you: number, context: BaseAudioContext) {
    this.#stage = stage;
    this.#match = match;
    this.#you = you;
    this.sound = new Sound(
      () => context,
      (bite) => this.#bites.push(bite),
    );
  }

  seek(tick: number): void {
    while (this.#match.now.tick < tick) this.#match.step();
    this.#stage.reset(this.#match.now);
  }

  frame(at: number, secs: number): void {
    const [match, stage, you] = [this.#match, this.#stage, this.#you];
    const cues = [];
    this.#share += secs * TICKS;
    while (this.#share > 1.001) {
      const fresh = match.step();
      stage.play(fresh, match.now);
      cues.push(...fresh);
      this.#share -= 1;
    }
    const { was, now } = match;
    const { prey } = now.heroes[you]!;
    stage.show({ was, now, share: this.#share }, secs, you, prey < 16 ? prey : null);
    this.sound.hear({ now, you, cues }, stage.ear);
    this.sound.step();
    const told = cues.map((cue) => JSON.stringify(cue));
    const { phase } = now.flow;
    this.moments.push({ at, tick: now.tick, phase, cues: told, bites: this.#bites });
    this.#bites = [];
  }
}

async function recite(wish: Wish): Promise<Moment[]> {
  const { you, from, secs, fps } = wish;
  const match = wish.trial ? Match.trial(wish.trial) : Match.of(wish.card!);
  const canvas = document.querySelector("canvas")!;
  const stage = await Stage.open(canvas, VIEW, match.now.heroes[you]!.side, "low");
  const warm = Math.min(from, WARM);
  const whole = warm / TICKS + secs;
  const offline = new OfflineAudioContext(2, Math.ceil(whole * RATE), RATE);
  const recital = new Recital(stage, match, you, offline);
  const { sound } = recital;
  recital.seek(from - warm);
  sound.level("music", wish.music);
  sound.level("effects", wish.effects);
  sound.wake();
  sound.enter("match");
  await sound.stocked();
  const pause = async (index: number): Promise<void> => {
    const at = (Math.round((index * RATE) / fps / QUANTUM) * QUANTUM) / RATE;
    if (at >= whole) return;
    await offline.suspend(at);
    recital.frame(at - warm / TICKS, 1 / fps);
    await sound.stocked();
    const next = pause(index + 1);
    void offline.resume();
    await next;
  };
  recital.frame(-warm / TICKS, 1 / fps);
  void pause(1);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(wavOf(await offline.startRendering()));
  link.download = "heard.wav";
  link.click();
  return recital.moments;
}

Object.assign(window, { recite });
