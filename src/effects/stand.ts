import {
  cameraPosition,
  cross,
  dot,
  float,
  length,
  max,
  mix,
  normalize,
  smoothstep,
  uniform,
  clamp as within,
} from "three/tsl";
import { Vector3 } from "three/webgpu";
import type { Camera } from "three/webgpu";
import { clamp } from "#/math.ts";
import { f1, f3, type F1, type F3 } from "#/render/index.ts";

export interface Fighter {
  at: Vector3;
  wide: number;
}

const FRONT = [1.04, 0.84] as const;
const ROUND = [1.75, 0.95] as const;
const KNEE = [-0.25, -0.5] as const;
const LEFT = { high: 0.05, low: 0.33 } as const;
const PASSING = { near: [0.92, 0.78], middle: [0.5, 0.82], floor: 3 } as const;
const BESIDE = 30;
const REACH = 1.8;

function eased(from: number, to: number, at: number): number {
  const t = clamp((at - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

export class Stand {
  readonly eye = new Vector3(0, 40, 0);
  readonly #subject = uniform(new Vector3());
  readonly #foe = uniform(new Vector3());
  readonly #wide = uniform(0);
  readonly #broad = uniform(0);
  readonly #ahead = new Vector3();
  readonly #right = new Vector3();
  readonly #up = new Vector3();
  readonly #away = new Vector3();
  #lens = [1, 1] as const as readonly [number, number];
  #fighting = false;
  #far = 0;

  see(camera: Camera, subject: Fighter | null, foe: Fighter | null): void {
    camera.updateMatrixWorld();
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    camera.matrixWorld.extractBasis(this.#right, this.#up, this.#ahead);
    this.#ahead.negate();
    const { elements } = camera.projectionMatrix;
    this.#lens = [elements[0]!, elements[5]!];
    this.#fighting = !!subject && !!foe;
    this.#wide.value = subject?.wide ?? 0;
    this.#far = 0;
    if (!subject) return;
    const other = foe ?? subject;
    this.#broad.value = other.wide;
    this.#subject.value.copy(subject.at);
    this.#foe.value.copy(other.at);
    this.#far = Math.min(this.#deep(subject.at), this.#deep(other.at));
  }

  #deep(at: Vector3): number {
    return this.#away.copy(at).sub(this.eye).dot(this.#ahead);
  }

  owns({ x, z }: Vector3): boolean {
    const { value } = this.#subject;
    return this.#far > 0 && Math.hypot(x - value.x, z - value.z) < this.#wide.value * REACH;
  }

  amid(x: number, z: number): boolean {
    if (!this.#fighting) return false;
    return [this.#subject.value, this.#foe.value].some(
      (at) => Math.hypot(at.x - x, at.z - z) < BESIDE,
    );
  }

  shown(x: number, y: number, z: number): number {
    if (this.#far <= 0 || y < PASSING.floor) return 1;
    const away = this.#away.set(x, y, z).sub(this.eye);
    const deep = Math.max(1, away.dot(this.#ahead));
    const aside = (Math.abs(away.dot(this.#right)) * this.#lens[0]) / deep;
    const above = (Math.abs(away.dot(this.#up)) * this.#lens[1]) / deep;
    const front = eased(...PASSING.near, deep / this.#far);
    return 1 - front * (1 - eased(...PASSING.middle, Math.max(aside, above * 0.8)));
  }

  kept(at: F3): F1 {
    const sight = f3(at.sub(cameraPosition));
    const way = f3(normalize(sight));
    const from = f3(this.#subject.sub(cameraPosition));
    const span = f3(this.#foe.sub(this.#subject));
    const [near, turn] = [f3(cross(from, way)), f3(cross(span, way))];
    const share = f1(
      within(
        dot(near, turn)
          .negate()
          .div(max(dot(turn, turn), 0.01)),
        0,
        1,
      ),
    );
    const wide = f1(max(mix(this.#wide, this.#broad, share), 0.01));
    const off = f1(length(near.add(turn.mul(share))).div(wide));
    const deep = f1(max(dot(from.add(span.mul(share)), way), 1));
    const front = smoothstep(...FRONT, length(sight).div(deep));
    const low = smoothstep(...KNEE, at.y.sub(this.#subject.y).div(wide));
    const left = mix(float(LEFT.high), float(LEFT.low), low);
    return f1(mix(float(1), left, smoothstep(...ROUND, off).mul(front)));
  }
}
