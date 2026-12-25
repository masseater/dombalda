import { Vector3 } from "three/webgpu";
import { clamp, ease, mixTurn, wrapTurn } from "#/math.ts";

export interface Walker {
  x: number;
  z: number;
  face: number;
  vx: number;
  vz: number;
}

export interface Print {
  name: string;
  x: number;
  z: number;
}

export interface StrideShape {
  long: (speed: number) => number;
  duty: (speed: number) => number;
  lift: number;
  wake: number;
  tuck: number;
  trail: number;
  leash: number;
  pivot: number;
}

export interface Step {
  readonly name: string;
  readonly home: Print;
  readonly at: Vector3;
  face: number;
  swing: number;
  stay: number;
  slid: number;
  struck: boolean;
}

interface Foot extends Step {
  from: Vector3;
  fromFace: number;
}

const LANDS = 0.22;
const ROLL = 7;
const TWIST = 0.75;

export class Stride {
  readonly steps: readonly Step[];
  readonly #feet: readonly [Foot, Foot];
  readonly #shape: StrideShape;
  readonly #goal = new Vector3();
  phase = 0;
  going = false;
  #placed = false;

  constructor(homes: readonly [Print, Print], shape: StrideShape) {
    this.#shape = shape;
    const one = (home: Print): Foot => ({
      name: home.name,
      home,
      at: new Vector3(),
      from: new Vector3(),
      face: 0,
      fromFace: 0,
      swing: 0,
      stay: 0.4,
      slid: 0,
      struck: false,
    });
    this.#feet = [one(homes[0]), one(homes[1])];
    this.steps = this.#feet;
  }

  reset(): void {
    this.#placed = false;
    this.going = false;
  }

  home({ x, z, face }: Walker, { home }: Step, size: number, tuck = 1, trail = 0): Vector3 {
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const [ahead, side] = [(home.x - trail) * size, home.z * size * tuck];
    return this.#goal.set(x + ahead * c - side * s, 0, z + ahead * s + side * c);
  }

  step(body: Walker, size: number, secs: number): readonly Step[] {
    if (!this.#placed) this.#place(body, size);
    const speed = Math.hypot(body.vx, body.vz) / size;
    const { wake } = this.#shape;
    const going = speed > (this.going ? wake * 0.55 : wake);
    if (going && !this.going) this.#wake(body, size, speed);
    this.going = going;
    for (const foot of this.#feet) {
      foot.struck = false;
      foot.slid = 0;
    }
    if (going) this.#run(body, size, speed, secs);
    else this.#idle(body, size, secs);
    return this.steps;
  }

  #place(body: Walker, size: number): void {
    for (const foot of this.#feet) {
      foot.at.copy(this.home(body, foot, size));
      foot.face = body.face;
      foot.swing = 0;
      foot.stay = 0.4;
    }
    this.#placed = true;
  }

  #wake(body: Walker, size: number, speed: number): void {
    const behind = this.#feet.map((foot) => {
      const gap = this.home(body, foot, size).sub(foot.at);
      return foot.swing > 0 ? Infinity : gap.x * body.vx + gap.z * body.vz;
    });
    const first = behind[0]! > behind[1]! ? 0 : 1;
    this.phase = this.#shape.duty(speed) - first * 0.5 + 0.02;
  }

  #run(body: Walker, size: number, speed: number, secs: number): void {
    const { long, duty: dutyOf, lift, tuck, trail } = this.#shape;
    const cycle = long(speed) / speed;
    const duty = dutyOf(speed);
    this.phase += secs / cycle;
    this.#feet.forEach((foot, i) => {
      const at = this.phase + i * 0.5;
      const share = at - Math.floor(at);
      if (share < duty) {
        if (foot.swing > 0) this.#land(foot);
        foot.stay = share / duty;
        this.#drag(foot, this.home(body, foot, size, tuck, trail), size);
        return;
      }
      if (foot.swing <= 0) this.#leave(foot);
      foot.swing = Math.max(foot.swing, (share - duty) / (1 - duty), 1e-4);
      const left = cycle * (1 - share + duty * 0.5);
      const goal = this.home(body, foot, size, tuck, trail);
      goal.x += body.vx * left;
      goal.z += body.vz * left;
      this.#fly(foot, goal, body.face, lift * size);
    });
  }

  #idle(body: Walker, size: number, secs: number): void {
    const share = 1 - Math.exp(-ROLL * secs);
    for (const foot of this.#feet) {
      const goal = this.home(body, foot, size);
      if (this.#strays(foot, goal, body.face, size)) {
        this.#leave(foot);
        foot.swing = 1e-4;
      }
      if (foot.swing > 0) {
        foot.swing = Math.min(1, foot.swing + secs / LANDS);
        this.#fly(foot, goal, body.face, this.#shape.lift * size * 0.6);
        if (foot.swing >= 1) this.#land(foot);
        continue;
      }
      const [dx, dz] = [(goal.x - foot.at.x) * share, (goal.z - foot.at.z) * share];
      foot.at.x += dx;
      foot.at.z += dz;
      foot.slid = (dx * Math.cos(foot.face) + dz * Math.sin(foot.face)) / size;
      foot.face = mixTurn(foot.face, body.face, share);
      foot.stay += (0.4 - foot.stay) * share;
    }
  }

  #strays(foot: Foot, home: Vector3, face: number, size: number): boolean {
    if (this.#feet.some(({ swing }) => swing > 0)) return false;
    const far = Math.hypot(home.x - foot.at.x, home.z - foot.at.z) / size;
    return far > this.#shape.pivot || Math.abs(wrapTurn(face - foot.face)) > TWIST;
  }

  #drag(foot: Foot, home: Vector3, size: number): void {
    const [dx, dz] = [home.x - foot.at.x, home.z - foot.at.z];
    const far = Math.hypot(dx, dz);
    const over = far - this.#shape.leash * size;
    if (over <= 0) return;
    foot.at.x += (dx / far) * over;
    foot.at.z += (dz / far) * over;
    foot.slid = over / size;
  }

  stand(body: Walker, size: number): void {
    this.#place(body, size);
    this.going = false;
    for (const foot of this.#feet) foot.struck = true;
  }

  #leave(foot: Foot): void {
    foot.from.copy(foot.at);
    foot.fromFace = foot.face;
  }

  #land(foot: Foot): void {
    foot.swing = 0;
    foot.stay = 0;
    foot.at.y = 0;
    foot.struck = true;
  }

  #fly(foot: Foot, goal: Vector3, face: number, lift: number): void {
    const { swing, from, at } = foot;
    const share = ease(clamp(swing * 1.04, 0, 1));
    at.set(from.x + (goal.x - from.x) * share, 0, from.z + (goal.z - from.z) * share);
    at.y = Math.sin(Math.PI * swing ** 0.75) * lift;
    foot.face = foot.fromFace + wrapTurn(face - foot.fromFace) * share;
  }
}
