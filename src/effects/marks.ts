import {
  abs,
  atan,
  attribute,
  cameraPosition,
  dot,
  float,
  Fn,
  fract,
  length,
  max,
  min,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  pow,
  reflect,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  Color,
  DataTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  FrontSide,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import type { MeshBasicNodeMaterial } from "three/webgpu";
import { Stance } from "#/flock/index.ts";
import {
  f1,
  f2,
  f3,
  f4,
  flat,
  grainMap,
  overhead,
  PALETTE,
  paintOf,
  ROOM,
  seen,
} from "#/gloss/index.ts";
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
  foot?: boolean;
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
const RIM = 0.36;
const ORDER: readonly Relation[] = ["ally", "foe", "own"];
const MOST = 72;

const friend = uniform(new Color(PALETTE.negi));

function made(): MeshBasicNodeMaterial {
  const look = f4(attribute("look", "vec4"));
  const state = f4(attribute("state", "vec4"));
  const form = look.x;
  const size = look.y;
  const wide = look.z;
  const relation = look.w;
  const fill = state.x;
  const strength = state.y;
  const foot = state.z;
  const span = state.w;
  const fret = fretMap();
  const drawn = Fn(() => {
    const p = f2(positionGeometry.xz.mul(span));
    const far = length(p);
    const angle = atan(p.y, p.x);
    const flank = f1(
      select(
        wide.lessThan(1.57),
        sin(min(wide.sub(abs(angle)), 1.5)).mul(far),
        wide.sub(abs(angle)).mul(max(far, 0.001)),
      ),
    );
    const lane = min(min(p.x, size.sub(p.x)), wide.sub(abs(p.y)));
    const deep = f1(
      select(
        form.lessThan(0.5),
        size.sub(far),
        select(form.lessThan(1.5), lane, min(size.sub(far), flank)),
      ),
    );
    const along = f1(
      select(
        form.lessThan(0.5),
        angle.mul(size),
        select(
          form.lessThan(1.5),
          select(wide.sub(abs(p.y)).lessThan(min(p.x, size.sub(p.x))), p.x, p.y),
          select(size.sub(far).lessThan(flank), angle.mul(size), far),
        ),
      ),
    );
    const progress = f1(select(form.greaterThan(0.5).and(form.lessThan(1.5)), p.x, far)).div(size);
    const soft = f1(select(foot.greaterThan(0.5), float(0.03), float(0.05)));
    const inside = smoothstep(0, soft, deep);
    const thick = f1(select(foot.greaterThan(0.5), float(RIM), float(BAND)));
    const band = inside.mul(smoothstep(thick.add(soft), thick, deep));
    const turns = max(
      size
        .mul(select(form.lessThan(0.5), float(Math.PI * 2), float(1)))
        .div(thick)
        .round(),
      1,
    );
    const step = f1(select(form.lessThan(0.5), size.mul(Math.PI * 2).div(turns), thick));
    const pattern = f1(
      select(
        foot.greaterThan(0.5),
        smoothstep(0.24, 0.2, abs(fract(along.div(step).mul(0.5)).sub(0.5))),
        texture(fret, vec2(fract(along.div(step)), deep.div(thick))).r,
      ),
    );
    const hem = inside.mul(
      smoothstep(0.17, 0.11, deep).max(foot.mul(smoothstep(RIM - 0.09, RIM - 0.05, deep))),
    );

    const grain = texture(grainMap(), positionWorld.xz.mul(0.09));
    const eye = f3(normalize(cameraPosition.sub(positionWorld)));
    const normal = f3(normalize(vec3(grain.r.sub(0.5).mul(0.12), 1, grain.g.sub(0.5).mul(0.12))));
    const facing = max(dot(normal, eye), 0.02);
    const fresnel = pow(float(1).sub(facing), 5).mul(0.7).add(0.05);
    const gleam = overhead(f3(positionWorld), f3(reflect(eye.negate(), normal)), f1(float(0.6)));

    const reached = smoothstep(fill.add(0.02), fill.sub(0.01), progress).mul(inside);
    const front = smoothstep(0.05, 0, abs(progress.sub(fill).add(0.03)))
      .mul(smoothstep(0, 0.05, fill))
      .mul(smoothstep(1, 0.95, fill));
    const egg = mix(
      flat(paintOf(PALETTE.yolk)),
      flat(paintOf(0xd98a1e)),
      smoothstep(0.52, 0.72, grain.r).mul(0.5).add(front.mul(0.7)),
    );
    const ink = flat(paintOf(PALETTE.nori));
    const sheet = mix(egg, ROOM.tube, gleam.mul(fresnel.mul(2).add(0.3)).clamp(0, 0.8));
    const foeColor = f3(mix(sheet, ink, max(band.mul(pattern), hem)));
    const foeAlpha = inside.mul(0.3).max(reached.mul(0.86)).max(band.mul(0.97));

    const allyColor = f3(
      mix(
        friend,
        flat(paintOf(0xf6fbe8)),
        smoothstep(0.24, 0.19, deep).mul(smoothstep(0.03, 0.08, deep)),
      ),
    );
    const allyAlpha = smoothstep(0.32, 0.27, deep).mul(inside).mul(0.95).add(reached.mul(0.1));

    const lit = smoothstep(0, soft, deep);
    const ahead = p.x.sub(size).sub(0.16);
    const dart = f1(min(ahead, float(0.62).sub(ahead).mul(0.62).sub(abs(p.y)))).mul(foot);
    const ivory = flat(paintOf(PALETTE.ivory));
    const ringed = f3(
      mix(ink, ivory, smoothstep(0.03, 0.07, deep).mul(smoothstep(0.25, 0.21, deep))),
    );
    const ownColor = f3(
      select(dart.greaterThan(0), mix(ink, ivory, smoothstep(0.04, 0.08, dart)), ringed),
    );
    const ownAlpha = smoothstep(0.29, 0.25, deep)
      .mul(lit)
      .max(smoothstep(0, 0.03, dart))
      .add(reached.mul(0.24))
      .add(inside.mul(select(foot.greaterThan(0.5), float(0), float(0.1))));

    const color = f3(
      select(relation.lessThan(0.5), allyColor, select(relation.lessThan(1.5), foeColor, ownColor)),
    );
    const alpha = f1(
      select(
        relation.lessThan(0.5),
        allyAlpha,
        select(relation.lessThan(1.5), f1(select(foot.greaterThan(0.5), band, foeAlpha)), ownAlpha),
      ),
    );
    return vec4(color, alpha.mul(strength).clamp(0, 1));
  })();
  const out = f4(drawn);
  const material = seen(f3(out.rgb), FrontSide);
  material.opacityNode = out.a;
  material.transparent = true;
  material.depthWrite = false;
  return material;
}

export function befriend(color: string): void {
  friend.value.set(color);
}

export class Marks {
  readonly mesh: InstancedMesh;
  readonly #look = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  readonly #state = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  readonly #stance = new Stance();
  #marks: Mark[] = [];

  constructor() {
    const plate = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    plate.deleteAttribute("normal");
    plate.deleteAttribute("uv");
    for (const attribute of [this.#look, this.#state]) attribute.setUsage(DynamicDrawUsage);
    plate.setAttribute("look", this.#look);
    plate.setAttribute("state", this.#state);
    this.mesh = new InstancedMesh(plate, made(), MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  begin(): void {
    this.#marks = [];
  }

  add(mark: Mark): void {
    this.#marks.push(mark);
  }

  end(): void {
    const rank = (mark: Mark) => ORDER.indexOf(mark.relation) * 2 + (mark.foot ? 1 : 0);
    const list = this.#marks.toSorted((a, b) => rank(a) - rank(b)).slice(0, MOST);
    list.forEach((mark, at) => {
      const { area, x, z, face, fill, strength, relation, foot } = mark;
      const span = (area.form === "lane" ? Math.max(area.size, area.wide) : area.size) + 1;
      this.#stance.at(x, 0.04 + at * 0.0006, z).turn(-face);
      this.mesh.setMatrixAt(at, this.#stance.size(span, 1, span).matrix);
      this.#look.setXYZW(
        at,
        FORMS.indexOf(area.form),
        area.size,
        area.wide,
        ORDER.indexOf(relation),
      );
      this.#state.setXYZW(at, fill, strength, foot ? 1 : 0, span);
    });
    this.mesh.count = list.length;
    this.mesh.visible = list.length > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.#look.needsUpdate = true;
    this.#state.needsUpdate = true;
  }
}
