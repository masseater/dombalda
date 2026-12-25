import { Euler, Quaternion } from "three/webgpu";
import { LOTS } from "#/rules/index.ts";
import type { LotKind } from "#/rules/index.ts";
import { depart, high, office, pencil, shop } from "./blocks.ts";
import type { Box } from "./boxes.ts";
import { flat, house } from "./homes.ts";
import type { Panel } from "./panel.ts";
import type { Prop } from "./props.ts";
import { shore } from "./shore.ts";
import { moundAt } from "./mounds.ts";
import type { Mound } from "./mounds.ts";
import { ART } from "./signs.ts";
import { Site } from "./site.ts";
import type { Storeys } from "./state.ts";
import { depot, gas, rail } from "./works.ts";

const MAKERS: Record<LotKind, (site: Site) => void> = {
  house,
  shop,
  pencil,
  flat,
  office,
  high,
  depart,
  depot,
  gas,
  rail,
};

const FRONTS: Partial<Record<LotKind, number>> = { flat: 0, rail: 0, gas: 0 };

export interface Town {
  panels: Panel[];
  boxes: Box[];
  props: Prop[];
  mounds: Mound[];
  storeys: Storeys[];
}

const HEAPS = ["heapA", "heapB", "heapC", "heapD"] as const;
const [TILT, LEAN] = [new Quaternion(), new Euler()];
const PLAIN: Storeys = { ground: 0, story: 3.2 };
const PLOT = 130;
const BURIED = 0.45;
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;

const tintOf = (site: Site): number => site.panels[0]?.wall ?? 0xb5b1a6;

function heaped(site: Site, low: boolean): void {
  const { dice, lot, whole, wide, deep } = site;
  const tint = tintOf(site);
  const count = Math.max(1, Math.round((wide * deep) / (low ? PLOT * 2 : PLOT)));
  const long = wide > deep;
  for (let n = 0; n < count; n++) {
    const [far, near] = [(n + dice.between(0.25, 0.75)) / count, dice.between(0.24, 0.76)];
    const u = whole.u[0] + (long ? far : near) * wide;
    const o = whole.o[0] + (long ? near : far) * deep;
    const at = site.spot(u, 0, o);
    at.y = moundAt(lot, at.x, at.z) - BURIED;
    const size = dice.between(0.75, 1.1) * (low ? 0.62 : 1) * Math.min(1, Math.min(wide, deep) / 9);
    site.prop(dice.pick(HEAPS), at, { turn: dice.between(0, 6.28), size, tint });
  }
}

const LYING = [
  ["face", 4.2, 1.9],
  ["sleeve", 1.2, 5],
  ["top", 5.4, 2.7],
  ["banner", 1.1, 5.2],
] as const;

function toppledSigns(site: Site): void {
  const { dice, lot, wide, deep } = site;
  const count = lot.kind === "shop" || lot.kind === "pencil" ? 1 + Math.round(dice.next()) : 1;
  for (let n = 0; n < count; n++) {
    const [kind, w, h] = dice.pick(LYING);
    const at = site.spot(dice.between(-0.42, 0.42) * wide, 0, dice.between(0.2, 0.46) * deep);
    at.y = moundAt(lot, at.x, at.z) + dice.between(0.35, 1.1);
    const turn = site.turned(dice.between(-0.9, 0.9));
    LEAN.set(dice.between(-1.25, -0.35), 0, dice.between(-0.4, 0.4));
    site.boxes.push({
      lot: lot.id,
      at,
      turn: turn.multiply(TILT.setFromEuler(LEAN)),
      size: [w, h, 0.28],
      look: "sign",
      color: 0x77756d,
      seed: Math.floor(dice.next() * 900) + 1,
      art: dice.pick(ART[kind]),
      lit: 1.3,
      flaw: dice.next() < 0.6 ? 1 : 0,
      ruin: true,
    });
  }
}

function ruins(site: Site): void {
  const { dice, lot, whole } = site;
  if (lot.kind === "rail") return;
  const from = site.props.length;
  const low = lot.kind === "house" || lot.kind === "depot";
  if (lot.kind === "gas") site.prop("burst", site.spot(0, 0, 0));
  else heaped(site, low);
  if (!low && lot.kind !== "gas")
    for (const [u, o] of CORNERS)
      if (dice.next() < 0.6) {
        const at = site.spot(whole.u[u] * 0.9, 0, whole.o[o] * 0.9);
        site.prop("stump", at, { turn: dice.between(0, 6), size: dice.between(0.8, 1.3) });
      }
  for (const prop of site.props.slice(from)) prop.ruin = true;
  if (!low && lot.kind !== "gas") toppledSigns(site);
}

export function built(): Town {
  const town: Town = { panels: [], boxes: [], props: [], mounds: [], storeys: [] };
  const sites = LOTS.map((lot) => {
    const site = new Site(lot, FRONTS[lot.kind]);
    MAKERS[lot.kind](site);
    ruins(site);
    town.mounds.push({ lot, tint: tintOf(site) });
    town.storeys.push(site.storeys ?? PLAIN);
    return site;
  });
  for (const site of [...sites, ...shore()]) {
    town.panels.push(...site.panels);
    town.boxes.push(...site.boxes);
    town.props.push(...site.props);
  }
  return town;
}
