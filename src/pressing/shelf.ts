import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gauge, lengthOf, RATE, saveWebm } from "#/studio/index.ts";
import type { Gauge, Wave } from "#/studio/index.ts";
import { DISCS, pressedDisc } from "./discs.ts";
import type { Groove } from "./discs.ts";
import { MENUS, platter } from "./platter.ts";
import type { Spot } from "./platter.ts";

const home = new URL("../../", import.meta.url).pathname;
const shop = join(home, "public/sound");
const list = join(home, "src/sound/pressed.json");

interface Pressing {
  discs: Record<string, { secs: number; seal: string }>;
  grooves: Record<string, Groove>;
  menus: Record<string, Record<string, Spot>>;
}

function opened(): Pressing {
  const blank: Pressing = { discs: {}, grooves: {}, menus: {} };
  if (!existsSync(list)) return blank;
  return { ...blank, ...(JSON.parse(readFileSync(list, "utf8")) as Partial<Pressing>) };
}

const sorted = <T>(record: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));

function shelve(name: string, wave: Wave, kbps: number, sides: 1 | 2): number {
  const path = join(shop, [name, "webm"].join("."));
  saveWebm(path, wave, kbps, sides);
  const seal = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10);
  const pressing = opened();
  pressing.discs[name] = { secs: Math.round((lengthOf(wave) / RATE) * 1000) / 1000, seal };
  save(pressing);
  return statSync(path).size;
}

function save(pressing: Pressing): void {
  const neat = {
    discs: sorted(pressing.discs),
    grooves: sorted(pressing.grooves),
    menus: sorted(pressing.menus),
  };
  writeFileSync(list, [JSON.stringify(neat, undefined, 2), "\n"].join(""));
}

const KBPS = 56;
const PLAIN_KBPS = 64;

export interface Report extends Gauge {
  name: string;
  bytes: number;
}

const wanted = (names: readonly string[], name: string) =>
  names.length === 0 || names.includes(name);

function pressMenus(names: readonly string[]): Report[] {
  return Object.keys(MENUS)
    .filter((name) => wanted(names, name))
    .map((name) => {
      const { wave, spots } = platter(name);
      const bytes = shelve(name, wave, PLAIN_KBPS, 1);
      const pressing = opened();
      save({ ...pressing, menus: { ...pressing.menus, [name]: spots } });
      return { name, bytes, ...gauge(wave) };
    });
}

function pressMusic(names: readonly string[]): Report[] {
  return DISCS.filter((disc) => wanted(names, disc.name)).map((disc) => {
    const { wave, grooves } = pressedDisc(disc);
    const bytes = shelve(disc.name, wave, KBPS, 2);
    const pressing = opened();
    Object.assign(pressing.grooves, grooves);
    save(pressing);
    return { name: disc.name, bytes, ...gauge(wave) };
  });
}

export function pressDiscs(names: readonly string[]): Report[] {
  return [...pressMusic(names), ...pressMenus(names)];
}
