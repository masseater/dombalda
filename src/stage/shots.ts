import { Euler, Matrix4, Quaternion, Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import { clamp, ease, mix } from "#/math.ts";
import type { Side, ZoneState } from "#/rules/index.ts";
import type { Piles } from "./litter.ts";

const CARS = 6;
const COUPLED = 20.4;
const HALF = 9.75;
const ROAD = 2.4;
const BULK = 1.25;
const DESCENT = { from: 10.5, high: 18.6, slope: -0.4, long: 48 };

const [at, turn, one] = [new Vector3(), new Quaternion(), new Vector3()];
const lean = new Euler();
const matrix = new Matrix4();

function heightAt(along: number): number {
  const { from, high, slope, long } = DESCENT;
  const s = clamp((along - from) / long, 0, 1);
  return mix(high, ROAD * BULK, ease(s)) + long * slope * s * (1 - s) ** 2;
}

export class Shots {
  readonly #piles: Piles;
  readonly #effects: Effects;
  readonly #own: Side;
  readonly #landed = new Set<number>();
  #beat = 0;

  constructor(piles: Piles, effects: Effects, own: Side) {
    this.#piles = piles;
    this.#effects = effects;
    this.#own = own;
  }

  show(zones: readonly ZoneState[], tick: number, size: (by: number) => number): void {
    const beat = Math.floor(tick);
    const fresh = beat !== this.#beat;
    this.#beat = beat;
    for (const zone of zones) {
      const foe = zone.side !== this.#own;
      if (zone.zone === "crate") this.#thrown(zone, tick, foe, size(zone.by));
      if (zone.zone !== "express") continue;
      const front = this.#passing(zone, tick, foe, size(zone.by));
      if (fresh && front > 0) this.#raked(zone, beat, front, size(zone.by));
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

  #passing(zone: ZoneState, tick: number, foe: boolean, size: number): number {
    const share = (tick - zone.born) / Math.max(1, zone.last - zone.arm);
    if (share < 0) return 0;
    const [c, s] = [Math.cos(zone.face), Math.sin(zone.face)];
    const [throat, own] = [DESCENT.from * size, BULK * size];
    const nose = throat + zone.size * share * 1.45;
    for (let n = 0; n < CARS; n++) {
      const front = nose - n * COUPLED * own;
      const rear = Math.max(front - 2 * HALF * own, throat);
      if (front - rear < size || rear > zone.size + 14) continue;
      const [low, high] = [heightAt(front / size) * size, heightAt(rear / size) * size];
      const along = (front + rear) / 2;
      const sway = Math.sin(tick * 1.9 + n) * 0.012;
      at.set(zone.x + c * along, (low + high) / 2, zone.z + s * along);
      lean.set(sway, -zone.face, Math.atan2(low - high, front - rear), "YXZ");
      one.set((front - rear) / (2 * HALF), own, own);
      matrix.compose(at, turn.setFromEuler(lean), one);
      this.#piles.of(n ? "kanjo-coach" : "kanjo-shot", foe).put(matrix);
    }
    return nose;
  }

  #raked(zone: ZoneState, beat: number, nose: number, size: number): void {
    const [c, s] = [Math.cos(zone.face), Math.sin(zone.face)];
    const landed = (DESCENT.from + DESCENT.long * 0.85) * size;
    const coupled = COUPLED * BULK * size;
    const rear = nose - CARS * coupled;
    const spot = (along: number, aside: number) => ({
      x: zone.x + c * along - s * aside,
      z: zone.z + s * along + c * aside,
    });
    const front = Math.min(nose, zone.size);
    if (nose > landed && nose < zone.size + 30) {
      const heading = { dirX: -c, dirY: 0.5, dirZ: -s, spread: 0.6, speed: 48 };
      for (const side of [-1.9, 1.9])
        this.#effects.sparks({ ...spot(front, side * size), y: 0.8, ...heading, count: 8, size });
      this.#effects.scar({ ...spot(front, 0), size: 9 * size, face: zone.face, kind: "drag" });
    }
    for (const n of [0, 1, 2]) {
      const along = nose - (n * 1.7 + (beat % 2) * 0.85) * coupled;
      if (along < landed || along < rear || along > zone.size) continue;
      const side = ((beat + n) % 2 ? 1 : -1) * 4.4 * size;
      this.#effects.puff({
        ...spot(along, side),
        y: 1,
        size: 5 * size,
        driftX: c * 16 - s * side,
        driftY: 3,
        driftZ: s * 16 + c * side,
        secs: 1.1,
        tone: "earth",
      });
    }
  }
}
