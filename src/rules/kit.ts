import type { Done } from "./cues.ts";
import type { Form, HeroId, ShotKind, Side, Slot, ZoneKind } from "./names.ts";

export interface Area {
  form: Form;
  size: number;
  wide: number;
}

export interface Spot {
  x: number;
  z: number;
  face: number;
}

export interface Blow {
  harm: number;
  heavy?: boolean;
  slow?: { share: number; secs: number };
  stun?: number;
  root?: number;
  burn?: { harm: number; secs: number };
  push?: { far: number; secs: number };
  cook?: number;
  tag?: number;
  siege?: number;
}

export interface Help {
  heal?: number;
  guard?: { amount: number; secs: number };
  haste?: { share: number; secs: number };
  ward?: { share: number; secs: number };
  cook?: number;
}

export interface Fighter {
  readonly id: number;
  readonly side: Side;
  readonly x: number;
  readonly z: number;
  readonly face: number;
  readonly aimX: number;
  readonly aimZ: number;
  readonly level: number;
  readonly hpMax: number;
  readonly prime: boolean;
}

export interface Throw {
  shot: ShotKind;
  speed: number;
  reach: number;
  radius: number;
  blow: Blow;
  pierce?: boolean;
  paint?: number;
  turn?: number;
  paths?: boolean;
}

export interface Patch {
  zone: ZoneKind;
  area: Area;
  at?: Spot;
  arm: number;
  last?: number;
  blow?: Blow;
  help?: Help;
  every?: { secs: number; blow?: Blow; help?: Help };
  follow?: boolean;
  blocks?: number;
  cage?: boolean;
  paint?: number;
}

export interface Verbs {
  strike(by: Fighter, area: Area, blow: Blow, at?: Spot): number;
  aid(by: Fighter, area: Area, help: Help, at?: Spot): number;
  shoot(by: Fighter, spec: Throw): void;
  lay(by: Fighter, spec: Patch): void;
  rush(by: Fighter, face: number, far: number, secs: number): void;
  hop(by: Fighter, x: number, z: number, secs: number): void;
  carry(by: Fighter, area: Area, to: { x: number; z: number }): void;
  vanish(by: Fighter, secs: number): void;
  steel(by: Fighter, share: number, secs: number): void;
  haste(by: Fighter, share: number, secs: number): void;
  heal(by: Fighter, amount: number): void;
  guard(by: Fighter, amount: number, secs: number): void;
  splash(by: Fighter, x: number, z: number, size: number): void;
  refund(by: Fighter, slot: Exclude<Slot, "ult">, share: number): void;
}

export type Use = "poke" | "burst" | "engage" | "escape" | "area" | "help";

export interface Move {
  name: string;
  glyph: string;
  note: string;
  cool: number;
  windup: number;
  hold?: number;
  recover: number;
  pace: number;
  holdPace?: number;
  aim: "ahead" | "spot" | "self" | "move";
  reach: number;
  area?: Area;
  uses: readonly Use[];
  release(verbs: Verbs, by: Fighter): void;
  during?(verbs: Verbs, by: Fighter, since: number): void;
}

export interface Kit {
  hero: HeroId;
  name: string;
  reading: string;
  trait: string;
  line: string;
  worth?: number;
  crust?: Partial<Record<Done, number>>;
  body: { hp: number; hpUp: number; pace: number; high: number };
  cook: { secs: number; keep: number; over: number };
  attack: readonly Move[];
  a: Move;
  b: Move;
  ult: Move;
  brain: { range: number; courage: number };
}

export function moveOf(kit: Kit, dive: Move, slot: Slot, step: number): Move {
  return slot === "attack"
    ? kit.attack[step % kit.attack.length]!
    : slot === "dive"
      ? dive
      : kit[slot];
}
