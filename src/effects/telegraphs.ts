import {
  abs,
  atan,
  float,
  Fn,
  fract,
  length,
  max,
  min,
  mix,
  positionGeometry,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec4,
} from "three/tsl";
import {
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { f1, f2, f3, f4, flat, PALETTE, paintOf } from "#/gloss/index.ts";
import { FORMS } from "#/rules/index.ts";
import type { Area } from "#/rules/index.ts";

export type Relation = "foe" | "ally" | "own";

export interface Mark {
  area: Area;
  x: number;
  z: number;
  face: number;
  fill: number;
  strength: number;
  relation: Relation;
}

const FRET = [
  "111111111110",
  "100000000010",
  "101111111010",
  "101000001010",
  "101011101010",
  "101010001010",
  "101011111010",
  "101000000010",
  "101111111110",
  "100000000000",
  "111111111111",
  "000000000000",
];

function fretMap(): DataTexture {
  const scale = 6;
  const size = FRET.length * scale;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const on = FRET[Math.floor(y / scale)]![Math.floor(x / scale)] === "1";
      data.fill(on ? 255 : 0, (y * size + x) * 4, (y * size + x) * 4 + 4);
    }
  const map = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  map.wrapS = RepeatWrapping;
  map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const BAND = 0.85;
const RELATIONS: readonly Relation[] = ["foe", "ally", "own"];
const MOST = 40;

const of = (object: Object3D | null | undefined) => object!.userData.mark as Mark;

function reachOf(area: Area): number {
  return area.form === "lane" ? Math.max(area.size, area.wide) + 1 : area.size + 1;
}

function made(): MeshBasicNodeMaterial {
  const form = uniform(0).onObjectUpdate(({ object }) => FORMS.indexOf(of(object).area.form));
  const size = uniform(1).onObjectUpdate(({ object }) => of(object).area.size);
  const wide = uniform(1).onObjectUpdate(({ object }) => of(object).area.wide);
  const span = uniform(1).onObjectUpdate(({ object }) => reachOf(of(object).area));
  const fill = uniform(0).onObjectUpdate(({ object }) => of(object).fill);
  const strength = uniform(1).onObjectUpdate(({ object }) => of(object).strength);
  const relation = uniform(0).onObjectUpdate(({ object }) =>
    RELATIONS.indexOf(of(object).relation),
  );
  const fret = fretMap();
  const material = new MeshBasicNodeMaterial();
  const drawn = Fn(() => {
    const p = f2(positionGeometry.xz.mul(span));
    const far = length(p);
    const angle = atan(p.y, p.x);
    const disc = size.sub(far);
    const lane = min(min(p.x, size.sub(p.x)), wide.sub(abs(p.y)));
    const flank = wide.sub(abs(angle)).mul(max(far, 0.001));
    const edgeFan = min(
      size.sub(far),
      select(wide.lessThan(1.57), sin(min(wide.sub(abs(angle)), 1.5)).mul(far), flank),
    );
    const deep = f1(select(form.lessThan(0.5), disc, select(form.lessThan(1.5), lane, edgeFan)));
    const along = f1(
      select(
        form.lessThan(0.5),
        angle.mul(size),
        select(
          form.lessThan(1.5),
          select(wide.sub(abs(p.y)).lessThan(min(p.x, size.sub(p.x))), p.x, p.y),
          select(
            size.sub(far).lessThan(sin(min(wide.sub(abs(angle)), 1.5)).mul(far)),
            angle.mul(size),
            far,
          ),
        ),
      ),
    );
    const progress = f1(select(form.greaterThan(0.5).and(form.lessThan(1.5)), p.x, far)).div(size);
    const soft = 0.045;
    const inside = smoothstep(0, soft, deep);
    const band = inside.mul(smoothstep(BAND + soft, BAND, deep));
    const turns = max(
      size
        .mul(select(form.lessThan(0.5), float(Math.PI * 2), float(1)))
        .div(BAND)
        .round(),
      1,
    );
    const step = f1(select(form.lessThan(0.5), size.mul(Math.PI * 2).div(turns), float(BAND)));
    const pattern = texture(fret, vec2(fract(along.div(step)), deep.div(BAND))).r;
    const line = inside.mul(smoothstep(0.17, 0.11, deep));
    const filled = smoothstep(fill.add(0.03), fill, progress).mul(inside);
    const yolk = flat(paintOf(PALETTE.yolk));
    const ink = flat(paintOf(PALETTE.nori));
    const foeColor = f3(mix(yolk, ink, max(band.mul(pattern), line)));
    const foeAlpha = inside.mul(0.26).add(filled.mul(0.4)).max(band.mul(0.96));
    const ally = f3(
      mix(
        flat(paintOf(0x2f7d33)),
        flat(paintOf(0xe9f6d8)),
        smoothstep(0.26, 0.2, deep).mul(smoothstep(0.02, 0.08, deep)),
      ),
    );
    const allyAlpha = smoothstep(0.32, 0.27, deep).mul(inside).mul(0.9).add(filled.mul(0.12));
    const ivory = flat(paintOf(0xfffaf0));
    const ownAlpha = smoothstep(0.2, 0.14, deep)
      .mul(inside)
      .mul(0.95)
      .add(filled.mul(0.2))
      .add(inside.mul(0.08));
    const color = f3(
      select(relation.lessThan(0.5), foeColor, select(relation.lessThan(1.5), ally, ivory)),
    );
    const alpha = f1(
      select(relation.lessThan(0.5), foeAlpha, select(relation.lessThan(1.5), allyAlpha, ownAlpha)),
    );
    return vec4(color, alpha.mul(strength).clamp(0, 1));
  })();
  const out = f4(drawn);
  material.colorNode = out.rgb;
  material.opacityNode = out.a;
  material.transparent = true;
  material.depthWrite = false;
  return material;
}

export class Telegraphs {
  readonly root = new Group();
  readonly #meshes: Mesh[] = [];
  #used = 0;

  constructor() {
    const plate = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const material = made();
    for (let at = 0; at < MOST; at++) {
      const mesh = new Mesh(plate, material);
      mesh.userData.mark = {
        area: { form: "disc", size: 1, wide: 0 },
        x: 0,
        z: 0,
        face: 0,
        fill: 0,
        strength: 0,
        relation: "foe",
      } satisfies Mark;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.#meshes.push(mesh);
      this.root.add(mesh);
    }
  }

  begin(): void {
    this.#used = 0;
  }

  add(mark: Mark): void {
    const mesh = this.#meshes[this.#used];
    if (!mesh) return;
    this.#used += 1;
    Object.assign(of(mesh), mark);
    const reach = reachOf(mark.area);
    mesh.visible = true;
    mesh.position.set(mark.x, mark.relation === "foe" ? 0.07 : 0.05, mark.z);
    mesh.rotation.y = -mark.face;
    mesh.scale.set(reach, 1, reach);
  }

  end(): void {
    for (let at = this.#used; at < this.#meshes.length; at++) this.#meshes[at]!.visible = false;
  }
}
