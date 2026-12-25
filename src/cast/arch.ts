import { CubicBezierCurve3, Vector3 } from "three/webgpu";
import { march } from "./trail.ts";

export interface Bend {
  at: Vector3;
  way: Vector3;
}

const [LEAST, MOST] = [3, 44];
const ROUNDS = 9;
const COUNT = 20;

function bowed(top: Bend, foot: Bend, by: number): Vector3[] {
  const under = top.at.clone().addScaledVector(top.way, -by);
  const over = foot.at.clone().addScaledVector(foot.way, by);
  return new CubicBezierCurve3(top.at, under, over, foot.at).getPoints(COUNT);
}

function holds(line: readonly Vector3[], chords: readonly number[]): boolean {
  let [from, next] = [line[0]!, 1];
  for (const far of chords) {
    ({ at: from, next } = march(line, from, next, far));
    if (next >= line.length) return false;
  }
  return true;
}

export function arch(top: Bend, foot: Bend, chords: readonly number[]): Vector3[] {
  const tight = bowed(top, foot, LEAST);
  if (holds(tight, chords)) return tight;
  let [low, high] = [LEAST, MOST];
  for (let round = 0; round < ROUNDS; round++) {
    const by = (low + high) / 2;
    if (holds(bowed(top, foot, by), chords)) high = by;
    else low = by;
  }
  return bowed(top, foot, high);
}
