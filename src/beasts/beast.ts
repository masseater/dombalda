import { BoxGeometry, Color, Group, Mesh, MeshStandardNodeMaterial, Vector3 } from "three/webgpu";
import type { BufferGeometry, Material, Object3D } from "three/webgpu";
import type { HeroId } from "#/rules/index.ts";
import type { PropName, SpotName, Stance } from "./stance.ts";

const COLORS: Record<HeroId, [friend: number, foe: number]> = {
  futo: [0x2e5f78, 0x8c3b2a],
  kanjo: [0xaeb6ba, 0xb9aaa4],
  kaitai: [0xd9a21b, 0xc8552a],
};

const paint = (color: number) =>
  new MeshStandardNodeMaterial({ color: new Color(color), roughness: 0.6, metalness: 0.1 });

function slab(at: [number, number, number], size: [number, number, number], m: Material): Mesh {
  const mesh = new Mesh(new BoxGeometry(...size), m);
  mesh.position.set(...at);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export class Beast {
  readonly object: Object3D = new Group();
  readonly steps: Vector3[] = [];

  constructor(hero: HeroId, foe: boolean) {
    const m = paint(COLORS[hero][foe ? 1 : 0]);
    const dark = paint(0x202327);
    this.object.add(slab([0, 15, 0], [9, 12, 15], m), slab([6, 23, 0], [7, 5, 6], m));
    for (const s of [-1, 1])
      this.object.add(slab([1, 9, s * 11], [6, 18, 5], m), slab([-2, 4, s * 4], [6, 8, 5], dark));
  }

  pose(stance: Stance, secs: number): void {
    secs;
    this.object.visible = stance.out === 0;
    this.object.position.set(stance.x, stance.lift, stance.z);
    this.object.rotation.y = -stance.face;
    this.object.scale.setScalar(stance.size);
  }

  flinch(face: number, power: number): void {
    face;
    power;
  }

  spot(name: SpotName, into: Vector3): Vector3 {
    const high = name.startsWith("foot") ? 1 : name === "head" ? 23 : 14;
    return into.set(8, high, 0).applyMatrix4(this.object.matrixWorld);
  }

  reset(): void {}

  dispose(): void {}
}

export async function loadBeast(hero: HeroId): Promise<void> {
  await Promise.resolve(hero);
}

export function propOf(
  hero: HeroId,
  name: PropName,
  foe: boolean,
): { geometry: BufferGeometry; material: Material } {
  const long = name === "part" ? 5 : 14;
  return {
    geometry: new BoxGeometry(long, 4, 4),
    material: paint(COLORS[hero][foe ? 1 : 0]),
  };
}
