import { Matrix4, Quaternion, Vector3 } from "three/webgpu";
import { clamp } from "#/math.ts";
import type { Rig } from "./rig.ts";

const basis = new Matrix4();

function framed(way: Vector3, toward: Vector3): Quaternion {
  const x = way.clone().normalize();
  const y = toward.clone().addScaledVector(x, -toward.dot(x));
  if (y.lengthSq() < 1e-8)
    y.set(x.y, x.z, x.x).addScaledVector(x, -(x.x * x.y + x.y * x.z + x.z * x.x));
  y.normalize();
  const z = new Vector3().crossVectors(x, y);
  return new Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, z));
}

export function facing(rest: Vector3, restSide: Vector3, way: Vector3, side: Vector3): Quaternion {
  return framed(way, side).multiply(framed(rest, restSide).invert());
}

export interface Limb {
  upper: string;
  lower: string;
  end: string;
  bend: Vector3;
}

export function reach(rig: Rig, limb: Limb, goal: Vector3, side: Vector3): Vector3 {
  const [upper, lower, end] = [limb.upper, limb.lower, limb.end].map((name) => rig.bones[name]!);
  const root = rig.place(upper!.parent!.name);
  const from = root.at.clone().add(upper!.position.clone().applyQuaternion(root.turn));
  const [long, short] = [lower!.position.length(), end!.position.length()];
  const way = goal.clone().sub(from);
  const far = clamp(way.length(), Math.abs(long - short) + 0.02, long + short - 0.02);
  way.normalize();
  const out = side.clone().addScaledVector(way, -side.dot(way)).normalize();
  const cosine = clamp((long * long + far * far - short * short) / (2 * long * far), -1, 1);
  const elbow = from
    .clone()
    .addScaledVector(way, long * cosine)
    .addScaledVector(out, long * Math.sqrt(1 - cosine * cosine));
  const tip = from.clone().addScaledVector(way, far);
  const first = facing(lower!.position, limb.bend, elbow.clone().sub(from), out);
  const second = facing(end!.position, limb.bend, tip.clone().sub(elbow), out);
  upper!.quaternion.copy(root.turn).invert().multiply(first);
  lower!.quaternion.copy(first).invert().multiply(second);
  return tip;
}

export function level(rig: Rig, name: string, turn: Quaternion): void {
  const bone = rig.bones[name]!;
  const { turn: held } = rig.place(bone.parent!.name);
  bone.quaternion.copy(held).invert().multiply(turn);
}
