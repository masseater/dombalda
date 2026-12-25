import { LOTS } from "#/rules/index.ts";
import type { LotKind } from "#/rules/index.ts";
import { depart, high, office, pencil, shop } from "./blocks.ts";
import type { Box } from "./boxes.ts";
import { flat, house } from "./homes.ts";
import type { Panel } from "./panel.ts";
import type { Prop } from "./props.ts";
import { shore } from "./shore.ts";
import { Site } from "./site.ts";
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
}

const HEAPS = ["heapA", "heapB", "heapC", "heapD"] as const;
const MOUND = 8.4;
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;

function heaped(site: Site, low: boolean): void {
  const { dice, lot, whole, wide, deep } = site;
  const tint = site.panels[0]?.wall ?? 0xb5b1a6;
  const spare = lot.kind === "depot" ? 0.6 : low ? 0.3 : 0;
  const count = (long: number) => Math.max(1, Math.round(long / MOUND));
  const [rows, columns] = [count(deep), count(wide)];
  const spread = Math.min(1.25, wide / columns / MOUND, deep / rows / MOUND);
  for (let n = 0; n < rows * columns; n++) {
    if (dice.next() < spare) continue;
    const [row, column] = [Math.floor(n / columns), n % columns];
    const u = whole.u[0] + ((column + dice.between(0.35, 0.65)) * wide) / columns;
    const o = whole.o[0] + ((row + dice.between(0.35, 0.65)) * deep) / rows;
    const size = (low ? 0.62 : 1.02) * spread;
    site.prop(dice.pick(HEAPS), site.spot(u, 0, o), { turn: dice.between(0, 6.28), size, tint });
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
}

export function built(): Town {
  const town: Town = { panels: [], boxes: [], props: [] };
  const sites = LOTS.map((lot) => {
    const site = new Site(lot, FRONTS[lot.kind]);
    MAKERS[lot.kind](site);
    ruins(site);
    return site;
  });
  for (const site of [...sites, ...shore()]) {
    town.panels.push(...site.panels);
    town.boxes.push(...site.boxes);
    town.props.push(...site.props);
  }
  return town;
}
