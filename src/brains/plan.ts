import { kitOf } from "#/heroes/index.ts";
import { atan2, clamp, cos, gap, sin } from "#/math.ts";
import { AKA, DONENESS, MOB_BODY, POT, TICKS, trailOf, WILD } from "#/rules/index.ts";
import type { PostState } from "#/rules/index.ts";
import { heed, summon } from "./mates.ts";
import { aimFor, between, roll } from "./mind.ts";
import type { Mind } from "./mind.ts";
import { besiege, defend } from "./posts.ts";
import {
  beastIn,
  coreOf,
  edgeAt,
  far,
  firedOn,
  frontsOf,
  hostile,
  laneAt,
  ownSoup,
  shielded,
} from "./sense.ts";
import type { Look, Seen } from "./sense.ts";
import type { Temper } from "./temper.ts";

interface Stir {
  kind: "beast" | "ladle";
  x: number;
  z: number;
  ours: boolean;
  left: number;
  finale: boolean;
}

function stirOf({ view, me }: Look): Stir | undefined {
  const { flow } = view;
  const beast = beastIn(view);
  const boiling = flow.phase === "boil";
  const shime = boiling ? POT.times.shime - flow.clock : 0;
  const opening = boiling ? shime < 7 : beast && flow.clock < POT.times.shime + 12;
  if (flow.ladle !== "away" && !opening)
    return {
      kind: "ladle",
      x: flow.ladleX,
      z: flow.ladleZ,
      ours: flow.ladleSide === me.side,
      left: 0,
      finale: false,
    };
  const { x, z } = POT.aku;
  const rise = beast ? 0 : flow.akuIn > 0 ? flow.akuIn : Infinity;
  const finale = shime < 16;
  const left = boiling ? Math.min(shime, rise) : rise;
  return left <= (finale ? 16 : 11) ? { kind: "beast", x, z, ours: true, left, finale } : undefined;
}

function atFinale({ view }: Look): boolean {
  const { phase, clock } = view.flow;
  return phase === "shime" && clock < POT.times.shime + 40;
}

function rankOf({ me, mates }: Look, x: number, z: number): number {
  const mine = gap(me.x, me.z, x, z);
  return mates.filter((mate) => {
    if (mate.hp < mate.hpMax * 0.35) return false;
    const theirs = gap(mate.x, mate.z, x, z);
    return theirs < mine || (theirs === mine && mate.id < me.id);
  }).length;
}

function rally({ view, me, mates }: Look, mind: Mind, at: Stir): void {
  const ring = at.finale ? 8 : 10.5;
  const core = coreOf(view, me.side);
  const home = atan2(core.z - at.z, core.x - at.x);
  let face = home;
  let most = -Infinity;
  for (let turn = -3; turn <= 3; turn++) {
    const way = home + turn * 0.42;
    const x = at.x + cos(way) * ring;
    const z = at.z + sin(way) * ring;
    const score =
      ownSoup(view, me.side, x, z) * 1.2 -
      Math.abs(turn) * 0.16 -
      (firedOn(view, me, x, z) ? 3 : 0);
    if (score <= most) continue;
    most = score;
    face = way;
  }
  const order = mates.filter((mate) => mate.id < me.id).length - mates.length / 2;
  const way = face + order * 0.5;
  const range = ring + mind.stray * 0.4;
  aimFor(mind, "muster", at.x + cos(way) * range, at.z + sin(way) * range, view.tick);
}

function muster(look: Look, mind: Mind, stir: Stir): boolean {
  const { view, me, mates, foes, health } = look;
  const away = gap(stir.x, stir.z, me.x, me.z);
  if (stir.kind === "ladle") {
    if (away > 75 || health < 0.3) return false;
    const post = view.posts.find((each) => gap(each.x, each.z, stir.x, stir.z) < 1);
    if (!post) return false;
    if (stir.ours) besiege(look, mind, post);
    else defend(look, mind, post);
    return true;
  }
  const standing = view.heroes.filter((hero) => hero.side !== me.side && hero.out <= 0).length;
  const crew = mates.length + 1;
  const last = stir.finale;
  if (health < (last ? 0.2 : 0.42) || crew < Math.min(last ? 1 : 2, standing)) return false;
  if (stir.left > away / 7 + (last ? 8 : 4)) return false;
  summon(look, mind);
  const near = mates.filter((mate) => gap(mate.x, mate.z, stir.x, stir.z) < 19).length + 1;
  const rivals = foes.filter((foe) => gap(foe.x, foe.z, stir.x, stir.z) < 19).length;
  const beast = beastIn(view);
  const waited = mind.aim === "muster" ? (view.tick - mind.since) / TICKS : 0;
  const hunting = mind.aim === "hunt";
  const gathered = near >= Math.min(crew, Math.max(2, rivals)) || waited > 5;
  const bar = hunting ? 0.55 : 0.86 - waited * 0.05;
  if (beast && (hunting || gathered) && edgeAt(look, stir.x, stir.z) * mind.mood > bar) {
    const stand = Math.max(1.6, kitOf(me.hero).brain.range * 0.8) + MOB_BODY.aku.radius;
    const face = atan2(me.z - beast.z, me.x - beast.x) + mind.sway * 0.25;
    aimFor(mind, "hunt", beast.x + cos(face) * stand, beast.z + sin(face) * stand, view.tick);
    return true;
  }
  rally(look, mind, stir);
  return true;
}

interface Siege {
  post: PostState;
  rivals: number;
  mobs: number;
  left: number;
}

function siegesOn({ view, me }: Look): Siege[] {
  const sieges: Siege[] = [];
  for (const post of view.posts) {
    if (post.side !== me.side || post.hp <= 0 || post.shut || post.post === "naruto") continue;
    const rivals = view.heroes.filter(
      (foe) => foe.side !== me.side && foe.out <= 0 && far(foe, post) < 15,
    ).length;
    let mobs = 0;
    let harm = 0;
    for (const mob of view.mobs) {
      if (mob.side === me.side || mob.side === WILD || far(mob, post) > 12) continue;
      mobs += 1;
      const body = MOB_BODY[mob.mob];
      harm += (body.postHarm / body.every) * 0.8;
    }
    if (rivals === 0 && mobs < 2) continue;
    harm += rivals * (mobs > 0 ? 75 : 22);
    sieges.push({ post, rivals, mobs, left: post.hp / harm });
  }
  return sieges;
}

function guard(look: Look, mind: Mind, temper: Temper, stir: Stir | undefined): boolean {
  const { me } = look;
  let best: Siege | undefined;
  let most = 0;
  for (const siege of siegesOn(look)) {
    const { post, rivals, mobs, left } = siege;
    const core = post.post === "core";
    const away = far(me, post);
    if (!core && away / 7.6 > left + 4) continue;
    if (away > (temper.drills ? 90 : 48)) continue;
    const wanted = core ? (left < 32 ? 3 : Math.max(1, rivals)) : rivals;
    if (rivals === 0 && (stir || mobs < 3 || away > 30)) continue;
    if (rankOf(look, post.x, post.z) >= Math.max(1, wanted)) continue;
    const worth = (core ? 3 : 1) / (1 + left / 20) - away / 200;
    if (worth <= most) continue;
    most = worth;
    best = siege;
  }
  if (!best) return false;
  defend(look, mind, best.post);
  return true;
}

function siege(look: Look, mind: Mind): boolean {
  const { view, me, foes } = look;
  const idle = !view.mobs.some((mob) => mob.side !== me.side && far(mob, me) < 14);
  let best: PostState | undefined;
  let most = 0;
  for (const post of view.posts) {
    if (!hostile(post, me.side)) continue;
    const away = far(post, me);
    const naruto = post.post === "naruto";
    if (away > (naruto ? (idle ? 40 : 24) : 30)) continue;
    if (!naruto && !shielded(view, me.side, post)) continue;
    const wards = view.mobs.filter(
      (mob) => mob.side !== me.side && mob.side !== WILD && far(mob, post) < 9,
    ).length;
    if (wards > 2) continue;
    const kept = foes.some((foe) => far(foe, post) < 11);
    if (kept && edgeAt(look, post.x, post.z) * mind.mood < 0.62) continue;
    const worth =
      (post.post === "core" ? 3 : naruto ? 1.1 + (idle ? 0.8 : 0) : 1.5) -
      away / 26 -
      post.hp / 6000;
    if (worth <= most) continue;
    most = worth;
    best = post;
  }
  if (!best) return false;
  besiege(look, mind, best);
  return true;
}

function chooseLane({ view, me, mates, foes }: Look, mind: Mind): void {
  const order = mates.filter((mate) => mate.id < me.id).length;
  if (mind.lane < 0 && view.tick < 300 && order < 2) {
    mind.lane = me.side === AKA ? order : 1 - order;
    mind.laneAt = view.tick;
    mind.stray = between(mind, -4.5, 4.5);
    return;
  }
  const down = view.heroes.filter((foe) => foe.side !== me.side && foe.out > 3).length;
  const lead = Math.sign(down - (2 - mates.length));
  if (mind.lane >= 0 && view.tick - mind.laneAt < 330 && lead === mind.lead) return;
  mind.lead = lead;
  const fronts = frontsOf(view, me.side);
  let most = -Infinity;
  let pick = 0;
  for (const [lane, front] of fronts.entries()) {
    const trail = trailOf(POT, lane, me.side);
    const pressed = 1 - Math.min(front.foe, trail.size) / trail.size;
    const pushed = Math.max(0, front.own) / trail.size;
    const rivals = foes.filter((foe) => laneAt(foe.x, foe.z) === lane).length;
    const held = mates.filter((mate) => laneAt(mate.x, mate.z) === lane).length;
    const human = mates.some((mate) => mate.human && laneAt(mate.x, mate.z) === lane);
    const score =
      (lead > 0 ? pushed * 2.4 : pressed * 1.3 + rivals * 0.5 - held * (human ? 0.45 : 0.85)) -
      trail.near(me.x, me.z).off / 45 +
      (lane === mind.lane ? 0.2 : 0) +
      roll(mind) * 0.3;
    if (score <= most) continue;
    most = score;
    pick = lane;
  }
  if (pick !== mind.lane) mind.stray = between(mind, -4.5, 4.5);
  mind.lane = pick;
  mind.laneAt = view.tick;
}

function worthOfSpot({ view, me, foes }: Look, temper: Temper, x: number, z: number): number {
  const heat = temper.patience < 0.3 ? 0 : me.done < 92 ? 1 : me.done > 97 ? -0.8 : 0;
  let score = ownSoup(view, me.side, x, z) * heat * 0.5;
  if (firedOn(view, me, x, z)) score -= 2.5;
  if (gap(x, z, 0, 0) > POT.radius - 2) score -= 1;
  if (POT.rocks.some((rock) => gap(x, z, rock.x, rock.z) < rock.r + 1.3)) score -= 1;
  for (const foe of foes) {
    const close = gap(foe.x, foe.z, x, z);
    const reach = kitOf(foe.hero).brain.range + 3.5;
    if (close < reach) score -= 0.4 * (1 - close / reach);
  }
  return score;
}

function pickOff(look: Look, mind: Mind, temper: Temper): boolean {
  const { view, me } = look;
  const trail = trailOf(POT, mind.lane, me.side);
  const front = frontsOf(view, me.side)[mind.lane]!;
  let prey: { x: number; z: number } | undefined;
  let least = Infinity;
  for (const mob of view.mobs) {
    if (mob.side === me.side || mob.side === WILD || far(mob, me) > 15) continue;
    const { along, off } = trail.near(mob.x, mob.z);
    if (off > 10) continue;
    const order = along + far(mob, me) * 0.35 + mob.hp * 2;
    if (order >= least) continue;
    least = order;
    prey = mob;
  }
  if (!prey) return false;
  const { along, off } = trail.near(prey.x, prey.z);
  if (front.own >= 0 && along > front.own + 9) return false;
  const back = trail.at(Math.max(0, along - 4 - off * 0.3));
  const home = atan2(back.z - prey.z, back.x - prey.x);
  const stand = kitOf(me.hero).brain.range * 0.8 + 0.5;
  let most = -Infinity;
  let spot = { x: me.x, z: me.z };
  for (const turn of [0, 0.5, -0.5, 1, -1]) {
    const x = prey.x + cos(home + turn) * stand;
    const z = prey.z + sin(home + turn) * stand;
    const score =
      worthOfSpot(look, temper, x, z) -
      Math.abs(turn) * 0.12 +
      turn * mind.stray * 0.02 -
      gap(x, z, me.x, me.z) * 0.03;
    if (score <= most) continue;
    most = score;
    spot = { x, z };
  }
  if (most < -0.9) return false;
  aimFor(mind, "lane", spot.x, spot.z, view.tick);
  return true;
}

function stroll(look: Look, mind: Mind, temper: Temper): void {
  const { view, me } = look;
  chooseLane(look, mind);
  if (pickOff(look, mind, temper)) return;
  const trail = trailOf(POT, mind.lane, me.side);
  const front = frontsOf(view, me.side)[mind.lane]!;
  const { range } = kitOf(me.hero).brain;
  const bag = view.posts.find(
    (post) =>
      post.side === me.side &&
      post.hp > 0 &&
      post.post === "bag" &&
      trail.near(post.x, post.z).off < 6,
  );
  const anchor = bag ? trail.near(bag.x, bag.z).along : 6;
  let goal =
    front.foe < Infinity
      ? front.foe - range * 0.9
      : front.own >= 0
        ? front.own + 1
        : Math.max(anchor + 6, view.tick < 600 ? trail.size * 0.42 : 0);
  const here = trail.near(me.x, me.z).along;
  if (front.own >= 0)
    goal = Math.min(
      goal,
      Math.max(front.own + 2.5, look.far > 22 ? Math.min(here, trail.size * 0.45) : 0),
    );
  if (Math.abs(goal - here) > 15) goal = here + Math.sign(goal - here) * 13;
  let most = -Infinity;
  let spot = { x: me.x, z: me.z };
  for (const back of [0, 3, 6.5, 10])
    for (const side of [0, -4, 4]) {
      const at = trail.at(clamp(goal - back, 0, trail.size));
      const aside = mind.stray + side + mind.sway * 0.8;
      const x = at.x - sin(at.face) * aside;
      const z = at.z + cos(at.face) * aside;
      const score =
        worthOfSpot(look, temper, x, z) -
        back * 0.09 -
        Math.abs(side) * 0.05 -
        gap(x, z, me.x, me.z) * 0.02;
      if (score <= most) continue;
      most = score;
      spot = { x, z };
    }
  aimFor(mind, "lane", spot.x, spot.z, view.tick);
}

function retire({ view, me }: Look, mind: Mind): void {
  const core = coreOf(view, me.side);
  if (far(core, me) < 7.6) {
    aimFor(mind, "rest", me.x, me.z, view.tick);
    return;
  }
  const face = atan2(me.z - core.z, me.x - core.x);
  aimFor(mind, "rest", core.x + cos(face) * 5, core.z + sin(face) * 5, view.tick);
}

function yieldTo(look: Look, mind: Mind): void {
  const { view, me, mates, foes } = look;
  let most = -Infinity;
  let spot = { x: me.x, z: me.z };
  const havens = [
    ...view.posts.filter((post) => post.side === me.side && post.hp > 0 && post.post !== "naruto"),
    ...mates,
  ];
  for (const haven of havens) {
    const away = far(haven, me);
    if (away < 1) continue;
    let score = -away * 0.05;
    for (const foe of foes) {
      const before = far(foe, me);
      if (before > 20) continue;
      const step = 5 / away;
      const x = me.x + (haven.x - me.x) * step;
      const z = me.z + (haven.z - me.z) * step;
      score += clamp((gap(foe.x, foe.z, x, z) - before) / 5, -1, 1);
    }
    if (score <= most) continue;
    most = score;
    const post = "post" in haven;
    const face = atan2(me.z - haven.z, me.x - haven.x) + Math.PI;
    spot = {
      x: haven.x + (post ? cos(face) * 3.5 : 0),
      z: haven.z + (post ? sin(face) * 3.5 : 0),
    };
  }
  aimFor(mind, "yield", spot.x, spot.z, view.tick);
}

function shun(look: Look, mind: Mind, temper: Temper): boolean {
  const { view, me, foes, health } = look;
  const { flow } = view;
  if (flow.hashiPrey !== me.id || (flow.hashi !== "seek" && flow.hashi !== "lock")) return false;
  if (temper.patience < 0.3 && mind.mood > 0.9) return false;
  const bait = foes.filter((foe) => far(foe, me) < 24).sort((a, b) => far(a, me) - far(b, me))[0];
  if (bait && health > 0.4 && temper.drills) {
    aimFor(mind, "shun", bait.x, bait.z, view.tick);
    return true;
  }
  const away = Math.max(0.5, gap(me.x, me.z, flow.hashiX, flow.hashiZ));
  const core = coreOf(view, me.side);
  const home = Math.max(1, far(core, me));
  aimFor(
    mind,
    "shun",
    me.x + ((me.x - flow.hashiX) / away) * 6 + ((core.x - me.x) / home) * 4,
    me.z + ((me.z - flow.hashiZ) / away) * 6 + ((core.z - me.z) / home) * 4,
    view.tick,
  );
  return true;
}

function boldness(look: Look, mind: Mind, stir: Stir | undefined): number {
  const { view, me } = look;
  let bar = 1.05 / kitOf(me.hero).brain.courage;
  const away = stir ? gap(me.x, me.z, stir.x, stir.z) : 0;
  if (stir && away < 20) bar -= 0.16;
  if (stir?.kind === "ladle" && away > 16) bar += 0.3;
  if (view.flow.clock < 50 && me.done < DONENESS.prime) bar += 0.35;
  if (mind.aim === "fight") bar -= 0.24;
  if (atFinale(look)) bar -= 0.45;
  return bar;
}

function spanOf(look: Look, mind: Mind, stir: Stir | undefined, foe: Seen): number {
  const { me } = look;
  const { range } = kitOf(me.hero).brain;
  const event = stir !== undefined && gap(foe.x, foe.z, stir.x, stir.z) < 18;
  const weak = foe.hp + foe.guard < foe.hpMax * 0.4;
  const ripe = me.done >= DONENESS.prime;
  const eager = event ? 9 : weak ? 6 : ripe ? 6.5 : 4;
  return range + (mind.aim === "hunt" ? 3 : eager);
}

function weary({ view, me }: Look, mind: Mind, foe: Seen): boolean {
  if (far(foe, me) < kitOf(me.hero).brain.range + 1) return false;
  if (view.tick < mind.boredTo) return true;
  const { tick } = view;
  if (mind.aim !== "fight" || tick - Math.max(mind.since, mind.struck) < TICKS * 3.5) return false;
  mind.boredTo = tick + TICKS * 5;
  return true;
}

function queued({ me, mates }: Look, temper: Temper, foe: Seen): boolean {
  if (!foe.human) return false;
  const reach = Math.min(10, far(foe, me));
  return mates.filter((mate) => far(mate, foe) < reach).length >= temper.turns;
}

function clash(look: Look, mind: Mind, temper: Temper, stir: Stir | undefined): boolean {
  const { view, me, health, near } = look;
  if (!near || look.far > 17) return false;
  if (stir?.finale && stir.left > 0 && look.far > 9) return false;
  const foe = look.foes.find((each) => each.id === mind.foe) ?? near;
  const away = far(foe, me);
  const edge = edgeAt(look, (me.x + near.x) / 2, (me.z + near.z) / 2) * mind.mood;
  const finish = foe.hp + foe.guard < me.hp * 0.45 && away < 9 && edge > 0.7;
  const flee = atFinale(look) ? temper.flee * 0.5 : temper.flee;
  if (health < flee && !finish) {
    retire(look, mind);
    return true;
  }
  const burnt = firedOn(view, me, foe.x, foe.z);
  const resting = mind.aim === "rest" && health < 0.93;
  const bar = boldness(look, mind, stir) + (burnt ? 0.35 : 0) + (resting ? 0.6 : 0);
  if (
    away < spanOf(look, mind, stir, foe) &&
    (edge > bar || (finish && !burnt)) &&
    !weary(look, mind, foe) &&
    !queued(look, temper, foe)
  ) {
    aimFor(mind, "fight", foe.x, foe.z, view.tick);
    return true;
  }
  if (edge > 0.55 * (atFinale(look) ? 0.6 : 1) || look.far > 12.5) return false;
  yieldTo(look, mind);
  return true;
}

export function plan(look: Look, mind: Mind, temper: Temper): void {
  const { view, health } = look;
  if (heed(look, mind)) return;
  if (shun(look, mind, temper)) return;
  const stir = stirOf(look);
  const resting = mind.aim === "rest" && health < 0.93;
  if (clash(look, mind, temper, stir)) return;
  const shime = view.flow.phase === "boil" ? POT.times.shime - view.flow.clock : Infinity;
  const next = Math.min(view.flow.akuIn, shime);
  const spare = !stir && next > 16 && look.far > 24;
  const soon = !stir && next > 11 && next < 32 && next < shime - 5 && look.far > 20;
  if (
    resting ||
    health < temper.flee + 0.08 ||
    (health < 0.45 && spare) ||
    (health < 0.68 && soon && temper.patience > 0.3)
  ) {
    retire(look, mind);
    return;
  }
  if (guard(look, mind, temper, stir)) return;
  if (stir && muster(look, mind, stir)) return;
  if (siege(look, mind)) return;
  stroll(look, mind, temper);
}
