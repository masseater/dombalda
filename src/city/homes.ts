import { Vector3 } from "three/webgpu";
import {
  art,
  crown,
  door,
  fanUnit,
  hungUnits,
  innards,
  openFace,
  penthouse,
  pipes,
  rooftop,
  shrunk,
} from "./fittings.ts";
import { ART } from "./signs.ts";
import type { Dress, Flank, Range, Site, Skin, Volume } from "./site.ts";

const SIDINGS = [
  0xd8cfbe, 0xc6b9a2, 0xe2ded4, 0xa8a396, 0x8f7f6a, 0xb9a58a, 0xd2c6a8, 0xcfd2cd, 0x9c9f97,
] as const;
const MODERN = [0x4c4844, 0xe6e3da, 0x5f5b54, 0xd9d6cc, 0x3f4346] as const;
const TILES = [0x4d5054, 0x3f4a55, 0x6b3f30, 0x35383a, 0x54564f] as const;
const SLATES = [0x4a4644, 0x5b4a41, 0x39424a, 0x55504a, 0x3f4a42] as const;
const SHEETS = [0x6d3a2c, 0x2f4a5a, 0x58605c, 0x7d3428, 0x3c5647] as const;
const LINEN = [0xd8d6cc, 0x8fa7ba, 0xb4584a, 0xd9c98f, 0x5f7a5d, 0x44506a, 0xe3ded2] as const;

const middle = (range: Range): number => (range[0] + range[1]) / 2;
const span = (range: Range): number => range[1] - range[0];

interface Cover {
  skin: Skin;
  eaves: number;
  ridge: number;
  edge: number;
}

function sheet(
  site: Site,
  corners: readonly [Vector3, Vector3, Vector3],
  lean: Range,
  { skin }: Cover,
): void {
  site.slope(corners, lean, skin);
  const drop = new Vector3(0, -0.16, 0);
  const [from, to, up] = corners.map((each) => each.clone().add(drop)) as [
    Vector3,
    Vector3,
    Vector3,
  ];
  const across = to.clone().sub(from);
  site.slope([to, from, up.clone().add(across)], [lean[1], lean[0]], {
    style: "blank",
    finish: "board",
    wall: 0xcfc8b8,
  });
}

function gabled(site: Site, { u, o }: Volume, cover: Cover, along: boolean): void {
  const [major, minor] = along ? [u, o] : [o, u];
  const at = (long: number, y: number, short: number) =>
    along ? site.spot(long, y, short) : site.spot(short, y, long);
  const half = span(minor) / 2;
  const steep = (cover.ridge - cover.eaves) / half;
  const lip = 0.55;
  const low = cover.eaves - lip * steep;
  const [a, b] = [major[0] - 0.38, major[1] + 0.38];
  const mid = middle(minor);
  const edge: Dress = { look: "plain", color: cover.edge };
  for (const way of [1, -1] as const) {
    const out = mid + way * (half + lip);
    const [left, right] = way > 0 === along ? [a, b] : [b, a];
    sheet(
      site,
      [at(left, low, out), at(right, low, out), at(left, cover.ridge, mid)],
      [0, 0],
      cover,
    );
    site.beam(at(a, low - 0.1, out), at(b, low - 0.1, out), [0.2, 0.1], edge);
    for (const end of [a, b])
      site.beam(at(end, low - 0.06, out), at(end, cover.ridge - 0.06, mid), [0.24, 0.06], edge);
  }
  const cap: Dress = { look: "kawara", color: cover.skin.wall };
  site.beam(
    at(a - 0.02, cover.ridge + 0.05, mid),
    at(b + 0.02, cover.ridge + 0.05, mid),
    [0.24, 0.3],
    cap,
  );
}

function hipped(site: Site, { u, o }: Volume, cover: Cover): void {
  const lip = 0.55;
  const steep = (cover.ridge - cover.eaves) / (span(o) / 2);
  const low = cover.eaves - lip * steep;
  const [u0, u1, o0, o1] = [u[0] - lip, u[1] + lip, o[0] - lip, o[1] + lip];
  const run = Math.min((o1 - o0) / 2, (u1 - u0) / 2 - 0.4);
  const mid = middle(o);
  const [r0, r1] = [u0 + run, u1 - run];
  const top = cover.ridge;
  const deep = (o1 - o0) / 2;
  sheet(
    site,
    [site.spot(u0, low, o1), site.spot(u1, low, o1), site.spot(u0, top, mid)],
    [run, run],
    cover,
  );
  sheet(
    site,
    [site.spot(u1, low, o0), site.spot(u0, low, o0), site.spot(u1, top, mid)],
    [run, run],
    cover,
  );
  sheet(
    site,
    [site.spot(u1, low, o1), site.spot(u1, low, o0), site.spot(r1, top, o1)],
    [deep, deep],
    cover,
  );
  sheet(
    site,
    [site.spot(u0, low, o0), site.spot(u0, low, o1), site.spot(r0, top, o0)],
    [deep, deep],
    cover,
  );
  const edge: Dress = { look: "plain", color: cover.edge };
  const cap: Dress = { look: "kawara", color: cover.skin.wall };
  const corners = [
    site.spot(u0, low, o1),
    site.spot(u1, low, o1),
    site.spot(u1, low, o0),
    site.spot(u0, low, o0),
  ];
  const ends = [site.spot(r0, top, mid), site.spot(r1, top, mid)];
  corners.forEach((corner, n) => {
    const next = corners[(n + 1) % 4]!;
    site.beam(corner.clone().setY(low - 0.1), next.clone().setY(low - 0.1), [0.2, 0.1], edge);
    site.beam(corner, ends[n === 0 || n === 3 ? 0 : 1]!, [0.16, 0.24], cap);
  });
  site.beam(ends[0]!, ends[1]!, [0.24, 0.3], cap);
}

function gables(site: Site, volume: Volume, cover: Cover, skin: Skin, along: boolean): void {
  for (const face of along ? ([1, 3] as const) : ([0, 2] as const)) {
    const flank = site.flank(volume, face);
    const at = (x: number, y: number) => site.from(flank, x, y, 0);
    const half = flank.wide / 2;
    site.slope(
      [at(0, cover.eaves), at(flank.wide, cover.eaves), at(0, cover.ridge)],
      [half, half],
      { ...skin, style: "blank" },
    );
    site.box(
      flank,
      { x: [half - 0.3, half + 0.3], y: [cover.eaves + 0.25, cover.eaves + 0.6], out: [0, 0.05] },
      { look: "louver", color: 0x8a8376 },
    );
  }
}

const washing = (site: Site, flank: Flank, x: Range, y: number, out: number): void => {
  site.box(
    flank,
    { x: [x[0], x[1]], y: [y + 1.95, y + 1.99], out: [out, out + 0.04] },
    { look: "metal", color: 0xb9bdbd },
  );
  for (let at = x[0] + 0.15; at < x[1] - 0.5; at += site.dice.between(0.55, 0.9)) {
    const wide = site.dice.between(0.35, 0.55);
    const long = site.dice.between(0.5, 1.1);
    site.box(
      flank,
      { x: [at, at + wide], y: [y + 1.94 - long, y + 1.94], out: [out, out + 0.05] },
      { look: "cloth", color: site.dice.pick(LINEN) },
    );
  }
};

const bedding = (site: Site, flank: Flank, x: number, y: number, out: number): void =>
  site.box(
    flank,
    { x: [x, x + 1], y: [y - 0.62, y + 0.05], out: [out, out + 0.14] },
    { look: "cloth", color: site.dice.pick(LINEN) },
  );

function yard(site: Site, plot: Volume, gate: number): void {
  const { dice } = site;
  const flank = site.flank(plot, 0);
  const look = dice.pick(["block", "block", "plain", "wood"] as const);
  const color = look === "wood" ? 0x6b4a30 : dice.pick([0xa29d92, 0xb9b3a5, 0x8d8a83]);
  const high = dice.between(0.9, 1.5);
  const wall: Dress = { look, color };
  for (const x of [
    [0.05, gate - 0.6],
    [gate + 0.9, flank.wide - 0.05],
  ] as const) {
    site.box(flank, { x, y: [0, high], out: [-0.14, 0] }, wall);
    if (site.chance(0.45))
      site.box(
        flank,
        {
          x: [x[0] + 0.1, x[1] - 0.1],
          y: [0.2, high + dice.between(0.25, 0.7)],
          out: [-0.75, -0.18],
        },
        { look: "leaf", color: dice.pick([0x4f6b33, 0x3f5c2c, 0x66793d]) },
      );
  }
  for (const face of [1, 3] as const) {
    const side = site.flank(plot, face);
    site.box(
      side,
      { x: [0, side.wide], y: [0, 1.5], out: [-0.13, 0] },
      { look: "block", color: 0x9c978c },
    );
  }
  if (site.chance(0.55))
    site.prop(
      site.chance(0.4) ? "pine" : "shrub",
      site.from(flank, dice.between(0.9, flank.wide - 0.9), 0, -0.9),
      { size: dice.between(0.7, 1.25), turn: dice.between(0, 6) },
    );
  if (site.chance(0.5))
    site.prop("bike", site.from(flank, Math.min(flank.wide - 1, gate + 1.6), 0, -0.9), {
      turn: 1.5,
    });
}

function home(site: Site, plot: Volume): void {
  const { dice } = site;
  const top = site.lot.h;
  const modern = site.chance(0.34);
  const body: Volume = {
    u: [plot.u[0] + 0.5, plot.u[1] - 0.5],
    o: [plot.o[0] + 0.45, plot.o[1] - 1.5],
    y: [0, top],
  };
  const wide = span(body.u);
  const wall = dice.pick(modern ? MODERN : SIDINGS);
  const second = site.chance(0.45)
    ? dice.pick(modern ? [0x7a5232, 0xd9d6cc, 0x54504b] : SIDINGS)
    : wall;
  const finish = modern ? "siding" : dice.pick(["siding", "mortar", "siding", "board"] as const);
  const eaves = Math.min(5.7, top - 1.5);
  const story = eaves / 2;
  const boxy = modern && site.chance(0.5);
  const upper = boxy ? top - 0.35 : eaves;
  const lower: Skin = {
    style: "garden",
    finish,
    wall,
    bay: wide / Math.max(1, Math.round(wide / 4)),
    story,
  };
  const above: Skin = {
    style: "homely",
    finish,
    wall: second,
    bay: wide / Math.max(1, Math.round(wide / 3.4)),
    story,
  };
  const side: Skin = { style: "small", finish, wall, bay: 2.4, story };
  site.walls(body, [0, story], [lower, { ...side, style: "few" }, side, { ...side, style: "few" }]);
  site.walls(
    body,
    [story, upper],
    [
      above,
      { ...side, style: "few", wall: second },
      { ...above, style: "few" },
      { ...side, style: "few", wall: second },
    ],
  );
  const cover: Cover = {
    eaves,
    ridge: top,
    edge: dice.pick([0xd8d3c6, 0x5d4532, 0x3f3f3f]),
    skin: {
      style: "flat",
      story: 9,
      bay: 9,
      ...dice.pick([
        { finish: "kawara", wall: dice.pick(TILES) },
        { finish: "kawara", wall: dice.pick(TILES) },
        { finish: "slate", wall: dice.pick(SLATES) },
        { finish: "batten", wall: dice.pick(SHEETS) },
      ] as const),
    },
  };
  if (boxy)
    crown(site, body, {
      parapet: 0.35,
      wall: second,
      roof: { style: "flat", finish: "batten", wall: 0x5f6462 },
      thick: 0.16,
    });
  else if (site.chance(0.36) && wide > 5) hipped(site, body, cover);
  else {
    const along = site.chance(0.6);
    gabled(site, body, cover, along);
    gables(site, body, cover, { ...side, wall: second }, along);
  }
  const flank = site.flank(body, 0);
  const right = site.chance(0.5);
  const gate = right ? flank.wide - 1.4 : 1;
  door(site, flank, gate - 0.4, true, 0.3);
  site.box(
    flank,
    { x: [gate - 0.7, gate + 0.9], y: [0, 0.3], out: [0, 1] },
    { look: "plain", color: 0x9f9b92 },
  );
  site.box(
    flank,
    { x: [gate - 0.8, gate + 1], y: [2.5, 2.62], out: [0, 1.1] },
    { look: "metal", color: cover.skin.wall },
  );
  const open: Range = right ? [0.1, flank.wide * 0.6] : [flank.wide * 0.4, flank.wide - 0.1];
  if (site.chance(0.6)) {
    const look = dice.pick(["frost", "plain", "bars", "plain"] as const);
    const color = look === "frost" ? 0xc3cbc8 : look === "bars" ? 0x8c8f8c : second;
    site.box(
      flank,
      { x: open, y: [story - 0.12, story + 0.02], out: [0, 1.15] },
      { look: "slab", color: 0xc9c4b7 },
    );
    site.box(flank, { x: open, y: [story, story + 1.05], out: [1.08, 1.15] }, { look, color });
    for (const x of open)
      site.box(
        flank,
        { x: [x - 0.035, x + 0.035], y: [story, story + 1.05], out: [0, 1.1] },
        { look, color },
      );
    if (site.chance(0.6)) washing(site, flank, [open[0] + 0.2, open[1] - 0.2], story, 0.55);
    if (site.chance(0.45))
      bedding(site, flank, dice.between(open[0], open[1] - 1.1), story + 1.05, 1.06);
  } else
    site.box(
      flank,
      { x: open, y: [story - 0.14, story - 0.06], out: [0, 0.95], tip: 0.34 },
      { look: "kawara", color: cover.skin.wall },
    );
  const cold = site.flank(body, right ? 3 : 1);
  fanUnit(site, cold, dice.between(0.5, cold.wide - 1.5), 0.1, 0.06);
  pipes(site, cold, upper, 1, 0xc9c4b6);
  if (!boxy && site.chance(0.55))
    site.prop("antenna", site.spot(middle(body.u), top - 0.2, middle(body.o)), {
      turn: dice.between(-1, 1),
      size: 0.85,
    });
  yard(site, plot, gate + 0.45);
  innards(site, { ...body, y: [0, eaves] }, [0.4, story, eaves - 0.05], false);
}

function lodge(site: Site): void {
  const { dice, whole } = site;
  const top = site.lot.h;
  const eaves = Math.min(5.6, top - 1.2);
  const story = eaves / 2;
  const body: Volume = {
    u: [whole.u[0] + 0.5, whole.u[1] - 0.5],
    o: [whole.o[0] + 0.5, whole.o[1] - 1.9],
    y: [0, top],
  };
  const wall = dice.pick(SIDINGS);
  const skin: Skin = {
    style: "blank",
    finish: dice.pick(["siding", "mortar"] as const),
    wall,
    story,
  };
  site.walls(
    body,
    [0, eaves],
    [
      { ...skin, style: "small", bay: 3.1 },
      { ...skin, style: "few" },
      { ...skin, style: "homely", bay: 3.1 },
      skin,
    ],
  );
  const cover: Cover = {
    eaves,
    ridge: top,
    edge: 0x5d4532,
    skin: { style: "flat", finish: "slate", wall: dice.pick(SLATES), bay: 9, story: 9 },
  };
  gabled(site, body, cover, true);
  gables(site, body, cover, skin, true);
  const flank = site.flank(body, 0);
  const rails: Dress = { look: "bars", color: 0x7f8581 };
  site.box(
    flank,
    { x: [0, flank.wide], y: [story - 0.14, story], out: [0, 1.3] },
    { look: "slab", color: 0xb6b2a8 },
  );
  site.box(flank, { x: [0, flank.wide - 2.6], y: [story, story + 1.1], out: [1.24, 1.3] }, rails);
  const rooms = Math.max(2, Math.round(flank.wide / 3.1));
  for (let n = 0; n < rooms; n++)
    for (const y of [0, story]) {
      door(site, flank, ((n + 0.06) * flank.wide) / rooms, false, y + 0.02);
      if (site.chance(0.7)) fanUnit(site, flank, ((n + 0.62) * flank.wide) / rooms, y + 0.02, 0.05);
    }
  for (let x = 0.1; x <= flank.wide; x += (flank.wide - 0.2) / 3)
    site.box(
      flank,
      { x: [x - 0.05, x + 0.05], y: [0, eaves], out: [1.2, 1.3] },
      { look: "metal", color: 0x7f8581 },
    );
  site.prop("stairs", site.from(flank, flank.wide - 1.6, 0, 1.3), { size: story / 3 });
  site.sign(
    flank,
    { x: [0.4, 3.6], y: [eaves - 0.9, eaves - 0.3], out: [0.02, 0.08] },
    art(site, "name"),
    0,
  );
  yard(site, whole, flank.wide - 1);
  innards(site, { ...body, y: [0, eaves] }, [0.4, story, eaves - 0.05], false);
}

export function house(site: Site): void {
  const { u } = site.whole;
  if (site.wide < 12.4) home(site, site.whole);
  else if (site.chance(0.4)) lodge(site);
  else {
    const mid = middle(u) + site.dice.between(-0.5, 0.5);
    home(site, { ...site.whole, u: [u[0], mid - 0.1] });
    home(site, { ...site.whole, u: [mid + 0.1, u[1]] });
  }
}

export function flat(site: Site): void {
  const { dice, whole } = site;
  const reach = 1.5;
  const body: Volume = { ...whole, o: [whole.o[0] + 0.3, whole.o[1] - reach] };
  const wall = dice.pick([0xa9866c, 0xc8c3b6, 0x8a5c48, 0xdedcd6, 0xa3a8a8, 0x7c6456, 0xe2e3e0]);
  const pale = dice.pick([0xe0dcd1, 0xd6cfbf, 0xcfcdc5]);
  const ground = 3.3;
  const deck = site.lot.h - 0.7;
  const floors = Math.round((deck - ground) / 2.9);
  const story = (deck - ground) / floors;
  const units = Math.max(2, Math.round((body.u[1] - body.u[0]) / 6.2));
  const skin: Skin = { style: "small", finish: "tile", wall, bay: 4.2, story };
  site.walls(
    body,
    [0, ground],
    [
      { style: "pilotis", finish: "tile", wall, bay: 5.4, story: ground },
      { style: "blank", finish: "stone", wall: 0x77706a, story: ground },
      { style: "lobby", finish: "stone", wall: 0x77706a, bay: 4.4, story: ground },
      { style: "blank", finish: "stone", wall: 0x77706a, story: ground },
    ],
  );
  site.walls(
    body,
    [ground, deck],
    [
      {
        style: "terrace",
        finish: "spray",
        wall: pale,
        bay: (body.u[1] - body.u[0]) / units,
        story,
      },
      skin,
      { style: "corridor", finish: "tile", wall: pale, bay: 6.2, story },
      skin,
    ],
  );
  crown(site, body, {
    parapet: 0.7,
    wall: pale,
    roof: { style: "flat", finish: "slabs", wall: 0x9f9c92 },
  });
  const flank = site.flank(body, 0);
  const look = dice.pick(["plain", "frost", "bars", "plain"] as const);
  const rail =
    look === "frost"
      ? dice.pick([0xb7c4c2, 0xc9ccc4, 0x9fb0ad])
      : look === "bars"
        ? 0x8c908e
        : site.chance(0.5)
          ? wall
          : pale;
  const framed = site.chance(0.55);
  const unit = flank.wide / units;
  for (let n = 0; n < floors; n++) {
    const y = ground + n * story;
    site.box(
      flank,
      { x: [0, flank.wide], y: [y - 0.2, y], out: [0, reach] },
      { look: "slab", color: pale },
    );
    site.box(
      flank,
      { x: [0, flank.wide], y: [y, y + 1.12], out: [reach - 0.09, reach] },
      { look, color: rail },
    );
    for (let k = 0; k < units; k++) {
      const x = k * unit;
      if (k)
        site.box(
          flank,
          { x: [x - 0.03, x + 0.03], y: [y, y + 1.9], out: [0.05, reach - 0.1] },
          { look: "plain", color: 0xdedbd2 },
        );
      if (site.chance(0.3)) washing(site, flank, [x + 0.5, x + unit * 0.6], y + 0.2, 0.7);
      if (site.chance(0.16))
        bedding(site, flank, x + dice.between(0.4, unit - 1.5), y + 1.12, reach - 0.02);
      if (site.chance(0.5)) fanUnit(site, flank, x + unit * 0.78, y + 0.02, 0.5);
    }
  }
  site.box(
    flank,
    { x: [0, flank.wide], y: [deck - 0.25, deck], out: [0, reach + 0.1] },
    { look: "slab", color: pale },
  );
  for (let k = 0; k <= units; k++)
    if (framed || k % units === 0) {
      const x = Math.min(flank.wide - 0.25, Math.max(0.25, k * unit));
      site.box(
        flank,
        { x: [x - 0.25, x + 0.25], y: [0, deck], out: [k % units ? 0.7 : 0, reach + 0.05] },
        { look: "plain", color: framed ? wall : pale },
      );
    }
  const back = site.flank(body, 2);
  for (let n = 0; n <= floors; n++)
    site.box(
      back,
      { x: [0, back.wide], y: [ground + n * story - 0.18, ground + n * story], out: [0, 0.16] },
      { look: "slab", color: pale },
    );
  const tower: Volume = {
    u: [body.u[1] - 3.2, body.u[1]],
    o: [whole.o[0] - 0.6, body.o[0]],
    y: [0, deck + 2.4],
  };
  const shaft: Skin = { style: "stairwell", finish: "tile", wall, bay: 3.2, story };
  site.walls(tower, tower.y, [
    null,
    { ...shaft, style: "blank" },
    shaft,
    { ...shaft, style: "blank" },
  ]);
  crown(
    site,
    { ...tower, o: [tower.o[0], tower.o[1] + 1.4] },
    {
      parapet: 0.3,
      wall,
      roof: { style: "flat", finish: "membrane", wall: 0x8f8d86 },
      thick: 0.14,
    },
  );
  for (const face of [1, 3] as const) {
    const side = site.flank(body, face);
    pipes(site, side, deck, 1, wall);
    hungUnits(site, side, ground, story, floors, openFace(site, face) ? 0.25 : 0.4);
    if (openFace(site, face))
      site.sign(
        side,
        {
          x: [side.wide / 2 - 2.6, side.wide / 2 + 2.6],
          y: [deck - 1.4, deck - 0.42],
          out: [0.02, 0.12],
        },
        ART.name[3 + (site.lot.id % 5)]!,
        1,
      );
  }
  penthouse(site, body, deck, wall);
  rooftop(site, shrunk(body, 1.4), deck, 0.7);
  const levels = Array.from({ length: floors }, (_, n) => ground + n * story);
  innards(site, body, [...levels, deck - 0.05], false);
}
