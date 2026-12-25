import { actionOf } from "#/heroes/index.ts";
import { gap } from "#/math.ts";
import {
  doneOf,
  DONENESS,
  HERO_BODY,
  inside,
  MARK,
  POST_BODY,
  powerOf,
  rival,
  TICKS,
  ticks,
  tint,
} from "#/rules/index.ts";
import type { Area, HeroState, Snapshot, Spot } from "#/rules/index.ts";

export interface Threat extends Spot {
  area: Area;
  left: number;
}

export function standing(hero: HeroState): boolean {
  return hero.out <= 0;
}

export function shown(hero: HeroState): boolean {
  return hero.out <= 0 && !(hero.marks & (MARK.dive | MARK.unseen));
}

export function strength(hero: HeroState): number {
  return (hero.hp + hero.guard) * powerOf(hero.level) * DONENESS.might[doneOf(hero.done)];
}

export function foesOf(view: Snapshot, me: HeroState): HeroState[] {
  return view.heroes.filter((hero) => hero.side !== me.side && shown(hero));
}

export function friendsOf(view: Snapshot, me: HeroState): HeroState[] {
  return view.heroes.filter((hero) => hero.side === me.side && hero !== me && standing(hero));
}

export function threatsTo(view: Snapshot, me: HeroState): Threat[] {
  const threats: Threat[] = [];
  for (const zone of view.zones) {
    if (zone.side === me.side) continue;
    const left = zone.born + zone.arm - view.tick;
    if (left < 0 && zone.last <= zone.arm) continue;
    threats.push({
      x: zone.x,
      z: zone.z,
      face: zone.face,
      area: { form: zone.form, size: zone.size, wide: zone.wide },
      left: Math.max(0, left) / TICKS,
    });
  }
  for (const hero of view.heroes) {
    if (hero.side === me.side || !shown(hero) || hero.act === "none") continue;
    const move = actionOf(hero.hero, hero.act, hero.step);
    const left = ticks(move.windup) - hero.since;
    if (!move.area || left <= 0) continue;
    const spot = move.aim === "spot";
    threats.push({
      x: spot ? hero.aimX : hero.x,
      z: spot ? hero.aimZ : hero.z,
      face: hero.face,
      area: move.area,
      left: left / TICKS,
    });
  }
  for (const shot of view.shots) {
    if (shot.side === me.side || shot.homing) continue;
    const gone = (shot.speed * (view.tick - shot.born)) / TICKS;
    const x = shot.x + Math.cos(shot.face) * gone;
    const z = shot.z + Math.sin(shot.face) * gone;
    const ahead = (me.x - x) * Math.cos(shot.face) + (me.z - z) * Math.sin(shot.face);
    if (ahead < 0) continue;
    threats.push({
      x,
      z,
      face: shot.face,
      area: { form: "lane", size: 14, wide: 0.8 },
      left: ahead / shot.speed,
    });
  }
  const flow = view.flow;
  if (flow.hashi === "lock")
    threats.push({
      x: flow.hashiX,
      z: flow.hashiZ,
      face: 0,
      area: { form: "disc", size: 3.9, wide: 0 },
      left: Math.max(0, 0.8 - flow.hashiSince / TICKS),
    });
  return threats.filter((threat) =>
    inside(threat.area, threat, me.x, me.z, HERO_BODY.radius + 0.35),
  );
}

export function ownSoup(
  view: Snapshot,
  me: HeroState,
  x: number,
  z: number,
  radius: number,
): number {
  const cells = Math.sqrt(view.soup.length);
  const ix = Math.min(cells - 1, Math.max(0, Math.floor(((x + radius) / (radius * 2)) * cells)));
  const iz = Math.min(cells - 1, Math.max(0, Math.floor(((z + radius) / (radius * 2)) * cells)));
  return (view.soup[iz * cells + ix]! / 7.5 - 1) * tint(me.side);
}

export function underFire(view: Snapshot, me: HeroState, x: number, z: number): boolean {
  return view.posts.some((post) => {
    if (post.side === me.side || post.hp <= 0 || post.post === "naruto") return false;
    const reach = POST_BODY[post.post].reach + 1.6;
    if (gap(x, z, post.x, post.z) > reach) return false;
    const shield = view.mobs.filter(
      (mob) => mob.side === me.side && gap(mob.x, mob.z, post.x, post.z) < reach - 1,
    ).length;
    return shield < 2 || post.prey === me.id;
  });
}

export function rivalPosts(view: Snapshot, me: HeroState) {
  return view.posts.filter((post) => post.side === rival(me.side) && post.hp > 0 && !post.shut);
}
