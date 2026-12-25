import { ART } from "./signs.ts";
import type { ArtKind } from "./signs.ts";
import type { Dress, Face, Flank, Range, Site, Skin, Volume } from "./site.ts";

const CONCRETE = 0xb5b1a6;
const STEEL = 0x9da1a1;
const FACE = { fan: 0, fans: 1, door: 2, wood: 3, cubicle: 4, meters: 5, lattice: 6, vendor: 7 };

export const shrunk = ({ u, o, y }: Volume, by: number): Volume => ({
  u: [u[0] + by, u[1] - by],
  o: [o[0] + by, o[1] - by],
  y,
});

export const art = (site: Site, kind: ArtKind) => site.dice.pick(ART[kind]);

export interface Crown {
  parapet: number;
  wall: number;
  roof: Skin;
  coping?: number;
  thick?: number;
}

export function crown(
  site: Site,
  volume: Volume,
  { parapet, wall, roof, coping = STEEL, thick = 0.22 }: Crown,
): void {
  const top = volume.y[1];
  const deck = top - parapet;
  site.lid(volume, deck, roof);
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(volume, face);
    const x: Range = face % 2 ? [thick, flank.wide - thick] : [0, flank.wide];
    site.box(
      flank,
      { x, y: [deck, top - 0.05], out: [-thick, 0.02] },
      { look: "plain", color: wall },
    );
    site.box(
      flank,
      { x: [-0.03, flank.wide + 0.03], y: [top - 0.05, top], out: [-thick - 0.04, 0.06] },
      { look: "metal", color: coping },
    );
  }
}

export function fanUnit(
  site: Site,
  flank: Flank,
  x: number,
  y: number,
  out: number,
  tall = false,
): void {
  const high = tall ? 1.35 : 0.66;
  site.box(
    flank,
    { x: [x, x + 0.86], y: [y, y + high], out: [out, out + 0.34] },
    { look: "sign", color: 0xcfcbbd, art: ART.face[tall ? FACE.fans : FACE.fan]!, shade: 0.7 },
  );
}

export function hungUnits(
  site: Site,
  flank: Flank,
  from: number,
  story: number,
  floors: number,
  share: number,
): void {
  const x = site.dice.between(0.5, Math.max(0.6, flank.wide - 1.6));
  for (let n = 0; n < floors; n++) {
    if (!site.chance(share)) continue;
    const y = from + n * story + 0.25;
    fanUnit(site, flank, x, y, 0.12);
    site.box(
      flank,
      { x: [x - 0.05, x + 0.9], y: [y - 0.08, y], out: [0, 0.5] },
      { look: "metal", color: STEEL },
    );
    site.box(
      flank,
      { x: [x + 0.95, x + 1.05], y: [y - story + 0.4, y + 0.4], out: [0, 0.09] },
      { look: "plain", color: 0xc9c4b6 },
    );
  }
}

export function pipes(site: Site, flank: Flank, top: number, count: number, color: number): void {
  for (let n = 0; n < count; n++) {
    const x = site.dice.between(0.3, flank.wide - 0.4);
    site.box(flank, { x: [x, x + 0.11], y: [0, top], out: [0.03, 0.15] }, { look: "plain", color });
  }
}

export function duct(site: Site, flank: Flank, top: number): void {
  const x = site.dice.between(0.4, Math.max(0.5, flank.wide - 1.2));
  const wide = site.dice.between(0.4, 0.62);
  const dress: Dress = { look: "metal", color: 0xa9adab };
  site.box(flank, { x: [x, x + wide], y: [2.6, top + 1.1], out: [0.1, 0.1 + wide] }, dress);
  site.box(
    flank,
    { x: [x, x + wide], y: [top + 0.8, top + 1.1 + wide * 0.4], out: [-1.1, 0.12 + wide] },
    dress,
  );
}

export function sleeves(site: Site, flank: Flank, from: number, to: number, right: boolean): void {
  const room = to - from;
  if (room < 2.6) return;
  const x = right ? flank.wide - 0.34 : 0.12;
  const [kind, slim] =
    site.chance(0.36) && room > 4.5 ? (["stack", 4] as const) : (["sleeve", 4.9] as const);
  const put = (kindOf: ArtKind, y: Range, wide: number) => {
    site.sign(
      flank,
      { x: [x, x + 0.22], y, out: [0.18, 0.18 + wide] },
      art(site, kindOf),
      1.7,
      0x6f6c64,
    );
    for (const at of [y[0] + 0.25, y[1] - 0.35])
      site.box(
        flank,
        { x: [x + 0.07, x + 0.15], y: [at, at + 0.08], out: [0, 0.2] },
        { look: "metal", color: STEEL },
      );
  };
  const wide = Math.min(1.25, Math.max(0.8, room / slim));
  const high = Math.min(room, wide * slim);
  if (room > high * 1.9 && site.chance(0.7)) {
    put("sleeve", [from, from + high], wide);
    put("sleeve", [from + high + 0.15, from + high * 2 + 0.15], wide);
  } else put(kind, [to - high, to], wide);
}

export function fascia(
  site: Site,
  flank: Flank,
  y: number,
  high: number,
  x: Range = [0.05, flank.wide - 0.05],
): void {
  const wide = x[1] - x[0];
  const most = high * 9;
  const own: Range = wide > most ? [x[0], x[0] + most] : x;
  site.sign(flank, { x: own, y: [y, y + high], out: [0.02, 0.24] }, art(site, "fascia"), 1.6);
  if (wide > most + 0.6)
    site.box(
      flank,
      { x: [own[1], x[1]], y: [y, y + high], out: [0.02, 0.2] },
      { look: "metal", color: 0xd6d2c6 },
    );
}

const TENTS = [0x8e2b20, 0x24543a, 0x1f3f66, 0x7a4a26, 0xb98a2a, 0x5a5d58] as const;
export function awning(
  site: Site,
  flank: Flank,
  y: number,
  reach: number,
  x: Range = [0.1, flank.wide - 0.1],
): void {
  const color = site.dice.pick(TENTS);
  const lean = 0.42;
  site.box(
    flank,
    { x, y: [y - 0.03, y + 0.03], out: [0, reach / Math.cos(lean)], tip: lean },
    { look: "cloth", color },
  );
  site.box(
    flank,
    { x, y: [y - reach * 0.36 - 0.28, y - reach * 0.22 - 0.1], out: [reach * 0.98, reach + 0.02] },
    { look: "cloth", color },
  );
}

export function vendors(site: Site, flank: Flank, x: number, count: number): void {
  for (let n = 0; n < count; n++)
    site.sign(
      flank,
      { x: [x + n * 1.08, x + n * 1.08 + 1], y: [0.05, 1.88], out: [0.06, 0.8] },
      ART.face[FACE.vendor + Math.floor(site.dice.next() * 4)]!,
      1.9,
      0xb9b5aa,
    );
}

export function door(site: Site, flank: Flank, x: number, wooden = false, y = 0): void {
  site.sign(
    flank,
    { x: [x, x + 0.95], y: [y, y + 2.05], out: [0.01, 0.07] },
    ART.face[wooden ? FACE.wood : FACE.door]!,
    0,
  );
}

export function billboard(site: Site, volume: Volume, y: number): void {
  const flank = site.flank(volume, 0);
  const wide = Math.min(flank.wide * 0.94, 11);
  const high = wide / 2.8;
  const x: Range = [(flank.wide - wide) / 2, (flank.wide + wide) / 2];
  site.sign(flank, { x, y: [y + 1, y + 1 + high], out: [-0.75, -0.45] }, art(site, "top"), 1.5);
  const dress: Dress = { look: "metal", color: 0x7d7f7c };
  const posts = Math.max(2, Math.round(wide / 2.2));
  for (let n = 0; n <= posts; n++) {
    const at = x[0] + 0.15 + ((wide - 0.4) * n) / posts;
    site.box(flank, { x: [at, at + 0.12], y: [y, y + 0.8 + high], out: [-0.95, -0.8] }, dress);
    site.beam(
      site.from(flank, at, y + high, -0.9),
      site.from(flank, at, y, -2.5),
      [0.1, 0.1],
      dress,
    );
  }
  for (const share of [0.2, 0.6, 1])
    site.box(flank, { x, y: [y + high * share, y + high * share + 0.1], out: [-1, -0.88] }, dress);
}

type Maker = (site: Site, spot: { u: number; o: number; y: number; flank: Flank }) => void;

const gear: readonly (readonly [size: Range, weight: number, make: Maker])[] = [
  [
    [2.9, 1.2],
    5,
    (site, { u, o, y, flank }) => {
      const count = 2 + Math.floor(site.dice.next() * 2);
      const tall = site.chance(0.4);
      for (let n = 0; n < count; n++)
        fanUnit(site, flank, u - 1.4 + n * 0.98, y + 0.12, o - 0.17, tall);
      site.box(
        flank,
        { x: [u - 1.45, u - 1.45 + count * 0.98], y: [y, y + 0.12], out: [o - 0.3, o + 0.3] },
        { look: "plain", color: 0x8f8c84 },
      );
    },
  ],
  [
    [2.4, 2],
    3,
    (site, { u, o, y, flank }) => {
      const legs: Dress = { look: "metal", color: 0x7f837f };
      for (const at of [-0.85, 0, 0.75])
        site.box(
          flank,
          { x: [u + at, u + at + 0.12], y: [y, y + 0.8], out: [o - 0.8, o + 0.8] },
          legs,
        );
      site.box(
        flank,
        { x: [u - 1, u + 1], y: [y + 0.8, y + 2.4], out: [o - 0.8, o + 0.8] },
        { look: "tank", color: site.dice.pick([0xd9d2bb, 0xc3cdce, 0xd6d6d0]) },
      );
    },
  ],
  [
    [2.7, 1.4],
    2,
    (site, { u, o, y, flank }) => {
      site.sign(
        flank,
        { x: [u - 1.2, u + 1.2], y: [y + 0.2, y + 2.1], out: [o - 0.55, o + 0.55] },
        ART.face[FACE.cubicle]!,
        0,
        0xc6c4b8,
      );
      site.box(
        flank,
        { x: [u - 1.25, u + 1.25], y: [y, y + 0.2], out: [o - 0.6, o + 0.6] },
        { look: "plain", color: CONCRETE },
      );
    },
  ],
  [
    [2.8, 2],
    2,
    (site, { u, o, y, flank }) => {
      for (const at of [-0.95, 0.05, 1.05])
        site.box(
          flank,
          {
            x: [u + at - 0.45, u + at + 0.45],
            y: [y + 0.52, y + 0.57],
            out: [o - 0.85, o + 0.85],
            tip: 0.36,
          },
          { look: "tank", color: 0x26313f },
        );
      site.box(
        flank,
        { x: [u - 1.4, u + 1.5], y: [y, y + 0.5], out: [o - 0.7, o - 0.6] },
        { look: "bars", color: 0x8c8f8c },
      );
    },
  ],
  [
    [1.4, 1.4],
    2,
    (site, { u, o, y }) =>
      site.prop("vent", site.spot(u, y, o), { size: site.dice.between(0.8, 1.25) }),
  ],
  [
    [1.6, 1.6],
    2,
    (site, { u, o, y }) =>
      site.prop("drum", site.spot(u, y, o), { tint: site.dice.pick([0xe6e1d0, 0xbccacb]) }),
  ],
  [
    [1.2, 1.2],
    2,
    (site, { u, o, y }) =>
      site.prop("antenna", site.spot(u, y, o), { turn: site.dice.between(-0.6, 0.6) }),
  ],
  [
    [2.6, 0.8],
    2,
    (site, { u, o, y, flank }) => {
      site.box(
        flank,
        { x: [u - 1.2, u + 1.2], y: [y, y + 0.35], out: [o - 0.25, o + 0.25] },
        { look: "plain", color: 0x8d6a50 },
      );
      site.box(
        flank,
        {
          x: [u - 1.15, u + 1.15],
          y: [y + 0.3, y + site.dice.between(0.7, 1.1)],
          out: [o - 0.3, o + 0.3],
        },
        { look: "leaf", color: 0x5c7a3a },
      );
    },
  ],
];

export function rooftop(site: Site, volume: Volume, y: number, share: number): void {
  const { u, o } = shrunk(volume, 0.7);
  const taken: [number, number, number, number][] = [];
  const flank = site.flank({ u: [0, 1], o: [0, 0], y: volume.y }, 0);
  const room = (u[1] - u[0]) * (o[1] - o[0]);
  const tries = Math.min(26, Math.round((room / 9) * share));
  const whole = gear.reduce((sum, [, weight]) => sum + weight, 0);
  for (let n = 0; n < tries; n++) {
    let left = site.dice.next() * whole;
    const [[wide, deep], , make] = gear.find(([, weight]) => (left -= weight) < 0) ?? gear[0]!;
    if (u[1] - u[0] < wide || o[1] - o[0] < deep) continue;
    const at = {
      u: site.dice.between(u[0] + wide / 2, u[1] - wide / 2),
      o: site.dice.between(o[0] + deep / 2, o[1] - deep / 2),
    };
    const clash = taken.some(
      ([cu, co, cw, cd]) =>
        Math.abs(cu - at.u) < (cw + wide) / 2 + 0.25 &&
        Math.abs(co - at.o) < (cd + deep) / 2 + 0.35,
    );
    if (clash) continue;
    taken.push([at.u, at.o, wide, deep]);
    make(site, { ...at, y, flank });
  }
}

export function penthouse(site: Site, volume: Volume, y: number, wall: number): Volume {
  const { u, o } = volume;
  const [wide, deep, high] = [
    Math.min(3.4, (u[1] - u[0]) * 0.42),
    Math.min(4.2, (o[1] - o[0]) * 0.34),
    site.dice.between(2.6, 3.4),
  ];
  const right = site.chance(0.5);
  const own: Volume = {
    u: right ? [u[1] - wide - 0.5, u[1] - 0.5] : [u[0] + 0.5, u[0] + 0.5 + wide],
    o: [o[0] + 0.6, o[0] + 0.6 + deep],
    y: [y, y + high],
  };
  const skin: Skin = { style: "blank", finish: "spray", wall, story: high };
  site.walls(own, own.y, [skin, skin, skin, skin]);
  crown(site, own, {
    parapet: 0.25,
    wall,
    roof: { style: "flat", finish: "membrane", wall: 0x8b8a84 },
    thick: 0.14,
  });
  door(site, { ...site.flank(own, 0), at: site.from(site.flank(own, 0), 0, y, 0) }, wide * 0.3);
  if (site.chance(0.55))
    site.prop(
      "drum",
      site.spot((own.u[0] + own.u[1]) / 2, y + high - 0.2, (own.o[0] + own.o[1]) / 2),
    );
  else site.prop("antenna", site.spot(own.u[0] + 0.6, y + high - 0.2, own.o[0] + 0.6));
  return own;
}

export function innards(
  site: Site,
  volume: Volume,
  levels: readonly number[],
  office: boolean,
): void {
  const inside = shrunk(volume, 0.25);
  const slab: Skin = {
    style: "flat",
    finish: "floor",
    wall: office ? 0x7d786e : 0x97795a,
    thick: 0.28,
    inner: true,
  };
  for (const y of levels) site.lid(inside, y, slab);
  const top = levels.at(-1)!;
  const plaster: Skin = {
    style: "blank",
    finish: "mortar",
    wall: office ? 0xc9c8c0 : 0xcfc3ab,
    thick: 0.16,
    inner: true,
  };
  const { u, o } = inside;
  const mid = (o[0] + o[1]) / 2 - (o[1] - o[0]) * 0.08;
  const [foot, first] = [levels[0]!, levels.length > 2 ? levels[1]! : top];
  site.storeys ??=
    levels.length > 2
      ? { ground: first, story: (top - first) / (levels.length - 2) }
      : { ground: foot, story: top - foot };
  const parted = (flank: Flank): void => {
    site.wall(flank, [foot, first], { ...plaster, story: first - foot });
    site.wall(flank, [first, top], { ...plaster, story: (top - first) / (levels.length - 2) });
  };
  parted(site.flank({ u, o: [o[0], mid], y: volume.y }, 0));
  const cuts = Math.max(1, Math.round((u[1] - u[0]) / 7));
  for (let n = 1; n <= cuts; n++) {
    const at = u[0] + ((u[1] - u[0]) * (n - 0.4)) / cuts;
    parted(site.flank({ u: [u[0], at], o, y: volume.y }, 1));
  }
  const front = site.flank(inside, 0);
  const colors = office
    ? [0x9a9c9b, 0x6f7376, 0xc9b896, 0x4f5a66]
    : [0x8b5e3c, 0xc7a978, 0x6e7f73, 0xa34b3b];
  for (const face of [0, 2] as const) {
    const flank = face ? site.flank(inside, 2) : front;
    for (const y of levels.slice(0, -1).filter((_, n) => levels.length < 9 || n % 2 === 0))
      for (let x = 0.8; x < flank.wide - 1.4; x += site.dice.between(1.7, 3.2)) {
        const high = site.dice.pick(office ? [0.72, 0.72, 1.1, 1.8] : [0.45, 0.7, 1.7, 0.9]);
        const wide = site.dice.between(0.8, 1.5);
        const back = site.dice.between(0.5, 2.2);
        site.box(
          flank,
          { x: [x, x + wide], y: [y, y + high], out: [-back - site.dice.between(0.4, 0.8), -back] },
          { look: "plain", color: site.dice.pick(colors), shade: 0.5, inner: true },
        );
      }
  }
}

export const openFace = (site: Site, face: Face): boolean => site.gap(face) >= 4.4;
