import {
  blank,
  crestOf,
  drive,
  gainOf,
  lay,
  limit,
  loudest,
  read,
  recorded,
  samples,
  strikeOf,
  sweep,
  tone,
} from "#/studio/index.ts";
import type { Band, JarId, Wave } from "#/studio/index.ts";

interface Piece {
  jar: JarId;
  at: number;
  pitch?: number;
}

export interface Cut extends Piece {
  secs: number;
  bend?: number;
  snap?: boolean;
  db?: number;
  late?: number;
  into?: number;
  out?: number;
  over?: number;
  under?: number;
  lift?: readonly [hz: number, db: number];
  grit?: number;
  growl?: Piece & { depth: number };
  mouth?: readonly [shut: number, open: number, end: number];
  swell?: number;
}

export interface Dish {
  layers: readonly Cut[];
  db?: number;
  dirt?: number;
  loop?: number;
  punch?: number;
}

const EVEN = 0.1;
const LOUD = -14;
const CEILING = -1.5;
const REACH = 0.1;
const FAINT = 0.02;
const BEFORE = 0.08;
const WITHIN = 0.3;
const LEAD = 0.002;
const OPENS = 0.3;
const LOWEST = 34;
const FIST = 0.035;

function startOf({ jar, at, snap }: Cut): number {
  if (!snap) return at;
  const { data, rate } = recorded(jar);
  const from = Math.max(0, at - BEFORE);
  const strike = strikeOf(data.subarray(Math.round(from * rate)), rate, WITHIN) / rate;
  return Math.max(0, from + strike - LEAD);
}

function cutFrom({ jar, pitch = 0 }: Piece, from: number, secs: number, bend = 0): Float32Array {
  const { data, rate } = recorded(jar);
  const count = samples(secs);
  const out = new Float32Array(count);
  let spot = from * rate;
  for (let step = 0; step < count; step++) {
    out[step] = read(data, spot);
    spot += (2 ** ((pitch + (bend * step) / count) / 12) * rate) / samples(1);
  }
  return out;
}

function bandsOf({ over, under, lift }: Cut): Band[] {
  const bands: Band[] = [];
  if (over !== undefined) bands.push({ kind: "high", hz: over });
  if (under !== undefined) bands.push({ kind: "low", hz: under });
  if (lift) bands.push({ kind: "bell", hz: lift[0], db: lift[1], q: 0.9 });
  return bands;
}

function fierceness(data: Float32Array): number {
  const span = samples(0.02);
  let most = 0;
  let sum = 0;
  for (let at = 0; at < data.length; at++) {
    sum += data[at]! ** 2 - (at >= span ? data[at - span]! ** 2 : 0);
    most = Math.max(most, sum / span);
  }
  return Math.sqrt(most);
}

function growled(data: Float32Array, growl: NonNullable<Cut["growl"]>): void {
  const { depth } = growl;
  const other = cutFrom(growl, growl.at, data.length / samples(1));
  const ease = 1 / samples(0.004);
  let held = 0;
  let most = 1e-6;
  const shape = other.map((value) => {
    held += (Math.abs(value) - held) * ease;
    most = Math.max(most, held);
    return held;
  });
  for (let at = 0; at < data.length; at++)
    data[at]! *= 1 - depth + depth * Math.min(1, (1.4 * shape[at]!) / most);
}

function spoken(data: Float32Array, [shut, open, end]: NonNullable<Cut["mouth"]>): void {
  const opened = (share: number) =>
    share < OPENS
      ? shut * (open / shut) ** Math.sin((share / OPENS) * (Math.PI / 2))
      : open * (end / open) ** ((share - OPENS) / (1 - OPENS));
  sweep([data, data], "low", opened, 1.6);
}

function laid(layer: Cut): Float32Array {
  const { secs, bend, growl, mouth, grit, swell, into = 0.002, out = 0.03, db = 0 } = layer;
  const data = cutFrom(layer, startOf(layer), secs, bend);
  if (growl) growled(data, growl);
  if (mouth) spoken(data, mouth);
  tone([data, data], bandsOf(layer));
  const level = EVEN / Math.max(1e-6, fierceness(data));
  if (grit)
    for (let at = 0; at < data.length; at++)
      data[at] = Math.tanh((data[at]! * level * grit) / EVEN);
  const gain = (grit ? EVEN / Math.max(1e-6, fierceness(data)) : level) * gainOf(db);
  const rise = Math.max(1, samples(into));
  const fall = Math.max(1, samples(out));
  return data.map((value, at) => {
    const open = Math.min(1, at / rise);
    const shut = Math.min(1, (data.length - at) / fall);
    const grown = swell === undefined ? 1 : gainOf(swell * (1 - at / data.length));
    return (
      value *
      gain *
      grown *
      Math.sin((open * Math.PI) / 2) ** 2 *
      Math.sin((shut * Math.PI) / 2) ** 2
    );
  });
}

function looped(data: Float32Array, secs: number): Float32Array {
  const length = samples(secs);
  const lap = data.length - length;
  return data.slice(0, length).map((value, at) => {
    if (at >= lap) return value;
    const share = (at / lap) * (Math.PI / 2);
    return value * Math.sin(share) + data[length + at]! * Math.cos(share);
  });
}

function trimmed(data: Float32Array): Float32Array {
  const most = data.reduce((top, value) => Math.max(top, Math.abs(value)), 0);
  const first = data.findIndex((value) => Math.abs(value) > most * FAINT);
  return data.slice(Math.max(0, first - samples(0.001)));
}

function punched(wave: Wave, db: number): void {
  const more = gainOf(db) - 1;
  const span = samples(FIST);
  for (const side of wave)
    for (let at = 0; at < side.length; at++) side[at]! *= 1 + more * Math.exp(-at / span);
}

function mixed(layers: readonly Cut[]): Wave {
  const wave = blank(samples(Math.max(...layers.map(({ late = 0, secs }) => late + secs))));
  for (const layer of layers) {
    const data = laid(layer);
    lay(wave, [data, data], samples(layer.late ?? 0));
  }
  return wave;
}

export function brewed({ layers, db = 0, dirt = 0, punch = 0, loop }: Dish): Float32Array {
  const wave = mixed(layers);
  tone(wave, [{ kind: "high", hz: LOWEST }]);
  if (dirt > 0) drive(wave, dirt);
  if (punch > 0) punched(wave, punch);
  for (let pass = 0; pass < 3; pass++) {
    const gain = gainOf(LOUD + db - loudest(wave, REACH));
    for (const side of wave) for (let at = 0; at < side.length; at++) side[at]! *= gain;
    if (crestOf(wave) > CEILING) limit(wave, CEILING, 0.05);
  }
  return loop === undefined ? trimmed(wave[0]) : looped(wave[0], loop);
}
