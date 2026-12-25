import { apart, Blueprint, joined, mixed, moved, Piece } from "#/forge/index.ts";
import type { Draft, Kit, P2, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { floodlight } from "./gear/floods.ts";
import type { FloodPaints } from "./gear/floods.ts";
import { beacon, insulator } from "./gear/radio.ts";
import { stripes } from "./gear/signs.ts";
import { beam, cornersOf, FACES, Frame, gusset, pipe, RING, strap, strut } from "./gear/steel.ts";

const LEVELS = [
  [0.9, 4.7],
  [9.2, 3.85],
  [18.3, 3],
  [27.4, 2.25],
  [36.4, 1.75],
  [45.4, 1.5],
  [54.4, 1.25],
  [63, 0.4],
] as const;
const ARMS = [
  [4, 7.4],
  [5, 8.6],
  [6, 6.4],
] as const;
const TOP = LEVELS.length - 1;

const at = cornersOf(LEVELS);

interface Paints {
  band(level: number): number;
  steel: number;
  dark: number;
  concrete: number;
  clay: number;
  wire: number;
  lamp: number;
  flash: number;
  team: number;
  shell: number;
  flood: FloodPaints;
}

function paintsOf(k: Kit): Paints {
  const orange = k.paint({ color: 0xd8451a, rough: 0.5 });
  const white = k.paint({ color: 0xe9e5dc, rough: 0.52 });
  const [steel, dark] = [
    k.paint({ color: 0x8f9496, rough: 0.5, metal: 0.5 }),
    k.paint({ color: 0x24272a, rough: 0.6 }),
  ];
  return {
    band: (level) => (level % 2 ? white : orange),
    steel,
    dark,
    concrete: k.paint({ color: 0xa8a49a, rough: 0.92 }),
    clay: k.paint({ color: 0x6d4a38, rough: 0.22 }),
    wire: k.paint({ color: 0x35383a, rough: 0.55, metal: 0.4 }),
    lamp: k.paint({ color: 0xffffff, rough: 0.3, glow: 0.8, team: "lamp" }),
    flash: k.paint({ color: 0xffffff, rough: 0.3, glow: 1.5, team: "lamp" }),
    team: k.paint({ color: 0xffffff, rough: 0.45, team: "first" }),
    shell: k.paint({ color: 0xd9d8d0, rough: 0.45 }),
    flood: {
      shell: steel,
      dark,
      light: k.paint({ color: 0xffc78a, rough: 0.3, glow: 2.2 }),
    },
  };
}

const box = (k: Kit, size: V3, spot: V3, paint: number, bevel = 0.05): Piece =>
  k.block(...size, paint, bevel, 0).at(...spot);

function legs(k: Kit, f: Frame, p: Paints): void {
  for (let i = 0; i < TOP; i++)
    for (let c = 0; c < 4; c++) {
      const [a, b] = [at(i, c), at(i + 1, c)];
      const [x, z] = RING[c]!;
      const paint = p.band(i);
      const leg = 0.46 - i * 0.035;
      const steps =
        k.fine && c === 1 && i < 6
          ? Array.from({ length: 14 }, (_, n) => {
              const foot = mixed(a, b, (n + 0.5) / 14);
              return pipe(
                foot,
                moved(foot, [n % 2 ? -0.55 : 0, 0, n % 2 ? 0 : 0.55]),
                0.03,
                p.steel,
                4,
              );
            })
          : [];
      f.bar(`c${i}.${c}`, a, b, strut(k, a, b, [x, 0, z], { leg, paint, hand: 1 }), ...steps);
      if (!k.fine || i === 0) continue;
      const up: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      f.dress(
        `c${i}.${c}`,
        gusset(moved(a, [x * 0.06, 0, -z * 0.3]), [x, 0, 0], up, [0.8, 1.1], paint),
        gusset(moved(a, [-x * 0.3, 0, z * 0.06]), [0, 0, z], up, [0.8, 1.1], paint),
      );
    }
}

function lattice(k: Kit, f: Frame, p: Paints): void {
  for (let i = 0; i < TOP; i++)
    FACES.forEach((out, n) => {
      const [a, b, c, d] = [at(i, n), at(i, n + 1), at(i + 1, n + 1), at(i + 1, n)];
      const paint = p.band(i);
      const leg = 0.27 - i * 0.02;
      const thin = { leg: 0.14, paint };
      const heart = mixed(a, c, apart(a, b) / (apart(a, b) + apart(c, d)));
      const low = i < 3 && k.fine;
      f.bar(
        `d${i}.${n}a`,
        a,
        c,
        strut(k, moved(a, out, 0.07), moved(c, out, 0.07), out, { leg, paint }),
        ...(low
          ? [
              strut(k, mixed(a, heart, 0.5), mixed(a, d, 0.28), out, thin),
              strut(k, mixed(a, heart, 0.5), mixed(a, b, 0.3), out, thin),
              strut(k, heart, mixed(a, d, 0.56), out, thin),
            ]
          : []),
        k.fine && gusset(heart, out, [0, 1, 0], [0.6, 0.6], paint),
      );
      f.bar(
        `d${i}.${n}b`,
        b,
        d,
        strut(k, moved(b, out, -0.07), moved(d, out, -0.07), out, { leg, paint, hand: -1 }),
        ...(low
          ? [
              strut(k, mixed(b, heart, 0.5), mixed(b, c, 0.28), out, thin),
              strut(k, mixed(b, heart, 0.5), mixed(a, b, 0.7), out, thin),
              strut(k, heart, mixed(b, c, 0.56), out, thin),
            ]
          : []),
      );
      f.bar(`h${i + 1}.${n}`, d, c, strut(k, d, c, out, { leg: 0.24, paint }));
    });
  for (let i = 1; i <= TOP; i++) {
    f.ghost(at(i, 0), at(i, 2));
    f.ghost(at(i, 1), at(i, 3));
  }
}

function arms(k: Kit, f: Frame, p: Paints): void {
  ARMS.forEach(([level, reach], n) => {
    const [y] = LEVELS[level]!;
    const paint = p.band(level);
    for (const s of [1, -1] as const) {
      const [c, d] = s > 0 ? [0, 1] : [3, 2];
      const tip: V3 = [0, y + 0.9, s * reach];
      const [a, b] = [at(level, c), at(level, d)];
      const [u, v] = [mixed(a, at(level + 1, c), 0.36), mixed(b, at(level + 1, d), 0.36)];
      const size = { leg: 0.25, paint };
      const bits: Piece[] = [
        strut(k, a, tip, [0, -1, 0], size),
        strut(k, b, tip, [0, -1, 0], { ...size, hand: -1 }),
        strut(k, u, tip, [0, 1, 0], size),
        strut(k, v, tip, [0, 1, 0], { ...size, hand: -1 }),
      ];
      const steps = k.fine ? 4 : 0;
      for (let i = 0; i < steps; i++) {
        const [q, r] = [i / steps, (i + 1) / steps];
        const [e, g] = i % 2 ? [a, b] : [b, a];
        bits.push(
          strap(mixed(e, tip, q), mixed(g, tip, r), [0, -1, 0], 0.13, paint),
          strap(mixed(i % 2 ? a : u, tip, q), mixed(i % 2 ? u : a, tip, r), [1, 0, 0], 0.13, paint),
          strap(
            mixed(i % 2 ? b : v, tip, q),
            mixed(i % 2 ? v : b, tip, r),
            [-1, 0, 0],
            0.13,
            paint,
          ),
        );
      }
      const name = `arm${n}.${s > 0 ? "r" : "l"}`;
      const [near, far] = [moved(tip, [0.3, -0.25, 0]), moved(tip, [-0.3, -0.25, 0])];
      const [east, west] = [moved(tip, [3.5, -0.75, 0]), moved(tip, [-3.5, -0.75, 0])];
      bits.push(
        insulator(k, near, east, 9, p.clay),
        insulator(k, far, west, 9, p.clay),
        k.cable(east, west, 2.4, 0.075, p.wire, 12),
        beacon(k, n === 1 ? 0.5 : 0.36, n === 1 ? p.flash : p.lamp, p.dark).at(
          0,
          y + 1.15,
          s * reach,
        ),
      );
      f.rides(name, [a, b, at(level + 1, c)], ...bits);
      f.plan
        .spot(`${name}e`, name, moved(east, a, -1))
        .spot(`${name}w`, name, moved(west, a, -1))
        .spot(`horn.${n}${s > 0 ? "r" : "l"}`, name, moved([0, y + 1.9, s * reach], a, -1));
      if (n === 1)
        f.plan.spot(`flash.${s > 0 ? "r" : "l"}`, name, moved([0, y + 1.7, s * reach], a, -1));
    }
  });
}

const NUMBER: Label = {
  wide: 3.4,
  high: 2.2,
  fine: 70,
  marks: [
    { rect: [0, 0, 3.4, 2.2], fill: "#f1eee3" },
    { path: "M0.1 0.1 H3.3 V2.1 H0.1Z", line: "#1b4a34", width: 0.06 },
    { text: "大汐港線", at: [1.7, 0.56], size: 0.62, fill: "#1b4a34", weight: 900 },
    { text: "154kV", at: [1.02, 1.52], size: 0.5, fill: "#1b1b1b", letters: "latin" },
    { text: "No.27", at: [2.5, 1.52], size: 0.5, fill: "#1b1b1b", letters: "latin" },
  ],
};

const DANGER: Label = {
  wide: 1.8,
  high: 2.4,
  fine: 70,
  marks: [
    { rect: [0, 0, 1.8, 2.4], fill: "#f4e13a" },
    { path: "M1.02 0.16 L0.56 1.02 L0.9 1.02 L0.72 1.62 L1.3 0.78 L0.94 0.78Z", fill: "#c4231a" },
    { text: "高電圧", at: [0.9, 1.86], size: 0.44, fill: "#1b1b1b", weight: 900 },
    { text: "のぼるな きけん", at: [0.9, 2.2], size: 0.21, fill: "#1b1b1b" },
  ],
};

function ground(k: Kit, b: Blueprint, p: Paints): void {
  const wide = 6.6;
  const cut = 2.4;
  const line: P2[] = [
    [wide, -wide + cut],
    [wide, wide - cut],
    [wide - cut, wide],
    [-wide + cut, wide],
    [-wide, wide - cut],
    [-wide, -wide + cut],
    [-wide + cut, -wide],
    [wide - cut, -wide],
  ];
  const island = k.prism(line, 0.7, p.concrete, { bevel: 0.08 }).turn(-90, 0, 0).at(0, 0.35, 0);
  const rail = new Piece();
  line.forEach(([x, z], n) => {
    const [u, w] = line[(n + 1) % 8]!;
    const [a, c]: [V3, V3] = [
      [x * 0.97, 0.7, z * 0.97],
      [u * 0.97, 0.7, w * 0.97],
    ];
    const out: V3 = [x + u, 0, z + w];
    const turn = (Math.atan2(x + u, z + w) * 180) / Math.PI;
    const long = apart(a, c);
    if (k.fine && long > 4)
      rail.add(
        k
          .plate(stripes(long, 0.6))
          .turn(0, turn, 0)
          .at(((x + u) / 2) * 1.004, 0.36, ((z + w) / 2) * 1.004),
      );
    const count = k.fine ? Math.round(long / 1.7) : 1;
    for (let i = 0; i < count; i++) {
      const foot = mixed(a, c, i / count);
      rail.add(beam(foot, moved(foot, [0, 2.1, 0]), out, { wide: 0.09, paint: p.steel }));
    }
    for (const up of k.fine ? [0.25, 0.7, 1.15, 1.6, 2.05] : [1.2])
      rail.add(strap(moved(a, [0, up, 0]), moved(c, [0, up, 0]), out, k.fine ? 0.1 : 0.9, p.steel));
  });
  const feet = RING.map(([x, z]) =>
    k
      .turn(
        [
          [1.15, 0],
          [1, 0.55],
          [0.8, 0.62],
          [0, 0.62],
        ],
        p.concrete,
        { sides: 14 },
      )
      .at(x * 4.72, 0.68, z * 4.72),
  );
  const cabinet = (x: number, z: number, long: number, tall: number) =>
    joined(
      box(k, [long, tall, 1.5], [x, 0.7 + tall / 2, z], p.team),
      box(k, [long + 0.16, 0.14, 1.7], [x, 0.76 + tall, z], p.shell),
      k.fine && box(k, [long * 0.86, tall * 0.3, 0.06], [x, 0.7 + tall * 0.62, z + 0.76], p.dark),
      box(k, [long * 0.8, 0.16, 0.12], [x, 0.7 + tall * 0.9, z + 0.78], p.lamp, 0),
      box(k, [long * 0.8, 0.16, 0.12], [x, 0.7 + tall * 0.9, z - 0.78], p.lamp, 0),
    );
  RING.forEach(([x, z], c) => {
    b.put(
      "root",
      floodlight(k, 1.05, 60, p.flood)
        .turn(0, (Math.atan2(z, -x) * 180) / Math.PI, 0)
        .at(x * 5.1, 1.48, z * 5.1),
    ).spot(`flood.${c}`, "root", [x * 5.1, 1.6, z * 5.1]);
  });
  b.put(
    "root",
    joined(
      island,
      rail,
      ...feet,
      cabinet(0.3, 1.5, 3.4, 2.3),
      cabinet(-0.6, -1.6, 2.4, 1.9),
      ...[1.4, 0.2, -1].map((x) =>
        k.tube(
          [
            [x, 2.9, 1.5],
            [x, 3.5, 1.5],
            [x * 0.5 + 2.4, 5.2, 3.2],
            [x * 0.2 + 3.2, 9, 3.7],
          ],
          0.09,
          p.wire,
          { sides: 5 },
        ),
      ),
    ),
  );
}

function plates(k: Kit, f: Frame): void {
  if (!k.fine) return;
  FACES.forEach((out, n) => {
    const [y, wide] = [6.2, 4.4];
    const turn = (Math.atan2(out[0], out[2]) * 180) / Math.PI;
    const face = n % 2 ? NUMBER : DANGER;
    const side = n % 2 ? 0 : 1.6;
    f.dress(`d0.${n}b`, k.plate(face).at(side, y, wide).turn(0, turn, 0));
  });
}

function crown(k: Kit, f: Frame, p: Paints): void {
  const [y] = LEVELS[TOP]!;
  const cap = joined(
    box(k, [1.1, 0.2, 1.1], [0, y + 0.1, 0], p.steel),
    pipe([0, y, 0], [0, y + 1.6, 0], 0.09, p.steel),
    beacon(k, 0.62, p.flash, p.dark).at(0, y + 1, 0),
  );
  f.rides("peak", [at(TOP - 1, 0), at(TOP - 1, 1), at(TOP, 0)], cap);
  const [a, b] = [at(TOP - 1, 0), at(TOP, 0)];
  f.plan.spot("peake", "peak", [-a[0] + 0.5, b[1] - a[1], -a[2]]);
  f.plan.spot("peakw", "peak", [-a[0] - 0.5, b[1] - a[1], -a[2]]);
  f.plan.spot("flash.top", "peak", [-a[0], b[1] - a[1] + 1.8, -a[2]]);
}

const draft: Draft = (k) => {
  const b = new Blueprint("pylon", k);
  b.wear = 0.36;
  b.shading = { rounds: 0, far: 1.6, rays: 12 };
  const f = new Frame(b);
  const p = paintsOf(k);
  ground(k, b, p);
  legs(k, f, p);
  lattice(k, f, p);
  arms(k, f, p);
  plates(k, f);
  crown(k, f, p);
  return b;
};

export default draft;
