import { Vector3 } from "three/webgpu";
import { EDGE, diceOf } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import { Site } from "./site.ts";
import type { Dress, Skin } from "./site.ts";
import { NOWHERE } from "./state.ts";

const WALLS = [
  0xd9d4c7, 0xc2bcab, 0x9d7a62, 0x8f9698, 0xb9b8b0, 0x6d7376, 0xcdbb9d, 0xa8a69d,
] as const;
const STYLES = ["bands", "punch", "curtain", "ribbon", "broad", "fins", "dark"] as const;
const GROUND = 1.2;
const BULB: Dress = { look: "lamp", color: 0xf2f4e6, lit: 9 };
const SODIUM: Dress = { look: "lamp", color: 0xffb45e, lit: 7 };

const lotAt = (x: number, z: number, w: number, d: number, h: number): Lot => ({
  id: NOWHERE,
  kind: "office",
  x,
  z,
  w,
  d,
  h,
  mass: 0,
  hp: 0,
});

function block(x: number, z: number, w: number, d: number, h: number, seed: number): Site {
  const site = new Site(lotAt(x, z, w, d, h), 0, seed);
  const { dice, whole } = site;
  const wall = dice.pick(WALLS);
  const glassy = h > 45 && dice.next() < 0.6;
  const homes = !glassy && dice.next() < 0.3;
  const skin: Skin = {
    style: homes
      ? "terrace"
      : dice.pick(glassy ? (["curtain", "bands", "fins", "dark"] as const) : STYLES),
    finish: glassy ? "plate" : "tile",
    wall,
    trim: dice.pick(WALLS),
    bay: homes ? 6 : 3.2,
    story: homes ? 3 : 3.8,
  };
  site.walls(
    whole,
    [GROUND, h],
    [
      skin,
      homes ? { ...skin, style: "small" } : skin,
      homes ? { ...skin, style: "corridor" } : skin,
      homes ? { ...skin, style: "small" } : skin,
    ],
  );
  site.lid(whole, h, { style: "flat", finish: "slabs", wall: 0x9a978f });
  if (h > 24) {
    const inset = 0.28;
    const top = {
      u: [whole.u[0] * (1 - inset), whole.u[1] * (1 - inset)],
      o: [whole.o[0] * (1 - inset), whole.o[1] * (1 - inset)],
      y: [h, h + 4.5],
    } as const;
    site.block(top, { look: "louver", color: 0x9aa0a0 });
  }
  if (h > 70)
    site.block(
      { u: [-0.5, 0.5], o: [-0.5, 0.5], y: [h + 4, h + 5.4] },
      { look: "lamp", color: 0xff2a18, lit: 7 },
    );
  return site;
}

function crane(x: number, z: number, side: number, lift: number): Site {
  const site = new Site(lotAt(x, z, 20, 30, 60), side, Math.round(x) + 9);
  const red: Dress = { look: "metal", color: 0xb4402a };
  const white: Dress = { look: "metal", color: 0xd6d3c8 };
  const at = (u: number, y: number, o: number): Vector3 => site.spot(u, y, o);
  for (const u of [-9, 9]) {
    for (const o of [-9, 9]) site.beam(at(u, GROUND, o), at(u, 38, o), [1.5, 1.5], red);
    site.beam(at(u, 15, -9), at(u, 15, 9), [1.6, 1.4], red);
    site.beam(at(u, 38, -14), at(u, 38, 12), [1.8, 1.4], red);
    site.beam(at(u, 15, -9), at(u, 38, 9), [0.7, 0.7], red);
    site.beam(at(u, 38, 9), at(u * 0.5, 62, 3), [1.1, 1.1], white);
    site.beam(at(u, 38, -9), at(u * 0.5, 62, 3), [0.8, 0.8], white);
  }
  site.beam(at(-9, 38, 9), at(9, 38, 9), [1.6, 1.6], red);
  site.beam(at(-9, 38, -9), at(9, 38, -9), [1.6, 1.6], red);
  const tip = at(0, 40 + Math.sin(lift) * 46, 10 + Math.cos(lift) * 46);
  site.beam(at(0, 40, -20), at(0, 40, 10), [2.4, 3.2], white);
  site.beam(at(0, 40, 10), tip, [2, 2.6], white);
  site.beam(at(0, 62, 3), tip.clone().lerp(at(0, 40, 10), 0.2), [0.35, 0.35], white);
  site.beam(at(0, 62, 3), at(0, 41, -18), [0.4, 0.4], white);
  site.box(
    site.flank({ u: [-4, 4], o: [-18, -8], y: [0, 0] }, 0),
    { x: [0, 8], y: [41, 46], out: [-9, 0] },
    { look: "plain", color: 0xcfcabc },
  );
  return site;
}

function bridge(): Site {
  const site = new Site(lotAt(0, -560, 10, 10, 10), 0, 71);
  const steel: Dress = { look: "metal", color: 0xc9ceca };
  const [low, tall, half, wide] = [38, 112, 250, 15];
  const line = (u: number): number =>
    Math.abs(u) > half
      ? tall - ((Math.abs(u) - half) / 190) * (tall - low)
      : low + 6 + (tall - low - 6) * (u / half) ** 2;
  const at = (u: number, y: number, o: number): Vector3 => site.spot(u, y, o);
  site.beam(at(-620, low, 0), at(620, low, 0), [5, wide * 2 + 2], steel);
  for (const u of [-half, half]) {
    for (const o of [-wide, wide])
      site.beam(at(u, -6, o * 1.1), at(u, tall, o * 0.8), [5, 5], steel);
    for (const y of [20, 58, 84, tall - 3])
      site.beam(at(u, y, -wide), at(u, y, wide), [5, 4], steel);
    site.box(
      site.flank({ u: [u - 14, u + 14], o: [-24, 24], y: [0, 0] }, 0),
      { x: [0, 28], y: [-6, 4], out: [-48, 0] },
      { look: "plain", color: 0xaaa69b },
    );
  }
  for (const u of [-520, -400, 400, 520])
    for (const o of [-9, 9])
      site.beam(at(u, -6, o), at(u, low, o), [4, 4], { look: "plain", color: 0xb5b1a6 });
  const steps = 26;
  for (const o of [-wide, wide]) {
    for (let n = 0; n < steps; n++) {
      const [a, b] = [n, n + 1].map((k) => -half - 190 + ((half * 2 + 380) * k) / steps) as [
        number,
        number,
      ];
      site.beam(at(a, line(a), o), at(b, line(b), o), [1, 1], steel);
    }
    for (let u = -half + 14; u < half; u += 14)
      site.beam(at(u, low, o), at(u, line(u), o), [0.3, 0.3], steel);
    for (let u = -half - 180; u <= half + 180; u += 15) {
      site.beam(at(u, line(u) + 1.2, o), at(u + 1.5, line(u) + 1.2, o), [1.5, 1.5], BULB);
      site.beam(at(u, low + 7, o), at(u + 1.5, low + 7, o), [1.5, 1.2], SODIUM);
    }
  }
  return site;
}

interface Strip {
  x: readonly [number, number];
  z: readonly [number, number];
  tall: number;
}

const STRIPS: readonly Strip[] = [
  { x: [-900, 900], z: [-900, -640], tall: 120 },
  { x: [-1100, -620], z: [-520, 420], tall: 90 },
  { x: [620, 1100], z: [-520, 420], tall: 90 },
];

function quay(): Site {
  const site = new Site(lotAt(0, 0, EDGE.x * 2, EDGE.z * 2, 1), 0, 88);
  const { dice, whole } = site;
  for (const face of [0, 1, 2, 3] as const) {
    const flank = site.flank(whole, face);
    site.box(
      flank,
      { x: [0, flank.wide], y: [-3, 0.06], out: [0, 1.4] },
      { look: "plain", color: 0xa7a296 },
    );
    for (let x = 1; x < flank.wide - 3; x += 3.5) {
      const color = dice.next() < 0.94 ? 0xc99a1c : 0x9f9a8e;
      site.box(
        flank,
        { x: [x, x + 2.7], y: [0, 0.34], out: [0.5, 0.95] },
        { look: "plain", color },
      );
    }
    for (let x = 9; x < flank.wide; x += 17.5) {
      const iron: Dress = { look: "metal", color: 0x34373a };
      site.box(flank, { x: [x - 0.24, x + 0.24], y: [0, 0.62], out: [-1.6, -1.12] }, iron);
      site.box(flank, { x: [x - 0.36, x + 0.36], y: [0.62, 0.84], out: [-1.72, -1] }, iron);
    }
  }
  return site;
}

export function shore(): Site[] {
  const dice = diceOf(5150);
  const sites: Site[] = [bridge(), quay()];
  let seed = 1;
  for (const { x, z, tall } of STRIPS) {
    const land = new Site(
      lotAt((x[0] + x[1]) / 2, (z[0] + z[1]) / 2, x[1] - x[0], z[1] - z[0], 1),
      0,
      seed++,
    );
    land.block({ ...land.whole, y: [-4, GROUND] }, { look: "plain", color: 0x9f9a8d });
    sites.push(land);
    for (let px = x[0] + 20; px < x[1] - 20; px += 52)
      for (let pz = z[0] + 20; pz < z[1] - 14; pz += 46) {
        if (dice.next() < 0.2) continue;
        const near = dice.next();
        const h = 12 + (tall - 12) * near ** 2.6;
        const [w, d] = [dice.between(20, 42), dice.between(18, 34)];
        sites.push(block(px + dice.between(-6, 6), pz + dice.between(-6, 6), w, d, h, seed++));
      }
  }
  const pier = new Site(lotAt(0, EDGE.z + 330, 760, 90, 1), 0, 3);
  pier.block({ ...pier.whole, y: [-4, GROUND] }, { look: "plain", color: 0x9f9a8d });
  sites.push(pier);
  for (const [n, u] of [-300, -190, -80, 90, 210, 320].entries())
    sites.push(crane(u, EDGE.z + 310, 2, n % 2 ? 0.05 : 1.1));
  for (let n = 0; n < 46; n++) {
    const stack = Math.floor(dice.between(1, 5));
    const [u, o] = [dice.between(-350, 350), dice.between(-20, 38)];
    const box = new Site(lotAt(u, EDGE.z + 330 + o, 12.2, 2.5, 1), 0, seed++);
    for (let k = 0; k < stack; k++)
      box.block(
        { ...box.whole, y: [GROUND + k * 2.6, GROUND + k * 2.6 + 2.55] },
        {
          look: "ribbed",
          color: dice.pick([0x9a3f2c, 0x2f5f86, 0x3f6d52, 0xc7a63a, 0x8d8f8c, 0xb5562d]),
        },
      );
    sites.push(box);
  }
  return sites;
}
