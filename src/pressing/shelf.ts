import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gauge, lengthOf, MATERIALS, RATE, saveWebm } from "#/studio/index.ts";
import type { Gauge, Wave } from "#/studio/index.ts";
import { MENUS, platter } from "./platter.ts";
import type { Spot } from "./platter.ts";

const home = new URL("../../", import.meta.url).pathname;
const shop = join(home, "public/sound");
const list = join(home, "src/sound/pressed.json");
const thanks = join(home, "src/sound/materials.json");

interface Pressing {
  discs: Record<string, { secs: number; seal: string }>;
  menus: Record<string, Record<string, Spot>>;
}

function opened(): Pressing {
  const blank: Pressing = { discs: {}, menus: {} };
  if (!existsSync(list)) return blank;
  return { ...blank, ...(JSON.parse(readFileSync(list, "utf8")) as Partial<Pressing>) };
}

const sorted = <T>(record: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));

const written = (path: string, what: unknown) => {
  writeFileSync(path, [JSON.stringify(what, undefined, 2), "\n"].join(""));
};

function save(pressing: Pressing): void {
  written(list, { discs: sorted(pressing.discs), menus: sorted(pressing.menus) });
}

function shelve(name: string, wave: Wave, kbps: number, sides: 1 | 2): number {
  mkdirSync(shop, { recursive: true });
  const path = join(shop, [name, "webm"].join("."));
  saveWebm(path, wave, kbps, sides);
  const seal = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10);
  const pressing = opened();
  pressing.discs[name] = { secs: Math.round((lengthOf(wave) / RATE) * 1000) / 1000, seal };
  save(pressing);
  return statSync(path).size;
}

const KBPS: Readonly<Record<string, number>> = { board: 48, foley: 48, air: 40 };

export interface Report extends Gauge {
  name: string;
  bytes: number;
}

export function pressDiscs(names: readonly string[]): Report[] {
  written(thanks, MATERIALS);
  return Object.keys(MENUS)
    .filter((name) => names.length === 0 || names.includes(name))
    .map((name) => {
      const { wave, spots } = platter(name);
      const bytes = shelve(name, wave, KBPS[name]!, 1);
      const pressing = opened();
      save({ ...pressing, menus: { ...pressing.menus, [name]: spots } });
      return { name, bytes, ...gauge(wave) };
    });
}
