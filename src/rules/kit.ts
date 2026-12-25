import type { Deed, Form, HeroId, ScrapKind, Side, ZoneKind } from "./names.ts";

export interface Area {
  form: Form;
  size: number;
  wide: number;
  ahead?: number;
}

export interface Spot {
  x: number;
  z: number;
  face: number;
}

export interface Fling {
  far: number;
  secs: number;
  high: number;
}

export interface Blow {
  harm: number;
  heavy?: boolean;
  stun?: number;
  slow?: { share: number; secs: number };
  fling?: Fling;
  pull?: number;
  raze?: number;
}

export interface Fighter {
  readonly id: number;
  readonly side: Side;
  readonly x: number;
  readonly z: number;
  readonly face: number;
  readonly aimX: number;
  readonly aimZ: number;
  readonly mass: number;
}

export interface Patch {
  zone: ZoneKind;
  area: Area;
  at?: Spot;
  arm: number;
  last?: number;
  blow?: Blow;
  every?: { secs: number; blow: Blow };
  follow?: boolean;
}

export interface Rush {
  face: number;
  far: number;
  secs: number;
  wide?: number;
  blow?: Blow;
}

export interface Hop {
  x: number;
  z: number;
  secs: number;
  high: number;
  land?: { area: Area; blow: Blow };
}

export interface Hook {
  far: number;
  wide: number;
  blow: Blow;
  to: number;
  secs: number;
}

export interface Grab {
  area: Area;
  hold: number;
  blow: Blow;
}

export interface Bite {
  harm: number;
  mouth: number;
}

export interface Verbs {
  strike(by: Fighter, area: Area, blow: Blow, at?: Spot): number;
  bite(by: Fighter, spec: Bite): void;
  lay(by: Fighter, spec: Patch): void;
  rush(by: Fighter, spec: Rush): void;
  hop(by: Fighter, spec: Hop): void;
  hook(by: Fighter, spec: Hook): void;
  grab(by: Fighter, spec: Grab): void;
  steel(by: Fighter, share: number, secs: number): void;
  spill(by: Fighter, share: number): void;
}

export type Use = "poke" | "engage" | "escape" | "area" | "finish";

export interface Move {
  name: string;
  cool: number;
  windup: number;
  hold?: number;
  recover: number;
  pace: number;
  holdPace?: number;
  aim: "ahead" | "spot" | "self" | "move";
  reach: number;
  lunge?: number;
  area?: Area;
  uses: readonly Use[];
  release(verbs: Verbs, by: Fighter): void;
}

export interface Kit {
  hero: HeroId;
  name: string;
  reading: string;
  line: string;
  scrap: ScrapKind;
  body: { pace: number; high: number; wide: number };
  attack: readonly Move[];
  eat: Move;
  a: Move;
  b: Move;
  ult: Move;
  brain: { range: number; courage: number };
}

export function moveOf(kit: Kit, leap: Move, deed: Deed, step: number): Move {
  if (deed === "attack") return kit.attack[step % kit.attack.length]!;
  return deed === "leap" ? leap : kit[deed];
}

const LIMBS: ReadonlySet<Deed> = new Set(["attack", "eat", "b"]);

export function fitted(move: Move, deed: Deed, size: number): Move {
  const long = LIMBS.has(deed) ? size : Math.sqrt(size);
  const { area, lunge = 0 } = move;
  return {
    ...move,
    reach: move.reach * long,
    lunge: lunge * long,
    ...(area && {
      area: {
        form: area.form,
        size: area.size * long,
        wide: area.form === "lane" ? area.wide * long : area.wide,
        ahead: (area.ahead ?? 0) * long,
      },
    }),
  };
}
