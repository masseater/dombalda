import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import { clamp, ease } from "#/math.ts";

interface Crate {
  bones: number[];
  heart: Vector3;
  place: Vector3;
  turn: Quaternion;
  from: number;
}

interface Load {
  bones: number[];
  box: Box;
}

interface Lane {
  wide: number;
  left: number;
  z: number;
}

interface Box {
  heart: Vector3;
  turn: Quaternion;
  long: number;
  high: number;
  wide: number;
}

const LEAST = 2;
const YARD = 25;
const AISLE = 0.9;
const STACK = { long: 5.5, slack: 1.1, high: 4.2, most: 3 } as const;
const TURNS = 18;
const DRAWS = 24;
const TIMES = { first: 0.1, spread: 0.6, takes: 0.28 } as const;
const HOP = { least: 2.5, per: 0.17 } as const;

const across = (points: readonly Vector3[], axis: Vector3): [low: number, high: number] => {
  let [low, high] = [Infinity, -Infinity];
  for (const point of points) {
    const at = point.dot(axis);
    low = Math.min(low, at);
    high = Math.max(high, at);
  }
  return [low, high];
};

function longestOf(points: readonly Vector3[]): Vector3 {
  const heart = points
    .reduce((sum, point) => sum.add(point), new Vector3())
    .divideScalar(points.length);
  const axis = new Vector3(1, 0.31, 0.17).normalize();
  const [next, off] = [new Vector3(), new Vector3()];
  for (let draw = 0; draw < DRAWS; draw++) {
    next.set(0, 0, 0);
    for (const point of points) next.addScaledVector(off.subVectors(point, heart), off.dot(axis));
    if (next.lengthSq() < 1e-9) break;
    axis.copy(next).normalize();
  }
  return axis.x < 0 ? axis.negate() : axis;
}

function boxOf(points: readonly Vector3[]): Box {
  const long = longestOf(points);
  const side = new Vector3(0, 0, 1).cross(long);
  if (side.lengthSq() < 0.01) side.set(0, 1, 0).cross(long);
  side.normalize();
  const other = new Vector3().crossVectors(long, side);
  let best = { area: Infinity, up: side };
  for (let n = 0; n < TURNS; n++) {
    const angle = (n / TURNS) * Math.PI;
    const up = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
    const flat = new Vector3().crossVectors(long, up);
    const [high, wide] = [across(points, up), across(points, flat)].map(([a, b]) => b - a) as [
      number,
      number,
    ];
    if (high * wide * (high > wide ? 1.02 : 1) < best.area) best = { area: high * wide, up };
  }
  const up = best.up.y < 0 ? best.up.negate() : best.up;
  const flat = new Vector3().crossVectors(long, up);
  const heart = new Vector3();
  const [x, y, z] = [long, up, flat].map((axis) => {
    const [low, high] = across(points, axis);
    heart.addScaledVector(axis, (low + high) / 2);
    return high - low;
  }) as [number, number, number];
  const turn = new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(long, up, flat).transpose(),
  );
  return { heart, turn, long: x, high: y, wide: z };
}

function gathered(shape: BufferGeometry, parents: readonly number[]): [number[], Vector3[]][] {
  const [at, bone] = [shape.getAttribute("position"), shape.getAttribute("aBone")];
  const points = parents.map((): Vector3[] => []);
  for (let i = 0; i < at.count; i++)
    points[bone.getX(i)]!.push(new Vector3().fromBufferAttribute(at, i));
  const alone = points.map(
    (each) =>
      each.length > 0 &&
      [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].some((axis) => {
        const [low, high] = across(each, axis);
        return high - low > LEAST;
      }),
  );
  const leadOf = (bone: number): number => {
    const parent = parents[bone]!;
    return alone[bone] || parent < 0 ? bone : leadOf(parent);
  };
  const crews = new Map<number, [number[], Vector3[]]>();
  parents.forEach((_, bone) => {
    const lead = leadOf(bone);
    if (!crews.has(lead)) crews.set(lead, [[], []]);
    const [bones, all] = crews.get(lead)!;
    if (bone === lead) bones.unshift(bone);
    else bones.push(bone);
    all.push(...points[bone]!);
  });
  return [...crews.values()].filter(([, all]) => all.length > 0);
}

const stackable = ({ long, high, wide }: Box): boolean =>
  long > STACK.long && Math.abs(high - wide) < STACK.slack && high < STACK.high;

function piled(loads: readonly Load[]): Load[][] {
  const piles: Load[][] = [];
  for (const load of loads) {
    const under = piles.find(
      ([first, ...more]) =>
        first && stackable(first.box) && stackable(load.box) && more.length + 1 < STACK.most,
    );
    if (under) under.push(load);
    else piles.push([load]);
  }
  return piles;
}

function parked(piles: readonly Load[][]): Crate[] {
  const lanes: Lane[] = [];
  const rows: { deep: number; room: number; lanes: Lane[] }[] = [];
  const spots = piles.map((pile) => {
    const long = Math.max(...pile.map(({ box }) => box.long)) + AISLE;
    const wide = Math.max(...pile.map(({ box }) => box.wide)) + AISLE;
    let lane = lanes.find((each) => each.wide >= wide && each.left >= long);
    if (!lane) {
      let row = rows.at(-1);
      if (!row || row.room < wide) {
        row = { deep: long, room: YARD, lanes: [] };
        rows.push(row);
      }
      lane = { wide, left: row.deep, z: YARD - row.room };
      row.room -= wide;
      row.lanes.push(lane);
      lanes.push(lane);
    }
    lane.left -= long;
    return { pile, lane, x: lane.left + long / 2, z: lane.z + wide / 2 };
  });
  const starts = new Map<Lane, { x: number; z: number }>();
  let [front, behind] = [0, 0];
  rows.forEach(({ deep, room, lanes: each }, n) => {
    const ahead = n % 2 === 0;
    if (!ahead) behind -= deep;
    for (const lane of each) starts.set(lane, { x: ahead ? front : behind, z: (room - YARD) / 2 });
    if (ahead) front += deep;
  });
  const middle = (front + behind) / 2;
  return spots.flatMap(({ pile, lane, x, z }) => {
    const start = starts.get(lane)!;
    let floor = 0;
    return pile.map(({ bones, box }) => {
      const y = floor + box.high / 2;
      floor += box.high;
      const place = new Vector3(start.x + x - middle, y, start.z + z);
      return { bones, heart: box.heart, turn: box.turn, place, from: 0 };
    });
  });
}

export class Depot {
  readonly #crates: Crate[];
  readonly #seat = new Vector3();
  readonly #way = new Vector3();
  readonly #spin = new Quaternion();
  readonly #size = new Vector3();
  readonly #next = new Matrix4();
  readonly #back = new Matrix4();

  constructor(shape: BufferGeometry, parents: readonly number[]) {
    const boxes = gathered(shape, parents)
      .map(([bones, points]) => ({ bones, box: boxOf(points) }))
      .toSorted((a, b) => b.box.long - a.box.long);
    this.#crates = parked(piled(boxes));
    const order = this.#crates.toSorted((a, b) => a.heart.y - b.heart.y);
    order.forEach((crate, n) => {
      crate.from = TIMES.first + (TIMES.spread * n) / Math.max(1, order.length - 1);
    });
  }

  arrivals(was: number, now: number): Vector3[] {
    return this.#crates
      .filter(({ from }) => from + TIMES.takes > was && from + TIMES.takes <= now)
      .map(({ heart }) => heart);
  }

  scatter(skins: readonly Matrix4[], share: number): void {
    for (const { bones, heart, place, turn, from } of this.#crates) {
      const s = clamp((share - from) / TIMES.takes, 0, 1);
      if (s >= 1) continue;
      const lead = skins[bones[0]!]!;
      lead.decompose(this.#way, this.#spin, this.#size);
      if (this.#size.x < 0.01) continue;
      this.#seat.copy(heart).applyMatrix4(lead);
      const [flown, turned] = [ease(s) ** 1.6, ease(s * 1.2)];
      const hop = HOP.least + place.distanceTo(this.#seat) * HOP.per;
      this.#way.lerpVectors(place, this.#seat, flown);
      this.#way.y += Math.sin(Math.PI * s) * hop;
      this.#next.compose(
        this.#way,
        this.#spin.slerpQuaternions(turn, this.#spin, turned),
        this.#size,
      );
      this.#next.multiply(this.#back.makeTranslation(-heart.x, -heart.y, -heart.z));
      this.#next.multiply(this.#back.copy(lead).invert());
      for (const bone of bones) skins[bone]!.premultiply(this.#next);
    }
  }
}
