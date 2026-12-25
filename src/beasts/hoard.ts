import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import type { Rig } from "#/cast/index.ts";
import { clamp, ease, mix, TAU } from "#/math.ts";
import { inward, outward } from "./space.ts";
import type { Stance } from "./stance.ts";

export interface Hoarding {
  risen(at: Vector3): void;
  locked(at: Vector3): void;
  dropped(at: Vector3): void;
}

interface Slot {
  angle: number;
  out: number;
  along: number;
  flare: number;
}

interface Lug {
  name: string;
  fore: string;
  slot: Vector3;
  turn: Quaternion;
  starts: number;
  curl: number;
  from: Vector3;
  lies: Quaternion;
  at: Vector3;
  pose: Quaternion;
  way: Vector3;
  axis: Vector3;
  spin: number;
  gone: number;
  down: boolean;
}

const RINGS: Record<"R" | "L", readonly Slot[]> = {
  R: [
    { angle: 10, out: 4.2, along: 6.6, flare: 9 },
    { angle: 200, out: 4.4, along: 8, flare: 12 },
    { angle: 128, out: 4, along: 6, flare: 6 },
    { angle: 306, out: 4.6, along: 8.4, flare: 13 },
    { angle: 68, out: 4.5, along: 8, flare: 11 },
    { angle: 254, out: 4.1, along: 6.4, flare: 8 },
  ],
  L: [
    { angle: 154, out: 4.3, along: 7.8, flare: 11 },
    { angle: 30, out: 4.5, along: 8.2, flare: 12 },
    { angle: 276, out: 4.1, along: 6.2, flare: 7 },
    { angle: 92, out: 4, along: 6.6, flare: 8 },
    { angle: 214, out: 4.5, along: 8.2, flare: 13 },
    { angle: 335, out: 4.2, along: 6.4, flare: 9 },
  ],
};
const EVERY = 0.03;
const TRAVEL = 0.36;
const RING = { near: 21, far: 33 } as const;
const HIDDEN = 0.0001;
const FALL = { pull: 58, floor: 1.3, keeps: 0.24, lies: 1.7, fades: 0.6 } as const;
const UP = new Vector3(0, 1, 0);
const basis = new Matrix4();

const facing = (face: number) => new Quaternion().setFromAxisAngle(UP, -face);

function settled(pose: Quaternion, share: number): void {
  const [y, z] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map((axis) =>
    axis.applyQuaternion(pose),
  ) as [Vector3, Vector3];
  const top = Math.abs(y.y) > Math.abs(z.y) ? y : z;
  const flat = new Quaternion().setFromUnitVectors(top.multiplyScalar(Math.sign(top.y) || 1), UP);
  pose.premultiply(new Quaternion().slerp(flat, share));
}

export class Hoard {
  readonly #rig: Rig;
  readonly #lugs: readonly Lug[];
  readonly #tell: Hoarding;
  readonly #roll: (low: number, high: number) => number;
  #phase: "stowed" | "drawn" | "loose" = "stowed";
  #age = 0;

  constructor(rig: Rig, tell: Hoarding, roll: (low: number, high: number) => number) {
    this.#rig = rig;
    this.#tell = tell;
    this.#roll = roll;
    this.#lugs = (["R", "L"] as const).flatMap((side, s) => {
      const fore = "fore" + side;
      const along = rig
        .place("hand" + side)
        .at.sub(rig.place(fore).at)
        .normalize();
      const front = new Vector3(1, 0, 0).addScaledVector(along, -along.x).normalize();
      const across = new Vector3().crossVectors(along, front);
      return RINGS[side].map((slot, i): Lug => {
        const n = i * 2 + s;
        const [a, f] = [(slot.angle / 360) * TAU, (slot.flare / 360) * TAU];
        const away = front.clone().multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
        const x = along.clone().multiplyScalar(Math.cos(f)).addScaledVector(away, Math.sin(f));
        const y = away.clone().multiplyScalar(Math.cos(f)).addScaledVector(along, -Math.sin(f));
        const z = new Vector3().crossVectors(x, y);
        return {
          name: "hoard" + n,
          fore,
          slot: along.clone().multiplyScalar(slot.along).addScaledVector(away, slot.out),
          turn: new Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, z)),
          starts: 0.02 + n * EVERY,
          curl: n % 3 ? 5 : -7,
          from: new Vector3(),
          lies: new Quaternion(),
          at: new Vector3(),
          pose: new Quaternion(),
          way: new Vector3(),
          axis: new Vector3(),
          spin: 0,
          gone: 0,
          down: false,
        };
      });
    });
  }

  reset(): void {
    this.#phase = "stowed";
  }

  call(stance: Stance): void {
    this.#phase = "drawn";
    this.#lugs.forEach((lug, n) => {
      const angle = ((n * 5) % 12) * (TAU / 12) + this.#roll(-0.2, 0.2);
      const far = this.#roll(RING.near, RING.far);
      const spot = new Vector3(Math.cos(angle) * far, -2, Math.sin(angle) * far);
      outward(stance, spot, lug.from);
      lug.lies.setFromAxisAngle(UP, this.#roll(0, TAU));
      lug.gone = 0;
    });
  }

  step(stance: Stance, elapsed: number, secs: number): void {
    if (this.#phase === "drawn") this.#draws(stance, elapsed);
    else if (this.#phase === "loose") this.#tumbles(stance, secs);
    else for (const { name } of this.#lugs) this.#rig.bones[name]!.scale.setScalar(HIDDEN);
  }

  #draws(stance: Stance, elapsed: number): void {
    const ahead = facing(stance.face);
    const back = ahead.clone().invert();
    for (const lug of this.#lugs) {
      const gone = clamp((elapsed - lug.starts) / TRAVEL, 0, 1);
      const bone = this.#rig.bones[lug.name]!;
      bone.scale.setScalar(Math.max(HIDDEN, ease(gone * 9)));
      if (gone === 0) continue;
      const { at, turn } = this.#rig.place(lug.fore);
      const goal = lug.slot.clone().applyQuaternion(turn).add(at);
      const from = inward(stance, lug.from, new Vector3());
      const pull = gone ** 2.4;
      const loose = Math.sin(Math.PI * gone) * (1 - pull);
      const side = new Vector3(from.z - goal.z, 0, goal.x - from.x).normalize();
      bone.position
        .lerpVectors(from, goal, pull)
        .addScaledVector(UP, loose * 9)
        .addScaledVector(side, loose * lug.curl);
      const tumbled = back.clone().multiply(lug.lies);
      tumbled.premultiply(new Quaternion().setFromAxisAngle(side, gone * 5));
      bone.quaternion.copy(tumbled).slerp(turn.multiply(lug.turn), ease(gone * 1.9 - 0.9));
      outward(stance, bone.position, lug.at);
      lug.pose.copy(ahead).multiply(bone.quaternion);
      if (lug.gone === 0) this.#tell.risen(lug.from);
      if (lug.gone < 1 && gone === 1) this.#tell.locked(lug.at);
      lug.gone = gone;
    }
  }

  drop(stance: Stance): void {
    if (this.#phase !== "drawn") return;
    this.#phase = "loose";
    this.#age = 0;
    const roll = this.#roll;
    for (const lug of this.#lugs) {
      const { x, z } = inward(stance, lug.at, new Vector3());
      const way = stance.face + Math.atan2(z, x - 4) * roll(1.5, 2.7);
      const far = roll(17, 40) * stance.size;
      lug.way.set(Math.cos(way) * far, roll(15, 34) * stance.size, Math.sin(way) * far);
      lug.axis.set(roll(-1, 1), roll(-1, 1), roll(-1, 1)).normalize();
      lug.spin = roll(1.5, 5);
      lug.down = false;
    }
  }

  #tumbles(stance: Stance, secs: number): void {
    this.#age += secs;
    const fading = ease((this.#age - FALL.lies) / FALL.fades);
    if (fading >= 1) this.#phase = "stowed";
    const back = facing(stance.face).invert();
    const floor = FALL.floor * stance.size;
    for (const lug of this.#lugs) {
      const { at, way, pose, axis } = lug;
      way.y -= FALL.pull * stance.size * secs;
      at.addScaledVector(way, secs);
      if (at.y < floor && way.y < 0) {
        if (!lug.down) this.#tell.dropped(at);
        lug.down = true;
        at.y = floor;
        way.set(way.x * 0.6, -way.y * FALL.keeps, way.z * 0.6);
        lug.spin *= 0.4;
      }
      if (lug.down) way.multiplyScalar(Math.exp(-2.4 * secs));
      pose.premultiply(new Quaternion().setFromAxisAngle(axis, lug.spin * secs));
      if (lug.down) settled(pose, 1 - Math.exp(-9 * secs));
      const bone = this.#rig.bones[lug.name]!;
      inward(stance, at, bone.position);
      bone.position.y -= fading * mix(1.2, 2.4, (lug.curl + 7) / 12);
      bone.quaternion.copy(back).multiply(pose);
      bone.scale.setScalar(lug.gone < 0.12 ? HIDDEN : Math.max(HIDDEN, 1 - fading));
    }
  }
}
