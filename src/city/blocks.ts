import {
  art,
  awning,
  billboard,
  crown,
  duct,
  fascia,
  hungUnits,
  innards,
  openFace,
  penthouse,
  pipes,
  rooftop,
  shrunk,
  sleeves,
  vendors,
} from "./fittings.ts";
import { ART } from "./signs.ts";
import type { Face, Range, Site, Skin, Volume } from "./site.ts";

const PALE = [
  0xd9d4c7, 0xcbc5b5, 0xe0dcd1, 0xc2bcab, 0xd6c9b0, 0xb9b8b0, 0xc8cdcb, 0xdccfb9,
] as const;
const TILES = [
  0x9d5f43, 0x7f523c, 0xb58c6c, 0xc9b495, 0x96948b, 0x776456, 0xc3beae, 0x65696a,
] as const;
const DARK = [0x4a4b4a, 0x3c4144, 0x5b524b, 0x55585a] as const;
const ROOF: Skin = { style: "flat", finish: "membrane", wall: 0x8f8d86 };

interface Plan {
  ground: number;
  story: number;
  parapet: number;
  base: Skin;
  front: Skin;
  open: Skin;
  blind: Skin;
  back: Skin;
  roof?: Skin;
  room: "office" | "home";
}

interface Raised {
  floors: number;
  story: number;
  ground: number;
  deck: number;
}

function raise(site: Site, volume: Volume, plan: Plan): Raised {
  const deck = volume.y[1] - plan.parapet;
  const floors = Math.max(1, Math.round((deck - plan.ground) / plan.story));
  const story = (deck - plan.ground) / floors;
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(volume, face);
    if (openFace(site, face)) {
      const base = face === 0 ? plan.base : { ...plan.base, ...(face === 2 ? plan.back : {}) };
      site.wall(flank, [0, plan.ground], { ...base, story: plan.ground });
      site.wall(flank, [plan.ground, deck], { ...(face === 0 ? plan.front : plan.open), story });
      continue;
    }
    const hidden = Math.ceil((Math.min(deck, flank.over) - plan.ground) / story);
    const split = plan.ground + Math.min(floors, Math.max(0, hidden)) * story;
    site.wall(flank, [0, split], { ...(face === 2 ? plan.back : plan.blind), story });
    site.wall(flank, [split, deck], {
      ...(face === 0 ? plan.front : face === 2 ? plan.back : plan.open),
      story,
    });
  }
  crown(site, volume, { parapet: plan.parapet, wall: plan.front.wall, roof: plan.roof ?? ROOF });
  const levels = Array.from({ length: floors }, (_, n) => plan.ground + n * story);
  innards(site, volume, [...levels, deck - 0.05], plan.room === "office");
  return { floors, story, ground: plan.ground, deck };
}

const streetFaces = (site: Site): Face[] =>
  ([0, 1, 3] as const).filter((face) => openFace(site, face));

export function shop(site: Site): void {
  const { dice, whole } = site;
  const old = site.chance(0.4);
  const wall = dice.pick(old ? PALE : [...PALE, ...TILES, ...DARK]);
  const finish = old
    ? dice.pick(["mortar", "concrete", "spray"] as const)
    : dice.pick(["tile", "spray", "tile", "brick"] as const);
  const front: Skin = {
    style: dice.pick(["punch", "broad", "ribbon", "slim", "broad"] as const),
    finish,
    wall,
    trim: dice.pick(PALE),
    bay: dice.between(2.3, 3.4),
  };
  const blind: Skin = { style: "blank", finish: old ? "mortar" : "spray", wall: dice.pick(PALE) };
  const closed = site.chance(0.22);
  const raised = raise(site, whole, {
    ground: dice.between(3.6, 4.1),
    story: 3.2,
    parapet: dice.between(0.6, 1.2),
    base: {
      style: closed ? "shutter" : "shopfront",
      finish,
      wall,
      trim: dice.pick(TILES),
      bay: site.wide / Math.max(1, Math.round(site.wide / 4.6)),
    },
    front,
    open: { ...front, style: "few", bay: 3.4 },
    blind,
    back: { ...blind, style: "few", bay: 3.2 },
    room: site.chance(0.5) ? "office" : "home",
  });
  const { ground, story, floors, deck } = raised;
  for (const face of streetFaces(site)) {
    const flank = site.flank(whole, face);
    if (face === 0 || site.chance(0.6)) {
      if (site.chance(0.78)) fascia(site, flank, ground - 0.95, dice.between(0.85, 1.15));
      if (site.chance(0.42)) awning(site, flank, ground - 1, dice.between(1.1, 1.7));
    }
    if (face === 0) {
      const right = site.chance(0.5);
      if (site.chance(0.85)) sleeves(site, flank, ground + 0.1, deck + 0.4, right);
      if (site.chance(0.3)) sleeves(site, flank, ground + 0.1, deck - 0.2, !right);
      if (site.chance(0.34))
        vendors(site, flank, right ? 0.4 : flank.wide - 2.6, 1 + Math.floor(dice.next() * 2));
      if (site.chance(0.4)) hungUnits(site, flank, ground, story, floors, 0.8);
      if (site.chance(0.3))
        for (let n = 0; n < floors; n++)
          if (site.chance(0.55))
            fascia(site, flank, ground + n * story + 0.02, 0.66, [
              0.5,
              Math.min(flank.wide - 0.5, 6.4),
            ]);
    } else hungUnits(site, flank, ground, story, floors, 0.7);
  }
  const back = site.flank(whole, 2);
  hungUnits(site, back, 0, story, floors + 1, 0.8);
  if (site.chance(0.5)) duct(site, back, deck);
  for (const face of [1, 2, 3] as const) pipes(site, site.flank(whole, face), deck, 2, wall);
  if (site.chance(0.55) && site.deep > 8) penthouse(site, whole, deck, wall);
  rooftop(site, { ...whole, o: [whole.o[0] + 1, whole.o[1]] }, deck, 1);
  if (site.chance(0.24) && site.wide > 8.5) billboard(site, whole, deck);
}

export function pencil(site: Site): void {
  const { dice, whole } = site;
  const wall = dice.pick([...PALE, ...TILES, ...DARK]);
  const front: Skin = {
    style: dice.pick(["ribbon", "slim", "broad", "curtain", "dark", "punch", "bands"] as const),
    finish: dice.pick(["tile", "tile", "spray", "stone", "plate"] as const),
    wall,
    trim: dice.pick([...PALE, ...DARK]),
    bay: dice.between(1.7, 2.8),
  };
  const blind: Skin = {
    style: "blank",
    finish: dice.pick(["spray", "board", "concrete"] as const),
    wall: dice.pick(PALE),
  };
  const { ground, story, floors, deck } = raise(site, whole, {
    ground: dice.between(3.8, 4.4),
    story: 3.3,
    parapet: dice.between(0.9, 1.5),
    base: {
      style: dice.pick(["shopfront", "lobby", "shopfront"] as const),
      finish: "stone",
      wall: dice.pick(DARK),
      trim: dice.pick(TILES),
      bay: 3.4,
    },
    front,
    open: { ...blind, style: "few", bay: 3.2 },
    blind,
    back: { ...blind, style: "few", bay: 2.8 },
    room: "office",
  });
  const flank = site.flank(whole, 0);
  const right = site.chance(0.5);
  sleeves(site, flank, ground + 0.4, ground + Math.min(14, (deck - ground) * 0.7), right);
  if (site.chance(0.4)) sleeves(site, flank, deck - 7, deck, !right);
  if (site.chance(0.7)) fascia(site, flank, ground - 0.9, 0.85);
  if (site.chance(0.4)) vendors(site, flank, right ? 0.3 : flank.wide - 1.4, 1);
  const back = site.flank(whole, 2);
  for (let n = 1; n <= floors; n++)
    site.prop("stairs", site.from(back, back.wide - 1.9, ground + (n - 1) * story, 0.02), {
      turn: Math.PI,
      size: story / 3,
    });
  hungUnits(site, back, 0, story, floors + 1, 0.75);
  duct(site, back, deck);
  for (const face of [1, 3] as const) {
    const side = site.flank(whole, face);
    pipes(site, side, deck, 2, blind.wall);
    if (site.chance(0.5)) hungUnits(site, side, ground, story, floors, 0.45);
    if (side.over < deck - 6 && site.chance(0.3)) {
      const high = Math.min(9, deck - side.over - 1);
      site.sign(
        side,
        {
          x: [side.wide / 2 - high / 14, side.wide / 2 + high / 14],
          y: [deck - high - 0.4, deck - 0.4],
          out: [0.02, 0.1],
        },
        art(site, "banner"),
        0,
      );
    }
  }
  penthouse(site, whole, deck, blind.wall);
  rooftop(site, { ...whole, o: [whole.o[0] + 3.4, whole.o[1]] }, deck, 1);
  if (site.chance(0.4)) billboard(site, whole, deck);
}

export function office(site: Site): void {
  const { dice } = site;
  const volume = shrunk(site.whole, 0.4);
  const kind = dice.pick(["curtain", "bands", "fins", "dark", "punch", "broad"] as const);
  const glassy = kind === "curtain" || kind === "dark" || kind === "fins";
  const wall = glassy
    ? dice.pick([0xa9b0b2, 0x8b9294, 0xc5c7c4, 0x4a4f52])
    : dice.pick([...TILES, ...PALE]);
  const front: Skin = {
    style: kind,
    finish: glassy ? "plate" : dice.pick(["tile", "stone", "tile"] as const),
    wall,
    trim: dice.pick([...DARK, ...PALE]),
    bay: glassy ? 1.6 : dice.between(2.8, 3.6),
  };
  const side: Skin =
    glassy && site.chance(0.5) ? front : { ...front, style: "punch", finish: "tile", bay: 3.2 };
  const { ground, story, floors, deck } = raise(site, volume, {
    ground: dice.between(4.6, 5.4),
    story: 3.85,
    parapet: 1.2,
    base: {
      style: "lobby",
      finish: "stone",
      wall: dice.pick([0x6d6a66, 0x8c867b, 0x4c4b49, 0xa99f8f]),
      bay: 3.2,
    },
    front,
    open: side,
    blind: { ...side, style: "few", finish: "tile" },
    back: { ...side, style: "punch", finish: "tile" },
    roof: { style: "flat", finish: "slabs", wall: 0x9a978f },
    room: "office",
  });
  const flank = site.flank(volume, 0);
  if (kind === "fins" || (kind === "curtain" && site.chance(0.5))) {
    const count = Math.round(flank.wide / 1.6);
    for (let n = 0; n <= count; n++) {
      const x = (flank.wide * n) / count;
      site.box(
        flank,
        { x: [x - 0.06, x + 0.06], y: [ground, deck + 0.6], out: [0, 0.42] },
        { look: "metal", color: 0xbfc3c3 },
      );
    }
  }
  if (kind === "bands")
    for (let n = 0; n <= floors; n++)
      for (const face of streetFaces(site)) {
        const own = site.flank(volume, face);
        const y = ground + n * story;
        site.box(
          own,
          { x: [-0.05, own.wide + 0.05], y: [y - 0.35, y + 0.1], out: [0, 0.38] },
          { look: "plain", color: wall },
        );
      }
  site.box(
    flank,
    { x: [flank.wide * 0.25, flank.wide * 0.75], y: [3.5, 3.85], out: [0, 2.4] },
    { look: "metal", color: 0x8d9293 },
  );
  if (site.chance(0.75)) {
    const wide = Math.min(8, flank.wide * 0.42);
    const x = site.chance(0.5) ? 0.8 : flank.wide - wide - 0.8;
    site.sign(
      flank,
      { x: [x, x + wide], y: [deck - wide / 2.8 - 0.4, deck - 0.4], out: [0.05, 0.3] },
      art(site, "top"),
      1.4,
    );
  }
  const roof = shrunk({ ...volume, y: [deck, deck + 3.6] }, 3.2);
  const screen: Skin = { style: "screen", finish: "plate", wall: 0xa7aaa8, story: 3.6, bay: 1.2 };
  site.walls(roof, roof.y, [screen, screen, screen, screen]);
  site.lid(roof, deck + 1.4, ROOF);
  for (let n = 0; n < 3; n++)
    site.prop("cooler", site.spot(roof.u[0] + 2.2 + n * 3.4, deck + 1.5, roof.o[1] - 2.4));
  rooftop(site, { ...volume, o: [volume.o[1] - 3, volume.o[1]] }, deck, 0.8);
  penthouse(site, volume, deck, wall);
}

export function high(site: Site): void {
  const { dice, whole } = site;
  const [podium, crownAt] = [13.5, site.lot.h];
  const stone = dice.pick([0x7b736a, 0x5d5a57, 0x9a9184]);
  const base: Volume = { ...whole, y: [0, podium] };
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(base, face);
    site.wall(flank, [0, 6], { style: "lobby", finish: "stone", wall: stone, bay: 3.8, story: 6 });
    site.wall(flank, [6, podium - 1.1], {
      style: "bands",
      finish: "stone",
      wall: stone,
      bay: 2.6,
      story: 3.4,
    });
  }
  crown(site, base, {
    parapet: 1.1,
    wall: stone,
    roof: { style: "flat", finish: "slabs", wall: 0xa19d93 },
  });
  const tower = shrunk({ ...whole, y: [podium - 1.1, crownAt] }, 1.5);
  const tone = dice.pick([0xaeb6b8, 0x90999c, 0xc9cbc7, 0x565d61]);
  const glass: Skin = {
    style: dice.pick(["curtain", "fins"] as const),
    finish: "plate",
    wall: tone,
    bay: 1.55,
    story: 4,
  };
  const belt: Skin = { style: "screen", finish: "plate", wall: 0x8c9294, bay: 1.2, story: 4 };
  const half = podium + (crownAt - podium) * 0.52;
  const deck = crownAt - 5;
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(tower, face);
    site.wall(flank, [podium - 1.1, half], glass);
    site.wall(flank, [half, half + 3.4], belt);
    site.wall(flank, [half + 3.4, deck], glass);
    site.wall(flank, [deck, crownAt], belt);
    const count = Math.round(flank.wide / 3.1);
    for (let n = 0; n <= count; n++) {
      const x = (flank.wide * n) / count;
      const thick = n % count ? 0.09 : 0.32;
      site.box(
        flank,
        { x: [x - thick, x + thick], y: [podium - 1.1, crownAt + 0.2], out: [-0.1, 0.5] },
        { look: "metal", color: tone },
      );
    }
    site.sign(
      flank,
      {
        x: [flank.wide * 0.3, flank.wide * 0.7],
        y: [deck + 0.9, deck + 0.9 + (flank.wide * 0.4) / 2.8],
        out: [0.5, 0.7],
      },
      ART.top[4 + (site.lot.id % 7)]!,
      1.5,
    );
  }
  site.lid(tower, crownAt - 1.4, { style: "flat", finish: "concrete", wall: 0x8d8b84 });
  const top = (tower.u[1] - tower.u[0]) * 0.36;
  site.block(
    { u: [-top, top], o: [-top, top], y: [crownAt - 1.4, crownAt + 0.6] },
    { look: "plain", color: 0x4f6b57 },
  );
  for (const [u, o] of [
    [0, 1],
    [1, 0],
    [1, 1],
    [0, 0],
  ] as const)
    site.block(
      {
        u: [tower.u[u] - 0.2, tower.u[u] + 0.2],
        o: [tower.o[o] - 0.2, tower.o[o] + 0.2],
        y: [crownAt, crownAt + 0.6],
      },
      { look: "lamp", color: 0xff2a18, lit: 6 },
    );
  const levels = Array.from(
    { length: Math.round((deck - podium) / 4) },
    (_, n) => podium - 1.1 + n * 4,
  );
  innards(site, tower, [...levels, deck], true);
}

export function depart(site: Site): void {
  const { dice, whole } = site;
  const wall = dice.pick([0xd6cdba, 0xc9bda3, 0xe0dbce]);
  const [ground, deck] = [5.2, site.lot.h - 1.4];
  const stone: Skin = { style: "blank", finish: "stone", wall, story: 4.4 };
  const slits: Skin = { style: "slim", finish: "stone", wall, bay: 1.9, story: 4.4 };
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(whole, face);
    const street = openFace(site, face);
    site.wall(
      flank,
      [0, ground],
      street
        ? { style: "show", finish: "stone", wall: 0x5a4c40, bay: 4.4, story: ground }
        : { ...stone, style: "loading", story: ground, bay: 6 },
    );
    const wing = flank.wide * 0.26;
    const body: Range = [wing, flank.wide - wing];
    site.wall(flank, [ground, deck], stone, [0, wing]);
    site.wall(flank, [ground, deck], stone, [flank.wide - wing, flank.wide]);
    site.wall(flank, [ground, deck - 4.4], street ? slits : stone, body);
    site.wall(
      flank,
      [deck - 4.4, deck],
      { style: "broad", finish: "stone", wall, bay: 3.4, story: 4.4 },
      body,
    );
    if (!street) continue;
    site.box(
      flank,
      { x: [0, flank.wide], y: [ground - 0.9, ground - 0.45], out: [0, 2.6] },
      { look: "metal", color: 0xb7a988 },
    );
    const own = ART.top[site.lot.id % 2]!;
    const wide = Math.min(12, flank.wide * 0.5);
    site.sign(
      flank,
      {
        x: [(flank.wide - wide) / 2, (flank.wide + wide) / 2],
        y: [deck - 4.2, deck - 4.2 + wide / 2.8],
        out: [0.1, 0.5],
      },
      own,
      1.6,
    );
    for (const share of [0.08, 0.17, 0.79, 0.88])
      if (site.chance(0.75))
        site.sign(
          flank,
          {
            x: [flank.wide * share, flank.wide * share + 1.5],
            y: [ground + 3, ground + 13.5],
            out: [0.05, 0.12],
          },
          art(site, "banner"),
          0.25,
        );
  }
  crown(site, whole, {
    parapet: 1.4,
    wall,
    roof: { style: "flat", finish: "slabs", wall: 0x9f9a8c },
    thick: 0.4,
  });
  const levels = Array.from(
    { length: Math.round((deck - ground) / 4.4) },
    (_, n) => ground + n * 4.4,
  );
  innards(site, whole, [...levels, deck], true);
  const garden: Volume = { ...whole, o: [0, whole.o[1]] };
  rooftop(site, { ...whole, o: [whole.o[0], -1] }, deck, 1.2);
  penthouse(site, whole, deck, wall);
  for (let n = 0; n < 9; n++)
    site.prop(
      "shrub",
      site.spot(
        dice.between(garden.u[0] + 2, garden.u[1] - 2),
        deck,
        dice.between(1, garden.o[1] - 1.5),
      ),
      { size: dice.between(0.8, 1.5) },
    );
  billboard(site, whole, deck);
}
