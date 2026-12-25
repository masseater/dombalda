import { AKA, SHIRO } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";
import { faceOf } from "./cut.ts";
import type { Cut } from "./cut.ts";
import type { Drama } from "./rehearsal.ts";

const LIFTED = 264;

type Part = Drama["parts"][number];

function stood(hero: HeroId, side: Side, x: number, z: number, more: Partial<Part> = {}): Part {
  return { hero, side, x, z, face: faceOf(side), done: 4, level: 8, ...more };
}

export function cover(): Cut {
  return {
    name: "cover",
    from: 1,
    to: 1.01,
    land: { tick: LIFTED, at: 1 },
    drama: {
      seed: 7,
      hashi: 60,
      soup: [
        { side: AKA, x: -13, z: 2, size: 14 },
        { side: AKA, x: -7, z: 5, size: 9 },
        { side: AKA, x: -6, z: -3, size: 8 },
        { side: SHIRO, x: 13, z: 2, size: 14 },
        { side: SHIRO, x: 7, z: 5, size: 8 },
      ],
      parts: [
        stood("ebi", AKA, 2.6, 1.2, { done: 72, price: 2400 }),
        stood("negi", AKA, -7.4, -1.8),
        stood("tofu", AKA, -4.4, 2.6),
        stood("kani", SHIRO, 8, 1.4),
        stood("gyu", SHIRO, 10.4, -3.4),
        stood("shiitake", SHIRO, 5.6, -5.4),
      ],
    },
    track: { keys: [{ at: 0, x: 0.2, y: 4.5, z: 1, far: 15, pitch: 0.1, turn: -0.14, fov: 42 }] },
    captions: [{ kind: "sign", at: 0, x: 0.33, y: 0.15, size: 0.17, tilt: -1 }],
  };
}
