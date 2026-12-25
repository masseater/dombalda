import {
  abs,
  cameraPosition,
  dot,
  float,
  Fn,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import {
  CircleGeometry,
  DataTexture,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import { beadMap, f1, f3, flat, grainMap, PALETTE, paintOf, ROOM, tubes } from "#/gloss/index.ts";
import type { Arena } from "#/rules/index.ts";
import { heatAt } from "#/rules/index.ts";
import { CELLS, STEEP, Waves } from "./waves.ts";
import type { Stirrer } from "./waves.ts";

const HEAT = 64;

function heatTexture(arena: Arena, span: number): DataTexture {
  const data = new Uint8Array(HEAT * HEAT * 4);
  for (let j = 0; j < HEAT; j++)
    for (let i = 0; i < HEAT; i++) {
      const x = ((i + 0.5) / HEAT) * span * 2 - span;
      const z = ((j + 0.5) / HEAT) * span * 2 - span;
      const at = (j * HEAT + i) * 4;
      data[at] = Math.min(255, heatAt(arena, x, z) * 127);
      data[at + 3] = 255;
    }
  const map = new DataTexture(data, HEAT, HEAT, RGBAFormat, UnsignedByteType);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

export class Broth {
  readonly mesh: Mesh;
  readonly #waves: Waves;
  readonly #map: DataTexture;
  readonly #clock = uniform(0);
  readonly #boil = uniform(1);
  readonly #radius: number;

  constructor(arena: Arena) {
    this.#radius = arena.radius;
    this.#waves = new Waves(arena);
    this.#map = new DataTexture(this.#waves.pixels, CELLS, CELLS, RGBAFormat, UnsignedByteType);
    this.#map.magFilter = LinearFilter;
    this.#map.minFilter = LinearFilter;
    this.mesh = new Mesh(
      new CircleGeometry(arena.radius, 96).rotateX(-Math.PI / 2),
      this.#paint(arena),
    );
  }

  #paint(arena: Arena): MeshBasicNodeMaterial {
    const span = this.#waves.span;
    const grain = grainMap();
    const beads = beadMap();
    const heat = heatTexture(arena, span);
    const clock = this.#clock;
    const map = this.#map;
    const material = new MeshBasicNodeMaterial();
    material.colorNode = Fn(() => {
      const spot = positionWorld.xz;
      const uv = spot.div(span * 2).add(0.5);
      const drift = vec2(clock.mul(0.006), clock.mul(-0.004));
      const broad = texture(grain, spot.mul(0.021).add(drift));
      const fine = texture(grain, spot.mul(0.057).sub(drift.mul(1.7)));
      const warp = vec2(broad.r.sub(0.5), broad.g.sub(0.5)).mul(0.055);
      const sea = texture(map, uv.add(warp.mul(0.55)));
      const near = texture(map, uv);
      const hot = texture(heat, uv).r.mul(2);
      const lively = smoothstep(1.02, 1.42, hot).mul(this.#boil);
      const wake = near.rg.sub(0.5).mul(2 * STEEP);
      const veined = sea.b.mul(2).sub(1).add(fine.r.sub(0.5).mul(0.34));
      const red = smoothstep(-0.06, 0.06, veined);
      const rim = smoothstep(0.42, 0.0, abs(veined));
      const swirl = smoothstep(0.38, 0.62, fine.g.add(sea.b.sub(0.5).mul(2.4)).mul(3.1).fract());

      const pushed = spot.add(wake.mul(0.7));
      const large = texture(beads, pushed.mul(0.066).add(warp.mul(1.6)).add(drift.mul(1.6)));
      const small = texture(beads, pushed.mul(0.157).add(warp.mul(3.2)).sub(drift.mul(2.4)));
      const specks = texture(grain, pushed.mul(0.074).add(warp.mul(1.9)).add(drift.mul(3.3)));
      const crowd = smoothstep(0.42, 0.66, broad.g.add(fine.r.sub(0.5).mul(0.5)));
      const pool = smoothstep(0.02, 0.45, large.b).mul(crowd);
      const drop = smoothstep(0.02, 0.45, small.b)
        .mul(float(1).sub(pool))
        .mul(crowd.mul(0.75).add(0.25));
      const poolRim = smoothstep(0.0, 0.12, large.b)
        .mul(smoothstep(0.62, 0.12, large.b))
        .mul(crowd);
      const thick = smoothstep(0.2, 0.75, large.a);

      const redBase = mix(
        flat(paintOf(PALETTE.akaDeep)),
        flat(paintOf(PALETTE.aka)),
        smoothstep(0.25, 0.8, broad.r.add(fine.g.sub(0.5).mul(0.5))),
      );
      const redOil = mix(
        redBase,
        flat(paintOf(PALETTE.akaOil)),
        pool.mul(thick.mul(0.3).add(0.14)).add(drop.mul(0.24)).add(poolRim.mul(0.22)),
      );
      const chilli = smoothstep(0.35, 0.65, specks.b);
      const redDone = mix(redOil, flat([0.33, 0.012, 0.006]), chilli.mul(0.85));
      const whiteBase = mix(
        flat(paintOf(PALETTE.shiroDeep)),
        flat(paintOf(PALETTE.shiro)),
        smoothstep(0.2, 0.75, broad.r.add(fine.g.sub(0.5).mul(0.6))),
      );
      const whiteOil = mix(
        whiteBase,
        flat(paintOf(PALETTE.shiroOil)),
        pool.mul(0.16).add(drop.mul(0.12)).add(poolRim.mul(0.38)),
      );
      const sesame = smoothstep(0.35, 0.65, specks.a);
      const whiteDone = mix(whiteOil, flat(paintOf(0xc99b52)), sesame.mul(0.8));
      const marbled = mix(flat(paintOf(PALETTE.shiro)), flat(paintOf(PALETTE.akaOil)), swirl);
      const soup = mix(mix(whiteDone, redDone, red), marbled, rim.mul(0.55));

      const swell = vec2(
        fine.g.sub(0.5).mul(0.16).add(broad.r.sub(0.5).mul(0.12)),
        fine.r.sub(0.5).mul(0.16).add(broad.g.sub(0.5).mul(0.12)),
      );
      const domed = large.rg
        .sub(0.5)
        .mul(pool.mul(0.6))
        .add(small.rg.sub(0.5).mul(drop.mul(0.6)));
      const tilt = wake.add(swell.mul(lively.mul(1.1).add(0.65))).sub(domed);
      const normal = normalize(vec3(tilt.x.negate(), 1, tilt.y.negate()));
      const eye = normalize(cameraPosition.sub(positionWorld));
      const ray = reflect(eye.negate(), normal);
      const facing = max(dot(normal, eye), 0.02);
      const fresnel = pow(float(1).sub(facing), 4).mul(0.6).add(0.06);
      const gleam = tubes(f3(positionWorld), f3(ray), f1(float(0.5)));
      const slope = wake.x.mul(0.35).sub(wake.y.mul(0.75));
      const light = f1(float(0.92).add(slope.mul(0.6)).mul(near.a));
      return soup
        .mul(light)
        .add(ROOM.ceiling.mul(fresnel).mul(0.5))
        .add(
          ROOM.tube
            .mul(gleam)
            .mul(fresnel.mul(1.4).add(0.12).add(pool.add(drop).mul(0.05)))
            .mul(near.a),
        );
    })();
    return material;
  }

  splash(x: number, z: number, size: number, power: number): void {
    this.#waves.splash(x, z, size, power);
  }

  dye(x: number, z: number, size: number, side: 1 | -1): void {
    this.#waves.dye(x, z, size, side);
  }

  update(
    clock: number,
    secs: number,
    soup: Uint8Array,
    stirrers: readonly Stirrer[],
    shime: boolean,
  ): void {
    this.#clock.value = clock;
    this.#boil.value = shime ? 1.8 : 1;
    this.#waves.follow(soup, this.#radius);
    this.#waves.update(secs, stirrers);
    this.#map.needsUpdate = true;
  }
}
