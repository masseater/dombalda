import { Euler, Matrix4, Vector3 } from "three/webgpu";
import { Spring } from "#/cast/index.ts";
import { clamp, wrapTurn } from "#/math.ts";
import { AKA } from "#/rules/index.ts";
import type { MobKind, MobState, Side } from "#/rules/index.ts";

const BODY = {
  dump: { wheel: 1.06, base: 4.5, half: 2.2, roof: 4.2 },
  pump: { wheel: 0.56, base: 6.2, half: 1.3, roof: 3.3 },
} as const satisfies Record<MobKind, object>;

const QUEUE = 27;
const TURNS = 3;
const IDLE = 9;
const FULL = 15;
const LINED = 0.7;

const beat = (from: number, to: number, at: number) => {
  const s = clamp((at - from) / (to - from), 0, 1);
  return s * s * (3 - 2 * s);
};

export { beat };

export class Truck {
  readonly id: number;
  readonly kind: MobKind;
  readonly side: Side;
  readonly row: number;
  readonly size: (typeof BODY)[MobKind];
  readonly at = new Vector3();
  readonly ground = new Matrix4();
  readonly body = new Matrix4();
  aim: Vector3 | null = null;
  readonly mark = new Vector3();
  readonly shift = new Vector3();
  face: number;
  hp = 1;
  swung = IDLE;
  open = 0;
  slew = 0;
  thrown = true;
  flow = 0;
  pace = 0;
  steer = 0;
  rolled = 0;
  still = 0;
  skid = 0;
  #swings: number;
  #want: number;
  #gone = 0;
  #late = QUEUE;
  #old: number | null = null;
  readonly #last = new Vector3();
  readonly #pitch = new Spring(85, 0.26);
  readonly #roll = new Spring(70, 0.24);
  readonly #lean = new Euler();
  readonly #tilt = new Matrix4();

  constructor({ id, mob, side, swings }: MobState & { side: Side }, row: number) {
    this.id = id;
    this.kind = mob;
    this.side = side;
    this.row = row;
    this.size = BODY[mob];
    this.#swings = swings;
    this.face = this.#want = side === AKA ? 0 : Math.PI;
  }

  follow(was: MobState, now: MobState, share: number): void {
    this.at.set(was.x + (now.x - was.x) * share, 0, was.z + (now.z - was.z) * share);
    this.at.add(this.shift);
    if (now.swings !== this.#swings) {
      this.#swings = now.swings;
      this.swung = 0;
      this.thrown = false;
    }
    if (now.hp < this.hp - 0.01) this.#roll.kick(((now.id % 2) * 2 - 1) * (this.hp - now.hp) * 5);
    this.hp = now.hp;
  }

  #driven(secs: number): void {
    const { at } = this;
    if (this.#old === null) this.#last.copy(at);
    const [dx, dz] = [at.x - this.#last.x, at.z - this.#last.z];
    this.#last.copy(at);
    const now = Math.min(FULL * 1.6, Math.hypot(dx, dz) / Math.max(secs, 1e-3));
    this.pace += (now - this.pace) * (1 - Math.exp(-secs * 14));
    if (now > 5) this.#want = Math.atan2(dz, dx);
    this.still = this.pace < 2 ? this.still + secs : 0;
  }

  step(secs: number, away: boolean): void {
    this.#driven(secs);
    const { aim, at, pace, size } = this;
    const facing = this.still > 0 && aim ? Math.atan2(aim.z - at.z, aim.x - at.x) : this.#want;
    const goal = this.still > 0 && aim && away ? facing + Math.PI : facing;
    const off = wrapTurn(goal - this.face);
    const lined = !away || this.still === 0 || Math.abs(off) < LINED;
    this.swung = this.thrown || lined ? this.swung + secs : 0;
    const turned = clamp(off * (1 - Math.exp(-secs * 7)), -TURNS * secs, TURNS * secs);
    const spin = turned / Math.max(secs, 1e-3);
    this.face = wrapTurn(this.face + turned);
    this.skid = Math.abs(spin);
    const bend = clamp((spin * size.base) / Math.max(pace, 4), -0.62, 0.62);
    this.steer += (bend - this.steer) * (1 - Math.exp(-secs * 10));
    const gain = this.#old === null ? 0 : pace - this.#old;
    this.#old = pace;
    this.#pitch.kick(gain * 0.055);
    this.#roll.kick(spin * pace * secs * 0.05);
    this.#late = Math.max(0, this.#late - secs * Math.min(9, 1.5 + this.#late * 1.2));
    const rolling = pace + (this.#late > 0 ? 9 : 0);
    this.#gone += rolling * secs;
    this.rolled = (this.rolled + (rolling * secs) / size.wheel) % (Math.PI * 2);
    this.#placed(secs, rolling);
  }

  #placed(secs: number, rolling: number): void {
    const { at, face } = this;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const jolt =
      this.kind === "dump" ? beat(0, 0.1, this.swung) * (1 - beat(0.24, 0.7, this.swung)) : 0;
    const by = -this.#late - jolt * 1.3;
    const bump = Math.min(1, rolling / FULL);
    const gone = this.#gone;
    const heave = (Math.sin(gone * 0.9) * 0.05 + Math.sin(gone * 2.3) * 0.022) * bump;
    const nose = this.#pitch.to(0, secs) + jolt * 0.07;
    const lean = this.#roll.to(0, secs) + Math.sin(gone * 0.63) * 0.012 * bump;
    this.ground.makeRotationY(-face).setPosition(at.x + c * by, 0, at.z + s * by);
    this.#tilt.makeRotationFromEuler(this.#lean.set(lean, 0, nose, "YZX"));
    this.#tilt.setPosition(0, heave + Math.abs(lean) * 0.5, 0);
    this.body.copy(this.ground).multiply(this.#tilt);
  }
}
