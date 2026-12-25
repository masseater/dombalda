import {
  cameraPosition,
  dot,
  float,
  max,
  mix as blend,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  reflect,
  smoothstep,
} from "three/tsl";
import { Group, Mesh, Vector3 } from "three/webgpu";
import type { Camera, MeshBasicNodeMaterial, Object3D } from "three/webgpu";
import { mix, TAU } from "#/math.ts";
import {
  coated,
  f1,
  f3,
  FIXTURE,
  lamped,
  lampPower,
  overhead,
  paints,
  ROOM,
  seen,
  sightOf,
  TUBE,
} from "#/gloss/index.ts";
import type { Patch } from "#/gloss/index.ts";
import { block, geometryOf, joined, lathe, placed, plain, tube } from "#/mold/index.ts";
import type { Cast, Point } from "#/mold/index.ts";
import { inked, printed } from "./cards.ts";
import { hall, menu, MENU_WORDS } from "./hall.ts";
import { seam } from "./murk.ts";
import { samples, tags, TAG_WORDS } from "./samples.ts";
import { closed, PANE, pane, street } from "./street.ts";

const TOP = -9.4;
const SHELF = -21;

function polished(): MeshBasicNodeMaterial {
  const { raw } = paints();
  const spot = f3(positionWorld);
  const eye = f3(normalize(cameraPosition.sub(spot)));
  const up = normalize(normalWorld);
  const facing = max(dot(up, eye), 0.02);
  const fresnel = pow(float(1).sub(facing), 5).mul(0.75).add(0.05);
  const gleam = overhead(spot, f3(reflect(eye.negate(), up)), f1(float(0.5)));
  const far = smoothstep(50, 170, spot.xz.length());
  const plank = seam(f1(spot.z), 23, 0.22).mul(smoothstep(SHELF + 0.5, SHELF, spot.y));
  const base = raw
    .mul(plank.mul(-0.66).add(1))
    .mul(blend(float(1), float(0.42), far))
    .mul(up.y.mul(0.34).add(0.66));
  return seen(
    f3(
      blend(
        lamped(f3(base), f1(up.z)).add(ROOM.ceiling.mul(fresnel)),
        ROOM.tube,
        gleam.mul(fresnel.mul(2).add(0.34)).clamp(0, 1),
      ),
    ),
  );
}

function board(hex: number, half: Point, at: Point, soft: number): Cast {
  return placed(
    block(half, soft, () => plain(hex), 6),
    { at: [at[0], at[1] - half[1], at[2]] },
  );
}

function stove(radius: number): Cast {
  const cover = (side: number) =>
    board(0x2c3a30, [5.4, 3.6, radius + 6], [side * (radius + 17), TOP + 4.6, 0], 2.6);
  return joined([
    board(0x6b4630, [PANE.wide, 3, PANE.z], [0, SHELF, 0], 1),
    board(0x3f4436, [radius + 24, 5, radius + 22], [0, TOP, 0], 4),
    cover(-1),
    cover(1),
    ...Array.from({ length: 7 }, (_, at) =>
      board(0x121410, [3.6, 0.6, 1.1], [radius + 17, TOP + 4.9, at * 7 - 21], 0.2),
    ),
    placed(
      lathe(
        [
          [radius - 26, 0.1],
          [radius - 22, 1.4],
          [radius + 4, 0.7],
          [radius + 9, 1.2],
          [radius + 10, 0.1],
        ],
        () => plain(0xa9a89e),
        72,
        3,
      ),
      { at: [0, TOP, 0] },
    ),
    placed(knob(), { at: [0, TOP, radius + 15] }),
  ]);
}

function grate(radius: number): Cast {
  const bars = Array.from({ length: 6 }, (_, at) => {
    const turn = (at / 6) * TAU + TAU / 12;
    return placed(
      tube(
        (v) => [mix(radius - 7, radius + 9, v), Math.sin(v * Math.PI) * 0.7, 0],
        () => 1,
        () => plain(0x1c1a18, 0.9),
        10,
        10,
      ),
      { at: [0, TOP + 0.9, 0], turn: [0, -turn, 0] },
    );
  });
  return joined(bars);
}

function knob(): Cast {
  return joined([
    lathe(
      [
        [0, 2.6],
        [4.6, 2.6],
        [5, 2.2],
        [5.4, 0],
      ],
      () => plain(0x2a2522, 1.4),
      36,
      3,
      (angle) => 1 + Math.max(0, Math.cos(angle * 14)) * 0.03,
    ),
    placed(
      block([0.35, 0.2, 2], 0.12, () => plain(0xf3ead2, 1), 4),
      { at: [0, 2.75, 2.4] },
    ),
  ]);
}

function frame(): Cast {
  const steel = () => plain(0x9da09a, 1.6);
  const { wide, high, z: deep } = PANE;
  const post = (x: number) =>
    placed(block([1.6, (high - SHELF) / 2 + 2, 1.6], 0.5, steel, 3), {
      at: [x, (high + SHELF) / 2, -deep],
    });
  const beam = (y: number) => placed(block([wide, 1.4, 1.4], 0.4, steel, 3), { at: [0, y, -deep] });
  const cross = (y: number, x: number) =>
    placed(block([1.4, 1.4, deep], 0.4, steel, 3), { at: [x, y, 0] });
  return joined([
    post(-wide),
    post(wide),
    beam(high),
    beam(SHELF + 1),
    cross(high, -wide),
    cross(high, wide),
    cross(SHELF + 1, -wide),
    cross(SHELF + 1, wide),
  ]);
}

function lights(): Group {
  const { ceiling, row, pair, tube: thick, half, gap, panel } = FIXTURE;
  const each = (cast: (along: number, across: number) => Cast[]) =>
    joined(
      [-row, 0, row].flatMap((across) =>
        [-1, 0, 1].flatMap((along) => cast(along * (half * 2 + gap), across)),
      ),
    );
  const tubes = each((x, z) =>
    [-pair, pair].map((side) =>
      placed(
        block([half, thick * 0.7, thick], 0.5, () => plain(0xffffff), 2),
        { at: [x, ceiling, z + side] },
      ),
    ),
  );
  const cases = each((x, z) => [
    placed(
      block([half + 1.4, 1.1, panel], 0.4, () => plain(0xd8d5c6, 0.8), 2),
      { at: [x, ceiling + 2.6, z] },
    ),
    placed(
      block([0.22, 30, 0.22], 0.1, () => plain(0x2a2522), 1),
      { at: [x * 1.36, ceiling + 33, z] },
    ),
  ]);
  const glowing = seen(f3(TUBE.mul(lampPower.mul(0.95).add(0.05))));
  const group = new Group();
  group.add(new Mesh(geometryOf(tubes), glowing), new Mesh(geometryOf(cases), coated()));
  return group;
}

export async function written(): Promise<void> {
  await inked(MENU_WORDS + TAG_WORDS);
}

function indoors({ x, z }: Vector3, { left, right, top, bottom }: Patch): boolean {
  return (
    Math.min(x, left) > -PANE.wide &&
    Math.max(x, right) < PANE.wide &&
    Math.min(z, top) > -PANE.z &&
    Math.max(z, bottom) < PANE.z
  );
}

export class Counter {
  readonly root = new Group();
  readonly #lights = lights();
  readonly #outside = new Group();
  readonly #ahead = new Vector3();

  constructor(radius: number) {
    this.#outside.add(
      new Mesh(geometryOf(frame()), coated()),
      printed([...menu(), closed()]),
      ...hall(),
      ...street(),
      pane(),
    );
    this.root.add(
      new Mesh(geometryOf(stove(radius)), polished()),
      new Mesh(geometryOf(grate(radius)), coated()),
      ...samples(SHELF),
      printed(tags(SHELF)),
      this.#outside,
    );
    this.root.traverse((each: Object3D) => {
      each.matrixAutoUpdate = false;
    });
    this.root.add(this.#lights);
  }

  draw(camera: Camera, turn: number): void {
    const { position } = camera;
    const sight = sightOf(camera, SHELF);
    this.#outside.visible = !sight || !indoors(position, sight);
    this.#lights.rotation.y = -turn;
    this.#lights.visible =
      position.y > FIXTURE.ceiling - 3
        ? camera.getWorldDirection(this.#ahead).y > -0.3
        : sight === undefined;
  }
}
