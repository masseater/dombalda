import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { chase, clamp, mixTurn, wrapTurn } from "#/math.ts";

export interface Subject {
  x: number;
  y: number;
  z: number;
  face: number;
  high: number;
}

export interface Framing {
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

export const NEAR: Framing = {
  back: 2.35,
  up: 1.28,
  side: -0.62,
  ahead: 1.75,
  aimUp: 0.56,
  aimSide: 0.34,
  wide: 54,
};

export class Chase {
  readonly camera = new PerspectiveCamera(NEAR.wide, 16 / 9, 1, 5000);
  readonly subject = new Vector3();
  orbit: Orbit | null = null;
  #turn = 0;
  #high = 27;
  readonly #at = new Vector3();
  readonly #to = new Vector3();
  #ready = false;

  size(wide: number, high: number): void {
    this.camera.aspect = wide / high;
    this.camera.updateProjectionMatrix();
  }

  cut(): void {
    this.#ready = false;
  }

  follow(subject: Subject, prey: { x: number; z: number } | null, secs: number, look = NEAR): void {
    if (this.orbit) {
      this.#around(subject, this.orbit);
      return;
    }
    const want = prey ? Math.atan2(prey.z - subject.z, prey.x - subject.x) : subject.face;
    const slack = this.#ready ? 1 - Math.exp(-(prey ? 5 : 2.2) * secs) : 1;
    const turned = Math.abs(wrapTurn(want - this.#turn));
    this.#turn = mixTurn(this.#turn, want, slack * clamp(turned * 1.6, 0.25, 1));
    this.#high = this.#ready ? chase(this.#high, subject.high, 2, secs) : subject.high;
    const [dx, dz] = [Math.cos(this.#turn), Math.sin(this.#turn)];
    const h = this.#high;
    const lift = subject.y * 0.55;
    const place = (along: number, side: number, up: number, into: Vector3) =>
      into.set(
        subject.x + (dx * along - dz * side) * h,
        up * h + lift,
        subject.z + (dz * along + dx * side) * h,
      );
    const eye = place(-look.back, look.side, look.up, new Vector3());
    const aim = place(look.ahead, look.aimSide, look.aimUp, new Vector3());
    if (!this.#ready) {
      this.#at.copy(eye);
      this.#to.copy(aim);
      this.#ready = true;
    }
    this.#at.lerp(eye, 1 - Math.exp(-9 * secs));
    this.#to.lerp(aim, 1 - Math.exp(-11 * secs));
    const tall = this.camera.aspect < 1;
    this.camera.fov = tall ? look.wide + 16 : look.wide;
    this.camera.position.copy(this.#at);
    this.camera.lookAt(this.#to);
    this.camera.updateProjectionMatrix();
    this.subject.set(subject.x, subject.y + h * 0.5, subject.z);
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
