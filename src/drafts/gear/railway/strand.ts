import { CatmullRomCurve3, Vector3 } from "three";
import type { Blueprint, Kit, Piece, V3 } from "#/forge/index.ts";

export interface Strand {
  name: string;
  parent: string;
  path: readonly V3[];
  links: number;
  radius: number;
  tip?: number;
  paint: number;
  plug?: Piece | null;
}

export function strand(
  b: Blueprint,
  k: Kit,
  { name, parent, path, links, radius, tip = radius, paint, plug }: Strand,
): void {
  const curve = new CatmullRomCurve3(
    path.map((each) => new Vector3(...each)),
    false,
    "centripetal",
  );
  const spots = curve.getSpacedPoints(links);
  const sides = k.fine ? 7 : 4;
  const boneOf = (n: number) => name + String(Math.min(n, links - 1));
  spots
    .slice(0, -1)
    .forEach((spot, n) => b.joint(boneOf(n), n ? boneOf(n - 1) : parent, spot.toArray()));
  const rings = spots.map((spot, n) => {
    const [before, after] = [spots[Math.max(0, n - 1)]!, spots[Math.min(links, n + 1)]!];
    const way = new Vector3().subVectors(after, before).normalize();
    const up = new Vector3(0, 1, 0).addScaledVector(way, -way.y);
    if (up.lengthSq() < 0.01) up.set(1, 0, 0).addScaledVector(way, -way.x);
    up.normalize();
    const side = new Vector3().crossVectors(way, up);
    const wide = radius + (tip - radius) * (n / links);
    const from = spots[Math.min(n, links - 1)]!;
    const line = Array.from({ length: sides }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return new Vector3()
        .subVectors(spot, from)
        .addScaledVector(up, Math.cos(a) * wide)
        .addScaledVector(side, Math.sin(a) * wide)
        .toArray();
    });
    return { bone: boneOf(n), line };
  });
  b.bellows(rings, paint, 70);
  const end = new Vector3().subVectors(spots[links]!, spots[links - 1]!);
  b.spot(name + "!", boneOf(links), end.toArray());
  if (plug) b.put(boneOf(links), plug.aim(end.toArray(), end.clone().multiplyScalar(2).toArray()));
}
