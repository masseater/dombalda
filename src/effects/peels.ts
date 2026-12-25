import { Quaternion, Vector3 } from "three/webgpu";
import { clamp } from "#/math.ts";
import { lin, type V } from "#/render/index.ts";
import { CHUNK, type Chunks, type Lead } from "./chunks.ts";
import type { Dice } from "./dice.ts";
import type { Glints } from "./glints.ts";
import { GOODS, SPANS } from "./goods.ts";
import type { Masses } from "./masses.ts";
import { MARK, type Scars } from "./scars.ts";

export interface Peel {
  x: number;
  z: number;
  face: number;
  long: number;
  wide: number;
  secs?: number;
}

interface Run extends Required<Peel> {
  age: number;
  row: number;
  rows: number;
  pitch: number;
}

const TAR = lin(0x4c4d50);
const THICK = 0.55;
const HEFT = 7.5;
const SHUT = 26;
const STAY = 60;
const LAZY = 0.22;
const LINED = 0.4;
const GROOVE = 0.62;
const UP = new Vector3(0, 1, 0);
const ALONG = new Vector3(1, 0, 0);

export class Peels {
  readonly #runs: Run[] = [];
  readonly #chunks: Chunks;
  readonly #masses: Masses;
  readonly #glints: Glints;
  readonly #scars: Scars;
  readonly #dice: Dice;

  constructor(chunks: Chunks, masses: Masses, glints: Glints, scars: Scars, dice: Dice) {
    this.#chunks = chunks;
    this.#masses = masses;
    this.#glints = glints;
    this.#scars = scars;
    this.#dice = dice;
  }

  start({ secs = 0.6, ...peel }: Peel): void {
    const pitch = clamp(peel.wide * 0.46, 3.5, 8);
    const rows = Math.max(1, Math.round(peel.long / pitch));
    this.#runs.push({ ...peel, secs, pitch, rows, age: 0, row: 0 });
  }

  #groove({ x, z, face, long, wide, row, rows }: Run): void {
    const count = Math.max(1, Math.round(long / (wide * 1.7)));
    const each = rows / count;
    const n = Math.floor(row / each);
    if (Math.floor((row - 1) / each) === n && row) return;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const [far, half] = [(long * (n + 0.5)) / count, (long / count) * GROOVE];
    this.#scars.keep(MARK.drag, x + c * far, z + s * far, wide * 0.5, half, face);
    if (n % 2) return;
    const [on, size] = [far + half * 0.4, wide * this.#dice.roll(0.55, 0.75)];
    this.#scars.keep(MARK.scorch, x + c * on, z + s * on, size, size, this.#dice.roll(0, 6));
  }

  step(secs: number): void {
    let kept = 0;
    for (const run of this.#runs) {
      run.age += secs;
      const front = Math.min(run.rows, Math.ceil((run.age / run.secs) * run.rows));
      for (; run.row < front; run.row++) this.#open(run);
      if (run.row < run.rows) this.#runs[kept++] = run;
    }
    this.#runs.length = kept;
  }

  #open(run: Run): void {
    const { x, z, face, wide, pitch, row } = run;
    const dice = this.#dice;
    this.#groove(run);
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const far = (row + 0.5) * pitch;
    const spot: V = [x + c * far, 0, z + s * far];
    for (const side of [-1, 1]) this.#turf(spot, face, side, wide * 0.5, pitch);
    for (let n = 0; n < 5; n++) {
      const [dx, , dz] = dice.way();
      this.#chunks.add({
        kind: dice.pick([CHUNK.crumb, CHUNK.crumb, CHUNK.lump]),
        at: [spot[0] + dx * wide * 0.3, 0.6, spot[2] + dz * wide * 0.3],
        way: [c * 10 + dx * 9, dice.roll(8, 19), s * 10 + dz * 9],
        long: dice.roll(0.5, 1.7),
        stay: dice.roll(8, 14),
        tint: TAR,
      });
    }
    for (let n = 0; n < 7; n++) {
      const [dx, dy, dz] = dice.way();
      this.#glints.spark({
        at: [spot[0] + dx * wide * 0.4, 0.8, spot[2] + dz * wide * 0.4],
        way: [c * 16 + dx * 13, 9 + Math.abs(dy) * 20, s * 16 + dz * 13],
        size: dice.roll(0.08, 0.17),
        secs: dice.roll(0.25, 0.65),
        fall: 34,
        trace: 0.07,
        soot: 0.35,
      });
    }
    this.#masses.gush(spot, [c * 15, wide * dice.roll(1.1, 1.9), s * 15], wide * 0.5);
  }

  #turf(spot: V, face: number, side: number, half: number, pitch: number): void {
    const dice = this.#dice;
    const lazy = dice.roll() < LAZY;
    const flat = new Quaternion().setFromAxisAngle(UP, -face + dice.roll(-0.1, 0.1));
    const [ox, oz] = [-Math.sin(face) * side, Math.cos(face) * side];
    const [low, most] = [dice.roll(0.3, 0.75), Math.PI - dice.roll(0.03, 0.3)];
    const slide = dice.roll(0.2, 1.4);
    let [turn, quick] = [0, lazy ? dice.roll(2.6, 3.3) : dice.roll(4.8, 7.2)];
    let [high, rise] = [0, dice.roll(3, 9)];
    const lead: Lead = (body, secs) => {
      quick -= HEFT * Math.cos(turn) * secs;
      turn += quick * secs;
      rise -= SHUT * secs;
      high = Math.max(0, high + rise * secs);
      const [over, back] = [turn > most && quick > 0, lazy && quick < 0 && turn < low];
      if (over || back) {
        turn = over ? most : low;
        quick *= -0.24;
      }
      const lever = half * 0.5;
      const out = half + (high ? slide : 0) - Math.cos(turn) * lever;
      body.x = spot[0] + ox * out;
      body.z = spot[2] + oz * out;
      body.y = Math.max(0, Math.sin(turn)) * lever + high + THICK * 0.4;
      body.turn.copy(flat).multiply(tipped.setFromAxisAngle(ALONG, turn * side));
      return (over || back) && Math.abs(quick) < 0.7 && !high ? "rest" : "held";
    };
    const span = SPANS[GOODS.road];
    this.#chunks.add({
      kind: CHUNK.goods,
      goods: dice.roll() < LINED ? GOODS.lane : GOODS.road,
      at: spot,
      way: [0, 0, 0],
      long: pitch,
      shape: [(pitch / span) * 1.04, THICK / 0.1, (half / span) * 1.04],
      stay: STAY,
      lead,
    });
  }

  clear(): void {
    this.#runs.length = 0;
  }
}

const tipped = new Quaternion();
