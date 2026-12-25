import { Group, Mesh } from "three/webgpu";
import { chase, clamp, gap, mix, TAU } from "#/math.ts";
import { coated, mixPaint, paintOf } from "#/gloss/index.ts";
import type { Paint } from "#/gloss/index.ts";
import { geometryOf, joined, placed, skin } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import type { Arena } from "#/rules/index.ts";

const rimOf = (u: number, v: number) => ({
  a: -u * TAU,
  wall: clamp((0.3 - v) / 0.3, 0, 1),
  s: clamp((v - 0.3) / 0.7, 0, 1),
});
const plain = (paint: Paint, shine: number): Coat => ({ raw: paint, done: paint, shine });

function daikon(r: number): Cast {
  const high = 1.9;
  return joined([
    skin({
      across: 48,
      along: 14,
      loop: true,
      shape: (u, v) => {
        const { a, wall, s } = rimOf(u, v);
        const out = r * (1 - s) + Math.sin(a * 5) * 0.04;
        const edge = Math.sin(clamp(s * 6, 0, 1) * Math.PI * 0.5) * 0.16;
        return [Math.cos(a) * out, high - 0.16 + edge - wall * 3.6, Math.sin(a) * out];
      },
      coat: (u, v) => {
        const s = clamp((v - 0.3) / 0.7, 0, 1);
        const ring = s > 0.08 && s < 0.13 ? 0.8 : 0;
        const ray = Math.sin(u * TAU * 38) * 0.5 + 0.5;
        const body = mixPaint(
          paintOf(0xf3ead0),
          paintOf(0xc4a868),
          ring + ray * 0.28 * (1 - s) + (v < 0.3 ? 0.35 : 0),
        );
        return plain(mixPaint(body, paintOf(0xd9b877), v < 0.24 ? 0.5 - v * 2 : 0), 1.1);
      },
    }),
  ]);
}

function konjac(r: number): Cast {
  const high = 1.5;
  return skin({
    across: 60,
    along: 18,
    loop: true,
    shape: (u, v) => {
      const { a, wall, s } = rimOf(u, v);
      const out = r * (1.06 + Math.cos(a * 3) * 0.2) * (1 - s);
      const x = Math.cos(a) * out;
      const z = Math.sin(a) * out;
      const cut = Math.max(0, Math.cos(x * 4.4) - 0.86) + Math.max(0, Math.cos(z * 4.4) - 0.86);
      return [
        x,
        high -
          0.18 +
          Math.sin(clamp(s * 5, 0, 1) * Math.PI * 0.5) * 0.18 -
          wall * 3 -
          (s > 0.12 ? cut * 1.5 : 0),
        z,
      ];
    },
    coat: (u, v, at) => {
      const speck =
        Math.sin(at[0] * 23 + at[2] * 7) * Math.sin(at[2] * 29 - at[0] * 5 + v * 4) > 0.8;
      return plain(
        speck
          ? paintOf(0x2c2b28)
          : mixPaint(paintOf(0x9b968a), paintOf(0x7b766c), Math.sin(u * 9) * 0.5 + 0.5),
        1.4,
      );
    },
  });
}

function cabbage(turn: number, out: number, lean: number, size: number): Cast {
  const leaf = skin({
    across: 22,
    along: 18,
    shape: (u, v) => {
      const side = (u - 0.5) * 2;
      const wide = Math.sin(Math.min(1, 0.22 + v * 0.7) * Math.PI) ** 0.7 * 1.75;
      const frill = Math.sin(v * 21 + side * 5) * 0.2 * Math.abs(side) ** 2.2 * v;
      const angle = lean + v * 0.9;
      const along = v * 4.1;
      const cup = side * side * 0.75 * (0.4 + v);
      return [
        Math.sin(angle) * along + frill - cup * 0.6,
        Math.cos(angle) * along * 0.86 + frill * 0.6 + cup * 0.8 - 0.9,
        side * wide + Math.sin(v * 17 + side * 9) * 0.07 * Math.abs(side),
      ];
    },
    coat: (u, v) => {
      const side = Math.abs(u - 0.5) * 2;
      const rib = clamp(1 - side * (3.4 - v * 1.2) * (0.6 + v), 0, 1);
      const vein = Math.abs(Math.sin((v * 1.4 - side * 0.8) * 16)) < 0.14 ? 0.4 : 0;
      const green = mixPaint(
        paintOf(0xb9d271),
        paintOf(0x4c8f35),
        clamp(v * 0.75 + side * 0.4, 0, 1),
      );
      return plain(mixPaint(green, paintOf(0xf3f4dc), clamp(rib + vein, 0, 1)), 0.9);
    },
  });
  return placed(leaf, {
    size,
    turn: [0, -turn, 0],
    at: [Math.cos(turn) * out, 0, Math.sin(turn) * out],
  });
}

function clump(r: number): Cast {
  const parts: Cast[] = [];
  for (let at = 0; at < 8; at++) {
    const turn = (at / 8) * TAU + Math.sin(at * 5) * 0.2;
    parts.push(cabbage(turn, r * 0.44, 0.24 + (at % 3) * 0.16, r / 4.6));
  }
  for (let at = 0; at < 4; at++)
    parts.push(cabbage((at / 4) * TAU + 0.5, r * 0.1, 0.05 + at * 0.05, (r / 4.6) * 0.84));
  return joined(parts);
}

export class Garnish {
  readonly root = new Group();
  readonly #arena: Arena;
  readonly #clumps: { mesh: Mesh; open: number }[];

  constructor(arena: Arena) {
    this.#arena = arena;
    const material = coated();
    for (const rock of arena.rocks) {
      const mesh = new Mesh(
        geometryOf(rock.kind === "daikon" ? daikon(rock.r) : konjac(rock.r)),
        material,
      );
      mesh.position.set(rock.x, 0, rock.z);
      mesh.rotation.y = rock.x * 1.3 + rock.z;
      this.root.add(mesh);
    }
    this.#clumps = arena.leaves.map((leaf) => {
      const mesh = new Mesh(geometryOf(clump(leaf.r)), material);
      mesh.position.set(leaf.x, 0, leaf.z);
      this.root.add(mesh);
      return { mesh, open: 0 };
    });
  }

  draw(you: { x: number; z: number } | undefined, clock: number, secs: number): void {
    this.#clumps.forEach((clump, at) => {
      const leaf = this.#arena.leaves[at]!;
      const inside = you && gap(you.x, you.z, leaf.x, leaf.z) < leaf.r + 0.4 ? 1 : 0;
      clump.open = chase(clump.open, inside, 9, secs);
      clump.mesh.scale.set(1 + clump.open * 0.14, mix(1, 0.3, clump.open), 1 + clump.open * 0.14);
      clump.mesh.rotation.set(
        Math.sin(clock * 1.1 + at) * 0.02,
        0,
        Math.cos(clock * 0.9 + at) * 0.02,
      );
      clump.mesh.position.y = Math.sin(clock * 1.4 + at * 2) * 0.06;
    });
  }
}
