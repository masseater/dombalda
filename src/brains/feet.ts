import { actionOf, kitOf } from "#/heroes/index.ts";
import { atan2, clamp, cos, gap, sin } from "#/math.ts";
import { DONENESS, KEY, POT } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";
import { craftOf } from "./craft.ts";
import { havenOf, hunterOf } from "./mates.ts";
import { between, roll } from "./mind.ts";
import type { Mind } from "./mind.ts";
import { far, firedOn, ownSoup, threatsTo } from "./sense.ts";
import type { Look, Seen, Threat } from "./sense.ts";
import { steer } from "./steer.ts";
import type { Temper } from "./temper.ts";

function heeded({ view, me }: Look, mind: Mind, temper: Temper): Threat[] {
  const threats = threatsTo(view, me);
  if (threats.length === 0) {
    mind.heeds = [];
    return threats;
  }
  mind.heeds = threats.map(
    ({ key }) =>
      mind.heeds.find((each) => each.key === key) ?? {
        key,
        due:
          roll(mind) < temper.dodge
            ? view.tick + Math.round(temper.react * between(mind, 0.7, 1.3))
            : -1,
      },
  );
  return threats.filter((_, at) => {
    const { due } = mind.heeds[at]!;
    return due >= 0 && view.tick >= due;
  });
}

function approach(look: Look, mind: Mind, foe: Seen): { x: number; z: number } {
  const { view, me } = look;
  const { range } = kitOf(me.hero).brain;
  const hunter = hunterOf(look, mind, foe);
  if (hunter) {
    const past = atan2(foe.z - hunter.z, foe.x - hunter.x);
    return { x: foe.x + cos(past) * 2.6, z: foe.z + sin(past) * 2.6 };
  }
  const rolling = me.act === "ult" && actionOf(me.hero, "ult", 0).during !== undefined;
  if (rolling) return { x: foe.x, z: foe.z };
  const stand = range > 5 ? range * 0.92 : range * 0.72;
  const back = atan2(me.z - foe.z, me.x - foe.x);
  let most = -Infinity;
  let spot = { x: me.x, z: me.z };
  for (const turn of [0, 0.4, -0.4, 0.9, -0.9]) {
    const x = foe.x + cos(back + turn) * stand;
    const z = foe.z + sin(back + turn) * stand;
    let score =
      ownSoup(view, me.side, x, z) * (me.done < DONENESS.over - 4 ? 0.3 : -0.1) -
      Math.abs(turn) * 0.22 +
      turn * mind.sway * 0.2;
    if (gap(x, z, 0, 0) > POT.radius - 1.6) score -= 1;
    if (POT.rocks.some((rock) => gap(x, z, rock.x, rock.z) < rock.r + 1.2)) score -= 1;
    if (firedOn(view, me, x, z)) score -= 0.8;
    if (score <= most) continue;
    most = score;
    spot = { x, z };
  }
  return spot;
}

export function useFeet(look: Look, mind: Mind, temper: Temper, intent: Intent): void {
  const { view, me } = look;
  const foe = look.foes.find((each) => each.id === mind.foe);
  const hauling = me.act === "a" && me.fired && craftOf(me.hero, "a", false).carry;
  const spot = hauling
    ? havenOf(look)
    : mind.aim === "fight" && foe
      ? approach(look, mind, foe)
      : mind;
  const threats = heeded(look, mind, temper);
  const pace = kitOf(me.hero).body.pace * me.pace;
  const brave = mind.aim === "siege" || (mind.aim === "fight" && firedOn(view, me, spot.x, spot.z));
  const way = steer(
    look,
    { x: spot.x, z: spot.z, brave, lastX: mind.headX, lastZ: mind.headZ },
    threats,
    pace,
  );
  mind.headX = way.x;
  mind.headZ = way.z;
  intent.moveX = way.x;
  intent.moveZ = way.z;
  if (!way.trapped || me.coolDive > 0) return;
  if (threats.some((threat) => threat.grave && threat.left < 0.32)) intent.keys |= KEY.dive;
}

export function targetOf(
  { view, me, foes, mates }: Look,
  mind: Mind,
  temper: Temper,
): Seen | undefined {
  const { range } = kitOf(me.hero).brain;
  const { flow } = view;
  const span = range > 5 ? 15 : 9;
  let best: Seen | undefined;
  let most = -Infinity;
  for (const foe of foes) {
    const away = far(foe, me);
    if (away > 22) continue;
    let score = 1.4 - away / span + (1 - (foe.hp + foe.guard) / foe.hpMax) * 0.9;
    if (foe.done >= DONENESS.over) score += 0.2;
    if (temper.drills) score += clamp(me.level - foe.level, 0, 4) * 0.12;
    if (foe.id === mind.foe) score += 0.22;
    if (foe.id === mind.quarry && view.tick - mind.quarryAt < 90) score += 0.8;
    if (foe.id === flow.hashiPrey && (flow.hashi === "seek" || flow.hashi === "lock")) score += 0.5;
    if (firedOn(view, me, foe.x, foe.z)) score -= 0.7;
    score += mates.filter((mate) => far(mate, foe) < 7).length * 0.14;
    if (score <= most) continue;
    most = score;
    best = foe;
  }
  return best;
}
