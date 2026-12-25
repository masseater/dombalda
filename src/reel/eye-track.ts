import { chase, clamp } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import type { Shot } from "#/stage/index.ts";

type Subject = { hero: number } | "hashi" | "ladle";

interface Key extends Shot {
  at: number;
}

export interface Track {
  on?: Subject;
  keys: readonly Key[];
}

const FIELDS = ["x", "y", "z", "far", "pitch", "turn", "fov", "right", "up"] as const;
const FOLLOW = 7;

function curve(keys: readonly Key[], at: number, field: (typeof FIELDS)[number]): number {
  const value = (index: number) => keys[clamp(index, 0, keys.length - 1)]![field] ?? 0;
  const time = (index: number) => keys[clamp(index, 0, keys.length - 1)]!.at;
  const next = keys.findIndex((key) => key.at > at);
  if (next === 0 || keys.length === 1) return value(0);
  if (next < 0) return value(keys.length - 1);
  const last = next - 1;
  const span = time(next) - time(last);
  const s = (at - time(last)) / span;
  const slope = (index: number) => {
    const wide = time(index + 1) - time(index - 1);
    return wide > 0 ? ((value(index + 1) - value(index - 1)) / wide) * span : 0;
  };
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    value(last) * (2 * s3 - 3 * s2 + 1) +
    slope(last) * (s3 - 2 * s2 + s) +
    value(next) * (3 * s2 - 2 * s3) +
    slope(next) * (s3 - s2)
  );
}

function spotOf(scene: Scene, subject: Subject): { x: number; z: number } {
  if (subject === "hashi") return { x: scene.flow.hashiX, z: scene.flow.hashiZ };
  if (subject === "ladle") return { x: scene.flow.ladleX, z: scene.flow.ladleZ };
  return scene.heroes[subject.hero]!;
}

export class EyeTrack {
  readonly #track: Track;
  #x = Number.NaN;
  #z = 0;

  constructor(track: Track) {
    this.#track = track;
  }

  at(secs: number, passed: number, scene: Scene): Shot {
    const { on, keys } = this.#track;
    const shot = Object.fromEntries(
      FIELDS.map((field) => [field, curve(keys, secs, field)]),
    ) as unknown as Shot;
    if (!on) return shot;
    const spot = spotOf(scene, on);
    const fresh = Number.isNaN(this.#x);
    this.#x = fresh ? spot.x : chase(this.#x, spot.x, FOLLOW, passed);
    this.#z = fresh ? spot.z : chase(this.#z, spot.z, FOLLOW, passed);
    return { ...shot, x: shot.x + this.#x, z: shot.z + this.#z };
  }
}
