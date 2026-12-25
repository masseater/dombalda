import {
  abs,
  cameraPosition,
  dot,
  exp,
  float,
  floor,
  Fn,
  fract,
  fwidth,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  reflect,
  select,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { CircleGeometry, FrontSide, Mesh } from "three/webgpu";
import type { DataTexture, MeshBasicNodeMaterial } from "three/webgpu";
import {
  beadMap,
  f1,
  f2,
  f3,
  f4,
  flat,
  grainMap,
  lamped,
  overhead,
  PALETTE,
  paintOf,
  ROOM,
  seen,
  SHORE,
  SOUP_LAYERS,
  SOUP_SIDE,
  soupSpan,
  soupUv,
  STEEP,
  sunkMap,
} from "#/gloss/index.ts";
import type { F1, F2, F4, Patch } from "#/gloss/index.ts";
import type { Arena, Side } from "#/rules/index.ts";
import { Waves } from "./waves.ts";
import type { Shade, Stirrer } from "./waves.ts";

function silky(map: DataTexture, uv: F2): F4 {
  const at = uv.mul(SOUP_SIDE).sub(0.5);
  const base = floor(at);
  const s = fract(at);
  const r = float(1).sub(s);
  const w0 = r.mul(r).mul(r).div(6);
  const w3 = s.mul(s).mul(s).div(6);
  const w1 = s
    .mul(s)
    .mul(s.sub(2))
    .mul(0.5)
    .add(2 / 3);
  const w2 = r
    .mul(r)
    .mul(r.sub(2))
    .mul(0.5)
    .add(2 / 3);
  const near = w0.add(w1);
  const far = w2.add(w3);
  const low = base.add(w1.div(near)).sub(0.5).div(SOUP_SIDE);
  const high = base.add(w3.div(far)).add(1.5).div(SOUP_SIDE);
  const tap = (x: unknown, y: unknown) => texture(map, vec2(x as F1, y as F1));
  return f4(
    tap(low.x, low.y)
      .mul(near.x)
      .add(tap(high.x, low.y).mul(far.x))
      .mul(near.y)
      .add(tap(low.x, high.y).mul(near.x).add(tap(high.x, high.y).mul(far.x)).mul(far.y)),
  );
}

const hump = (value: F1, wide: F1 | number) => {
  const s = value.div(wide);
  return f1(exp(s.mul(s).negate()));
};

interface Stir {
  soup: Uint8Array;
  stirrers: readonly Stirrer[];
  shades: readonly Shade[];
  shime: boolean;
  view: Patch | undefined;
}

export class Broth {
  readonly mesh: Mesh;
  readonly #waves: Waves;
  readonly #clock = uniform(0);
  readonly #boil = uniform(1);

  constructor(arena: Arena) {
    this.#waves = new Waves(arena);
    soupSpan.value = this.#waves.span;
    this.mesh = new Mesh(new CircleGeometry(arena.radius, 96).rotateX(-Math.PI / 2), this.#paint());
  }

  #paint(): MeshBasicNodeMaterial {
    const grain = grainMap();
    const beads = beadMap();
    const clock = this.#clock;
    const soupy = Fn(() => {
      const spot = f2(positionWorld.xz);
      const drift = vec2(clock.mul(0.004), clock.mul(-0.003));
      const broad = texture(grain, spot.mul(0.017).add(drift));
      const fine = texture(grain, spot.mul(0.058).sub(drift.mul(1.6)));
      const warp = vec2(broad.r.sub(0.5), broad.g.sub(0.5))
        .mul(3.4)
        .add(vec2(fine.r.sub(0.5), fine.g.sub(0.5)).mul(1.1));
      const uv = soupUv(f2(spot.add(warp)));
      const lean = texture(SOUP_LAYERS.drift.map, uv);
      const floorHere = texture(SOUP_LAYERS.floor.map, soupUv(spot));
      const here = silky(SOUP_LAYERS.sea.map, soupUv(spot));
      const wake = here.gb.mul(STEEP);
      const shore = f1(silky(SOUP_LAYERS.sea.map, uv).r.mul(SHORE));
      const shade = here.a;
      const flow = lean.b.mul(2).sub(1);
      const rush = smoothstep(0.08, 0.7, abs(flow));
      const hot = floorHere.g.mul(this.#boil);
      const crisp = fwidth(shore).mul(0.7).add(0.012);
      const red = smoothstep(crisp.negate(), crisp, shore);
      const inland = f1(smoothstep(0.5, 1.5, abs(shore)));

      const upper = f1(select(flow.lessThan(-0.08), float(-1), float(1)));
      const thick = f1(rush.mul(0.46).add(0.2));
      const crest = f1(shore.sub(upper.mul(thick).mul(0.75)));
      const lip = hump(crest, thick);
      const foot = hump(f1(shore.add(upper.mul(thick).mul(0.7))), f1(thick.mul(0.8)));
      const toward = vec2(lean.r.mul(2).sub(1), lean.g.mul(2).sub(1));
      const lipTilt = toward.mul(crest.div(thick).mul(lip).mul(-0.62));

      const eye = normalize(cameraPosition.sub(positionWorld));
      const pushed = spot.add(wake.mul(2.4)).add(warp.mul(0.35)).add(drift.mul(30));
      const large = texture(beads, pushed.mul(0.05));
      const small = texture(beads, pushed.mul(0.128).add(0.37));
      const under = pushed.sub(eye.xz.div(eye.y).mul(1.5));
      const below = texture(
        sunkMap(),
        vec2(
          under.x.mul(0.82).add(under.y.mul(0.57)),
          under.y.mul(0.82).sub(under.x.mul(0.57)),
        ).mul(0.021),
      ).bias(float(2.1));
      const specks = texture(grain, pushed.mul(0.055).add(0.13));
      const crowd = f1(smoothstep(0.34, 0.6, broad.g.add(fine.r.sub(0.5).mul(0.5))).mul(inland));
      const collar = f1(float(1).sub(smoothstep(0.62, 0.9, floorHere.r)));

      const disc = (cover: F1) => f1(smoothstep(0.02, 0.2, cover));
      const ring = (cover: F1) =>
        f1(smoothstep(0.02, 0.16, cover).mul(float(1).sub(smoothstep(0.2, 0.5, cover))));

      const bigRed = f1(disc(f1(large.b)).mul(crowd));
      const dotRed = f1(
        disc(f1(small.b)).mul(float(1).sub(bigRed)).mul(crowd.mul(0.7).add(0.3)).mul(inland),
      );
      const redRing = f1(
        ring(f1(large.b))
          .mul(crowd)
          .max(ring(f1(small.b)).mul(dotRed)),
      );
      const redDeep = mix(
        flat(paintOf(PALETTE.akaDeep)),
        flat(paintOf(PALETTE.aka)),
        smoothstep(0.2, 0.72, broad.r.add(fine.g.sub(0.5).mul(0.35))),
      );
      const redInner = mix(
        redDeep,
        below.rgb.mul(vec3(0.66, 0.13, 0.05)),
        below.a.mul(float(1).sub(crowd.mul(0.6))).mul(0.42),
      );
      const redOil = mix(
        redInner,
        flat(paintOf(PALETTE.akaOil)),
        bigRed.mul(large.a.mul(0.26).add(0.16)).add(dotRed.mul(0.2)).add(redRing.mul(0.34)),
      );
      const flakes = smoothstep(0.35, 0.65, specks.b).mul(inland);
      const seeds = smoothstep(0.35, 0.65, specks.a).mul(inland);
      const redDone = mix(
        mix(redOil, flat([0.2, 0.008, 0.004]), flakes.mul(0.9)),
        flat(paintOf(0xf2c14e)),
        seeds.mul(0.85),
      );

      const school = smoothstep(0.42, 0.6, broad.g.add(fine.r.sub(0.5).mul(0.7))).mul(inland);
      const tiny = texture(beads, pushed.mul(0.29).add(0.19));
      const big = f1(
        disc(f1(large.b))
          .mul(smoothstep(0.6, 0.62, large.a))
          .mul(school),
      );
      const mid = f1(
        disc(f1(small.b))
          .mul(smoothstep(0.62, 0.64, small.a))
          .mul(school)
          .mul(float(1).sub(big)),
      );
      const crumbs = f1(
        disc(f1(tiny.b))
          .mul(smoothstep(0.7, 0.72, tiny.a))
          .mul(school)
          .mul(float(1).sub(big.max(mid))),
      );
      const foamy = f1(collar.max(rush.mul(0.8)));
      const foam = f1(disc(f1(small.b)).mul(foamy));
      const milk = mix(
        flat(paintOf(PALETTE.shiroDeep)),
        flat(paintOf(PALETTE.shiro)),
        smoothstep(0.1, 0.5, broad.r.add(fine.g.sub(0.5).mul(0.25))),
      );
      const veil = smoothstep(0.62, 0.36, fine.g).mul(0.18).add(0.08);
      const whiteDeep = mix(milk, below.rgb.mul(0.86), below.a.mul(veil).mul(inland));
      const whiteOil = mix(
        whiteDeep,
        flat(paintOf(PALETTE.shiroOil)),
        big.mul(0.26).add(mid.mul(0.24)).add(crumbs.mul(0.14)),
      );
      const whiteDone = mix(whiteOil, flat(paintOf(0xfffdf6)), foam.mul(0.7));

      const tide = f1(
        hump(f1(abs(shore).sub(thick.mul(2.9))), 0.075).mul(float(1).sub(rush.mul(0.6))),
      );
      const bank = mix(
        whiteDone.mul(float(1).sub(tide.mul(0.16))),
        mix(redDone, flat(paintOf(PALETTE.akaOil)), tide.mul(0.5)),
        red,
      );
      const above = f1(select(upper.greaterThan(0), red, float(1).sub(red)));
      const swell = mix(
        flat(paintOf(0xfffaee)),
        flat(paintOf(0xe2401f)),
        f1(select(upper.greaterThan(0), float(1), float(0))),
      );
      const soup = mix(bank, swell, lip.mul(above).mul(0.8)).mul(
        float(1).sub(foot.mul(float(1).sub(above)).mul(0.42)),
      );

      const waver = vec2(broad.r.sub(0.5), broad.g.sub(0.5)).mul(0.034);
      const domed = mix(
        f2(
          large.rg
            .sub(0.5)
            .mul(big)
            .add(small.rg.sub(0.5).mul(mid.add(foam.mul(0.7))))
            .add(tiny.rg.sub(0.5).mul(crumbs).mul(0.7))
            .mul(2.1),
        ),
        f2(large.rg.sub(0.5).mul(bigRed).add(small.rg.sub(0.5).mul(dotRed).mul(0.3))),
        red,
      ).mul(0.24);
      const tilt = wake.add(waver).add(lipTilt).sub(domed);
      const normal = normalize(vec3(tilt.x.negate(), 1, tilt.y.negate()));
      const ray = f3(reflect(eye.negate(), normal));
      const facing = max(dot(normal, eye), 0.02);
      const fresnel = pow(float(1).sub(facing), 5).mul(0.8).add(0.04);
      const gleam = overhead(f3(positionWorld), ray, f1(hot.mul(0.6).add(0.12)));
      const light = f1(tilt.x.mul(0.2).sub(tilt.y.mul(0.85)).mul(0.8).add(1));
      const dusk = mix(vec3(0.34, 0.2, 0.1), vec3(1, 1, 1), shade);
      return mix(
        lamped(f3(soup.mul(light).mul(dusk)), f1(float(0.3))).add(
          ROOM.ceiling.mul(fresnel).mul(0.8),
        ),
        ROOM.tube,
        gleam.mul(fresnel.mul(2.2).add(0.66)).mul(shade).clamp(0, 1),
      );
    })();
    return seen(f3(soupy), FrontSide);
  }

  splash(x: number, z: number, size: number, power: number): void {
    this.#waves.splash(x, z, size, power);
  }

  pour(x: number, z: number, size: number, side: Side): void {
    this.#waves.pour(x, z, size, side);
  }

  flood(x: number, z: number, side: Side): void {
    this.#waves.flood(x, z, side);
  }

  renew(): void {
    this.#waves.renew();
  }

  update(clock: number, secs: number, stir: Stir): void {
    const { soup, stirrers, shades, shime, view } = stir;
    this.#clock.value = clock;
    this.#boil.value = shime ? 1.8 : 1;
    this.#waves.follow(soup);
    this.#waves.update(secs, stirrers, shades, shime ? 4 : 1, view);
  }
}
