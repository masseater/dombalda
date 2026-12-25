import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gauge, lengthOf, RATE, saveWebm } from "#/studio/index.ts";
import type { Gauge, Wave } from "#/studio/index.ts";
import { DISCS, pressedDisc } from "./discs.ts";
import type { Groove } from "./discs.ts";

const home = new URL("../../", import.meta.url).pathname;
const shop = join(home, "public/sound");
const list = join(home, "src/sound/pressed.json");

interface Pressing {
  discs: Record<string, { secs: number; seal: string }>;
  grooves: Record<string, Groove>;
}

function opened(): Pressing {
  if (!existsSync(list)) return { discs: {}, grooves: {} };
  return JSON.parse(readFileSync(list, "utf8")) as Pressing;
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
  const tidy = { discs: sorted(pressing.discs), grooves: sorted(pressing.grooves) };
  writeFileSync(list, [JSON.stringify(tidy, undefined, 2), "\n"].join(""));
}

const KBPS = 56;

export interface Report extends Gauge {
  name: string;
  bytes: number;
}

export function pressDiscs(names: readonly string[]): Report[] {
  return DISCS.filter((disc) => names.length === 0 || names.includes(disc.name)).map((disc) => {
    const { wave, grooves } = pressedDisc(disc);
    const bytes = shelve(disc.name, wave, KBPS, 2);
    const pressing = opened();
    Object.assign(pressing.grooves, grooves);
    save(pressing);
    return { name: disc.name, bytes, ...gauge(wave) };
  });
}
