import { gap } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import { Broadcast } from "#/reel/index.ts";
import type { Match } from "#/reel/index.ts";
import { TICKS } from "#/rules/index.ts";
import { Sound } from "#/sound/index.ts";
import type { Bite } from "#/sound/index.ts";

const RATE = 48_000;
const QUANTUM = 128;
const VIEW = 24;

interface Wish extends Match {
  from: number;
  secs: number;
  music: number;
  effects: number;
}

interface Moment {
  at: number;
  score: string;
  share: number;
  done: number;
  phase: string;
  cues: string[];
  bites: Bite[];
}

function earAt(scene: Scene) {
  const here = scene.me ?? { x: 0, z: 0 };
  return {
    project: (x: number, _: number, z: number) => ({
      x: ((x - here.x) / VIEW + 0.5) * window.innerWidth,
      y: ((z - here.z) / VIEW + 0.5) * window.innerHeight,
      seen: gap(x, z, here.x, here.z) < VIEW,
    }),
  };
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

async function recite({ from, secs, music, effects, ...match }: Wish): Promise<Moment[]> {
  const broadcast = new Broadcast(match);
  const offline = new OfflineAudioContext(2, secs * RATE, RATE);
  let bites: Bite[] = [];
  const sound = new Sound(
    () => offline,
    (bite) => bites.push(bite),
  );
  sound.level("music", music);
  sound.level("effects", effects);
  sound.wake();
  sound.enter("match");
  await sound.stocked();
  const moments: Moment[] = [];
  let tick = -1;
  let billed = false;
  const step = (now: number) => {
    let over = false;
    for (let next = Math.floor(now * TICKS); tick < next;) {
      tick += 1;
      broadcast.beat((from + tick / TICKS) * 1000);
    }
    const scene = broadcast.session.frame((from + now) * 1000);
    if (scene) {
      sound.hear(scene, earAt(scene));
      over = scene.flow.phase === "over";
      moments.push({
        at: now,
        score: sound.score,
        share: scene.flow.share,
        done: scene.me?.done ?? 0,
        phase: scene.flow.phase,
        cues: scene.cues.map((cue) => JSON.stringify(cue)),
        bites,
      });
      bites = [];
      if (over && !billed) sound.enter("receipt");
      billed = over;
    }
    sound.step();
  };
  for (let past = 0; past < from * TICKS; past++) {
    broadcast.beat((past * 1000) / TICKS);
    broadcast.session.frame((past * 1000) / TICKS);
  }
  const pause = async (index: number): Promise<void> => {
    const at = (Math.ceil((index * RATE) / TICKS / QUANTUM) * QUANTUM) / RATE;
    if (at >= secs) return;
    await offline.suspend(at);
    step(at);
    await sound.stocked();
    const next = pause(index + 1);
    void offline.resume();
    await next;
  };
  step(0);
  await sound.stocked();
  void pause(1);
  const heard = await offline.startRendering();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(wavOf(heard));
  link.download = "match.wav";
  link.click();
  return moments;
}

Object.assign(window, { recite });
