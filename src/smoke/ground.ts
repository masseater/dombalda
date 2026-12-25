export const MARKS = ["crack", "crater", "scorch", "drag"] as const;
export type MarkName = (typeof MARKS)[number];
export const MARK_SIDE = 512;
export const MARK_PLANES = 4;

const TAU = Math.PI * 2;
const FINE = 2;
const N = MARK_SIDE * FINE;

interface Spot {
  tone: number;
  high: number;
  soil: number;
}

interface Plate {
  turn: number;
  far: number;
  leanX: number;
  leanY: number;
  lift: number;
  tone: number;
}

interface Edge {
  plate: Plate;
  gap: number;
}

function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

function chance(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function wave(x: number, y: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j];
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
  const top = chance(i, j, seed) * (1 - u) + chance(i + 1, j, seed) * u;
  const low = chance(i, j + 1, seed) * (1 - u) + chance(i + 1, j + 1, seed) * u;
  return (top * (1 - v) + low * v) * 2 - 1;
}

function rough(x: number, y: number, seed: number, octaves = 4): number {
  let [sum, share, all, k] = [0, 1, 0, 1];
  for (let n = 0; n < octaves; n++) {
    sum += wave(x * k, y * k, seed + n * 31) * share;
    all += share;
    share *= 0.55;
    k *= 2.07;
  }
  return sum / all;
}

const ramp = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function plates(rings: readonly (readonly [number, number])[], seed: number): Plate[] {
  const roll = dice(seed);
  return rings.flatMap(([far, count]) => {
    const start = roll();
    return Array.from({ length: count }, (_, i): Plate => ({
      turn: ((i + start + (roll() - 0.5) * 0.75) / count) * TAU,
      far: far * (1 + (roll() - 0.5) * 0.22),
      leanX: roll() - 0.5,
      leanY: roll() - 0.5,
      lift: roll(),
      tone: roll(),
    }));
  });
}

function nearest(all: readonly Plate[], x: number, y: number, stretch: number): Edge {
  const [bent, wide] = [x + rough(x * 5, y * 5, 7) * 0.05, y + rough(x * 5, y * 5, 19) * 0.05];
  const r = Math.hypot(bent, wide) + 1e-4;
  const turn = Math.atan2(wide, bent);
  let [first, second] = [9, 9];
  let plate = all[0]!;
  for (const each of all) {
    let around = Math.abs(turn - each.turn) % TAU;
    if (around > Math.PI) around = TAU - around;
    const [a, b] = [around * stretch, Math.log(r / each.far)];
    const gap = Math.sqrt(a * a + b * b);
    if (gap < first) {
      second = first;
      first = gap;
      plate = each;
    } else if (gap < second) second = gap;
  }
  return { plate, gap: (second - first) * r };
}

const STAR = plates(
  [
    [0.08, 5],
    [0.2, 8],
    [0.42, 11],
    [0.85, 14],
    [1.6, 15],
  ],
  771,
);
const RIM = plates(
  [
    [0.42, 10],
    [0.53, 13],
    [0.68, 14],
    [0.88, 14],
    [1.3, 13],
  ],
  1331,
);

function crack(x: number, y: number): Spot {
  const r = Math.hypot(x, y);
  const { plate, gap } = nearest(STAR, x, y, 1.9);
  const out = 1 - ramp(0.45 + plate.lift * 0.35, 0.72 + plate.lift * 0.28, r);
  const wide = (0.024 * (1 - r) ** 1.6 + 0.0035) * (0.7 + 0.7 * rough(x * 9, y * 9, 3));
  const split = (1 - ramp(wide * 0.55, wide * 1.5, gap)) * out;
  const chips = (1 - ramp(wide * 1.6, wide * 4.5, gap)) * out;
  const powder =
    Math.max(0, rough(x * 5, y * 5, 15, 4) + 0.15) * (1 - ramp(0.2, 0.95, r)) * (0.8 + r * 0.4);
  const crushed = 1 - ramp(0.05, 0.2, r + rough(x * 11, y * 11, 5) * 0.08);
  const grit = rough(x * 42, y * 42, 9, 3);
  const heave = (1 - ramp(0.1, 0.7, r)) * 0.05;
  return {
    tone:
      1 +
      (plate.tone - 0.5) * 0.12 * out +
      chips * 0.16 * (0.5 + grit) +
      powder * 0.34 +
      crushed * (0.12 + grit * 0.35) -
      split * 0.86,
    high:
      (plate.lift - 0.4) * heave +
      (plate.leanX * x + plate.leanY * y) * 0.24 * (1 - ramp(0.15, 0.75, r)) +
      grit * 0.004 * crushed -
      split * 0.02,
    soil: split * 0.5,
  };
}

function crater(x: number, y: number): Spot {
  const edge = rough(x * 3.2, y * 3.2, 13) * 0.09;
  const r = Math.hypot(x, y) + edge;
  const { plate, gap } = nearest(RIM, x, y, 0.95);
  const hole = 1 - ramp(0.33, 0.4, r);
  const out = 1 - ramp(0.6 + plate.lift * 0.22, 0.86 + plate.lift * 0.14, r);
  const near = 1 - ramp(0.38, 0.8, r);
  const loose = 0.35 + 0.65 * ramp(-0.35, 0.45, rough(x * 7, y * 7, 31, 2));
  const wide = 0.0035 + 0.021 * near * near * (0.5 + plate.lift * 0.9) * loose;
  const split = (1 - ramp(wide * 0.5, wide * 1.6, gap)) * out * (1 - hole) * (0.55 + 0.45 * loose);
  const grit = rough(x * 30, y * 30, 23, 4);
  const clods = rough(x * 9, y * 9, 29, 4);
  const wall = ramp(0.2, 0.36, r) * hole;
  const thrown = Math.max(0, rough(x * 15, y * 15, 37, 3) - 0.12) * (1 - ramp(0.45, 0.95, r));
  const blot = rough(x * 4 + 3, y * 4, 43, 4);
  const powder = (1 - ramp(0.5, 0.98, r + blot * 0.3)) * (0.55 + blot * 0.6 + grit * 0.35);
  const slab = {
    tone: 1 + (plate.tone - 0.5) * 0.3 * near + thrown * 0.5 + powder * 0.42 - split * 0.86,
    high:
      near * (0.05 + plate.lift * 0.05) +
      (plate.leanX * x + plate.leanY * y) * 0.42 * near +
      r * -0.16 * near * (0.4 + plate.lift) -
      split * 0.03 +
      thrown * 0.02,
  };
  const pit = {
    tone: 0.62 + clods * 0.26 + grit * 0.18 - wall * 0.3,
    high: -0.13 + 0.12 * ramp(0.05, 0.4, r) + clods * 0.035 + grit * 0.008,
  };
  return {
    tone: slab.tone * (1 - hole) + pit.tone * hole,
    high: slab.high * (1 - hole) + pit.high * hole,
    soil: hole + split * 0.8 + thrown * 0.6 + powder * 0.3,
  };
}

function scorch(x: number, y: number): Spot {
  const r = Math.hypot(x, y);
  const turn = Math.atan2(y, x);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const rays =
    rough(c * 5 + 9.4, s * 5 + 9.6, 41, 4) * 0.5 + rough(c * 15 + 0.4, s * 15 + 5.3, 43, 3) * 0.3;
  const blot = rough(x * 4.5, y * 4.5, 47, 5);
  const reach = 0.56 + rays * 0.42 + blot * 0.18;
  const soot = 1 - ramp(reach * 0.35, reach * 1.25, r);
  const ash = (1 - ramp(0.05, 0.3, r + blot * 0.16)) * 0.35;
  const grit = rough(x * 40, y * 40, 53, 3);
  return {
    tone: 1 - soot * (0.8 + grit * 0.12) + ash * (0.5 + grit * 0.4),
    high: grit * 0.003 * soot,
    soil: 0,
  };
}

function drag(x: number, y: number): Spot {
  const start = ramp(-0.98, -0.5, x + rough(y * 7, 3, 59) * 0.25);
  const stop = 1 - ramp(0.72, 0.9, x + rough(y * 6, 8, 61) * 0.12);
  const deep = start * stop;
  const wander = rough(x * 1.6, 1, 67, 2) * 0.1;
  const v = y + wander;
  const edge = 0.5 + rough(x * 6, 4, 71) * 0.16;
  const inside = 1 - ramp(edge * 0.72, edge, Math.abs(v));
  const lines = rough(x * 0.8, v * 17, 73, 4);
  const ruts = Math.max(0, lines + 0.05) * inside * deep;
  const grit = rough(x * 34, y * 34, 79, 4);
  const bank = Math.exp(-(((Math.abs(v) - edge * 1.06) / 0.11) ** 2)) * deep;
  const heap = Math.exp(-(((x - 0.8) / 0.12) ** 2 + (v / 0.48) ** 2));
  const loose = Math.max(0, bank + heap) * (0.55 + rough(x * 13, y * 13, 83, 3));
  return {
    tone: 1 - inside * deep * (0.2 + grit * 0.16) - ruts * 0.75 + loose * (0.18 + grit * 0.4),
    high: loose * 0.07 - inside * deep * 0.02 - ruts * 0.06 + grit * 0.008 * loose,
    soil: Math.min(1, inside * deep * 0.55 + loose * 0.5),
  };
}

const DRAWN: Record<MarkName, (x: number, y: number) => Spot> = { crack, crater, scorch, drag };
export const TONE_MOST = 1.5;
const STEEP = 1.1;

const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));

export function drawMark(name: MarkName): Uint8Array {
  const draw = DRAWN[name];
  const spots: Spot[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) spots.push(draw(((i + 0.5) / N) * 2 - 1, ((j + 0.5) / N) * 2 - 1));
  const at = (i: number, j: number): Spot =>
    spots[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))]!;
  const out = new Uint8Array(MARK_SIDE * MARK_SIDE * MARK_PLANES);
  const share = 1 / FINE ** 2;
  for (let y = 0; y < MARK_SIDE; y++)
    for (let x = 0; x < MARK_SIDE; x++) {
      const sums = [0, 0, 0, 0];
      for (let k = 0; k < FINE ** 2; k++) {
        const [i, j] = [x * FINE + (k % FINE), y * FINE + Math.floor(k / FINE)];
        const { tone, soil } = at(i, j);
        const slopeX = ((at(i + 1, j).high - at(i - 1, j).high) * N) / 4;
        const slopeY = ((at(i, j + 1).high - at(i, j - 1).high) * N) / 4;
        const long = Math.hypot(slopeX * STEEP, slopeY * STEEP, 1);
        sums[0]! += (tone / TONE_MOST) * share;
        sums[1]! += (0.5 - (slopeX * STEEP * 0.5) / long) * share;
        sums[2]! += (0.5 - (slopeY * STEEP * 0.5) / long) * share;
        sums[3]! += soil * share;
      }
      sums.forEach((sum, plane) => {
        out[(y * MARK_SIDE + x) * MARK_PLANES + plane] = byte(sum);
      });
    }
  return out;
}
