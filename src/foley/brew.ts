import { struck } from "#/score/index.ts";
import type { Strike } from "#/score/index.ts";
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
  tone,
} from "#/studio/index.ts";
import type { Band, JarId, Wave } from "#/studio/index.ts";

export interface Trim {
  db?: number;
  late?: number;
  into?: number;
  out?: number;
  over?: number;
  under?: number;
  lift?: readonly [hz: number, db: number];
}

export interface Cut extends Trim {
  jar: JarId;
  at: number;
  secs: number;
  pitch?: number;
  bend?: number;
}

export interface Played extends Trim {
  band: readonly Strike[];
  secs: number;
}

export type { Strike };

export interface Dish {
  layers: readonly (Cut | Played)[];
  db?: number;
  dirt?: number;
  loop?: number;
}

const EVEN = 0.1;
const LOUD = -14;
const CEILING = -1.5;
const REACH = 0.1;
const FAINT = 0.012;

function cutFrom({ jar, at, secs, pitch = 0, bend = 0 }: Cut): Float32Array {
  const { data, rate } = recorded(jar);
  const count = samples(secs);
  const out = new Float32Array(count);
  let spot = 0;
  for (let step = 0; step < count; step++) {
    out[step] = read(data, at * rate + spot);
    spot += (2 ** ((pitch + (bend * step) / count) / 12) * rate) / samples(1);
  }
  return out;
}

function bandsOf({ over, under, lift }: Trim): Band[] {
  const bands: Band[] = [];
  if (over !== undefined) bands.push({ kind: "high", hz: over });
  if (under !== undefined) bands.push({ kind: "low", hz: under });
  if (lift) bands.push({ kind: "bell", hz: lift[0], db: lift[1], q: 0.9 });
  return bands;
}

function middleOf([left, right]: Wave): Float32Array {
  return left.map((value, at) => (value + right[at]!) / 2);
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

function laid(layer: Cut | Played): Float32Array {
  const data = "jar" in layer ? cutFrom(layer) : middleOf(struck(layer.band, layer.secs));
  const { into = 0.002, out = 0.03, db = 0 } = layer;
  tone([data, data], bandsOf(layer));
  const gain = (EVEN / Math.max(1e-6, fierceness(data))) * gainOf(db);
  const rise = Math.max(1, samples(into));
  const fall = Math.max(1, samples(out));
  return data.map((value, at) => {
    const open = Math.min(1, at / rise);
    const shut = Math.min(1, (data.length - at) / fall);
    return value * gain * Math.sin((open * Math.PI) / 2) ** 2 * Math.sin((shut * Math.PI) / 2) ** 2;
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

export function brewed({ layers, db = 0, dirt = 0, loop }: Dish): Float32Array {
  const secs = Math.max(...layers.map((layer) => (layer.late ?? 0) + layer.secs));
  const wave = blank(samples(secs));
  for (const layer of layers) {
    const data = laid(layer);
    lay(wave, [data, data], samples(layer.late ?? 0));
  }
  tone(wave, [{ kind: "high", hz: 38 }]);
  if (dirt > 0) drive(wave, dirt);
  for (let pass = 0; pass < 3; pass++) {
    const gain = gainOf(LOUD + db - loudest(wave, REACH));
    for (const side of wave) for (let at = 0; at < side.length; at++) side[at]! *= gain;
    if (crestOf(wave) > CEILING) limit(wave, CEILING, 0.05);
  }
  return loop === undefined ? trimmed(wave[0]) : looped(wave[0], loop);
}
