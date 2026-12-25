import type { Vector3 } from "three/webgpu";
import { clamp } from "#/math.ts";
import { dot, sub } from "#/vec.ts";
import type { V3 } from "#/vec.ts";

export interface Pillar {
  x: number;
  z: number;
  wide: number;
  low: number;
  high: number;
}

export interface Body {
  x: number;
  y: number;
  z: number;
  high: number;
  wide: number;
}

interface Line {
  dx: number;
  dz: number;
  far: number;
  rise: number;
  half: number;
  tall: number;
}

const FADES = 0.22;
const COVERS = { hides: 0.07, shows: 0.035 } as const;
const FRAME = { half: 0.55, slim: 0.42, tall: 0.55 } as const;
const [CLOSEST, INTO, CLOSE, BESIDE] = [0.4, 0.7, 9, 3];
const ENDS = [0, 0.33, 0.67, 1] as const;
const DUEL = 90;

const shared = (a: number, b: number, c: number, d: number): number =>
  Math.max(0, Math.min(b, d) - Math.max(a, c));

export const faded = (now: number, hidden: boolean, secs: number): number =>
  clamp(now + (hidden ? secs : -secs) / FADES, 0, 1);

function gapOf([own, foe]: readonly Body[]): Body[] {
  if (!own || !foe) return [];
  const wide = Math.hypot(foe.x - own.x, foe.z - own.z);
  if (wide > DUEL) return [];
  const [x, y, z] = [(own.x + foe.x) / 2, (own.y + foe.y) / 2, (own.z + foe.z) / 2];
  return [{ x, y, z, wide, high: Math.min(own.high, foe.high) }];
}

export class Sight {
  readonly #eye = { x: 0, y: 0, z: 0 };
  #lines: Line[] = [];

  look({ x, y, z }: Vector3, bodies: readonly Body[]): void {
    Object.assign(this.#eye, { x, y, z });
    this.#lines = [...bodies, ...gapOf(bodies)].map((body) => {
      const [dx, dz] = [body.x - x, body.z - z];
      const far = Math.max(1, Math.hypot(dx, dz));
      const half = Math.max(body.wide * FRAME.half, body.high * FRAME.slim);
      const rise = body.y + body.high / 2 - y;
      return { dx: dx / far, dz: dz / far, far, rise, half, tall: body.high * FRAME.tall };
    });
  }

  passes(x: number, z: number, wide: number): boolean {
    const [u, w] = [x - this.#eye.x, z - this.#eye.z];
    return this.#lines.some(({ dx, dz, far, half }) => {
      const along = clamp(u * dx + w * dz, 0, far);
      return Math.hypot(u - dx * along, w - dz * along) < wide + half;
    });
  }

  #beside({ x, z, wide, low, high }: Pillar): boolean {
    const { x: u, y, z: w } = this.#eye;
    const level = y > low - BESIDE && y < high + BESIDE;
    return this.#lines.length > 0 && level && Math.hypot(x - u, z - w) < wide + BESIDE;
  }

  hides(pillar: Pillar, hidden: boolean): boolean {
    if (this.#beside(pillar)) return true;
    const { x, z, wide, low, high } = pillar;
    const least = hidden ? COVERS.shows : COVERS.hides;
    return this.#lines.some((line) => {
      const seen = this.#past(line, x, z);
      if (!seen) return false;
      const { half, tall, aside, mid } = seen;
      const across = shared(-half, half, aside - wide, aside + wide);
      const up = shared(mid - tall, mid + tall, low, high);
      return (across * up) / (4 * half * tall) > least;
    });
  }

  crossed(a: V3, b: V3, slack: number): boolean {
    const { x, y, z } = this.#eye;
    const way = sub(b, a);
    const from = sub([x, y, z], a);
    const long = dot(way, way);
    const at = (s: number): V3 => [a[0] + way[0] * s, a[1] + way[1] * s, a[2] + way[2] * s];
    const near = sub(at(clamp(dot(from, way) / long, 0, 1)), [x, y, z]);
    if (dot(near, near) < CLOSE * CLOSE) return true;
    return this.#lines.some((line) => {
      const { dx, dz, rise, far } = line;
      const ray: V3 = [dx * far, rise, dz * far];
      const [rr, rw, rf, wf] = [dot(ray, ray), dot(ray, way), dot(ray, from), dot(way, from)];
      const met = clamp((wf * rr - rf * rw) / Math.max(1e-6, long * rr - rw * rw), 0, 1);
      return [met, ...ENDS].some((s) => {
        const [u, v, w] = at(s);
        const seen = this.#past(line, u, w);
        if (!seen) return false;
        const [across, up] = [
          seen.aside / (seen.half + slack),
          (v - seen.mid) / (seen.tall + slack),
        ];
        return Math.hypot(across, up) < 1;
      });
    });
  }

  #past({ dx, dz, far, rise, half, tall }: Line, x: number, z: number) {
    const [u, w] = [x - this.#eye.x, z - this.#eye.z];
    const along = u * dx + w * dz;
    if (along < CLOSEST || along > far - half * INTO) return null;
    const share = along / far;
    return {
      half: half * share,
      tall: tall * share,
      aside: w * dx - u * dz,
      mid: this.#eye.y + rise * share,
    };
  }
}
