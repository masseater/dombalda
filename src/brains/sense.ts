import { actionOf } from "#/heroes/index.ts";
import { clamp, cos, gap, sin } from "#/math.ts";
import {
  AKA,
  doneOf,
  HASHI_RULE,
  HERO_BODY,
  inside,
  MARK,
  POST_BODY,
  POT,
  powerOf,
  TICKS,
  ticks,
  tint,
  trailOf,
  WILD,
} from "#/rules/index.ts";
import type {
  Area,
  HeroState,
  MobState,
  OwnState,
  PostState,
  Side,
  Snapshot,
  Spot,
} from "#/rules/index.ts";

export type Self = HeroState & OwnState;
export type Seen = HeroState & Partial<OwnState>;

export interface Look {
  view: Snapshot;
  me: Self;
  health: number;
  foes: Seen[];
  mates: Seen[];
  near: Seen | undefined;
  far: number;
}

export interface Threat extends Spot {
  key: number;
  area: Area;
  left: number;
  grave: boolean;
}

export interface Front {
  own: number;
  foe: number;
  size: number;
}

const SPIRIT = { raw: 0.84, warm: 1, prime: 1.34, over: 0.92 } as const;

export function far(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return gap(a.x, a.z, b.x, b.z);
}

export function lookAt(view: Snapshot, me: Self): Look {
  const look: Look = {
    view,
    me,
    health: me.hp / me.hpMax,
    foes: [],
    mates: [],
    near: undefined,
    far: Infinity,
  };
  for (const hero of view.heroes) {
    if (hero.out > 0 || hero.id === me.id) continue;
    if (hero.side === me.side) {
      look.mates.push(hero);
      continue;
    }
    if (hero.marks & (MARK.dive | MARK.unseen)) continue;
    look.foes.push(hero);
    const away = far(hero, me);
    if (away >= look.far) continue;
    look.far = away;
    look.near = hero;
  }
  return look;
}

export function forceOf(hero: HeroState): number {
  const health = (hero.hp + hero.guard) / hero.hpMax;
  return powerOf(hero.level) * (0.25 + 0.75 * health) * SPIRIT[doneOf(hero.done)];
}

function fade(away: number): number {
  return clamp(1.65 - away * 0.065, 0, 1);
}

export function edgeAt({ view, me, foes, mates }: Look, x: number, z: number): number {
  let ours = forceOf(me);
  let theirs = 0;
  let friends = 1;
  let rivals = 0;
  for (const mate of mates) {
    const share = fade(gap(mate.x, mate.z, x, z));
    ours += forceOf(mate) * share;
    friends += share;
  }
  for (const foe of foes) {
    const share = fade(gap(foe.x, foe.z, x, z));
    theirs += forceOf(foe) * share;
    rivals += share;
  }
  if (rivals < 0.2) return 9;
  for (const mob of view.mobs) {
    if (mob.side === WILD || gap(mob.x, mob.z, x, z) > 8) continue;
    if (mob.side === me.side) ours += 0.06;
    else theirs += 0.06;
  }
  for (const post of view.posts) {
    if (post.hp <= 0 || post.post === "naruto") continue;
    if (gap(post.x, post.z, x, z) > POST_BODY[post.post].reach + 1) continue;
    if (post.side === me.side) ours += 0.5;
    else theirs += 0.8;
  }
  return (ours / theirs) * Math.sqrt(friends / rivals);
}

export function threatsTo(view: Snapshot, me: HeroState): Threat[] {
  const threats: Threat[] = [];
  const add = (key: number, spot: Spot, area: Area, left: number, grave: boolean) => {
    if (inside(area, spot, me.x, me.z, HERO_BODY.radius + 0.35))
      threats.push({ key, x: spot.x, z: spot.z, face: spot.face, area, left, grave });
  };
  for (const zone of view.zones) {
    if (zone.side === me.side) continue;
    const left = zone.born + zone.arm - view.tick;
    if (left < 0 && zone.last <= zone.arm) continue;
    const area = { form: zone.form, size: zone.size, wide: zone.wide };
    add(zone.id, zone, area, Math.max(0, left) / TICKS, left > 0);
  }
  for (const hero of view.heroes) {
    if (hero.side === me.side || hero.out > 0 || hero.act === "none") continue;
    if (hero.marks & (MARK.dive | MARK.unseen)) continue;
    const move = actionOf(hero.hero, hero.act, hero.step);
    const left = ticks(move.windup) - hero.since;
    if (!move.area || left <= 0) continue;
    const spot = move.aim === "spot" ? { x: hero.aimX, z: hero.aimZ, face: hero.face } : hero;
    const key = 1e6 + hero.id * 1e5 + ((view.tick - hero.since) % 1e5);
    add(key, spot, move.area, left / TICKS, hero.act !== "attack");
  }
  for (const shot of view.shots) {
    if (shot.side === me.side || shot.homing) continue;
    const gone = (shot.speed * (view.tick - shot.born)) / TICKS;
    const x = shot.x + cos(shot.face) * gone;
    const z = shot.z + sin(shot.face) * gone;
    const ahead = (me.x - x) * cos(shot.face) + (me.z - z) * sin(shot.face);
    if (ahead < 0) continue;
    const lane: Area = { form: "lane", size: 14, wide: 0.8 };
    add(shot.id, { x, z, face: shot.face }, lane, ahead / shot.speed, shot.speed > 26);
  }
  const { flow } = view;
  if (flow.hashi === "lock") {
    const spot = { x: flow.hashiX, z: flow.hashiZ, face: 0 };
    const area: Area = { form: "disc", size: HASHI_RULE.size + 0.6, wide: 0 };
    const left = Math.max(0, HASHI_RULE.lock - flow.hashiSince / TICKS);
    add(9e6 + ((view.tick - flow.hashiSince) % 1e6), spot, area, left, true);
  }
  return threats;
}

export function ownSoup(view: Snapshot, side: Side, x: number, z: number): number {
  const cells = 48;
  const { radius } = POT;
  const ix = clamp(Math.floor(((x + radius) / (radius * 2)) * cells), 0, cells - 1);
  const iz = clamp(Math.floor(((z + radius) / (radius * 2)) * cells), 0, cells - 1);
  return (view.soup[iz * cells + ix]! / 7.5 - 1) * tint(side);
}

export function shielded(view: Snapshot, side: Side, post: PostState): boolean {
  const reach = POST_BODY[post.post].reach;
  let mobs = 0;
  for (const mob of view.mobs)
    if (mob.side === side && gap(mob.x, mob.z, post.x, post.z) < reach) mobs += 1;
  return mobs >= 2;
}

export function firedOn(view: Snapshot, me: HeroState, x: number, z: number): boolean {
  for (const post of view.posts) {
    if (post.side === me.side || post.hp <= 0 || post.post === "naruto") continue;
    if (gap(x, z, post.x, post.z) > POST_BODY[post.post].reach + 1.6) continue;
    if (post.prey === me.id || !shielded(view, me.side, post)) return true;
  }
  return false;
}

export function hostile(post: PostState, side: Side): boolean {
  return post.side !== side && post.hp > 0 && !post.shut;
}

export function coreOf(view: Snapshot, side: Side): PostState {
  return view.posts.find((post) => post.side === side && post.post === "core")!;
}

export function beastIn(view: Snapshot): MobState | undefined {
  return view.mobs.find((mob) => mob.mob === "aku");
}

export function laneAt(x: number, z: number): number {
  let best = 0;
  let least = Infinity;
  for (let lane = 0; lane < POT.lanes.length; lane++) {
    const { off } = trailOf(POT, lane, AKA).near(x, z);
    if (off >= least) continue;
    least = off;
    best = lane;
  }
  return best;
}

interface Field {
  tick: number;
  fronts: Record<Side, Front[]>;
}

const FIELDS = new WeakMap<Snapshot, Field>();

export function frontsOf(view: Snapshot, side: Side): Front[] {
  const known = FIELDS.get(view);
  if (known?.tick === view.tick) return known.fronts[side];
  const blank = () => POT.lanes.map((): Front => ({ own: -1, foe: Infinity, size: 0 }));
  const field: Field = { tick: view.tick, fronts: { 0: blank(), 1: blank() } };
  for (const mob of view.mobs) {
    if (mob.side === WILD) continue;
    const lane = laneAt(mob.x, mob.z);
    for (const each of [0, 1] as const) {
      const front = field.fronts[each][lane]!;
      const { along } = trailOf(POT, lane, each).near(mob.x, mob.z);
      if (mob.side === each) {
        front.own = Math.max(front.own, along);
        front.size += 1;
      } else front.foe = Math.min(front.foe, along);
    }
  }
  FIELDS.set(view, field);
  return field.fronts[side];
}
