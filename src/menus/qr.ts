import { drawing } from "#/paper/index.ts";

interface Plan {
  data: number;
  guard: number;
  blocks: number;
}

const PLANS: readonly Plan[] = [
  { data: 16, guard: 10, blocks: 1 },
  { data: 28, guard: 16, blocks: 1 },
  { data: 44, guard: 26, blocks: 1 },
  { data: 32, guard: 18, blocks: 2 },
  { data: 43, guard: 24, blocks: 2 },
  { data: 27, guard: 16, blocks: 4 },
];

const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const EXP: number[] = [];
const LOG: number[] = [];
for (let at = 0, value = 1; at < 255; at++) {
  EXP[at] = value;
  LOG[value] = at;
  value = value << 1 > 255 ? (value << 1) ^ 0x11d : value << 1;
}

function times(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : EXP[(LOG[a]! + LOG[b]!) % 255]!;
}

export function guardOf(data: readonly number[], count: number): number[] {
  let factors = [1];
  for (let at = 0; at < count; at++)
    factors = [...factors, 0].map((own, i) => own ^ times(factors[i - 1] ?? 0, EXP[at]!));
  let rest = Array.from({ length: count }, () => 0);
  for (const byte of data) {
    const lead = byte ^ rest[0]!;
    rest = [...rest.slice(1), 0].map((own, i) => own ^ times(factors[i + 1]!, lead));
  }
  return rest;
}

function packed(text: string, room: number): number[] {
  const bytes = [...new TextEncoder().encode(text)];
  const bits = [[4, 4], [bytes.length, 8], ...bytes.map((byte) => [byte, 8]), [0, 4]].flatMap(
    ([value = 0, wide = 0]) =>
      Array.from({ length: wide }, (_, at) => (value >> (wide - 1 - at)) & 1),
  );
  const filled = Array.from({ length: Math.ceil(bits.length / 8) }, (_, at) =>
    bits.slice(at * 8, at * 8 + 8).reduce((sum, bit, i) => sum | (bit << (7 - i)), 0),
  ).slice(0, room);
  return Array.from({ length: room }, (_, at) =>
    at < filled.length ? filled[at]! : (at - filled.length) % 2 === 0 ? 0xec : 0x11,
  );
}

function woven({ data, guard, blocks }: Plan, bytes: readonly number[]): number[] {
  const parts = Array.from({ length: blocks }, (_, at) => bytes.slice(at * data, (at + 1) * data));
  const guards = parts.map((part) => guardOf(part, guard));
  const across = (rows: readonly number[][], long: number) =>
    Array.from({ length: long }, (_, at) => rows.map((row) => row[at]!)).flat();
  return [...across(parts, data), ...across(guards, guard)];
}

class Grid {
  readonly size: number;
  readonly dark: boolean[][];
  readonly fixed: boolean[][];

  constructor(size: number) {
    this.size = size;
    const blank = () =>
      Array.from({ length: size }, () => Array.from({ length: size }, () => false));
    this.dark = blank();
    this.fixed = blank();
  }

  set(x: number, y: number, dark: boolean): void {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return;
    this.dark[y]![x] = dark;
    this.fixed[y]![x] = true;
  }

  eye(x: number, y: number, far: number, light: number): void {
    for (let dy = -far; dy <= far; dy++)
      for (let dx = -far; dx <= far; dx++) {
        const ring = Math.max(Math.abs(dx), Math.abs(dy));
        this.set(x + dx, y + dy, ring !== light && ring !== 4);
      }
  }

  seal(mask: number): void {
    let rest = mask << 10;
    for (let at = 14; at >= 10; at--) if (rest & (1 << at)) rest ^= 0x537 << (at - 10);
    const bits = ((mask << 10) | rest) ^ 0x5412;
    const bit = (at: number) => ((bits >> at) & 1) === 1;
    const { size } = this;
    for (let at = 0; at < 15; at++) {
      const near = at < 6 ? at : at < 8 ? at + 1 : 15 - at - (at === 8 ? 0 : 1);
      if (at < 8) this.set(8, near, bit(at));
      else this.set(near, 8, bit(at));
      if (at < 8) this.set(size - 1 - at, 8, bit(at));
      else this.set(8, size - 15 + at, bit(at));
    }
    this.set(8, size - 8, true);
  }

  fill(bytes: readonly number[], mask: number): void {
    const { size } = this;
    let at = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let step = 0; step < size; step++) {
        const y = upward ? size - 1 - step : step;
        for (const x of [right, right - 1]) {
          if (this.fixed[y]![x]) continue;
          const own = (((bytes[at >> 3] ?? 0) >> (7 - (at & 7))) & 1) === 1;
          this.dark[y]![x] = own !== MASKS[mask]!(x, y);
          at++;
        }
      }
    }
  }

  get noise(): number {
    const { size, dark } = this;
    let sum = 0;
    let count = 0;
    for (let a = 0; a < size; a++)
      for (const cell of [(b: number) => dark[a]![b]!, (b: number) => dark[b]![a]!]) {
        let run = 1;
        for (let b = 1; b < size; b++) {
          run = cell(b) === cell(b - 1) ? run + 1 : 1;
          sum += run === 5 ? 3 : run > 5 ? 1 : 0;
        }
      }
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const own = dark[y]![x]!;
        count += own ? 1 : 0;
        if (x === 0 || y === 0) continue;
        if (own === dark[y]![x - 1] && own === dark[y - 1]![x] && own === dark[y - 1]![x - 1])
          sum += 3;
      }
    return sum + Math.floor(Math.abs(count / size / size - 0.5) * 20) * 10;
  }
}

export function qrOf(text: string): boolean[][] {
  const long = new TextEncoder().encode(text).length + 2;
  const at = PLANS.findIndex(({ data, blocks }) => data * blocks >= long);
  const plan = PLANS[at];
  if (!plan) throw new Error("二次元コードに入らない長さ");
  const bytes = woven(plan, packed(text, plan.data * plan.blocks));
  const grids = MASKS.map((_, mask) => {
    const size = 21 + at * 4;
    const grid = new Grid(size);
    for (let each = 0; each < size; each++) {
      grid.set(6, each, each % 2 === 0);
      grid.set(each, 6, each % 2 === 0);
    }
    if (at > 0) grid.eye(size - 7, size - 7, 2, 1);
    grid.eye(3, 3, 4, 2);
    grid.eye(size - 4, 3, 4, 2);
    grid.eye(3, size - 4, 4, 2);
    grid.seal(mask);
    grid.fill(bytes, mask);
    return grid;
  });
  return grids.toSorted((a, b) => a.noise - b.noise)[0]!.dark;
}

export function qr(text: string): SVGSVGElement {
  const cells = qrOf(text);
  const size = (cells.length + 8).toString();
  const path = cells
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : "")))
    .join("");
  return drawing(
    `0 0 ${size} ${size}`,
    "qr",
    `<path fill="#fffdf4" d="M0 0h${size}v${size}H0z"/><path fill="#1c1f1a" d="${path}"/>`,
  );
}
