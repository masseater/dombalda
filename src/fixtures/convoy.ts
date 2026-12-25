import { Vector3 } from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { Fleet, loadModel } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { lamps } from "#/render/index.ts";
import { diceOf, MOB_BODY, POST_BODY, WILD } from "#/rules/index.ts";
import type { Dice, MobKind, MobState, PostState, Side } from "#/rules/index.ts";
import { crumple } from "./crumple.ts";
import { Dumper } from "./dumper.ts";
import { Muck } from "./muck.ts";
import { Pumper } from "./pumper.ts";
import { Stream } from "./stream.ts";
import { Truck } from "./truck.ts";
import { Wrecks } from "./wrecks.ts";

export interface Foot {
  x: number;
  z: number;
  radius: number;
}

const MOST: Record<MobKind, number> = { dump: 56, pump: 24 };
const NEAR = 90;
const DUSTY = 170;
const SPOTTED = 12;
const ROOM = 12;
const SHOVE = 5;

export class Convoy {
  readonly objects: readonly Object3D[];
  readonly #fleets: Record<MobKind, Fleet>;
  readonly #effects: Effects;
  readonly #own: Side;
  readonly #dice: Dice;
  readonly #muck: Muck;
  readonly #stream = new Stream(MOST.pump);
  readonly #dumper: Dumper;
  readonly #pumper: Pumper;
  readonly #wrecks: Wrecks;
  readonly #free: Record<MobKind, number[]>;
  readonly #trucks = new Map<number, Truck>();
  #mobs: readonly MobState[] = [];
  #posts: readonly PostState[] = [];
  #feet: Foot[] = [];
  #clock = 0;

  private constructor(fleets: Record<MobKind, Fleet>, effects: Effects, own: Side) {
    const dice = diceOf(9241);
    const muck = new Muck(620, dice);
    this.#fleets = fleets;
    this.#effects = effects;
    this.#own = own;
    this.#dice = dice;
    this.#muck = muck;
    this.#dumper = new Dumper(fleets.dump, effects, muck, dice);
    this.#pumper = new Pumper(fleets.pump, effects, muck, this.#stream, dice);
    this.#wrecks = new Wrecks(
      effects,
      dice,
      (truck) => {
        this.#rig(truck.kind).wreck(truck);
      },
      (truck) => {
        this.#dropped(truck);
      },
    );
    const rows = (most: number) => Array.from({ length: most }, (_, n) => most - 1 - n);
    this.#free = { dump: rows(MOST.dump), pump: rows(MOST.pump) };
    this.objects = [fleets.dump.object, fleets.pump.object, muck.mesh, this.#stream.mesh];
  }

  static async open(effects: Effects, own: Side): Promise<Convoy> {
    const [dump, pump] = await Promise.all([loadModel("dump"), loadModel("pump")]);
    const fleet = (model: typeof dump, most: number) =>
      new Fleet(model, { most, near: NEAR, bend: crumple });
    return new Convoy({ dump: fleet(dump, MOST.dump), pump: fleet(pump, MOST.pump) }, effects, own);
  }

  #rig(kind: MobKind): Dumper | Pumper {
    return kind === "dump" ? this.#dumper : this.#pumper;
  }

  #dropped({ kind, row }: Truck): void {
    this.#fleets[kind].show(row, false);
    this.#free[kind].push(row);
  }

  posts(states: readonly PostState[]): void {
    this.#posts = states;
  }

  tread(foot: Foot): void {
    this.#feet.push(foot);
  }

  mobs(was: readonly MobState[], now: readonly MobState[], share: number): void {
    this.#mobs = now;
    const before = new Map(was.map((mob) => [mob.id, mob]));
    for (const mob of now) {
      const truck = this.#trucks.get(mob.id) ?? this.#joined(mob);
      truck?.follow(before.get(mob.id) ?? mob, mob, share);
    }
    const alive = new Set(now.map((mob) => mob.id));
    for (const [id, truck] of this.#trucks) {
      if (alive.has(id)) continue;
      this.#trucks.delete(id);
      this.#dropped(truck);
    }
  }

  #joined(mob: MobState): Truck | undefined {
    const { side } = mob;
    if (side === WILD) return undefined;
    const row = this.#free[mob.mob].pop();
    if (row === undefined) return undefined;
    const truck = new Truck({ ...mob, side }, row);
    this.#trucks.set(mob.id, truck);
    const fleet = this.#fleets[mob.mob];
    fleet.tint(row, { foe: side !== this.#own, seed: this.#dice.next() });
    fleet.show(row, true);
    return truck;
  }

  #aimed({ at, side, kind }: Truck): Vector3 | null {
    const { sight } = MOB_BODY[kind];
    const seen = { far: sight + SPOTTED, x: 0, y: 0, z: 0 };
    const seek = (x: number, y: number, z: number, radius: number) => {
      const [dx, dz] = [x - at.x, z - at.z];
      const whole = Math.hypot(dx, dz);
      const far = whole - radius;
      if (far >= seen.far) return;
      const share = 1 - (radius * 0.85) / Math.max(whole, radius);
      Object.assign(seen, { far, x: at.x + dx * share, y, z: at.z + dz * share });
    };
    const found = () => (seen.far < sight + SPOTTED ? new Vector3(seen.x, seen.y, seen.z) : null);
    for (const mob of this.#mobs) if (mob.side !== side) seek(mob.x, 1.8, mob.z, 2);
    if (seen.far < sight + SPOTTED) return found();
    for (const { side: theirs, hp, shut, x, z, post } of this.#posts)
      if (theirs !== side && hp > 0 && !shut) seek(x, 8, z, POST_BODY[post].radius);
    if (seen.far < sight + SPOTTED) return found();
    for (const { x, z, radius } of this.#feet) seek(x, radius * 1.1, z, radius * 0.7);
    return found();
  }

  wreck(id: number, x: number, z: number): void {
    const truck = this.#trucks.get(id);
    this.#wrecks.blast(truck?.at ?? new Vector3(x, 0, z));
    if (!truck) return;
    this.#trucks.delete(id);
    const flat = this.#feet.some(
      (foot) => Math.hypot(foot.x - truck.at.x, foot.z - truck.at.z) < foot.radius * 0.9 + 2,
    );
    const fleet = this.#fleets[truck.kind];
    if (flat) fleet.crush(truck.row, 1);
    fleet.worn(truck.row, 1, 0);
    this.#wrecks.add(truck, flat);
  }

  step(secs: number, eye: Vector3): void {
    this.#clock += secs;
    this.#spaced(secs);
    for (const truck of this.#trucks.values()) this.#driven(truck, secs, eye);
    this.#wrecks.step(secs);
    this.#muck.step(secs);
    this.#stream.step();
    this.#fleets.dump.view(eye);
    this.#fleets.pump.view(eye);
    this.#feet = [];
  }

  #spaced(secs: number): void {
    const all = [...this.#trucks.values()];
    const by = Math.min(0.2, secs * SHOVE);
    for (const { shift } of all) shift.multiplyScalar(1 - secs);
    all.forEach((one, n) => {
      for (const two of all.slice(n + 1)) {
        const [dx, dz] = [two.at.x - one.at.x, two.at.z - one.at.z];
        const far = Math.max(0.1, Math.hypot(dx, dz));
        if (far >= ROOM) continue;
        const push = ((ROOM - far) / far) * 0.5 * by;
        one.shift.x -= dx * push;
        one.shift.z -= dz * push;
        two.shift.x += dx * push;
        two.shift.z += dz * push;
      }
    });
    for (const { shift } of all) shift.clampLength(0, ROOM / 2);
  }

  #driven(truck: Truck, secs: number, eye: Vector3): void {
    const { kind, row, hp } = truck;
    truck.aim = this.#aimed(truck);
    truck.step(secs, kind === "dump");
    const turning = Math.max(0, Math.sin(this.#clock * 7 + row * 1.7));
    const bright = (0.4 + lamps.value * 0.6) * (0.3 + 0.7 * turning);
    this.#fleets[kind].worn(row, (1 - hp) * 0.7, bright);
    this.#rig(kind).place(truck, secs);
    this.#dust(truck, secs, eye);
  }

  #dust({ at, face, pace, skid }: Truck, secs: number, eye: Vector3): void {
    if (Math.hypot(eye.x - at.x, eye.z - at.z) > DUSTY) return;
    const dice = this.#dice;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const [x, z] = [at.x - c * 4, at.z - s * 4];
    if (skid > 1.4 && dice.next() < secs * 9)
      this.#effects.puff({ x, y: 1.7, z, size: 2.6, driftX: s * 4, driftZ: -c * 4, secs: 1.1 });
    else if (pace > 8 && dice.next() < secs * 2)
      this.#effects.puff({
        x,
        y: 1.5,
        z,
        size: 2.2,
        driftX: -c * 2,
        driftZ: -s * 2,
        tone: "earth",
      });
  }
}
