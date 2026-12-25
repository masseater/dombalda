import { Vector3 } from "three";
import type { Blueprint, Kit, V3 } from "#/forge/index.ts";

export interface Strand {
  name: string;
  parent: string;
  path: readonly V3[];
  radius: number;
  tip?: number;
  paint: number;
}

export function strand(
  b: Blueprint,
  k: Kit,
  { name, parent, path, radius, tip = radius, paint }: Strand,
): void {
  const spots = path.map((each) => new Vector3(...each));
  const last = spots.length - 1;
  const sides = k.fine ? 7 : 4;
  for (let n = 0; n < last; n++) b.joint(`${name}${n}`, n ? `${name}${n - 1}` : parent, path[n]!);
  const rings = spots.map((spot, n) => {
    const way = new Vector3().subVectors(spots[Math.min(last, n + 1)]!, spots[Math.max(0, n - 1)]!);
    way.normalize();
    const up = new Vector3(0, 1, 0).addScaledVector(way, -way.y);
    if (up.lengthSq() < 0.01) up.set(1, 0, 0).addScaledVector(way, -way.x);
    up.normalize();
    const side = new Vector3().crossVectors(way, up);
    const wide = radius + (tip - radius) * (n / last);
    const own = Math.min(n, last - 1);
    const line = Array.from({ length: sides }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return new Vector3()
        .subVectors(spot, spots[own]!)
        .addScaledVector(up, Math.cos(a) * wide)
        .addScaledVector(side, Math.sin(a) * wide)
        .toArray();
    });
    return { bone: `${name}${own}`, line };
  });
  b.bellows(rings, paint, 70);
  const end = new Vector3().subVectors(spots[last]!, spots[last - 1]!);
  b.spot(`${name}!`, `${name}${last - 1}`, end.toArray());
}
