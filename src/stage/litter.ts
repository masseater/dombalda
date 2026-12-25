import {
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three/webgpu";
import type { Material } from "three/webgpu";
import { propOf, PROPS } from "#/beasts/index.ts";
import type { Kind, PropName } from "#/beasts/index.ts";
import { CASTERS } from "#/cast/index.ts";
import { ease } from "#/math.ts";
import { TICK } from "#/rules/index.ts";
import type { HeroState, ScrapState, Side } from "#/rules/index.ts";

const MOST = 96;
const laid = new Matrix4();
const FALLS = 0.5;
const EATEN = 0.32;
const HEFT = 34;

class Heap {
  readonly object = new Group();
  readonly #seen: InstancedMesh;
  readonly #cast: InstancedMesh;
  readonly #home: Matrix4;
  #count = 0;

  constructor({ shape, rough, home }: Kind, material: Material) {
    this.#home = home;
    this.#seen = new InstancedMesh(shape, material, MOST);
    this.#cast = new InstancedMesh(rough, material, MOST);
    this.#seen.receiveShadow = true;
    this.#cast.castShadow = true;
    this.#cast.layers.set(CASTERS);
    this.#cast.instanceMatrix = this.#seen.instanceMatrix;
    this.#seen.instanceMatrix.setUsage(DynamicDrawUsage);
    for (const mesh of [this.#seen, this.#cast]) {
      mesh.frustumCulled = false;
      this.object.add(mesh);
    }
    this.end();
  }

  begin(): void {
    this.#count = 0;
  }

  put(at: Matrix4): void {
    if (this.#count < MOST)
      this.#seen.setMatrixAt(this.#count++, laid.multiplyMatrices(at, this.#home));
  }

  end(): void {
    this.#seen.count = this.#cast.count = this.#count;
    this.#seen.visible = this.#cast.visible = this.#count > 0;
    this.#seen.instanceMatrix.needsUpdate = true;
  }
}

class Pile {
  readonly object = new Group();
  readonly #heaps: readonly Heap[];

  constructor(name: PropName, foe: boolean) {
    const { kinds, material } = propOf(name, foe);
    this.#heaps = kinds.map((kind) => new Heap(kind, material));
    this.object.add(...this.#heaps.map((heap) => heap.object));
  }

  begin(): void {
    for (const heap of this.#heaps) heap.begin();
  }

  put(at: Matrix4, pick = 0): void {
    this.#heaps[pick % this.#heaps.length]!.put(at);
  }

  end(): void {
    for (const heap of this.#heaps) heap.end();
  }
}

export class Piles {
  readonly object = new Group();
  readonly #piles = new Map<string, Pile>();

  constructor() {
    for (const name of PROPS) for (const foe of [false, true]) this.of(name, foe);
  }

  of(name: PropName, foe: boolean): Pile {
    const key = name + (foe ? "!" : "");
    const old = this.#piles.get(key);
    if (old) return old;
    const pile = new Pile(name, foe);
    this.#piles.set(key, pile);
    this.object.add(pile.object);
    return pile;
  }

  begin(): void {
    for (const pile of this.#piles.values()) pile.begin();
  }

  end(): void {
    for (const pile of this.#piles.values()) pile.end();
  }
}

interface Bit {
  scrap: ScrapState;
  from: Vector3;
  foe: boolean;
  mouth: Vector3 | null;
  left: number;
}

const [at, turn, scale] = [new Vector3(), new Quaternion(), new Vector3()];
const lean = new Euler();
const matrix = new Matrix4();

export class Litter {
  readonly #bits = new Map<number, Bit>();
  readonly #piles: Piles;
  readonly #own: Side;

  constructor(piles: Piles, own: Side) {
    this.#piles = piles;
    this.#own = own;
  }

  reset(): void {
    this.#bits.clear();
  }

  eaten(x: number, z: number, mouth: Vector3): void {
    for (const bit of this.#bits.values())
      if (!bit.mouth && Math.abs(bit.scrap.x - x) + Math.abs(bit.scrap.z - z) < 0.2) {
        bit.mouth = mouth;
        bit.left = EATEN;
        return;
      }
  }

  step(
    scraps: readonly ScrapState[],
    heroes: readonly HeroState[],
    tick: number,
    secs: number,
  ): void {
    const here = new Set(scraps.map(({ id }) => id));
    for (const scrap of scraps) if (!this.#bits.has(scrap.id)) this.#add(scrap, heroes);
    for (const [id, bit] of this.#bits) {
      if (bit.mouth) bit.left -= secs;
      if (bit.mouth ? bit.left <= 0 : !here.has(id)) this.#bits.delete(id);
      else this.#lay(bit, (tick - bit.scrap.born) * TICK);
    }
  }

  #add(scrap: ScrapState, heroes: readonly HeroState[]): void {
    let from = new Vector3(scrap.x, 14, scrap.z);
    let foe = false;
    let least = 60;
    for (const hero of heroes) {
      const far = Math.hypot(hero.x - scrap.x, hero.z - scrap.z);
      if (hero.hero !== scrap.scrap || far >= least) continue;
      least = far;
      foe = hero.side !== this.#own;
      from = new Vector3(hero.x, 16, hero.z);
    }
    this.#bits.set(scrap.id, { scrap, from, foe, mouth: null, left: 0 });
  }

  #lay({ scrap, from, foe, mouth, left }: Bit, age: number): void {
    const size = Math.cbrt(scrap.mass / HEFT);
    const share = Math.min(1, age / FALLS);
    const spin = scrap.id * 2.39;
    at.set(
      from.x + (scrap.x - from.x) * share,
      from.y * (1 - share * share) + Math.sin(share * Math.PI) * 7 + size * 0.9,
      from.z + (scrap.z - from.z) * share,
    );
    lean.set((1 - share) * 7 + Math.sin(spin) * 0.2, spin, (1 - share) * 5 + Math.cos(spin) * 0.24);
    let big = size;
    if (mouth) {
      const gone = ease(1 - left / EATEN);
      at.lerp(mouth, gone);
      at.y += Math.sin(gone * Math.PI) * 5;
      lean.x += gone * 5;
      big *= 1 - gone * 0.75;
    }
    matrix.compose(at, turn.setFromEuler(lean), scale.setScalar(big));
    const kind = scrap.scrap === "cargo" ? "futo" : scrap.scrap;
    const pile = this.#piles.of(`${kind}-scrap`, foe && scrap.scrap !== "town");
    pile.put(matrix, scrap.id);
  }
}
