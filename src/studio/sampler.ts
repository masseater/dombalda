import { basename } from "node:path";
import { jarPath, recordings } from "./larder.ts";
import type { LineId } from "./lines.ts";
import type { CaseId, JarId } from "./shelf.ts";
import { middle, strayOf, strength, strikeOf, takeFrom } from "./takes.ts";
import type { Take } from "./takes.ts";
import { gainOf, lengthOf, RATE } from "./wave.ts";
import type { Wave } from "./wave.ts";

export interface Note {
  at: number;
  secs: number;
  pitch: number;
  force: number;
}

export interface Player {
  play(onto: Wave, note: Note, gain: number): void;
}

const ARMS = 12;
const STEPS = 512;
const REACH = ARMS * 2;
const SINC = Float32Array.from({ length: (STEPS + 1) * REACH }, (_, at) => {
  const phase = Math.floor(at / REACH) / STEPS;
  const x = (at % REACH) - ARMS + 1 - phase;
  if (Math.abs(x) >= ARMS) return 0;
  const window =
    0.42 + 0.5 * Math.cos((Math.PI * x) / ARMS) + 0.08 * Math.cos((2 * Math.PI * x) / ARMS);
  return (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * window;
});

export function read(data: Float32Array, spot: number): number {
  const whole = Math.floor(spot);
  const row = Math.round((spot - whole) * STEPS) * REACH;
  let sum = 0;
  for (let tap = 0; tap < REACH; tap++)
    sum += (data[whole + tap - ARMS + 1] ?? 0) * SINC[row + tap]!;
  return sum;
}

export interface Pour {
  at: number;
  from: number;
  speed: number;
  span: number;
  gain: number;
  into?: number;
  out: number;
  width?: number;
}

export function pour(onto: Wave, take: Take, plan: Pour): void {
  const { at, from, speed, span, gain, into = 0.002, out, width = 1 } = plan;
  const step = (speed * take.rate) / RATE;
  const [left, right] = take.wave;
  const mono = left === right || width === 0;
  const count = Math.min(
    Math.round((span + out) * RATE),
    Math.floor((lengthOf(take.wave) - from) / step),
    lengthOf(onto) - Math.ceil(at),
  );
  const rise = Math.max(1, into * RATE);
  const hold = span * RATE;
  const fall = Math.max(1, out * RATE);
  const first = Math.ceil(at);
  const slip = first - at;
  for (let done = Math.max(0, -first); done < count; done++) {
    const spot = from + (done + slip) * step;
    const open = done < rise ? Math.sin((done / rise) * (Math.PI / 2)) ** 2 : 1;
    const shut = done > hold ? Math.max(0, 1 - (done - hold) / fall) ** 2.2 : 1;
    const loud = gain * open * shut;
    const a = read(left, spot);
    const b = mono ? a : read(right, spot);
    const mid = (a + b) / 2;
    const side = ((a - b) / 2) * width;
    onto[0][first + done]! += (mid + side) * loud;
    onto[1][first + done]! += (mid - side) * loud;
  }
}

const TONES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const WORDS: Record<string, number> = {
  ppp: 0.1,
  pp: 0.2,
  p: 0.35,
  soft: 0.3,
  mp: 0.5,
  med: 0.6,
  medium: 0.6,
  mf: 0.65,
  f: 0.85,
  loud: 0.95,
  ff: 1,
  fff: 1.05,
};

function spelled(name: string): { pitch: number; force: number } {
  let pitch = Number.NaN;
  let force = Number.NaN;
  for (const word of name.replace(/\.wav$/, "").split("_")) {
    const tone = /^([A-Ga-g])(#?)(-?\d)$/.exec(word);
    if (tone)
      pitch = TONES[tone[1]!.toLowerCase()]! + (tone[2] ? 1 : 0) + Number(tone[3]) * 12 + 24;
    const layer = /^vl?(\d)$/.exec(word);
    if (layer) force = Number(layer[1]) / 10;
    const plain = word.replace(/\d$/, "");
    if (WORDS[plain] !== undefined) force = WORDS[plain];
  }
  return { pitch, force };
}

interface Shape {
  bar?: boolean;
  still?: boolean;
  width?: number;
  out?: number;
  ring?: number;
  punch?: number;
  even?: number;
  shift?: number;
}

export type Voicing = Shape &
  (
    | { from: CaseId; folder: string; like?: RegExp }
    | { jar: JarId | LineId; at: readonly number[]; pitch?: number }
  );

interface Zone {
  id: string;
  path: string;
  near?: number;
  pitch: number;
  force: number;
  open?: { take: Take; strike: number; stray: number; level: number };
}

const NEAR = 0.04;
const takes = new Map<string, Take>();

function kept(path: string): Take {
  const take = takes.get(path) ?? takeFrom(path);
  takes.set(path, take);
  return take;
}

export function recorded(jar: JarId | LineId): { data: Float32Array; rate: number } {
  const take = kept(jarPath(jar));
  return { data: middle(take), rate: take.rate };
}

function zonesOf(voicing: Voicing): Zone[] {
  if ("jar" in voicing) {
    const path = jarPath(voicing.jar);
    const pitch = voicing.pitch ?? Number.NaN;
    return voicing.at.map((near) => ({
      id: [path, near].join("@"),
      path,
      near,
      pitch,
      force: 1,
    }));
  }
  const zones = recordings(voicing.from, voicing.folder)
    .filter((path) => voicing.like?.test(basename(path)) ?? true)
    .map((path) => ({ id: path, path, ...spelled(basename(path)) }));
  const forces = [...new Set(zones.map((zone) => zone.force))]
    .filter((force) => !Number.isNaN(force))
    .sort((a, b) => a - b);
  return zones.map((zone) => ({
    ...zone,
    force: forces.length < 2 ? 1 : (forces.indexOf(zone.force) + 1) / forces.length,
  }));
}

export class Sampled implements Player {
  readonly #zones: Zone[];
  readonly #shape: Shape;
  readonly #still: boolean;
  readonly #turns = new Map<string, number>();

  constructor(voicing: Voicing) {
    this.#shape = voicing;
    this.#zones = zonesOf(voicing);
    this.#still = voicing.still ?? this.#zones.every((zone) => Number.isNaN(zone.pitch));
    if (this.#zones.length === 0) throw new Error("録音が1つも当てはまらない");
  }

  #zoneFor(pitch: number, force: number): Zone {
    const far = (zone: Zone) => (this.#still ? 0 : Math.abs(zone.pitch - pitch));
    const nearest = Math.min(...this.#zones.map(far));
    const close = this.#zones.filter((zone) => far(zone) <= nearest + 0.01);
    const layers = [...new Set(close.map((zone) => zone.force))].sort((a, b) => a - b);
    const layer = layers.find((each) => each >= force - 0.02) ?? layers.at(-1)!;
    const turns = close.filter((zone) => zone.force === layer);
    const turn = this.#turns.get(turns[0]!.id) ?? 0;
    this.#turns.set(turns[0]!.id, turn + 1);
    return turns[turn % turns.length]!;
  }

  #opened(zone: Zone): NonNullable<Zone["open"]> {
    if (zone.open) return zone.open;
    const take = kept(zone.path);
    const data = middle(take);
    const from =
      zone.near === undefined ? 0 : Math.round(Math.max(0, zone.near - NEAR) * take.rate);
    const within = zone.near === undefined ? 0.6 : NEAR * 2;
    const strike = from + strikeOf(data.subarray(from), take.rate, within);
    const { cents } = this.#still
      ? { cents: 0 }
      : strayOf(data, take.rate, strike, zone.pitch, this.#shape.bar ?? false);
    zone.open = {
      take,
      strike,
      stray: Math.max(-50, Math.min(50, cents)) / 100,
      level: strength(data, take.rate, strike),
    };
    return zone.open;
  }

  play(onto: Wave, { at, secs, pitch, force }: Note, gain: number): void {
    const { width = 0.6, out = 0.09, ring, punch = 0.004, even = 1, shift = 0 } = this.#shape;
    const zone = this.#zoneFor(pitch, force);
    const { take, strike, stray, level } = this.#opened(zone);
    const speed = 2 ** ((shift + (this.#still ? pitch : pitch - zone.pitch - stray)) / 12);
    const lead = Math.min(strike / take.rate, punch * 3) / speed;
    const leveled = level > 0 ? (0.1 / level) ** even : 1;
    pour(onto, take, {
      at: (at - lead) * RATE,
      from: strike - lead * speed * take.rate,
      speed,
      span: (ring ?? secs) + lead,
      gain: gain * gainOf(32 * Math.log10(Math.max(0.05, force))) * leveled,
      into: Math.min(punch, lead + 0.0005),
      out,
      width,
    });
  }
}

interface Layer {
  player: Player;
  db?: number;
  late?: number;
  shift?: number;
}

export class Stack implements Player {
  readonly #layers: readonly Layer[];

  constructor(layers: readonly Layer[]) {
    this.#layers = layers;
  }

  play(onto: Wave, note: Note, gain: number): void {
    for (const { player, db = 0, late = 0, shift = 0 } of this.#layers)
      player.play(
        onto,
        { ...note, at: note.at + late, pitch: note.pitch + shift },
        gain * gainOf(db),
      );
  }
}

export class Choice implements Player {
  readonly #players: readonly Player[];

  constructor(players: readonly Player[]) {
    this.#players = players;
  }

  play(onto: Wave, note: Note, gain: number): void {
    this.#players[note.pitch]?.play(onto, { ...note, pitch: 0 }, gain);
  }
}
