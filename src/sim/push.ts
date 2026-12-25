import { kitOf } from "#/heroes/index.ts";
import { atan2, clamp } from "#/math.ts";
import { BODY, CRUSH, mightOf, sizeOf, TICK } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import { radiusOf } from "./body.ts";
import type { Body } from "./body.ts";

const FELLS = 9999;

export function pushed(
  body: Body,
  lot: Lot,
  x: number,
  z: number,
  hurt: (harm: number, face: number) => boolean,
): boolean {
  if (body.act === "eat") return false;
  const might = mightOf(body.mass);
  if (body.rush > 0) {
    const speed = Math.sqrt(body.rushX * body.rushX + body.rushZ * body.rushZ);
    if (speed < 14) return false;
    const harm = CRUSH.smash * might * clamp(speed / 90, 0.4, 1.4) * 0.5;
    if (!hurt(harm, atan2(body.rushZ, body.rushX))) return false;
    body.rushX *= CRUSH.keep;
    body.rushZ *= CRUSH.keep;
    return true;
  }
  if (Math.sqrt(body.vx * body.vx + body.vz * body.vz) < 3) return false;
  const low = lot.h < kitOf(body.hero).body.high * sizeOf(body.mass) * CRUSH.low;
  const fell = hurt(low ? FELLS : CRUSH.push * might * TICK, atan2(z - body.z, x - body.x));
  const drag = low ? CRUSH.dragLow : CRUSH.dragHigh;
  body.vx *= drag;
  body.vz *= drag;
  return fell;
}

interface Bulk {
  id: number;
  x: number;
  z: number;
  mass: number;
}

export function crowded(one: Bulk, two: Bulk): readonly [x: number, z: number] | undefined {
  const need = (radiusOf(one) + radiusOf(two)) * BODY.apart;
  const dx = one.x - two.x;
  const dz = one.z - two.z;
  const far = Math.sqrt(dx * dx + dz * dz);
  if (far >= need) return undefined;
  const push = ((need - far) * 0.5 * two.mass) / Math.max(1, one.mass + two.mass);
  if (far < 0.01) return [one.id < two.id ? -push : push, 0];
  return [(dx / far) * push, (dz / far) * push];
}
