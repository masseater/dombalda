import {
  abs,
  clamp,
  dot,
  float,
  floor,
  max,
  mix,
  normalize,
  positionWorld,
  cameraPosition,
  property,
  reflect,
  sin,
  smoothstep,
  step,
  fwidth,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { PropertyNode } from "three/webgpu";
import { either, f1, f2, f3, f4, lamps, power } from "#/render/index.ts";
import type { F1, F2, F3, F4 } from "#/render/index.ts";
import type { Light } from "./light.ts";
import { rooms } from "./rooms.ts";
import { GLASS, looks, ROOM } from "./styles.ts";
import { cover, dice1, grainOn, lines, spun, unspun } from "./tsl.ts";

export interface Skin {
  p: F2;
  size: F4;
  style: F1;
  finish: F1;
  seed: F1;
  wall: F3;
  trim: F3;
  shade: F1;
  turn: F4;
  homeY: F1;
  broken?: F1;
}

export interface Paint {
  color: PropertyNode<"vec3">;
  glow: PropertyNode<"vec3">;
  normal: PropertyNode<"vec3">;
  rough: PropertyNode<"float">;
  metal: PropertyNode<"float">;
  ao: PropertyNode<"float">;
  sun: PropertyNode<"float">;
}

export const freshPaint = (): Paint => ({
  color: property("vec3"),
  glow: property("vec3"),
  normal: property("vec3"),
  rough: property("float"),
  metal: property("float"),
  ao: property("float"),
  sun: property("float"),
});

const about = (kind: F1, value: number): F1 =>
  f1(step(value - 0.5, kind).mul(step(kind, value + 0.5)));

export type Facade = (skin: Skin, paint: Paint) => F1;

export function facade(light: Light): Facade {
  const { look: lookAt, finish: finishAt } = looks();
  const room = rooms();
  return (skin, paint) => {
    const { p, size, seed, turn } = skin;
    const look = lookAt(skin.style);
    const coat = finishAt(skin.finish);
    const cell = f2(size.xy.div(size.zw).toVar());
    const wide = f2(max(fwidth(p), 0.004).toVar());
    const least = f1(max(wide.x, wide.y).toVar());
    const spot = f2(clamp(floor(p.div(cell)), vec2(0), size.zw.sub(1)).toVar());
    const q = f2(p.sub(spot.mul(cell)).toVar());
    const grain = grainOn(p);
    const cloud = f4(grain.read(p, [0.019, 0.023], seed.mul(0.137)).toVar());
    const close = f4(grain.read(p, [0.17, 0.17], seed.mul(0.071)).toVar());
    const run = f4(grain.read(p, [0.115, 0.011], seed.mul(0.21)).toVar());

    const look3 = f3(normalize(positionWorld.sub(cameraPosition)).toVar());
    const way = f3(unspun(turn, look3).toVar());
    const sunward = f3(unspun(turn, f3(light.sun)).toVar());
    const sunIn = f2(sunward.xy.div(max(sunward.z, 0.06)).toVar());

    const metersOf = (rect: F4): F4 => {
      const k = either(rect.w.lessThanEqual(1.001), cell.y, float(1));
      return f4(vec4(rect.x.mul(cell.x), rect.y.mul(cell.x), rect.z.mul(k), rect.w.mul(k)).toVar());
    };
    const [ra, rb] = [metersOf(look.a), metersOf(look.b)];
    const inB = f1(
      step(rb.x.sub(0.04), q.x)
        .mul(step(q.x, rb.y.add(0.04)))
        .mul(step(0.01, rb.y.sub(rb.x)))
        .toVar(),
    );
    const rect = f4(mix(ra, rb, inB).toVar());
    const panes = f1(mix(look.panes.x, look.panes.y, inB).toVar());
    const own = f1(dice1(spot.x, spot.y, seed).toVar());
    const kept = step(dice1(spot.x.add(inB.mul(400)), spot.y, seed.add(13)), look.rest.x);
    const hasGlass = step(0.01, rect.y.sub(rect.x));
    const mask = f1(
      cover(q.x, rect.x, rect.y, wide.x)
        .mul(cover(q.y, rect.z, rect.w, wide.y))
        .mul(kept)
        .mul(hasGlass)
        .toVar(),
    );

    const jointed = f1(
      max(
        lines(p.x, coat.seam.x, coat.seam.z, wide.x),
        max(
          lines(p.y, coat.seam.y, coat.seam.z, wide.y).mul(step(coat.rest.x, 0.5)),
          lines(p.y, cell.y, coat.seam.z.mul(1.6), wide.y).mul(step(0.5, coat.rest.x)),
        ),
      ).toVar(),
    );
    const chips = f1(
      dice1(floor(p.x.div(coat.chip.x)), floor(p.y.div(coat.chip.y)), seed)
        .sub(0.5)
        .mul(coat.chip.z)
        .mul(
          smoothstep(
            coat.chip.x.min(coat.chip.y).mul(0.9),
            coat.chip.x.min(coat.chip.y).mul(0.25),
            least,
          ),
        ),
    );
    const under = rect.z.sub(q.y);
    const drip = f1(
      smoothstep(1.5, 0.05, under)
        .mul(step(0, under))
        .mul(step(rect.x.sub(0.1), q.x))
        .mul(step(q.x, rect.y.add(0.1)))
        .mul(hasGlass)
        .mul(kept),
    );
    const top = smoothstep(4.5, 0, size.y.sub(p.y));
    const old = f1(mix(0.25, 1, dice1(floor(seed.div(3)), 7)));
    const streak = f1(
      smoothstep(0.44, 0.74, run.w)
        .mul(old)
        .mul(drip.mul(0.8).add(top.mul(0.7)).add(0.28))
        .mul(coat.body.w)
        .toVar(),
    );
    const foot = f1(smoothstep(2.6, 0, skin.homeY).mul(close.x.mul(0.6).add(0.2)));
    const band = cover(q.y, look.over.x, look.over.y, wide.y);
    let wall = f3(mix(skin.wall, skin.trim, band));
    wall = f3(
      wall
        .mul(chips.add(1))
        .mul(cloud.x.sub(0.5).mul(coat.body.z.mul(2.2)).add(1))
        .mul(close.w.sub(0.5).mul(0.1).add(1)),
    );
    wall = f3(wall.mul(float(1).sub(jointed.mul(coat.seam.w))));
    wall = f3(mix(wall, wall.mul(vec3(0.44, 0.41, 0.37)), streak.mul(0.62)));
    wall = f3(mix(wall, wall.mul(vec3(0.5, 0.47, 0.43)), foot.mul(0.6)));

    const recess = look.glass.x;
    const deep = f1(recess.div(max(way.z.negate(), 0.12)));
    const g = f2(q.add(way.xy.mul(deep)).toVar());
    const through = f1(
      cover(g.x, rect.x, rect.y, wide.x)
        .mul(cover(g.y, rect.z, rect.w, wide.y))
        .toVar(),
    );
    const span = f1(max(rect.y.sub(rect.x), 0.01).div(panes).toVar());
    const lane = f1(clamp(g.x.sub(rect.x).div(span), 0, panes.sub(0.001)).toVar());
    const pane = f1(floor(lane).toVar());
    const px = f1(lane.sub(pane).mul(span));
    const frame = look.panes.w;
    const barAt = f1(mix(rect.z, rect.w, look.panes.z));
    const bar = cover(g.y, barAt.sub(frame.mul(0.6)), barAt.add(frame.mul(0.6)), wide.y).mul(
      step(0.01, look.panes.z),
    );
    const open = f1(
      cover(px, frame, span.sub(frame), wide.x)
        .mul(cover(g.y, rect.z.add(frame), rect.w.sub(frame), wide.y))
        .mul(float(1).sub(bar))
        .toVar(),
    );
    const sash = f1(float(1).sub(open).mul(step(0.001, frame)).toVar());

    const kind = f1(look.glass.y);
    const isOpen = about(kind, GLASS.open);
    const smashed = f1(
      skin.broken
        ? step(dice1(spot.x.mul(5).add(pane), spot.y, seed.add(77)), skin.broken).toVar()
        : float(0),
    );
    const wholly = float(1).sub(smashed);
    const isClear = f1(about(kind, GLASS.clear).toVar());
    const isFrosted = about(kind, GLASS.frosted);
    const isShutter = about(kind, GLASS.shutter);
    const isLouver = about(kind, GLASS.louver);
    const afar = f1(smoothstep(170, 800, cameraPosition.distance(positionWorld)).toVar());
    const lit = f1(
      step(own, look.metal.w.mul(1.3).add(0.04).add(afar.mul(0.1)))
        .mul(wholly)
        .toVar(),
    );
    const seen = room({
      kind: f1(look.glass.z),
      at: g,
      way,
      cell,
      spot,
      seed,
      lit: f1(lit.mul(1.7)),
      day: light.day,
    });

    const veilDice = f1(dice1(spot.x.mul(2).add(inB), spot.y, seed.add(31)).toVar());
    const isHome = about(look.glass.z, ROOM.home);
    const mid = rect.x.add(rect.y).mul(0.5);
    const half = max(rect.y.sub(rect.x).mul(0.5), 0.01);
    const drawn = f1(dice1(spot.x.add(inB), spot.y, seed.add(57)));
    const sideVeil = step(drawn.mul(0.9).sub(0.25), abs(g.x.sub(mid)).div(half));
    const blindVeil = step(mix(rect.w, rect.z, drawn), g.y);
    const veil = f1(
      mix(blindVeil, sideVeil, isHome)
        .mul(step(veilDice, look.glass.w))
        .mul(isClear)
        .mul(wholly)
        .toVar(),
    );
    const folds = sin(g.x.mul(41).add(own.mul(9)))
      .mul(0.13)
      .mul(smoothstep(0.09, 0.03, wide.x))
      .add(0.87);
    const cloth = f3(
      mix(
        vec3(0.62, 0.62, 0.6),
        mix(
          vec3(0.72, 0.69, 0.62),
          mix(vec3(0.36, 0.42, 0.4), vec3(0.55, 0.38, 0.28), step(0.5, drawn)),
          step(0.72, own),
        ),
        isHome,
      ).mul(mix(float(1), folds, isHome)),
    );

    const tilt = f2(
      vec2(
        dice1(spot.x.mul(3).add(pane), spot.y, seed.add(5)).sub(0.5),
        dice1(spot.x.mul(3).add(pane), spot.y, seed.add(7)).sub(0.5),
      ).mul(0.022),
    );
    const warp = close.xy.sub(0.5).mul(0.012);
    const glassN = f3(normalize(vec3(tilt.x.add(warp.x), tilt.y.add(warp.y), 1)).toVar());
    const bounce = f3(reflect(way, glassN));
    const facing = clamp(dot(way.negate(), glassN), 0, 1);
    const fresnel = f1(
      mix(look.tint.w, float(1), power(float(1).sub(facing), 5))
        .mul(isClear)
        .mul(wholly)
        .toVar(),
    );
    const mirror = light.mirrored(f3(positionWorld), f3(spun(turn, bounce)));
    const sunOnGlass = f1(
      cover(g.x.add(sunIn.x.mul(recess)), rect.x, rect.y, f1(wide.x.add(0.03))).mul(
        cover(g.y.add(sunIn.y.mul(recess)), rect.z, rect.w, f1(wide.y.add(0.03))),
      ),
    );

    const metalColor = f3(look.metal.xyz);
    const slats = lines(g.y, 0.1, 0.03, wide.y);
    const louvers = f1(lines(g.y, 0.14, 0.06, wide.y));
    const shutter = f3(
      mix(metalColor, skin.trim, step(0.5, dice1(spot.x, 3, seed)).mul(0.6)).mul(
        slats.mul(-0.3).add(1),
      ),
    );
    const solid = f3(skin.trim.mul(cloud.x.mul(0.2).add(0.9)));
    const milky = f3(mix(vec3(0.5, 0.53, 0.52), vec3(0.62, 0.64, 0.62), own));
    const skinOf = f3(
      vec3(0.012, 0.014, 0.014)
        .mul(isClear)
        .add(milky.mul(isFrosted))
        .add(shutter.mul(isShutter))
        .add(metalColor.mul(louvers.mul(-0.75).add(0.95)).mul(isLouver))
        .add(solid.mul(about(kind, GLASS.solid))),
    );
    const paned = f3(mix(skinOf, cloth.mul(0.82), veil.mul(float(1).sub(fresnel))));
    const inside = f3(
      seen
        .mul(mix(look.tint.xyz, vec3(1), isOpen))
        .mul(float(1).sub(veil))
        .mul(max(isClear, isOpen))
        .mul(smashed.mul(-0.6).add(1))
        .mul(float(1).sub(fresnel)),
    );
    const beacon = f1(afar.mul(lamps).mul(5).add(1).toVar());
    const lampOn = f1(lit.mul(lamps).mul(beacon).mul(1.5).toVar());
    const clothGlow = f3(
      cloth
        .mul(vec3(1, 0.8, 0.52))
        .mul(veil)
        .mul(lampOn)
        .mul(0.85),
    );
    const milkGlow = f3(vec3(0.95, 0.96, 0.86).mul(isFrosted).mul(lampOn).mul(0.8));
    const glassGlow = f3(inside.mul(beacon).add(mirror.mul(fresnel)).add(clothGlow).add(milkGlow));

    const reveal = f3(wall.mul(either(g.y.lessThan(rect.z), 0.95, 0.62)));
    const sashOn = sash.mul(through);
    const paneOn = f1(open.mul(through).toVar());
    const windowColor = f3(
      reveal.mul(float(1).sub(through)).add(metalColor.mul(0.8).mul(sashOn)).add(paned.mul(paneOn)),
    );
    const m = f1(mask.mul(smoothstep(0, 0.02, way.z.negate())).toVar());

    const eave = look.over.z;
    const reach = q.y.add(sunIn.y.mul(eave));
    const lap = f1(wide.y.add(0.05));
    const railed = cover(reach, look.over.w, cell.y.sub(0.2), lap);
    const eaved = float(1).sub(cover(reach, cell.y.sub(0.1), 99, lap));
    const shaded = either(
      eave.lessThan(0.05),
      1,
      either(look.over.w.greaterThan(0.1), railed, eaved),
    );

    const wave = coat.chip.w
      .mul(sin(p.x.mul(6.2832).div(coat.seam.x.min(4))))
      .mul(smoothstep(coat.seam.x.mul(0.6), coat.seam.x.mul(0.12), wide.x));
    const wallN = f3(vec3(wave.add(close.y.sub(0.5).mul(0.05)), close.x.sub(0.5).mul(0.05), 1));
    const mixedN = f3(mix(wallN, mix(vec3(0, 0, 1), glassN, paneOn.mul(isClear)), m));

    const crease = f1(
      mix(float(1), mix(float(0.45), float(0.85), through), m).mul(
        either(eave.greaterThan(1), 0.62, 1),
      ),
    );
    const alley = either(
      skin.shade.greaterThan(0.5),
      mix(float(0.22), float(1), smoothstep(skin.shade.sub(9), skin.shade.add(1), skin.homeY)),
      mix(float(0.72), float(1), smoothstep(0, 7, skin.homeY)),
    );

    paint.color.assign(mix(wall, windowColor, m));
    const street = smoothstep(15, 0, skin.homeY)
      .mul(step(skin.shade, 0.5))
      .mul(lamps)
      .mul(cloud.y.mul(0.5).add(0.5));
    const washed = wall
      .mul(vec3(1, 0.72, 0.42))
      .mul(street.mul(0.42))
      .mul(float(1).sub(m));
    paint.glow.assign(glassGlow.mul(paneOn).mul(m).add(washed));
    paint.normal.assign(spun(turn, f3(normalize(mixedN))));
    paint.rough.assign(
      clamp(
        mix(
          coat.body.x.add(cloud.x.sub(0.5).mul(0.1)),
          mix(
            float(0.5),
            mix(float(0.5), float(0.07), isClear.mul(float(1).sub(veil.mul(0.5)))),
            paneOn,
          ),
          m,
        ),
        0.06,
        1,
      ),
    );
    paint.metal.assign(mix(coat.body.y, max(sashOn.mul(0.5), paneOn.mul(isShutter.mul(0.35))), m));
    paint.ao.assign(crease.mul(alley));
    paint.sun.assign(f1(shaded).mul(mix(float(1), mix(float(0.2), sunOnGlass, through), m)));
    return f1(mask.mul(max(isClear, max(isFrosted, isOpen))));
  };
}
