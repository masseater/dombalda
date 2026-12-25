import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { Spring } from "#/cast/index.ts";
import type { Shot } from "#/fixtures/index.ts";
import { clamp, wrapTurn } from "#/math.ts";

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

export interface Bulk extends Prey {
  wide: number;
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
  side?: number;
}

interface Lens {
  roam: Framing;
  fight: Framing;
  hand: Framing;
  swing: readonly [near: number, far: number];
  heed: number;
}

const WIDE: Lens = {
  roam: { back: 2.15, up: 0.72, side: 0.5, ahead: 2.2, aimUp: 0.74, aimSide: 0.28, wide: 54 },
  fight: { back: 1.75, up: 0.5, side: 0.5, ahead: 0.55, aimUp: 0.62, aimSide: 0.3, wide: 58 },
  hand: { back: 1.95, up: 1.15, side: 1.4, ahead: 0.6, aimUp: 0.5, aimSide: 0.8, wide: 56 },
  swing: [1.35, 0.7],
  heed: 0.42,
};

const TALL: Lens = {
  roam: { back: 2.4, up: 0.85, side: 0.34, ahead: 2.2, aimUp: 0.6, aimSide: 0.18, wide: 74 },
  fight: { back: 2.1, up: 1.15, side: 0.35, ahead: 0.5, aimUp: 0.3, aimSide: 0.15, wide: 84 },
  hand: { back: 2.2, up: 1.35, side: 0.6, ahead: 0.5, aimUp: 0.35, aimSide: 0.3, wide: 74 },
  swing: [1.05, 0.42],
  heed: 0.38,
};

const TILTS = [-0.5, 0.75] as const;
const SPIN = { fight: [2.6, 1.7], roam: [1.7, 1.3], starts: 6 } as const;
const CROWDED = { better: 0.3, patience: 0.5, highest: 0.3 } as const;
const LOWEST = 0.22;
const PLAIN = 27;
const GROWS = 0.55;
const FLIGHT = { eye: 0.3, aim: 0.8, back: 0.55 } as const;
const ZOOM = { stiff: 130, damp: 0.62, drawn: 0.8, most: 1.9 } as const;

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
  #spin = 0;
  #high = PLAIN;
  #fight = 0;
  #hand = -1;
  #lean = 1;
  #tilt = 0;
  #held = 0;
  #own = 0;
  #waited = 0;
  #over = 0;
  #drawn = false;
  readonly #zoom = new Spring(ZOOM.stiff, ZOOM.damp, 1);
  readonly #prey = new Vector3();
  readonly #at = new Vector3();
  readonly #to = new Vector3();
  #ready = false;

  get turn(): number {
    return this.#turn;
  }

  get held(): boolean {
    return this.#held > 0;
  }

  size(wide: number, high: number): void {
    this.camera.aspect = wide / high;
    this.camera.updateProjectionMatrix();
  }

  cut(): void {
    this.#ready = false;
    this.#zoom.value = 1;
    this.#zoom.speed = 0;
  }

  draw(on: boolean): void {
    this.#drawn = on;
  }

  punch(by: number): void {
    this.#zoom.kick(clamp(by, -ZOOM.most, ZOOM.most));
  }

  swing(turn: number, tilt: number, hold: number): void {
    this.#turn = wrapTurn(this.#turn + turn);
    this.#tilt = clamp(this.#tilt + tilt, ...TILTS);
    this.#held = hold;
  }

  watch({ eye, to, wide, tall }: Shot): void {
    this.#ready = false;
    this.camera.fov = this.camera.aspect < 1 ? tall : wide;
    this.camera.position.copy(eye);
    this.camera.lookAt(to);
    this.camera.updateProjectionMatrix();
    this.subject.copy(to);
  }

  follow(subject: Subject, prey: Prey | null, others: readonly Bulk[], secs: number): void {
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
    this.#side(subject, prey, lens, others, secs);
    this.#steer(subject, prey, lens, ease, held, secs);
    const h = this.#high;
    const shut = this.#shut(subject, this.#turn, lens, others);
    this.#over += (Math.min(1, shut) - this.#over) * ease(shut > this.#over ? 3 : 1.2);
    const [dx, dz] = [Math.cos(this.#turn), Math.sin(this.#turn)];
    const look = blend(lens.roam, blend(lens.fight, lens.hand, this.#own), this.#fight);
    const lift = subject.y / h;
    const place = (along: number, side: number, up: number, into: Vector3) =>
      into.set(
        subject.x + (dx * along - dz * side) * h,
        up * h,
        subject.z + (dz * along + dx * side) * h,
      );
    const apart = Math.hypot(this.#prey.x - subject.x, this.#prey.z - subject.z);
    const back =
      look.back + this.#fight * clamp((apart - 20) / h, 0, 2.4) * 0.3 + lift * FLIGHT.back;
    this.#lean += ((prey ? -this.#hand : 1) - this.#lean) * ease(2.4);
    const eyeUp =
      Math.max(LOWEST, look.up + this.#over * CROWDED.highest + this.#tilt * 1.7) +
      lift * FLIGHT.eye;
    const aimUp = look.aimUp - this.#tilt * 1.2 + lift * FLIGHT.aim;
    const eye = place(-back, look.side * this.#lean, eyeUp, new Vector3());
    const aim = place(look.ahead, look.aimSide * this.#lean, aimUp, new Vector3());
    const heed = lens.heed * this.#fight * (1 - this.#own);
    aim.x += (this.#prey.x - subject.x) * heed;
    aim.z += (this.#prey.z - subject.z) * heed;
    this.#at.lerp(eye, ease(9));
    this.#to.lerp(aim, ease(11));
    this.#ready = true;
    this.camera.fov = look.wide * this.#zoom.to(this.#drawn ? ZOOM.drawn : 1, secs);
    this.camera.position.copy(this.#at);
    this.camera.lookAt(this.#to);
    this.camera.updateProjectionMatrix();
    this.subject.set(subject.x, subject.y + h * 0.5, subject.z);
  }

  #shut({ x, z }: Subject, turn: number, lens: Lens, others: readonly Bulk[]): number {
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    const back = lens.fight.back * this.#high;
    let sum = 0;
    for (const each of others) {
      const along = -((each.x - x) * dx + (each.z - z) * dz);
      const aside = Math.abs((each.z - z) * dx - (each.x - x) * dz);
      if (along < each.wide * 0.3 || along > back + each.wide * 0.5) continue;
      const reach = each.wide * 0.5 + this.#high * 0.24 * (1 - along / (back * 1.4));
      sum += clamp(1.35 - aside / reach, 0, 1) * clamp(each.high / this.#high, 0.4, 1.4);
    }
    return sum;
  }

  #side(
    subject: Subject,
    prey: Prey | null,
    lens: Lens,
    others: readonly Bulk[],
    secs: number,
  ): void {
    if (!prey) return;
    const line = Math.atan2(prey.z - subject.z, prey.x - subject.x);
    const [here, there] = [this.#hand, -this.#hand].map((hand) =>
      this.#shut(subject, line + hand * lens.swing[0], lens, others),
    ) as [number, number];
    this.#waited = there < here - CROWDED.better ? this.#waited + secs : 0;
    if (this.#waited < CROWDED.patience) return;
    this.#waited = 0;
    this.#hand *= -1;
  }

  #steer(
    subject: Subject,
    prey: Prey | null,
    lens: Lens,
    ease: (pace: number) => number,
    held: boolean,
    secs: number,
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
      if (this.#fight < 0.2 && Math.abs(off) > 0.12) this.#hand = off > 0 ? 1 : -1;
      const apart = Math.hypot(prey.x - subject.x, prey.z - subject.z);
      const [near, far] = lens.swing;
      want = line + this.#hand * (near + (far - near) * clamp((apart - 18) / 70, 0, 1));
    }
    const gap = wrapTurn(want - this.#turn);
    if (!this.#ready) this.#turn = want;
    const [pace, most] = prey ? SPIN.fight : SPIN.roam;
    const sought = held || !this.#ready ? 0 : clamp(gap * pace, -most, most);
    this.#spin += (sought - this.#spin) * ease(SPIN.starts);
    if (!held) this.#turn = wrapTurn(this.#turn + this.#spin * secs);
  }

  #around({ x, y, z, high }: Subject, { turn, tilt, far, aim, wide, side = 0 }: Orbit): void {
    const [a, e] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180];
    const heart = new Vector3(x, y + aim * high, z);
    this.camera.fov = wide;
    this.camera.position
      .set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e))
      .multiplyScalar(far * high)
      .add(heart);
    this.camera.lookAt(heart);
    this.camera.translateX(side * high);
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
