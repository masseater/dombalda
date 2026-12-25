import { TAU, cos, gap, sin } from "#/math.ts";
import { inside, MOB_BODY, POST_BODY, POT } from "#/rules/index.ts";
import type { Snapshot } from "#/rules/index.ts";
import { firedOn } from "./sense.ts";
import type { Look, Self, Threat } from "./sense.ts";

export interface Way {
  x: number;
  z: number;
  trapped: boolean;
}

export interface Wish {
  x: number;
  z: number;
  brave: boolean;
  lastX: number;
  lastZ: number;
}

interface Bump {
  x: number;
  z: number;
  need: number;
}

const COUNT = 16;
const WAYS = Array.from({ length: COUNT }, (_, at) => ({
  x: cos((at / COUNT) * TAU),
  z: sin((at / COUNT) * TAU),
}));
const AHEAD = 3.4;
const BODY = 1.1;

function bumpsNear(view: Snapshot, me: Self): Bump[] {
  const bumps: Bump[] = [];
  const add = (x: number, z: number, need: number) => {
    if (gap(x, z, me.x, me.z) < need + AHEAD) bumps.push({ x, z, need });
  };
  for (const rock of POT.rocks) add(rock.x, rock.z, rock.r + BODY + 0.25);
  for (const post of view.posts)
    if (post.hp > 0) add(post.x, post.z, POST_BODY[post.post].radius + BODY + 0.25);
  for (const mob of view.mobs)
    if (mob.mob === "aku") add(mob.x, mob.z, MOB_BODY.aku.radius + BODY + 0.4);
  return bumps;
}

function contact(bump: Bump, me: Self, x: number, z: number): number {
  const rx = bump.x - me.x;
  const rz = bump.z - me.z;
  const along = rx * x + rz * z;
  if (along <= 0) return Infinity;
  const across = Math.abs(rx * z - rz * x);
  if (across >= bump.need) return Infinity;
  return Math.max(0, along - Math.sqrt(bump.need * bump.need - across * across));
}

function exit(threat: Threat, me: Self, x: number, z: number): number {
  for (let step = 0.5; step <= 7; step += 0.75)
    if (!inside(threat.area, threat, me.x + x * step, me.z + z * step, BODY + 0.15)) return step;
  return 8;
}

export function steer(
  { view, me, mates }: Look,
  wish: Wish,
  threats: readonly Threat[],
  pace: number,
): Way {
  let dx = wish.x - me.x;
  let dz = wish.z - me.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  const standing = Math.abs(wish.lastX) + Math.abs(wish.lastZ) < 0.1;
  const settled = distance < (standing ? 1.5 : 0.6);
  if (settled && threats.length === 0) return { x: 0, z: 0, trapped: false };
  dx = settled ? 0 : dx / distance;
  dz = settled ? 0 : dz / distance;
  const bumps = bumpsNear(view, me);
  const burnt = !wish.brave && firedOn(view, me, me.x, me.z);
  const guarded = !wish.brave && !burnt;
  const crowded = mates.filter((mate) => gap(mate.x, mate.z, me.x, me.z) < 3.2);
  const clear =
    threats.length === 0 &&
    crowded.length === 0 &&
    !bumps.some((bump) => contact(bump, me, dx, dz) < Math.min(AHEAD, distance)) &&
    !(guarded && firedOn(view, me, me.x + dx * 3, me.z + dz * 3)) &&
    gap(me.x + dx * 2, me.z + dz * 2, 0, 0) < POT.radius - 1.4;
  if (clear) return { x: dx, z: dz, trapped: false };
  let best = { x: 0, z: 0, trapped: false };
  let most = threats.length > 0 ? -1.5 : 0.02;
  for (const way of WAYS) {
    let score = way.x * dx + way.z * dz + 0.16 * (way.x * wish.lastX + way.z * wish.lastZ);
    for (const bump of bumps) {
      const reach = contact(bump, me, way.x, way.z);
      if (reach < AHEAD && (settled || reach < distance)) score -= 1.7 * (1 - reach / AHEAD);
    }
    if (gap(me.x + way.x * 2.4, me.z + way.z * 2.4, 0, 0) > POT.radius - 1.3) score -= 1.2;
    if (guarded && firedOn(view, me, me.x + way.x * 3, me.z + way.z * 3)) score -= 1.3;
    for (const mate of crowded) {
      const along = (mate.x - me.x) * way.x + (mate.z - me.z) * way.z;
      if (along > 0.3) score -= 0.3;
    }
    let trapped = false;
    for (const threat of threats) {
      const steps = exit(threat, me, way.x, way.z);
      const need = steps / Math.max(pace, 1);
      score -= Math.min(2, need / Math.max(threat.left, 0.12)) * (threat.grave ? 1.1 : 0.5);
      if (threat.grave && need > threat.left + 0.04) trapped = true;
    }
    if (score <= most) continue;
    most = score;
    best = { x: way.x, z: way.z, trapped };
  }
  return best;
}
