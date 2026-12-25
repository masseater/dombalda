import { Euler, Matrix4, Quaternion, Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import type { Side, ZoneState } from "#/rules/index.ts";
import type { Piles } from "./litter.ts";

const CARS = 6;
const COUPLED = 20.4;

const [at, turn, one] = [new Vector3(), new Quaternion(), new Vector3()];
const lean = new Euler();
const matrix = new Matrix4();

export class Shots {
  readonly #piles: Piles;
  readonly #effects: Effects;
  readonly #own: Side;
  readonly #landed = new Set<number>();

  constructor(piles: Piles, effects: Effects, own: Side) {
    this.#piles = piles;
    this.#effects = effects;
    this.#own = own;
  }

  show(zones: readonly ZoneState[], tick: number, size: (by: number) => number): void {
    for (const zone of zones) {
      const foe = zone.side !== this.#own;
      if (zone.zone === "crate") this.#thrown(zone, tick, foe, size(zone.by));
      if (zone.zone === "express") this.#passing(zone, tick, foe, size(zone.by));
    }
    for (const id of this.#landed)
      if (!zones.some((zone) => zone.id === id)) this.#landed.delete(id);
  }

  #thrown(zone: ZoneState, tick: number, foe: boolean, size: number): void {
    const share = Math.min(1, (tick - zone.born) / zone.arm);
    const far = Math.hypot(zone.x - zone.fromX, zone.z - zone.fromZ);
    const face = Math.atan2(zone.z - zone.fromZ, zone.x - zone.fromX);
    at.set(
      zone.fromX + (zone.x - zone.fromX) * share,
      24 * size * (1 - share) + 2 + Math.sin(share * Math.PI) * (10 + far * 0.22),
      zone.fromZ + (zone.z - zone.fromZ) * share,
    );
    lean.set(0, -face, -share * 7.5, "YXZ");
    matrix.compose(at, turn.setFromEuler(lean), one.setScalar(size));
    this.#piles.of("futo-shot", foe).put(matrix);
    this.#effects.trail(zone, at, 2.4 * size, "dust");
  }

  #passing(zone: ZoneState, tick: number, foe: boolean, size: number): void {
    const share = (tick - zone.born - zone.arm) / Math.max(1, zone.last - zone.arm);
    if (share < 0) return;
    const [c, s] = [Math.cos(zone.face), Math.sin(zone.face)];
    const nose = zone.size * share * 1.35;
    for (let n = 0; n < CARS; n++) {
      const along = nose - n * COUPLED * size;
      if (along < -6 || along > zone.size + 14) continue;
      at.set(zone.x + c * along, 2.4 * size, zone.z + s * along);
      lean.set(0, -zone.face, Math.sin(tick * 1.9 + n) * 0.012, "YXZ");
      matrix.compose(at, turn.setFromEuler(lean), one.setScalar(size));
      this.#piles.of("kanjo-shot", foe).put(matrix);
    }
    const front = Math.min(nose, zone.size);
    const [x, z] = [zone.x + c * front, zone.z + s * front];
    this.#effects.sparks({
      x,
      y: 1,
      z,
      dirX: -c,
      dirY: 0.5,
      dirZ: -s,
      speed: 40,
      count: 6,
      size: 1,
    });
    this.#effects.puff({ x, y: 3, z, size: 9, driftX: c * 8, driftZ: s * 8 });
  }
}
