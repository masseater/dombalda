import { Quaternion } from "three/webgpu";
import type { Vector3 } from "three/webgpu";
import { air, lin, type V } from "#/render/index.ts";
import { CHUNK, type Chunks } from "./chunks.ts";
import type { Dice } from "./dice.ts";
import type { Glints } from "./glints.ts";
import { GOODS } from "./goods.ts";
import type { Lamps } from "./lamps.ts";
import { kept } from "./near.ts";
import { SOFT, type Knot, type Ribbons } from "./ribbons.ts";

export interface Gather {
  to: Vector3;
  reach: number;
  power: number;
  glow?: V;
}

interface Aim {
  at: V;
  reach: number;
  power: number;
  fed: boolean;
  over: boolean;
  due: Record<keyof typeof RATES, number>;
}

interface Drawn {
  aim: Aim;
  from: V;
  turn: number;
  hop: number;
  secs: number;
}

interface Stream extends Drawn {
  age: number;
  left: number;
  wide: number;
  seed: number;
}

const RATES = { stones: 210, streams: 90, embers: 230 } as const;
const AMBER: V = [1, 0.55, 0.22];
const SOIL = lin(0x9b9184);
const SWIRL = 1.7;
const HOP = 7;
const TINTS = [lin(0xb4afa4), lin(0x86695a), lin(0x8d2f22), lin(0x3f6d58), lin(0xc9b48a)] as const;
const RARE = 0.12;
const TUMBLE = new Quaternion(0.05, 0.03, 0.04, 1).normalize();
const KNOTS = 12;
const TRAIN = 0.6;
const LOOSENS = 0.14;
const FLUNG = 20;
const LITTERS = [5, 9] as const;

function along({ aim: { at }, from, turn, hop }: Drawn, t: number): V {
  const k = t ** 2.5;
  const [c, s] = [Math.cos(turn * k), Math.sin(turn * k)];
  const [dx, dz] = [from[0] - at[0], from[2] - at[2]];
  return [
    at[0] + (dx * c - dz * s) * (1 - k),
    from[1] + (at[1] - from[1]) * k + hop * 4 * t * (1 - t) * (1 - k),
    at[2] + (dx * s + dz * c) * (1 - k),
  ];
}

export class Gathers {
  readonly #aims = new Map<object, Aim>();
  readonly #streams: Stream[] = [];
  readonly #chunks: Chunks;
  readonly #glints: Glints;
  readonly #lamps: Lamps;
  readonly #dice: Dice;

  constructor(chunks: Chunks, glints: Glints, lamps: Lamps, dice: Dice) {
    this.#chunks = chunks;
    this.#glints = glints;
    this.#lamps = lamps;
    this.#dice = dice;
  }

  pull(owner: object, { to: { x, y, z }, reach, power, glow = AMBER }: Gather): void {
    const at: V = [x, y, z];
    const due = { stones: 0, streams: 0, embers: 0 };
    const aim = this.#aims.get(owner) ?? { at, reach, power, fed: true, over: false, due };
    this.#aims.set(owner, Object.assign(aim, { at, reach, power, fed: true }));
    const warm = reach * reach * power * power;
    this.#lamps.shine({ x, y, z, tint: glow, power: warm * 1.2 });
    this.#lamps.add(at, glow, warm * this.#dice.roll(0.7, 1.1), 0.07);
  }

  step(secs: number): void {
    let kept = 0;
    for (const each of this.#streams) {
      if (each.aim.over) each.left -= secs / LOOSENS;
      else each.age += secs;
      if (each.left > 0 && each.age < each.secs * (1 + TRAIN)) this.#streams[kept++] = each;
    }
    this.#streams.length = kept;
    for (const [owner, aim] of this.#aims) {
      if (!aim.fed) {
        aim.over = true;
        this.#aims.delete(owner);
        continue;
      }
      aim.fed = false;
      const due = (kind: keyof typeof RATES): number => {
        aim.due[kind] += secs * RATES[kind] * (0.3 + 0.7 * aim.power);
        const now = Math.floor(aim.due[kind]);
        aim.due[kind] -= now;
        return now;
      };
      for (let n = due("stones"); n > 0; n--) this.#stone(aim);
      for (let n = due("streams"); n > 0; n--) this.#stream(aim);
      for (let n = due("embers"); n > 0; n--) this.#ember(aim);
    }
  }

  #drawn(aim: Aim, near: number): Drawn {
    const dice = this.#dice;
    const turn = dice.roll(0, Math.PI * 2);
    const far = aim.reach * dice.roll(near, 1);
    return {
      aim,
      from: [aim.at[0] + Math.cos(turn) * far, 0.4, aim.at[2] + Math.sin(turn) * far],
      turn: dice.roll(0.5, 1) * SWIRL,
      hop: dice.roll(0.3, 1) * HOP,
      secs: dice.roll(0.5, 0.95),
    };
  }

  #stone(aim: Aim): void {
    const dice = this.#dice;
    const drawn = this.#drawn(aim, 0.16);
    const whole = dice.roll() < RARE;
    const kind = whole
      ? CHUNK.goods
      : dice.pick([CHUNK.crumb, CHUNK.crumb, CHUNK.lump, CHUNK.slab]);
    this.#chunks.add({
      kind,
      goods: dice.pick([GOODS.sign, GOODS.sash, GOODS.cooler, GOODS.beam]),
      at: drawn.from,
      way: [0, 0, 0],
      long: whole ? dice.roll(2.2, 4) : dice.roll(0.6, 2.4),
      stay: drawn.secs + 1,
      tint: dice.pick(TINTS),
      lead: (body, secs) => {
        if (aim.over) {
          body.stay = body.age + dice.roll(...LITTERS);
          return "freed";
        }
        const t = Math.min(1, body.age / drawn.secs);
        const next = along(drawn, t);
        const way: V = [next[0] - body.x, next[1] - body.y, next[2] - body.z];
        const k = Math.min(1 / secs, FLUNG / Math.max(0.01, Math.hypot(...way)));
        [body.vx, body.vy, body.vz] = [way[0] * k, way[1] * k, way[2] * k];
        [body.x, body.y, body.z] = next;
        body.turn.premultiply(TUMBLE);
        return t < 1 ? "held" : "gone";
      },
    });
  }

  #stream(aim: Aim): void {
    const dice = this.#dice;
    const wide = aim.reach * dice.roll(0.014, 0.034);
    this.#streams.push({ ...this.#drawn(aim, 0.3), age: 0, left: 1, wide, seed: dice.roll() });
  }

  #ember(aim: Aim): void {
    const dice = this.#dice;
    const [dx, dy, dz] = dice.way(0.7);
    const far = aim.reach * dice.roll(0.18, 0.7);
    const secs = dice.roll(0.2, 0.4);
    const { at } = aim;
    const from: V = [at[0] + dx * far, Math.max(0.5, at[1] + dy * far), at[2] + dz * far];
    const pace = 0.94 / secs;
    this.#glints.spark({
      at: from,
      way: [(at[0] - from[0]) * pace, (at[1] - from[1]) * pace, (at[2] - from[2]) * pace],
      size: aim.reach * dice.roll(0.0018, 0.0036),
      secs,
      drag: 0,
      fall: 0,
      trace: 0.07,
      soot: 0.2,
    });
  }

  draw(ribbons: Ribbons, eye: Vector3): void {
    const tint = air.lit(SOIL);
    for (const stream of this.#streams) {
      const { age, left, secs, wide, seed, aim } = stream;
      const head = age / secs;
      const knots = Array.from({ length: KNOTS }, (_, i): Knot => {
        const back = i / (KNOTS - 1);
        const at = along(stream, Math.min(1, Math.max(0, head - TRAIN * (1 - back))));
        const near = kept(Math.hypot(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z));
        const ends = Math.min(1, back * 3, (1 - back) * 4);
        const alpha = ends * near * left * Math.min(1, head * 5) * (0.35 + 0.3 * aim.power);
        return { at, wide: wide * (0.4 + 0.6 * (1 - head * back)), tint, alpha };
      });
      ribbons.lay(knots, SOFT, seed);
    }
  }

  clear(): void {
    this.#aims.clear();
    this.#streams.length = 0;
  }
}
