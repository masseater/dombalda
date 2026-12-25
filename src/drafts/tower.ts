import { apart, Blueprint, joined, mixed, moved, Piece } from "#/forge/index.ts";
import type { Draft, Kit, P2, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { floodBank, floodlight } from "./gear/floods.ts";
import type { FloodPaints } from "./gear/floods.ts";
import { aerial, batwing, beacon, dish, insulator } from "./gear/radio.ts";
import { sign, stripes } from "./gear/signs.ts";
import {
  beam,
  cornersOf,
  FACES,
  column,
  Frame,
  girder,
  gusset,
  laid,
  pipe,
  RING,
  strap,
  strut,
} from "./gear/steel.ts";
import { gallery } from "./gear/windows.ts";

const LEVELS = [
  [2.4, 18.5],
  [20, 15.7],
  [38, 13.1],
  [50, 11.2],
  [63, 9.4],
  [76.5, 7.9],
  [90, 6.8],
  [100, 6.1],
  [110, 5.3],
  [120, 4.6],
  [130, 4],
  [140, 3.45],
  [150, 2.9],
] as const;
const BANDS = [38, 63, 90, 120, 150, 180];
const PILLAR = { leg: 0.42, lace: 0.22, steps: 6 } as const;
const MAST = [
  [150, 2.2],
  [165, 2],
  [180, 1.8],
  [195, 1.6],
  [210, 1.4],
] as const;
const WIRES = [-7.8, -4.7, -1.6, 1.6, 4.7, 7.8] as const;
const HALL = 2;
const DECK = 6;
const FLASHES: readonly number[] = [63, 110, 150];

const at = cornersOf(LEVELS);
const wideAt = (y: number): number => {
  const n = LEVELS.findIndex(([high]) => high > y);
  const [[low, from], [high, to]] = [LEVELS[Math.max(0, n - 1)]!, LEVELS[Math.max(1, n)]!];
  return from + ((to - from) * (y - low)) / (high - low);
};
const mastAt = cornersOf(MAST);

interface Paints {
  band(y: number): number;
  steel: number;
  dark: number;
  concrete: number;
  shell: number;
  glass: number;
  warm: number;
  room: number;
  lamp: number;
  flash: number;
  panel: number;
  team: number;
  facia: number;
  tile: number;
  flood: FloodPaints;
}

function paintsOf(k: Kit): Paints {
  const orange = k.paint({ color: 0xd8451a, rough: 0.52 });
  const white = k.paint({ color: 0xe6e2d8, rough: 0.55 });
  const [steel, dark] = [
    k.paint({ color: 0x8f9496, rough: 0.5, metal: 0.5 }),
    k.paint({ color: 0x24272a, rough: 0.6 }),
  ];
  return {
    band: (y) => (BANDS.filter((high) => y >= high).length % 2 ? white : orange),
    steel,
    dark,
    concrete: k.paint({ color: 0xa8a49a, rough: 0.92 }),
    shell: k.paint({ color: 0xdedcd4, rough: 0.5 }),
    glass: k.paint({ color: 0x1a2a30, rough: 0.08, metal: 0.2 }),
    warm: k.paint({ color: 0xffdfa8, rough: 0.4, glow: 0.7 }),
    room: k.paint({ color: 0xffffff, rough: 0.08, glow: 2.6 }),
    lamp: k.paint({ color: 0xffffff, rough: 0.3, glow: 0.8, team: "lamp" }),
    flash: k.paint({ color: 0xffffff, rough: 0.3, glow: 1.5, team: "lamp" }),
    panel: k.paint({ color: 0xffffff, rough: 0.35, glow: 0.6, team: "lamp" }),
    team: k.paint({ color: 0xffffff, rough: 0.5, team: "first" }),
    facia: k.paint({ color: 0xffffff, rough: 0.4, glow: 0.45, team: "first" }),
    tile: k.paint({ color: 0xb9a78d, rough: 0.7 }),
    flood: {
      shell: steel,
      dark,
      light: k.paint({ color: 0xffc78a, rough: 0.3, glow: 2.2 }),
    },
  };
}

type Ring8 = readonly (readonly [number, number])[];

const octagon = (half: number, cut: number): Ring8 => {
  const c = half - cut;
  return [
    [half, -c],
    [half, c],
    [c, half],
    [-c, half],
    [-half, c],
    [-half, -c],
    [-c, -half],
    [c, -half],
  ];
};

interface Hoop {
  half: number;
  cut: number;
  y: number;
}

const spotOn = ({ half, cut, y }: Hoop, n: number): V3 => {
  const [x, z] = octagon(half, cut)[((n % 8) + 8) % 8]!;
  return [x, y, z];
};

function wall(low: Hoop, high: Hoop, n: number, paint: number): Piece {
  const p = new Piece();
  const [a, b, c, d] = [spotOn(low, n), spotOn(low, n + 1), spotOn(high, n + 1), spotOn(high, n)];
  const mid = mixed(a, c, 0.5);
  const flat = Math.hypot(mid[0], mid[2]) || 1;
  const [run, rise] = [apart(a, b) || 1, high.y - low.y];
  const lean = (low.half - high.half) / (Math.abs(rise) || 1);
  const long = Math.hypot(1, lean) * Math.sign(rise || 1);
  const [ux, uz] = [(b[0] - a[0]) / run, (b[2] - a[2]) / run];
  const face = uz * mid[0] - ux * mid[2] > 0 ? 1 : -1;
  const out: V3 = rise
    ? [(uz * face) / Math.abs(long), lean / long, (-ux * face) / Math.abs(long)]
    : [0, 0, 0];
  const way: V3 = rise ? out : [mid[0] / flat, 0, mid[2] / flat];
  const ids = [a, b, c, d].map((spot) => p.point(spot, way, paint, 0.2));
  return p.quad(ids[0]!, ids[1]!, ids[2]!, ids[3]!, way);
}

const walls = (low: Hoop, high: Hoop, paint: number): Piece =>
  joined(...Array.from({ length: 8 }, (_, n) => wall(low, high, n, paint)));

function rooms(k: Kit, low: Hoop, high: Hoop, turn: number, paint: number): Piece {
  const tall = Math.hypot(high.y - low.y, high.half - low.half);
  return joined(
    ...Array.from({ length: 8 }, (_, n) => {
      const face = wall(low, high, n, paint);
      const ends = [low, high].map((hoop) => apart(spotOn(hoop, n), spotOn(hoop, n + 1)));
      const wide = Math.max(...ends);
      const label = gallery(wide, tall, n % 2 ? turn + 2 : turn + (n % 4 ? 1 : 0));
      const [low0, high0] = ends.map((own) => (wide - own) / 2 / wide) as [number, number];
      face.label.fill(k.label(label) + 1);
      const across = [1 - low0, low0, high0, 1 - high0];
      across.forEach((u, i) => face.uv.splice(i * 2, 2, u, i < 2 ? 0 : 1));
      return face;
    }),
  );
}

function lid({ half, cut, y }: Hoop, up: 1 | -1, paint: number, hole = 0): Piece {
  const p = new Piece();
  const way: V3 = [0, up, 0];
  const outer = octagon(half, cut).map(([x, z]) => p.point([x, y, z], way, paint, 0.2));
  if (hole) {
    const inner = octagon(hole, (cut * hole) / half).map(([x, z]) =>
      p.point([x, y, z], way, paint, 0),
    );
    outer.forEach((id, n) => {
      const next = (n + 1) % 8;
      p.quad(id, outer[next]!, inner[next]!, inner[n]!, way);
    });
  } else for (let n = 2; n < 8; n++) p.tri(outer[0]!, outer[n - 1]!, outer[n]!, way);
  return p;
}

const slab = (hoop: Hoop, thick: number, paint: number, hole = 0): Piece =>
  joined(
    walls(hoop, { ...hoop, y: hoop.y + thick }, paint),
    lid(hoop, -1, paint, hole),
    lid({ ...hoop, y: hoop.y + thick }, 1, paint, hole),
  );

function mullions(k: Kit, low: Hoop, high: Hoop, pitch: number, paint: number): Piece {
  const all = new Piece();
  for (let n = 0; n < 8; n++) {
    const [a, b, c, d] = [spotOn(low, n), spotOn(low, n + 1), spotOn(high, n + 1), spotOn(high, n)];
    const count = k.fine ? Math.max(1, Math.round(apart(a, b) / pitch)) : 1;
    const out = moved(a, [0, a[1], 0], -1);
    for (let i = 0; i < count; i++)
      all.add(
        beam(mixed(a, b, i / count), mixed(d, c, i / count), out, { wide: 0.13, deep: 0.2, paint }),
      );
  }
  return all;
}

function railing(k: Kit, hoop: Hoop, paint: number, high = 1.15): Piece {
  const all = new Piece();
  for (let n = 0; n < 8; n++) {
    const [a, b] = [spotOn(hoop, n), spotOn(hoop, n + 1)];
    const out: V3 = [a[0] + b[0], 0, a[2] + b[2]];
    for (const share of k.fine ? [1, 0.62, 0.26] : [0.8])
      all.add(
        strap(
          moved(a, [0, high * share, 0]),
          moved(b, [0, high * share, 0]),
          out,
          k.fine ? 0.07 : 0.4,
          paint,
        ),
      );
    if (!k.fine) continue;
    const count = Math.max(1, Math.round(apart(a, b) / 1.7));
    for (let i = 0; i < count; i++) {
      const foot = mixed(a, b, i / count);
      all.add(strap(foot, moved(foot, [0, high, 0]), out, 0.07, paint));
    }
  }
  return all;
}

const box = (k: Kit, size: V3, spot: V3, paint: number, bevel = 0.05): Piece =>
  k.block(...size, paint, bevel, 0).at(...spot);

const NAME = "大汐タワー";

function mesh(k: Kit, low: number, high: number, h: number, paint: number): Piece {
  const all = new Piece();
  const steps = k.fine ? Math.round((high - low) / (h * 1.6)) : 1;
  RING.forEach(([x, z], n) => {
    const [u, v] = RING[(n + 1) % 4]!;
    const out: V3 = [x + u, 0, z + v];
    const spot = (y: number, a: number, b: number): V3 => [a * h, y, b * h];
    all.add(
      strut(k, spot(low, x, z), spot(high, x, z), [x, 0, 0], { leg: 0.22, paint, hand: x * z }),
    );
    for (let s = 0; s < steps; s++) {
      const [y, w] = [low + ((high - low) * s) / steps, low + ((high - low) * (s + 1)) / steps];
      all.add(strap(spot(w, x, z), spot(w, u, v), out, 0.18, paint));
      if (k.fine)
        all.add(
          strap(spot(y, x, z), spot(w, u, v), out, 0.12, paint),
          strap(spot(y, u, v), spot(w, x, z), out, 0.12, paint),
        );
    }
  });
  return all;
}

function sides(k: Kit, f: Frame, p: Paints): void {
  const anchor = [at(HALL, 0), at(HALL, 1), at(1, 0)] as const;
  const top = 39.2;
  const lift = joined(
    mesh(k, 0, top + 3.2, 1.7, p.shell),
    box(k, [2.7, top, 0.12], [0, top / 2, -1.5], p.glass, 0),
    box(k, [3.6, 0.5, 3.6], [0, top + 3.4, 0], p.team),
    box(k, [2.5, 2.7, 2.5], [0, 27, 0], p.team),
    box(k, [2.54, 1.2, 2.54], [0, 27.3, 0], p.warm, 0),
    box(k, [7.2, 3.6, 4.6], [0, 1.8, 1.2], p.tile),
    box(k, [7.9, 0.4, 5.6], [0, 3.8, 1.2], p.team),
    sign(
      k,
      {
        wide: 5,
        high: 1.1,
        fine: 60,
        marks: [
          { text: "展望台 のりば", at: [1.95, 0.58], size: 0.6, fill: "#10201f" },
          { text: "ELEVATOR", at: [4.1, 0.6], size: 0.3, fill: "#10201f", letters: "latin" },
        ],
      },
      p.panel,
    ).at(0, 3, 3.56),
    box(k, [3.4, 3.2, 4.4], [0, top + 1, -3.6], p.shell),
  ).at(0, 0, 20.4);
  f.rides("lift", anchor, lift);
  const flights = 10;
  const zigzag = joined(
    ...Array.from({ length: flights }, (_, n) => {
      const [y, w] = [(top * n) / flights, (top * (n + 1)) / flights];
      const [a, b] = n % 2 ? [3.6, -3.6] : [-3.6, 3.6];
      const z = n % 2 ? 0.95 : -0.95;
      const long = apart([a, y, 0], [b, w, 0]);
      const tread = box(k, [long, 0.2, 1.6], [long / 2, 0, 0], p.concrete, 0.02);
      return joined(
        laid(tread, [a, y, z], [b, w, z], [0, 1, 0]),
        strap([a, y + 0.6, z + 0.8], [b, w + 0.6, z + 0.8], [0, 0, 1], 1.1, p.shell),
        strap([a, y + 0.6, z - 0.8], [b, w + 0.6, z - 0.8], [0, 0, 1], 1.1, p.shell),
        box(k, [1.5, 0.2, 3.7], [b + Math.sign(b) * 0.75, w, 0], p.concrete, 0.02),
      );
    }),
    ...[-4.4, 4.4].flatMap((x) =>
      [-1.9, 1.9].map((z) =>
        beam([x, 0, z], [x, top + 1, z], [1, 0, 0], { wide: 0.34, paint: p.steel }),
      ),
    ),
    box(k, [3, 0.3, 4.6], [-2.8, top, 4], p.concrete, 0.02),
  ).at(0, 0, -20.2);
  f.rides("flight", anchor, zigzag);
}

function tank(k: Kit, p: Paints): Piece {
  const line: P2[] = [
    [1.5, 0],
    [1.6, 0.2],
    [1.6, 2.6],
    [0, 3],
  ];
  return k.turn(line, p.shell, { sides: 14 });
}

function bulb(k: Kit, spot: V3, out: V3, radius: number, paint: number): Piece {
  const line: P2[] = [
    [radius, 0],
    [radius * 0.8, radius * 0.7],
    [0, radius],
  ];
  const dome = k.turn(line, paint, { sides: 6, smooth: 80 }).turn(0, 0, -90);
  return laid(dome, spot, moved(spot, out), [0.1, 1, 0.2]);
}

const STUDS = [-0.43, -0.25, 0.25, 0.43].flatMap((u) =>
  [-0.4, -0.22, -0.08, 0.08, 0.22, 0.4].map((w) => [u, w] as const),
);

function rivets(spots: readonly V3[], radius: number, paint: number): Piece {
  const p = new Piece();
  const rim = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const;
  for (const [x, y, z] of spots)
    rim.forEach(([u, w], n) => {
      const [v, s] = rim[(n + 1) % 4]!;
      const way: V3 = [(u + v) * 0.6, 0.55, (w + s) * 0.6];
      const top = p.point([x, y + radius * 0.7, z], way, paint);
      const [a, b] = [
        p.point([x + u * radius, y, z + w * radius], way, paint),
        p.point([x + v * radius, y, z + s * radius], way, paint),
      ];
      p.tri(top, a, b, way);
    });
  return p;
}

function knuckle(k: Kit, spot: V3, out: V3, up: V3, size: number, paint: number): Piece {
  const ribs = [-1, 1].flatMap((s) => [
    k.block(size * 1.04, 0.3, 0.08, paint, 0, 0).at(0, 0.14, s * size * 0.31),
    k.block(0.08, 0.24, size * 0.6, paint, 0, 0).at(s * size * 0.13, 0.11, 0),
  ]);
  const strip = k.block(size * 1.12, 0.09, size * 0.24, paint, 0, 0).at(0, 0.06, 0);
  const studs = STUDS.map(([u, w]): V3 => [u * size, Math.abs(w) < 0.12 ? 0.1 : 0.03, w * size]);
  const plate = gusset(spot, out, up, [size, size * 1.15], paint);
  const raised = joined(strip, ...ribs, rivets(studs, 0.1, paint));
  return joined(plate, laid(raised, spot, moved(spot, up), out));
}

const LOOKOUT = { y: 16.4, half: 2.75, cut: 0.6, hole: 1.7 } as const;

function lookout(k: Kit, c: number, p: Paints): Piece {
  const { y, half, cut, hole } = LOOKOUT;
  const [low, high] = [at(0, c), at(1, c)];
  const mid = mixed(low, high, (y - low[1]) / (high[1] - low[1]));
  const [x, z] = RING[c]!;
  const rail = (s: number, up: number): V3 => {
    const foot = mixed(low, high, (up - low[1]) / (high[1] - low[1]));
    return [foot[0] + x * 1.72 + s * z * 0.24, up, foot[2] + z * 1.72 - s * x * 0.24];
  };
  const rungs = Array.from({ length: 19 }, (_, n) => 2.9 + n * 0.75);
  const lines = [-1, 1].map((s) => strap(rail(s, 2.4), rail(s, y + 1.1), [x, 0, z], 0.08, p.steel));
  const steps = rungs.map((up) => strap(rail(-1, up), rail(1, up), [x, 0, z], 0.06, p.steel));
  const struts = Array.from({ length: 4 }, (_, n) => {
    const [u, w] = RING[n]!;
    const from: V3 = [mid[0] + u * half * 0.86, y, mid[2] + w * half * 0.86];
    return strap(from, [mid[0] + u * 1.4, y - 2.1, mid[2] + w * 1.4], [u, 0, w], 0.16, p.dark);
  });
  const stage = slab({ half, cut, y }, 0.16, p.dark, hole).at(mid[0], 0, mid[2]);
  const guard = railing(k, { half: half - 0.05, cut, y: y + 0.16 }, p.steel).at(mid[0], 0, mid[2]);
  return joined(stage, guard, ...struts, ...lines, ...steps);
}

function legs(k: Kit, f: Frame, p: Paints): void {
  for (let i = 0; i < LEVELS.length - 1; i++)
    for (let c = 0; c < 4; c++) {
      const [a, b] = [at(i, c), at(i + 1, c)];
      const paint = p.band(a[1]);
      const [x, z] = RING[c]!;
      const out: V3 = [x, 0, z];
      const body =
        i < HALL
          ? column(k, a, b, { ...PILLAR, wide: 3 - i * 0.5, narrow: 2.5 - i * 0.5, paint })
          : i < DECK
            ? column(k, a, b, { wide: 1.6 - i * 0.12, leg: 0.3, lace: 0.16, steps: 7, paint })
            : strut(k, a, b, [x, 0, z], { leg: 0.62 - (i - DECK) * 0.05, paint });
      const wide = i < HALL ? 2.7 : i < DECK ? 1.6 - i * 0.12 : 0.5;
      const flashes = FLASHES.includes(b[1]);
      const spot = moved(b, out, wide / 2 + 0.35);
      const lamp =
        i >= HALL && i !== DECK
          ? beacon(k, flashes ? 0.72 : 0.46, flashes ? p.flash : p.lamp, p.dark).at(...spot)
          : null;
      f.bar(`c${i}.${c}`, a, b, body, lamp);
      if (flashes)
        f.plan.spot(`flash.${i}${c}`, `c${i}.${c}`, moved(moved(spot, a, -1), [0, 0.7, 0]));
      if (!k.fine || i === 0) continue;
      const up: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const size = i <= HALL ? 3.2 : i < DECK ? 2.1 - i * 0.1 : 0.9;
      const seat = (wide * (i === HALL ? 1.5 : 1)) / 2 + 0.05;
      const plate = (spot: V3, way: V3): Piece =>
        i <= HALL
          ? knuckle(k, spot, way, up, size, paint)
          : gusset(spot, way, up, [size, size * 1.15], paint);
      f.dress(
        `c${i}.${c}`,
        plate(moved(a, [x * seat, 0, 0]), [x, 0, 0]),
        plate(moved(a, [0, 0, z * seat]), [0, 0, z]),
      );
      if (i === 1) f.dress(`c0.${c}`, lookout(k, c, p));
    }
}

function arches(k: Kit, f: Frame, p: Paints): void {
  const paint = p.band(5);
  const [low, rise, span] = [6, 29.4, 17];
  FACES.forEach((out, n) => {
    const ends = [at(1, n), at(1, n + 1)] as const;
    const heads = [at(HALL, n), at(HALL, n + 1)] as const;
    const crown = mixed(heads[0], heads[1], 0.5);
    ends.forEach((knee, side) => {
      const way = Math.sign(side ? -1 : 1);
      const [ax, az] = [Math.sign(ends[0][0] - ends[1][0]), Math.sign(ends[0][2] - ends[1][2])];
      const curve = (turn: number, grow: number): V3 => {
        const y = low + Math.sin(turn) * (rise + grow);
        const run = Math.cos(turn) * (span + grow * 0.7) * way;
        const deep = wideAt(y);
        return [out[0] * deep + ax * run, y, out[2] * deep + az * run];
      };
      const all = new Piece();
      const steps = k.fine ? 11 : 4;
      const from = 0.42;
      const turn = (i: number) => from + (i / steps) * (Math.PI / 2 - from);
      const thick = { wide: 0.34, deep: 0.62, paint };
      for (let i = 0; i < steps; i++) {
        for (const grow of [0, 1.7])
          all.add(beam(curve(turn(i), grow), curve(turn(i + 1), grow), out, thick));
        if (!k.fine) continue;
        all.add(strap(curve(turn(i), 0), curve(turn(i + 0.5), 1.7), out, 0.2, paint));
        all.add(strap(curve(turn(i + 0.5), 1.7), curve(turn(i + 1), 0), out, 0.2, paint));
      }
      const head = heads[side]!;
      for (const s of k.fine ? [0.3, 0.42, 0.54, 0.66, 0.78] : [0.5]) {
        const spring = curve((Math.PI / 2) * s, 1.7);
        const share = Math.min(1, (spring[1] - knee[1]) / (head[1] - knee[1]));
        const leg =
          share > 0 ? mixed(knee, head, share) : mixed(at(0, side ? n + 1 : n), knee, 1 + share);
        all.add(strut(k, spring, leg, out, { leg: 0.3, paint }));
        all.add(strut(k, spring, mixed(crown, head, 1 - s), out, { leg: 0.26, paint }));
      }
      f.bar(`a${n}.${side}`, knee, crown, all);
    });
  });
}

function lattice(k: Kit, f: Frame, p: Paints): void {
  for (let i = HALL; i < LEVELS.length - 1; i++)
    FACES.forEach((out, n) => {
      const [a, b, c, d] = [at(i, n), at(i, n + 1), at(i + 1, n + 1), at(i + 1, n)];
      if (i === HALL || i === DECK) {
        f.ghost(a, c);
        f.ghost(b, d);
        return;
      }
      const paint = p.band(a[1]);
      const low = i < DECK;
      const small = { leg: low ? 0.2 : 0.13, paint };
      [
        [a, c, b, d, -1],
        [b, d, a, c, 1],
      ].forEach((set, turn) => {
        const [from, to, foot, head, hand] = set as [V3, V3, V3, V3, number];
        const off = moved([0, 0, 0], out, hand * 0.14);
        const [u, v] = [moved(from, off), moved(to, off)];
        const body = low
          ? girder(k, u, v, out, { wide: 0.72, leg: 0.24, lace: 0.13, steps: 11, paint })
          : strut(k, u, v, out, { leg: 0.24, paint });
        const extra =
          k.fine && low
            ? [
                strut(k, mixed(u, v, 0.25), mixed(from, head, 0.25), out, small),
                strut(k, mixed(u, v, 0.25), mixed(from, foot, 0.25), out, small),
                strut(k, mixed(u, v, 0.75), mixed(foot, to, 0.75), out, small),
                strut(k, mixed(u, v, 0.75), mixed(head, to, 0.75), out, small),
                strut(k, mixed(u, v, 0.5), mixed(from, head, 0.5), out, small),
                strut(k, mixed(u, v, 0.25), mixed(from, head, 0.5), out, small),
                strut(k, mixed(u, v, 0.75), mixed(foot, to, 0.5), out, small),
              ]
            : [];
        const plate =
          turn === 0 && k.fine
            ? gusset(mixed(from, to, 0.5), out, [0, 1, 0], low ? [1.7, 1.7] : [0.6, 0.6], paint)
            : null;
        f.bar(`d${i}.${n}${"ab"[turn]}`, from, to, body, ...extra, plate);
      });
    });
}

function rings(k: Kit, f: Frame, p: Paints): void {
  for (let i = HALL; i < LEVELS.length; i++)
    FACES.forEach((out, n) => {
      const [a, b] = [at(i, n), at(i, n + 1)];
      const paint = p.band(a[1] - 0.1);
      const low = i <= DECK;
      const wide = i === HALL ? 2.2 : 1.2;
      const span = (from: V3, to: V3, steps: number) =>
        low
          ? girder(k, from, to, out, { wide, leg: wide * 0.21, lace: 0.16, steps, paint })
          : strut(k, from, to, out, { leg: 0.26, paint });
      if (i === HALL) {
        const mid = mixed(a, b, 0.5);
        f.bar(`h${i}.${n}a`, a, mid, span(a, mid, 7));
        f.bar(`h${i}.${n}b`, mid, b, span(mid, b, 7));
      } else f.bar(`h${i}.${n}`, a, b, span(a, b, 12));
    });
  for (let i = 1; i < LEVELS.length; i++) {
    f.ghost(at(i, 0), at(i, 2));
    f.ghost(at(i, 1), at(i, 3));
  }
  for (let c = 0; c < 4; c++) {
    f.ghost(at(1, c), at(1, c + 1));
    f.ghost(at(0, c), at(1, c + 1));
    f.ghost(at(0, c + 1), at(1, c));
  }
}

function footings(k: Kit, b: Blueprint, p: Paints): void {
  RING.forEach((_, c) => {
    const [px, , pz] = at(0, c);
    const base = joined(
      box(k, [7, 0.9, 7], [0, 0.45, 0], p.concrete, 0.14),
      k.loft(
        [
          [3, 0.9],
          [2.15, 2.1],
        ].map(([w = 0, y = 0]) => RING.map(([u, v]): V3 => [u * w, y, v * w])),
        p.concrete,
        { smooth: 10 },
      ),
      box(k, [3.9, 0.16, 3.9], [0, 2.18, 0], p.steel, 0.02),
      ...RING.flatMap(([u, v]) =>
        k.fine
          ? [
              pipe([u * 1.75, 2.1, v * 1.75], [u * 1.75, 2.75, v * 1.75], 0.11, p.steel),
              pipe([u * 1.75, 2.1, v * 0.9], [u * 1.75, 2.75, v * 0.9], 0.11, p.steel),
              pipe([u * 0.9, 2.1, v * 1.75], [u * 0.9, 2.75, v * 1.75], 0.11, p.steel),
            ]
          : [],
      ),
    );
    const edges = k.fine
      ? RING.map(([u, v], n) => {
          const [s, t] = RING[(n + 1) % 4]!;
          const turn = Math.atan2(u + s, v + t) * (180 / Math.PI);
          return k
            .plate(stripes(6.4, 0.62))
            .turn(0, turn, 0)
            .at(((u + s) / 2) * 3.52, 0.45, ((v + t) / 2) * 3.52);
        })
      : [];
    b.put("root", joined(base, ...edges).at(px, 0, pz));
    const [x, z] = RING[c]!;
    [
      { at: [x * 24.2, z * 18.8], turn: x > 0 ? 180 : 0 },
      { at: [x * 18.8, z * 24.2], turn: z * 90 },
    ].forEach(({ at: [u = 0, v = 0], turn }, n) => {
      const bank = floodBank(k, 3, p.flood, p.concrete).turn(0, turn, 0).at(u, 0, v);
      b.put("root", bank).spot(`flood.${c}${n}`, "root", [u, 1.7, v]);
    });
  });
}

function uplights(k: Kit, p: Paints, half: number, y: number, size: number): Piece {
  return joined(
    ...RING.map(([x, z]) =>
      floodlight(k, size, 62, p.flood)
        .turn(0, (Math.atan2(z, -x) * 180) / Math.PI, 0)
        .at(x * half, y + size * 0.72, z * half),
    ),
  );
}

function shaft(k: Kit, f: Frame, p: Paints): void {
  for (let i = HALL; i < DECK; i++) {
    const [low, high] = [LEVELS[i]![0], LEVELS[i + 1]![0]];
    const paint = p.band(low);
    const all = mesh(k, low, high, 1.9, paint);
    if (k.fine) all.add(stairs(k, low, high, paint, p.steel));
    for (const [x, z] of [
      [1.3, 0.6],
      [1.3, -0.6],
      [-1.3, 0.9],
    ] as const)
      if (k.fine) all.add(pipe([x, low, z], [x, high, z], 0.1, p.dark, 4));
    f.rides(`s${i}`, [at(i, 0), at(i, 1), at(i + 1, 0)], all);
  }
}

function stairs(k: Kit, low: number, high: number, rail: number, tread: number): Piece {
  const all = new Piece();
  const flights = Math.max(2, Math.round((high - low) / 2.6));
  for (let n = 0; n < flights; n++) {
    const [y, w] = [low + ((high - low) * n) / flights, low + ((high - low) * (n + 1)) / flights];
    const [a, b] = n % 2 ? [1.7, -1.7] : [-1.7, 1.7];
    const z = 2.55 + (n % 2) * 0.95;
    all.add(strap([a, y, z], [b, w, z], [0, 1, 0], 0.7, tread));
    for (const s of [-0.45, 0.45])
      all.add(
        strap([a, y, z + s], [b, w, z + s], [0, 0, 1], 0.24, rail),
        strap([a, y + 1, z + s], [b, w + 1, z + s], [0, 0, 1], 0.07, rail),
      );
    all.add(box(k, [0.9, 0.08, 2], [b + Math.sign(b) * 0.4, w, 3], tread, 0));
  }
  return all;
}

function uplit(f: Frame, joint: string, half: number, y: number, from: V3): void {
  RING.forEach(([x, z], c) => {
    f.plan.spot(`flood.${joint}${c}`, joint, moved([x * half, y, z * half], from, -1));
  });
}

function hall(k: Kit, f: Frame, p: Paints): void {
  const [half, cut, y] = [14.6, 7.4, 38.9];
  const hoop = (up: number, by = 0): Hoop => ({ half: half + by, cut, y: y + up });
  const body = joined(
    slab(hoop(0, 0.4), 0.6, p.shell),
    walls(hoop(0.6), hoop(4.1), p.tile),
    rooms(k, hoop(4.1, -0.35), hoop(7.3, -0.35), 0, p.room),
    mullions(k, hoop(4.1, -0.3), hoop(7.3, -0.3), 1.5, p.shell),
    slab(hoop(3.95, 0.12), 0.3, p.shell),
    slab(hoop(7.3, 0.7), 0.6, p.shell),
    railing(k, hoop(7.9, 0.4), p.steel),
    lid(hoop(7.94, 0.5), 1, p.concrete),
  );
  const under = k.fine
    ? joined(
        ...[-10, -5, 0, 5, 10].flatMap((v) => {
          const span = Math.abs(v) > 8 ? 8.8 : 13.8;
          const rib = { wide: 0.34, deep: 0.6, paint: p.dark };
          return [
            beam([-span, y - 0.25, v], [span, y - 0.25, v], [0, 1, 0], rib),
            box(k, [1.6, 0.1, 0.36], [v, y - 0.06, v / 2 + 3], p.warm, 0),
            box(k, [1.6, 0.1, 0.36], [v, y - 0.06, v / 2 - 6], p.warm, 0),
          ];
        }),
      )
    : null;
  const roof = joined(
    ...[
      [-6, -8.4],
      [-3.4, -8.4],
      [-0.8, -8.4],
      [7.4, 7.4],
      [7.4, 4.8],
    ].map(([x = 0, z = 0]) => cooler(k, p).at(x, y + 7.95, z)),
    tank(k, p).at(-7.8, y + 8.2, 7),
    box(k, [4.4, 2.6, 3.2], [-2, y + 9.2, 8], p.shell),
    box(k, [5, 0.7, 0.8], [3, y + 8.5, -8.4], p.steel, 0.02),
    uplights(k, p, 10.2, y + 7.95, 1.5),
  );
  const long = 2 * (half - cut);
  const board = (turn: number) => {
    const mid = y + 2.32;
    const face = sign(
      k,
      {
        wide: long,
        high: 2.7,
        fine: 40,
        marks: [
          { text: NAME, at: [5.4, 1.42], size: 2.05, fill: "#10201f", weight: 900 },
          { text: "OSHIO TOWER", at: [12.35, 0.9], size: 0.66, fill: "#10201f", letters: "latin" },
          { text: "展望台 のりば", at: [12.35, 1.9], size: 0.66, fill: "#10201f" },
        ],
      },
      p.panel,
    ).at(0, mid, half + 0.32);
    const rim = joined(
      box(k, [long + 0.3, 0.16, 0.36], [0, mid + 1.4, half + 0.16], p.dark, 0),
      box(k, [long + 0.3, 0.16, 0.36], [0, mid - 1.4, half + 0.16], p.dark, 0),
      box(k, [0.16, 2.9, 0.36], [-long / 2 - 0.08, mid, half + 0.16], p.dark, 0),
      box(k, [0.16, 2.9, 0.36], [long / 2 + 0.08, mid, half + 0.16], p.dark, 0),
    );
    return joined(face, rim).turn(0, turn, 0);
  };
  const anchor = [at(3, 0), at(3, 1), at(2, 0)] as const;
  const clocks = [90, -90].map((turn) => clock(k, p, turn, [y + 7.9, half - 0.7]));
  f.rides("hall", anchor, body, under, roof, ...clocks);
  uplit(f, "hall", 10.2, y + 9, anchor[0]);
  f.rides("board.0", anchor, board(90));
  f.rides("board.1", anchor, board(-90));
}

function clock(k: Kit, p: Paints, turn: number, [foot, reach]: P2): Piece {
  const hand = (path: string, width: number) => ({ path, line: "#1b1b1b", width });
  const face: Label = {
    wide: 3.2,
    high: 3.2,
    fine: 60,
    marks: [
      { rect: [0, 0, 3.2, 3.2], fill: "#f6f2e6" },
      ...Array.from({ length: 12 }, (_, n) => {
        const a = (n / 12) * Math.PI * 2;
        const [s, c] = [Math.sin(a), Math.cos(a)];
        const inner = n % 3 ? 1.24 : 1.06;
        const [u, v] = [1.6 + s * inner, 1.6 - c * inner];
        return hand(`M${u} ${v} L${1.6 + s * 1.42} ${1.6 - c * 1.42}`, n % 3 ? 0.08 : 0.16);
      }),
      hand("M1.6 1.6 L2.24 1.0", 0.17),
      hand("M1.6 1.6 L1.02 0.62", 0.1),
    ],
  };
  const outline: P2[] = [
    [-4.6, 0],
    [4.6, 0],
    [4.6, 1.2],
    [0, 5.6],
    [-4.6, 1.2],
  ];
  const slope = (s: number) =>
    laid(
      box(k, [6.9, 0.28, 2.2], [3.3, 0, 0], p.team, 0.03),
      [0, 5.85, 0],
      [s * 4.6, 1.35, 0],
      [s, 1, 0],
    );
  const disc = new Piece();
  const [hub, ...rim] = [
    [0, 0],
    ...Array.from({ length: 24 }, (_, n) => {
      const a = (n / 24) * Math.PI * 2;
      return [Math.cos(a) * 1.6, Math.sin(a) * 1.6];
    }),
  ].map(([u = 0, v = 0]) => disc.point([u, v, 0], [0, 0, 1], p.warm));
  rim.forEach((id, n) => disc.tri(hub!, id, rim[(n + 1) % 24]!, [0, 0, 1]));
  const hoop: P2[] = [
    [1.56, 0],
    [1.78, 0],
    [1.78, 0.2],
    [1.56, 0.2],
  ];
  return joined(
    k.prism(outline, 1.2, p.shell, { bevel: 0.04 }),
    slope(1),
    slope(-1),
    k.stamp(disc, face).at(0, 2.35, 0.66),
    k.fine && k.turn(hoop, p.dark, { sides: 24 }).turn(90, 0, 0).at(0, 2.35, 0.6),
  )
    .at(0, foot, reach)
    .turn(0, turn, 0);
}

function cooler(k: Kit, p: Paints): Piece {
  return joined(
    box(k, [1.9, 1.7, 1.9], [0, 0.95, 0], p.shell),
    k.fine &&
      k
        .turn(
          [
            [0.72, 0],
            [0.72, 0.14],
            [0, 0.14],
          ],
          p.dark,
          { sides: 10 },
        )
        .at(0, 1.8, 0),
    k.fine && box(k, [1.92, 0.9, 1.5], [0, 0.95, 0], p.dark, 0),
  );
}

function middle(k: Kit, f: Frame, p: Paints): void {
  const [y, half] = [62.2, 12.6];
  const hoop = (up: number, by = 0): Hoop => ({ half: half + by, cut: 4.2, y: y + up });
  const rim = half - 1.1;
  const deck = joined(
    slab(hoop(0), 0.36, p.steel, 8.6),
    railing(k, hoop(0.36, -0.1), p.steel),
    ...FACES.flatMap(([x, , z]) =>
      [-6, 0, 6].map((s) =>
        strut(
          k,
          [x * 9.8 + z * s, y - 4.6, z * 9.8 + x * s],
          [x * (half - 0.4) + z * s, y, z * (half - 0.4) + x * s],
          [z, 0, x],
          { leg: 0.28, paint: p.band(50) },
        ),
      ),
    ),
  );
  const cap: P2[] = [
    [0.34, 0],
    [0.46, 0.2],
    [0.34, 0.4],
    [0, 0.46],
  ];
  const horns = [-1, 1].flatMap((x) =>
    WIRES.map((z) => {
      const foot: V3 = [x * (half - 0.8), y + 0.4, z];
      return joined(
        beam(foot, moved(foot, [0, 3, 0]), [1, 0, 0], { wide: 0.3, paint: p.steel }),
        insulator(k, moved(foot, [0, 3, 0]), moved(foot, [x * 0.5, 5.2, 0]), 7, p.tile),
        k.turn(cap, p.lamp, { sides: 8 }).at(foot[0] + x * 0.5, y + 5.5, z),
      );
    }),
  );
  const dishes = [
    [40, 1.7, 2.6],
    [62, 1.2, 1.9],
    [128, 1.5, 2.4],
    [205, 1.9, 2.8],
    [232, 1.1, 1.8],
    [318, 1.4, 2.2],
  ].map(([turn = 0, radius = 1, up = 2]) => {
    const a = (turn * Math.PI) / 180;
    return joined(
      dish(k, radius, p.shell, p.steel).at(0.9, up, 0),
      pipe([0, 0, 0], [0, up + 1, 0], 0.13, p.steel),
    )
      .turn(0, -turn, 0)
      .at(Math.cos(a) * rim, y + 0.36, Math.sin(a) * rim);
  });
  const boxes = [
    [9.6, -10.2, 2.4],
    [-10.4, 3.4, 1.8],
    [2.4, 10.6, 3],
  ].map(([x = 0, z = 0, w = 1]) => box(k, [w, 2, 1.1], [x, y + 1.36, z], p.shell));
  const anchor = at(4, 0);
  f.rides("mid", [anchor, at(4, 1), at(3, 0)], deck, ...horns, ...dishes, ...boxes);
  for (const [side, x] of [
    ["w", -1],
    ["e", 1],
  ] as const)
    WIRES.forEach((z, n) => {
      f.plan.spot(`horn.${side}${n}`, "mid", moved([x * (half - 0.3), y + 5.9, z], anchor, -1));
    });
}

function deck(k: Kit, f: Frame, p: Paints): void {
  const cut = 3.9;
  const hoop = (half: number, y: number): Hoop => ({ half, cut, y });
  const anchor = [at(6, 0), at(6, 1), at(7, 0)] as const;
  const [sill, brow] = [hoop(9.9, 90.7), hoop(11.2, 94)];
  const row = (half: number, y: number) => {
    const all = new Piece();
    for (let n = 0; n < 8; n++) {
      const [a, b] = [spotOn(hoop(half, y), n), spotOn(hoop(half, y), n + 1)];
      const count = Math.round(apart(a, b) / 2.7);
      const out: V3 = [a[0] + b[0], 0, a[2] + b[2]];
      for (let i = 0; i < count; i++)
        all.add(bulb(k, mixed(a, b, (i + 0.5) / count), out, 0.24, p.lamp));
    }
    return all;
  };
  const body = joined(
    walls({ half: 7.2, cut: 2.6, y: 88 }, sill, p.shell),
    rooms(k, sill, brow, 3, p.room),
    mullions(k, sill, brow, 1.35, p.shell),
    rooms(k, hoop(10.7, 95.9), hoop(10.7, 98.6), 5, p.room),
    mullions(k, hoop(10.75, 95.9), hoop(10.75, 98.6), 1.35, p.shell),
    lid(hoop(11.6, 94), -1, p.dark),
    lid(hoop(11.7, 95.9), 1, p.dark),
    slab(hoop(11.8, 98.6), 0.7, p.shell),
    railing(k, hoop(11.3, 99.3), p.steel, 1.4),
    lid(hoop(11.5, 99.34), 1, p.concrete),
    row(11.84, 98.95),
    k.fine &&
      joined(
        ...Array.from({ length: 8 }, (_, n) => {
          const [a, b] = [spotOn(hoop(7.5, 88.2), n), spotOn(hoop(10.1, 90.6), n)];
          return beam(a, b, [a[0], -6, a[2]], { wide: 0.22, deep: 0.4, paint: p.steel });
        }),
      ),
  );
  const roof = joined(
    box(k, [3.4, 2.6, 5], [-7.4, 100.6, 1.8], p.shell),
    box(k, [2, 1.8, 2], [8, 100.2, -5.6], p.steel),
    cooler(k, p).at(8, 99.3, 4.6),
    cooler(k, p).at(8, 99.3, 1.9),
    uplights(k, p, 8.7, 99.34, 1.3),
    dish(k, 1.5, p.shell, p.steel).at(1, 102, 0).turn(0, -48, 0).at(7.4, 0, 8),
    dish(k, 1.1, p.shell, p.steel).at(1, 101.4, 0).turn(0, 130, 0).at(-8, 0, -7.4),
    ...[
      [9.8, -2],
      [-9.6, 6.8],
      [-3, -10],
      [2.2, 10.4],
    ].map(([x = 0, z = 0], n) => pipe([x, 99.3, z], [x, 104 + (n % 3) * 1.6, z], 0.06, p.steel, 4)),
  );
  f.rides("deck", anchor, body, roof);
  uplit(f, "deck", 8.7, 100.6, anchor[0]);
  for (let n = 0; n < 8; n++) {
    const low = hoop(11.65, 94.05);
    const wide = apart(spotOn(low, n), spotOn(low, n + 1));
    const mid = mixed(spotOn(low, n), spotOn(low, n + 1), 0.5);
    const turn = (Math.atan2(mid[0], mid[2]) * 180) / Math.PI;
    const marks: Label["marks"] =
      n % 4 === 0
        ? [
            { text: NAME, at: [wide * 0.34, 0.94], size: 1.32, fill: "#f3efe4", weight: 900 },
            { text: "展望台", at: [wide * 0.79, 0.94], size: 1.1, fill: "#f3efe4" },
          ]
        : [];
    const face = sign(k, { wide, high: 1.8, fine: 40, marks }, p.facia)
      .turn(0, turn, 0)
      .at(mid[0], 94.95, mid[2]);
    const rim = [94.02, 95.88].map((y) =>
      beam(
        [spotOn(low, n)[0], y, spotOn(low, n)[2]],
        [spotOn(low, n + 1)[0], y, spotOn(low, n + 1)[2]],
        [mid[0], 0, mid[2]],
        { wide: 0.24, deep: 0.3, paint: p.shell },
      ),
    );
    f.rides(`p${n}`, anchor, face, ...rim);
  }
}

function crown(k: Kit, f: Frame, p: Paints): void {
  const y = 149.4;
  const hoop = (half: number, up: number): Hoop => ({ half, cut: half * 0.36, y: y + up });
  const top = joined(
    slab(hoop(4.6, 0), 0.3, p.steel, 1.6),
    railing(k, hoop(4.5, 0.3), p.steel),
    dish(k, 1.2, p.shell, p.steel)
      .at(3.8, y + 1.9, 0)
      .turn(0, 28, 0),
    dish(k, 0.9, p.shell, p.steel)
      .at(3.7, y + 1.6, 0)
      .turn(0, 164, 0),
    ...[0, 2].map((c) => {
      const [x, z] = RING[c]!;
      return beacon(k, 0.42, p.flash, p.dark).at(x * 3.4, y + 0.6, z * 3.4);
    }),
  );
  for (let i = 0; i < 4; i++) {
    const [low, high] = [MAST[i]![0], MAST[i + 1]![0]];
    const paint = p.band(low);
    const all = new Piece();
    if (i < 2) {
      const [w, v] = i ? [0.72, 0.56] : [0.95, 0.72];
      const spot = (s: number, c: number): V3 => {
        const h = w + (v - w) * s;
        const [x, z] = RING[c % 4]!;
        return [x * h, low + (high - low) * s, z * h];
      };
      const steps = k.fine ? 9 : 1;
      RING.forEach(([x, z], c) => {
        const [u, t] = RING[(c + 1) % 4]!;
        const out: V3 = [x + u, 0, z + t];
        all.add(strut(k, spot(0, c), spot(1, c), [x, 0, 0], { leg: 0.22, paint, hand: x * z }));
        for (let s = 0; s < steps; s++) {
          const [a, b] = [s / steps, (s + 1) / steps];
          all.add(
            strap(spot(a, s % 2 ? c : c + 1), spot(b, s % 2 ? c + 1 : c), out, 0.1, paint),
            strap(spot(b, c), spot(b, c + 1), out, 0.1, paint),
          );
        }
      });
      if (i === 0)
        for (const [n, turn] of [0, 90, 180, 270].entries())
          for (const up of [3, 6.4, 9.8])
            all.add(
              aerial(k, 2.8, p.shell, p.steel)
                .at(0.95 - up * 0.02 + (n % 2) * 0.1, low + up, 0)
                .turn(0, turn, 0),
            );
      else
        for (const up of [2.4, 5.2, 8, 10.8, 13.4])
          all.add(
            batwing(k, 2.4, p.steel)
              .at(0, low + up, 0)
              .turn(0, 45, 0),
          );
    } else {
      const r = i === 2 ? [0.52, 0.46] : [0.34, 0.16];
      all.add(
        k
          .turn(
            [
              [r[0]!, low],
              [r[1]!, high],
            ],
            paint,
            { sides: 12 },
          )
          .copy(),
        k.turn(
          [
            [0.8, low - 0.1],
            [0.8, low + 0.16],
            [0, low + 0.16],
          ],
          p.steel,
          { sides: 12 },
        ),
      );
      const rungs = i === 2 ? [2.4, 4.6, 6.8, 9, 11.2, 13.4] : [2, 4, 6, 8];
      for (const [n, up] of rungs.entries())
        for (const turn of [0, 90, 180, 270]) {
          const reach = i === 2 ? 1.25 : 0.95;
          all.add(
            joined(
              pipe([0.3, 0, 0], [reach, 0, 0], 0.05, p.steel, 4),
              pipe([reach, -0.8, 0], [reach, 0.8, 0], 0.07, p.shell, 4),
            )
              .turn(0, turn + n * 11, 0)
              .at(0, low + up, 0),
          );
        }
      if (i === 3)
        all.add(
          beacon(k, 0.8, p.flash, p.dark).at(0, high - 1.2, 0),
          pipe([0, high, 0], [0, high + 2.4, 0], 0.04, p.steel, 4),
        );
    }
    const anchor = [mastAt(i, 0), mastAt(i, 1), mastAt(i + 1, 0)] as const;
    f.rides(`m${i}`, anchor, all, i === 0 && top);
    if (i === 3) f.plan.spot("flash.top", "m3", moved([0, high - 0.4, 0], anchor[0], -1));
    for (let c = 0; c < 4; c++) {
      f.ghost(mastAt(i, c), mastAt(i + 1, c));
      f.ghost(mastAt(i, c), mastAt(i + 1, c + 1));
      f.ghost(mastAt(i, c + 1), mastAt(i + 1, c));
      f.ghost(mastAt(i + 1, c), mastAt(i + 1, c + 1));
      if (c < 2) f.ghost(mastAt(i + 1, c), mastAt(i + 1, c + 2));
    }
  }
  for (let c = 0; c < 4; c++) {
    f.ghost(mastAt(0, c), mastAt(0, c + 1));
    f.ghost(mastAt(0, c), at(12, c));
    f.ghost(mastAt(0, c), at(11, c));
    f.ghost(mastAt(0, c), at(11, c + 1));
    f.ghost(mastAt(0, c + 1), at(11, c));
  }
}

function aerials(k: Kit, f: Frame, p: Paints): void {
  for (const i of [8, 9, 10])
    FACES.forEach(([x, , z], n) => {
      const [a, b] = [at(i, n), at(i + 1, n)];
      const out = mixed(a, b, 0.5)[0] * RING[n]![0];
      const row = [2.4, 5.6].map((up) =>
        aerial(k, 2.7, p.shell, p.steel)
          .at(out + 0.1, a[1] + up, (n + i) % 2 ? 0.8 : -0.8)
          .turn(0, (Math.atan2(-z, x) * 180) / Math.PI, 0),
      );
      f.dress(`h${i}.${n}`, ...row);
    });
  for (let i = HALL; i < DECK; i++) {
    const [a, b] = [at(i, 1), at(i + 1, 1)];
    const side = (spot: V3): V3 => moved(spot, [-1.02 + i * 0.05, 0, -0.35]);
    f.dress(
      `c${i}.1`,
      beam(side(a), side(b), [-1, 0, 0], { wide: 0.6, deep: 0.16, paint: p.dark }),
    );
  }
}

const draft: Draft = (k) => {
  const b = new Blueprint("tower", k);
  b.wear = 0.34;
  b.shading = { rounds: 0, far: 2.4, rays: 9 };
  const f = new Frame(b);
  const p = paintsOf(k);
  footings(k, b, p);
  legs(k, f, p);
  arches(k, f, p);
  lattice(k, f, p);
  rings(k, f, p);
  aerials(k, f, p);
  shaft(k, f, p);
  sides(k, f, p);
  hall(k, f, p);
  middle(k, f, p);
  deck(k, f, p);
  crown(k, f, p);
  return b;
};

export default draft;
