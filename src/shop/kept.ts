import type { Stamps, Taste, Usual } from "#/menus/index.ts";
import { AKA, HEROES, TEMPERS } from "#/rules/index.ts";

const TOKEN = "dombalda.token";

interface Kept {
  taste: Partial<Taste>;
  usual: Partial<Usual>;
  stamps: Stamps;
  name: string;
}

function drawer(name: "localStorage" | "sessionStorage"): Storage | undefined {
  try {
    return window[name];
  } catch {
    return undefined;
  }
}

const kept = drawer("localStorage");

function left<K extends keyof Kept>(key: K): Kept[K] | undefined {
  try {
    return JSON.parse(kept?.getItem("dombalda." + key) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

export function keep<K extends keyof Kept>(key: K, value: Kept[K]): void {
  try {
    kept?.setItem("dombalda." + key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function tasteLeft(): Taste {
  const touched = matchMedia("(pointer: coarse)").matches;
  return {
    music: 0.8,
    effects: 0.8,
    grade: "auto",
    sway: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    dish: 1,
    hand: "right",
    auto: touched,
    sight: "plain",
    ...left("taste"),
  };
}

export function usualLeft(): Usual | undefined {
  const { hero, temper, side = AKA } = left("usual") ?? {};
  const known = HEROES.find((each) => each === hero);
  const heat = TEMPERS.find((each) => each === temper);
  return known && heat && { hero: known, temper: heat, side };
}

export function stampsLeft(): Stamps {
  return left("stamps") ?? {};
}

export function nameLeft(): string {
  return left("name") ?? "";
}

export function tokenLeft(): string {
  const session = drawer("sessionStorage");
  const token = session?.getItem(TOKEN) ?? crypto.randomUUID();
  session?.setItem(TOKEN, token);
  return token;
}
