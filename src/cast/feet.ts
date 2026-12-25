import { Vector3 } from "three/webgpu";
import { clamp, ease, mixTurn } from "#/math.ts";

export interface Foothold {
  name: string;
  x: number;
  z: number;
  group: number;
}

export interface Gait {
  stride: number;
  lift: number;
  secs: number;
  lead: number;
}

export interface Tread {
  name: string;
  at: Vector3;
  face: number;
  swing: number;
  struck: boolean;
}

export interface Walker {
  x: number;
  z: number;
  face: number;
  vx: number;
  vz: number;
}

interface Foot extends Tread {
  home: Foothold;
  from: Vector3;
  fromFace: number;
  busy: boolean;
}

export class Feet {
  readonly treads: readonly Tread[];
  readonly #feet: Foot[];
  readonly #gait: Gait;
  #placed = false;
  #last = -1;

  constructor(homes: readonly Foothold[], gait: Gait) {
    this.#gait = gait;
    this.#feet = homes.map((home) => ({
      name: home.name,
      home,
      at: new Vector3(),
      from: new Vector3(),
      face: 0,
      fromFace: 0,
      swing: 0,
      struck: false,
      busy: false,
    }));
    this.treads = this.#feet;
  }

  reset(): void {
    this.#placed = false;
  }

  #ideal({ x, z, face }: Walker, { home }: Foot, size: number, into: Vector3): Vector3 {
    const [c, s] = [Math.cos(face), Math.sin(face)];
    return into.set(x + (home.x * c - home.z * s) * size, 0, z + (home.x * s + home.z * c) * size);
  }

  step(body: Walker, size: number, secs: number): readonly Tread[] {
    const { stride, lift, secs: whole, lead } = this.#gait;
    const goal = new Vector3();
    if (!this.#placed) {
      for (const foot of this.#feet) {
        this.#ideal(body, foot, size, foot.at);
        foot.face = body.face;
        foot.busy = false;
        foot.swing = 0;
      }
      this.#placed = true;
    }
    const speed = Math.hypot(body.vx, body.vz) / size;
    const quick = whole / clamp(0.75 + speed / (stride * 3.2), 0.8, 2.6);
    const aloft = this.#feet.find((foot) => foot.busy && foot.swing < 0.86)?.home.group;
    let next: number | undefined;
    let most = stride * size * (speed > 1 ? 0.42 : 0.2);
    for (const foot of this.#feet) {
      foot.struck = false;
      if (foot.busy) continue;
      this.#ideal(body, foot, size, goal);
      const turned = Math.abs(mixTurn(0, body.face - foot.face, 1)) * stride * size * 0.5;
      const far = goal.distanceTo(foot.at) + turned + (foot.home.group === this.#last ? 0 : 0.6);
      if (far > most) {
        most = far;
        next = foot.home.group;
      }
    }
    if (next !== undefined && (aloft === undefined || aloft === next)) {
      for (const foot of this.#feet)
        if (foot.home.group === next && !foot.busy) {
          foot.busy = true;
          foot.swing = 0;
          foot.from.copy(foot.at);
          foot.fromFace = foot.face;
        }
      this.#last = next;
    }
    for (const foot of this.#feet) {
      if (!foot.busy) continue;
      foot.swing = Math.min(1, foot.swing + secs / quick);
      this.#ideal(body, foot, size, goal);
      const left = (1 - foot.swing) * quick + quick * lead;
      goal.x += body.vx * left;
      goal.z += body.vz * left;
      const share = ease(foot.swing);
      foot.at.lerpVectors(foot.from, goal, share);
      foot.at.y = Math.sin(Math.PI * Math.pow(foot.swing, 0.8)) * lift * size;
      foot.face = mixTurn(foot.fromFace, body.face, share);
      if (foot.swing >= 1) {
        foot.busy = false;
        foot.struck = true;
        foot.at.y = 0;
      }
    }
    return this.#feet;
  }
}
