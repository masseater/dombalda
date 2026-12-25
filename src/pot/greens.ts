import { clamp, ease, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { joined, mottle, placed, sheet, strand } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";

const STALK = paintOf(0xfdfcf0);
const PALE = paintOf(0xeff3c2);
const LEAF = paintOf(0xcadd86);
const EDGE = paintOf(0xa3c456);

function curled(lean: number, long: number, v: number): [number, number, number] {
  const turn = lean + v * v * 1.15;
  const out = Math.sin(lean + v * 0.42) * v * long + (1 - Math.cos(v * 1.2)) * v * 0.7;
  return [out, Math.cos(lean + v * 0.4) * v * long, turn];
}

function cabbage(seed: number, lean: number, long: number): Cast {
  return sheet(
    0.1,
    (u, v) => {
      const side = (u - 0.5) * 2;
      const crown = v < 0.6 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.6) / 0.4) ** 2));
      const wide = mix(0.78, 1.95, ease(v / 0.62)) * mix(0.3, 1, crown);
      const [out, up, turn] = curled(lean, long, v);
      const free = clamp(v * 1.7 - 0.2, 0, 1);
      const ruffle =
        Math.sin(v * 31 + side * 5 + seed * 3) * 0.2 * Math.abs(side) ** 1.7 * free +
        (mottle(side * 3 + seed * 9, v * 7) - 0.5) * 0.34 * free * Math.min(1, Math.abs(side) * 2);
      const cup = side * side * (0.35 + v * 0.55);
      const lift = ruffle + cup;
      return [
        out - Math.cos(turn) * lift,
        up + Math.sin(turn) * lift - 0.7,
        side * wide + Math.sin(v * 23 + seed) * 0.05 * side,
      ];
    },
    (u, v): Coat => {
      const side = Math.abs(u - 0.5) * 2;
      const rib = clamp((mix(0.95, 0.06, v ** 0.8) - side) * 5, 0, 1);
      const vein = Math.abs(Math.sin((v * 1.6 - side * 0.7) * 13)) < 0.16 ? 0.55 : 0;
      const blade = mixPaint(
        mixPaint(PALE, LEAF, clamp(v * 0.9 + side * 0.3 - 0.1, 0, 1)),
        EDGE,
        clamp((side - 0.72) * 2.6 + (v - 0.86) * 4, 0, 0.85),
      );
      const paint = mixPaint(blade, STALK, clamp(rib + vein * (1 - side * 0.5), 0, 1));
      return { raw: paint, done: paint, shine: 0.95 };
    },
    18,
    20,
  );
}

function napa(r: number): Cast {
  const size = r / 4.6;
  const outer = Array.from({ length: 8 }, (_, at) => {
    const turn = (at / 8) * TAU + mottle(at, 3) * 0.4;
    return placed(cabbage(at, 0.34 + mottle(at, 8) * 0.22, 4), {
      size,
      turn: [0, -turn, 0],
      at: [Math.cos(turn) * r * 0.26, 0, Math.sin(turn) * r * 0.26],
    });
  });
  const inner = Array.from({ length: 4 }, (_, at) => {
    const turn = (at / 4) * TAU + 0.6;
    return placed(cabbage(at + 20, 0.04, 3.7), {
      size,
      turn: [0, -turn, 0],
      at: [Math.cos(turn) * r * 0.1, 0, Math.sin(turn) * r * 0.1],
    });
  });
  return joined([...outer, ...inner]);
}

function sprig(seed: number, lean: number, long: number): Cast {
  const spine = (v: number): Point => {
    const [out, up] = curled(lean, long, v);
    return [out, up - 0.7, 0];
  };
  const blade = sheet(
    0.07,
    (u, v0) => {
      const v = 0.24 + v0 * 0.76;
      const side = (u - 0.5) * 2;
      const lobe = 0.42 + Math.abs(Math.sin(v0 * Math.PI * 4.5)) ** 0.7 * 0.58;
      const wide = Math.sin(clamp(v0 * 0.86 + 0.14, 0, 1) * Math.PI) ** 0.6 * 1.15 * lobe;
      const [x, y] = spine(v);
      const wave = Math.sin(v0 * 19 + side * 4 + seed) * 0.13 * Math.abs(side);
      return [x - Math.abs(side) * 0.24 + wave, y + Math.abs(side) * 0.3 + wave, side * wide];
    },
    (u, v): Coat => {
      const side = Math.abs(u - 0.5) * 2;
      const paint = mixPaint(
        mixPaint(paintOf(0x6fa03a), paintOf(0x9cc052), side * 0.6 + v * 0.2),
        paintOf(0xdbe8a6),
        clamp((0.14 - side) * 9, 0, 1),
      );
      return { raw: paint, done: paint, shine: 0.9 };
    },
    10,
    30,
  );
  const stem = strand(
    [0, 0.15, 0.3, 0.45].map(spine),
    (v) => 0.17 * (1 - v * 0.5),
    () => ({ raw: paintOf(0xcfe09a), done: paintOf(0xcfe09a), shine: 1 }),
    7,
    8,
  );
  return joined([blade, stem]);
}

function shungiku(r: number): Cast {
  const size = r / 4.2;
  return joined(
    Array.from({ length: 19 }, (_, at) => {
      const share = Math.sqrt(at / 19);
      const turn = at * 2.4;
      return placed(sprig(at, 0.06 + share * 0.62, 4.1 - share * 0.7), {
        size,
        turn: [0, -turn, 0],
        at: [Math.cos(turn) * r * share * 0.3, 0, Math.sin(turn) * r * share * 0.3],
      });
    }),
  );
}

export function clump(r: number): Cast {
  return r > 4.4 ? napa(r) : shungiku(r);
}
