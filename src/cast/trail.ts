import { Vector3 } from "three/webgpu";
import { clamp } from "#/math.ts";

const ALOFT = -0.22;
const middle = new Vector3();

export class Trail {
  readonly front = new Vector3();
  readonly points: Vector3[];
  readonly #falls: number[];

  constructor(count: number) {
    this.points = Array.from({ length: count }, () => new Vector3());
    this.#falls = this.points.map(() => 0);
  }

  lay(at: Vector3, face: number, gap: number): void {
    this.front.copy(at);
    this.points.forEach((point, n) => {
      const far = gap * (n + 1);
      point.set(at.x - Math.cos(face) * far, at.y, at.z - Math.sin(face) * far);
    });
    this.#falls.fill(0);
  }

  feed(at: Vector3, gap: number): void {
    for (let left = this.points.length; left > 0; left--) {
      const last = this.points[0]!;
      const far = at.distanceTo(last);
      if (far < gap * 2) break;
      const next = this.points
        .pop()!
        .copy(last)
        .lerp(at, gap / far);
      this.points.unshift(next);
      this.#falls.pop();
      this.#falls.unshift(ALOFT);
    }
    this.front.copy(at);
  }

  shift(x: number, y: number, z: number): void {
    for (const point of [this.front, ...this.points]) {
      point.x += x;
      point.y = Math.max(0, point.y + y);
      point.z += z;
    }
  }

  bend(line: readonly Vector3[], gap: number, share: number): void {
    let [at, next] = [line[0]!, 1];
    this.front.lerp(at, share);
    this.points.forEach((point, n) => {
      ({ at, next } = march(line, at, next, gap));
      point.lerp(at, share);
      this.#falls[n] = 0;
    });
  }

  stretch(gap: number): void {
    let before = this.front;
    for (const point of this.points) {
      const far = point.distanceTo(before);
      if (far > 1e-6)
        point
          .sub(before)
          .multiplyScalar(gap / far)
          .add(before);
      before = point;
    }
  }

  drop(secs: number, pull: number): number[] {
    const struck: number[] = [];
    this.points.forEach((point, n) => {
      const speed = this.#falls[n]!;
      if (point.y <= 0) {
        this.#falls[n] = 0;
        return;
      }
      if (speed < 0) {
        this.#falls[n] = Math.min(0, speed + secs);
        return;
      }
      this.#falls[n] = speed + pull * secs;
      point.y -= this.#falls[n]! * secs;
      if (point.y > 0) return;
      point.y = 0;
      this.#falls[n] = 0;
      struck.push(n);
    });
    return struck;
  }

  soften(radius: number): void {
    for (let n = 0; n < this.points.length - 1; n++) {
      const before = n ? this.points[n - 1]! : this.front;
      const [here, after] = [this.points[n]!, this.points[n + 1]!];
      const half = before.distanceTo(after) / 2;
      const most = (half * half) / (2 * radius);
      const sag = middle.addVectors(before, after).multiplyScalar(0.5).distanceTo(here);
      if (sag > most) here.lerp(middle, (1 - most / sag) * 0.5);
    }
  }
}

export interface Reached {
  at: Vector3;
  next: number;
}

export function march(
  line: readonly Vector3[],
  from: Vector3,
  start: number,
  far: number,
): Reached {
  for (let next = Math.max(1, start); next < line.length; next++) {
    const [p, q] = [line[next - 1]!, line[next]!];
    if (q.distanceToSquared(from) < far * far) continue;
    const way = q.clone().sub(p);
    const off = p.clone().sub(from);
    const a = way.lengthSq() || 1e-9;
    const b = off.dot(way);
    const c = off.lengthSq() - far * far;
    const share = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a;
    return { at: p.clone().addScaledVector(way, clamp(share, 0, 1)), next };
  }
  const [p, q] = [line.at(-2)!, line.at(-1)!];
  const way = q.clone().sub(p).normalize();
  if (way.lengthSq() < 0.5) way.set(-1, 0, 0);
  return { at: from.clone().addScaledVector(way, far), next: line.length };
}
