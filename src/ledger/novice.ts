import { atan2, cos, gap, sin } from "#/math.ts";
import { BODY, idle, KEY, sizeOf } from "#/rules/index.ts";
import type { HeroState, Intent, Snapshot } from "#/rules/index.ts";

const SEES = 110;
const SWINGS = 34;

export function novice(world: Snapshot, self: HeroState, seq: number): Intent {
  const intent = idle(seq);
  if (self.out > 0) return intent;
  const far = (spot: { x: number; z: number }) => gap(spot.x, spot.z, self.x, self.z);
  const nearest = <T extends { x: number; z: number }>(spots: T[]) =>
    spots.toSorted((a, b) => far(a) - far(b))[0];
  const foe = nearest(world.heroes.filter(({ side, out }) => side !== self.side && out === 0));
  const post = nearest(
    world.posts.filter(({ side, hp, shut }) => side !== self.side && hp > 0 && !shut),
  );
  const goal = foe && far(foe) < SEES ? foe : post;
  if (!goal) return intent;
  intent.aim = atan2(goal.z - self.z, goal.x - self.x);
  intent.reach = far(goal);
  const size = sizeOf(self.mass);
  if (far(goal) > (BODY.radius + SWINGS * 0.5) * size) {
    intent.moveX = cos(intent.aim);
    intent.moveZ = sin(intent.aim);
  }
  if (far(goal) < (BODY.radius + SWINGS) * size || world.tick % 90 < 20) intent.keys = KEY.attack;
  return intent;
}
