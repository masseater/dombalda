import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { clamp, mixTurn, wrapTurn } from "#/math.ts";

export interface Subject {
  x: number;
  y: number;
  z: number;
  face: number;
  high: number;
}

export interface Prey {
  x: number;
  z: number;
  high: number;
}

interface Framing {
  back: number;
  up: number;
  side: number;
  ahead: number;
  aimUp: number;
  aimSide: number;
  wide: number;
}

export interface Orbit {
  turn: number;
  tilt: number;
  far: number;
  aim: number;
  wide: number;
}

interface Lens {
  roam: Framing;
  fight: Framing;
  swing: readonly [near: number, far: number];
  heed: number;
}

const WIDE: Lens = {
  roam: { back: 2.3, up: 1.18, side: 0.5, ahead: 2.2, aimUp: 0.62, aimSide: 0.28, wide: 54 },
  fight: { back: 2.25, up: 1.12, side: 0.2, ahead: 0.5, aimUp: 0.5, aimSide: 0.1, wide: 52 },
  swing: [0.72, 0.3],
  heed: 0.42,
};

const TALL: Lens = {
  roam: { back: 2.7, up: 1.9, side: 0.16, ahead: 1.5, aimUp: 0.5, aimSide: 0.06, wide: 66 },
  fight: { back: 2.7, up: 1.95, side: 0.1, ahead: 0.4, aimUp: 0.45, aimSide: 0, wide: 66 },
  swing: [0.42, 0.16],
  heed: 0.4,
};

const TILTS = [-0.5, 0.75] as const;
const LOWEST = 0.22;
const PLAIN = 27;
const GROWS = 0.55;

const blend = (a: Framing, b: Framing, share: number): Framing => ({
  back: a.back + (b.back - a.back) * share,
  up: a.up + (b.up - a.up) * share,
  side: a.side + (b.side - a.side) * share,
  ahead: a.ahead + (b.ahead - a.ahead) * share,
  aimUp: a.aimUp + (b.aimUp - a.aimUp) * share,
  aimSide: a.aimSide + (b.aimSide - a.aimSide) * share,
  wide: a.wide + (b.wide - a.wide) * share,
});

export class Chase {
  readonly camera = new PerspectiveCamera(WIDE.roam.wide, 16 / 9, 1, 5000);
  readonly subject = new Vector3();
  orbit: Orbit | null = null;
  #turn = 0;
  #high = PLAIN;
  #fight = 0;
  #hand = -1;
  #lean = 1;
  #tilt = 0;
  #held = 0;
  #own = 0;
  readonly #prey = new Vector3();
  readonly #at = new Vector3();
  readonly #to = new Vector3();
  #ready = false;

  get turn(): number {
    return this.#turn;
  }

  size(wide: number, high: number): void {
    this.camera.aspect = wide / high;
    this.camera.updateProjectionMatrix();
  }

  cut(): void {
    this.#ready = false;
  }

  swing(turn: number, tilt: number, hold: number): void {
    this.#turn = wrapTurn(this.#turn + turn);
    this.#tilt = clamp(this.#tilt + tilt, ...TILTS);
    this.#held = hold;
  }

  follow(subject: Subject, prey: Prey | null, secs: number): void {
    if (this.orbit) {
      this.#around(subject, this.orbit);
      return;
    }
    const lens = this.camera.aspect < 1 ? TALL : WIDE;
    const ready = this.#ready;
    const ease = (pace: number) => (ready ? 1 - Math.exp(-pace * secs) : 1);
    this.#high += (PLAIN * (subject.high / PLAIN) ** GROWS - this.#high) * ease(2);
    this.#held = Math.max(0, this.#held - secs);
    const held = this.#held > 0;
    this.#own += ((held ? 1 : 0) - this.#own) * ease(held ? 8 : 1.5);
    if (!held) this.#tilt += -this.#tilt * ease(0.8);
    this.#steer(subject, prey, lens, ease, held);
    const h = this.#high;
    const [dx, dz] = [Math.cos(this.#turn), Math.sin(this.#turn)];
    const look = blend(lens.roam, lens.fight, this.#fight);
    const lift = subject.y * 0.55;
    const place = (along: number, side: number, up: number, into: Vector3) =>
      into.set(
        subject.x + (dx * along - dz * side) * h,
        up * h + lift,
        subject.z + (dz * along + dx * side) * h,
      );
    const apart = Math.hypot(this.#prey.x - subject.x, this.#prey.z - subject.z);
    const back = look.back + this.#fight * clamp((apart - 20) / h, 0, 2.4) * 0.3;
    this.#lean += ((prey ? -this.#hand : 1) - this.#lean) * ease(2.4);
    const eyeUp = Math.max(LOWEST, look.up + this.#tilt * 1.7);
    const aimUp = look.aimUp - this.#tilt * 1.2;
    const eye = place(-back, look.side * this.#lean, eyeUp, new Vector3());
    const aim = place(look.ahead, look.aimSide * this.#lean, aimUp, new Vector3());
    const heed = lens.heed * this.#fight * (1 - this.#own);
    aim.x += (this.#prey.x - subject.x) * heed;
    aim.z += (this.#prey.z - subject.z) * heed;
    this.#at.lerp(eye, ease(9));
    this.#to.lerp(aim, ease(11));
    this.#ready = true;
    this.camera.fov = look.wide;
    this.camera.position.copy(this.#at);
    this.camera.lookAt(this.#to);
    this.camera.updateProjectionMatrix();
    this.subject.set(subject.x, subject.y + h * 0.5, subject.z);
  }

  #steer(
    subject: Subject,
    prey: Prey | null,
    lens: Lens,
    ease: (pace: number) => number,
    held: boolean,
  ): void {
    if (prey) {
      if (this.#fight < 0.05) this.#prey.set(prey.x, 0, prey.z);
      this.#prey.x += (prey.x - this.#prey.x) * ease(7);
      this.#prey.z += (prey.z - this.#prey.z) * ease(7);
    }
    this.#fight += ((prey ? 1 : 0) - this.#fight) * ease(prey ? 3.2 : 1.6);
    let want = subject.face;
    if (prey) {
      const line = Math.atan2(prey.z - subject.z, prey.x - subject.x);
      const off = wrapTurn(this.#turn - line);
      if (this.#ready && Math.abs(off) > 0.12) this.#hand = off > 0 ? 1 : -1;
      const apart = Math.hypot(prey.x - subject.x, prey.z - subject.z);
      const [near, far] = lens.swing;
      want = line + this.#hand * (near + (far - near) * clamp((apart - 18) / 70, 0, 1));
    }
    if (held) return;
    const gap = Math.abs(wrapTurn(want - this.#turn));
    const pace = (prey ? 3.4 : 2.2) * clamp(gap * 1.6, 0.25, 1);
    this.#turn = mixTurn(this.#turn, want, ease(pace));
  }

  #around({ x, y, z, high }: Subject, { turn, tilt, far, aim, wide }: Orbit): void {
    const [a, e] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180];
    const heart = new Vector3(x, y + aim * high, z);
    this.camera.fov = wide;
    this.camera.position
      .set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e))
      .multiplyScalar(far * high)
      .add(heart);
    this.camera.lookAt(heart);
    this.camera.updateProjectionMatrix();
    this.subject.set(x, y + high * 0.5, z);
  }

  jolt(size: number, clock: number): void {
    if (this.orbit) return;
    if (size <= 0) return;
    const s = size * size;
    this.camera.position.x += Math.sin(clock * 61) * s * 1.5;
    this.camera.position.y += Math.sin(clock * 73 + 1) * s * 1.7;
    this.camera.rotateZ(Math.sin(clock * 53 + 2) * s * 0.018);
  }
}
