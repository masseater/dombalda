import { Vector3 } from "three/webgpu";
import { describe, expect, it } from "vite-plus/test";
import { faded, Sight } from "./sight.ts";

const EYE = new Vector3(0, 25, 0);
const HERO = { x: 60, y: 0, z: 0, high: 27, wide: 20 };
const FOE = { x: 60, y: 0, z: 90, high: 27, wide: 20 };
const post = (x: number, z: number) => ({ x, z, wide: 4, low: 0, high: 50 });

function seen(...bodies: (typeof HERO)[]): Sight {
  const sight = new Sight();
  sight.look(EYE, bodies);
  return sight;
}

describe("消す物の選び方", () => {
  it("体の手前にある柱だけを消し、横と後ろの柱は残す", () => {
    const sight = seen(HERO);
    expect(sight.hides(post(30, 0), false)).toBe(true);
    expect(sight.hides(post(30, 30), false)).toBe(false);
    expect(sight.hides(post(90, 0), false)).toBe(false);
  });

  it("戦っている相手の手前も見る", () => {
    expect(seen(HERO).hides(post(30, 45), false)).toBe(false);
    expect(seen(HERO, FOE).hides(post(30, 45), false)).toBe(true);
  });

  it("端を行き来しても点滅しないように、消えた柱は少し外へ出るまで戻さない", () => {
    const sight = seen(HERO);
    const edges = Array.from({ length: 60 }, (_, n) => post(30, 4 + n * 0.1));
    const flips = edges.filter((edge) => sight.hides(edge, true) !== sight.hides(edge, false));
    expect(flips.length).toBeGreaterThan(2);
  });

  it("体の線を斜めに横切る梁と、目のすぐ横の梁を見つける", () => {
    const sight = seen(HERO);
    expect(sight.crossed([30, 0, -20], [30, 40, 20], 1)).toBe(true);
    expect(sight.crossed([30, 60, -20], [30, 90, 20], 1)).toBe(false);
    expect(sight.crossed([-3, 0, 2], [-3, 60, 2], 1)).toBe(true);
  });

  it("0.25 秒で消えきる", () => {
    let gone = 0;
    for (let n = 0; n < 15; n++) gone = faded(gone, true, 1 / 60);
    expect(gone).toBe(1);
  });
});
