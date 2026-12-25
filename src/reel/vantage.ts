import { clamp, cos, gap, sin } from "#/math.ts";
import type { Scene } from "#/play/index.ts";
import { POT } from "#/rules/index.ts";

export interface Spot {
  x: number;
  z: number;
}

interface Block extends Spot {
  r: number;
  high: number;
}

interface Lens {
  y: number;
  far: number;
  pitch: number;
}

const LENS: Lens = { y: 1.6, far: 15, pitch: 0.3 };
const TURNS = Array.from({ length: 27 }, (_, at) => (at - 13) * 0.1);
const FIELD = 8;
const CHEST = 1.4;
const ROCK = 2.6;
const LEAF = 3.4;
const POST = {
  bag: { r: 3, high: 5 },
  core: { r: 3, high: 3.4 },
  naruto: { r: 3.4, high: 2 },
} as const;

function blocksOf(scene: Scene): Block[] {
  return [
    ...POT.rocks.map((rock) => ({ ...rock, high: ROCK })),
    ...POT.leaves.map((leaf) => ({ ...leaf, high: LEAF })),
    ...scene.posts.filter(({ hp }) => hp > 0).map(({ x, z, post }) => ({ x, z, ...POST[post] })),
  ];
}

function covers(block: Block, eye: Spot & { y: number }, hero: Spot): boolean {
  const [dx, dz] = [hero.x - eye.x, hero.z - eye.z];
  const long = dx * dx + dz * dz;
  const along = clamp(((block.x - eye.x) * dx + (block.z - eye.z) * dz) / long, 0, 1);
  const aside = gap(block.x, block.z, eye.x + dx * along, eye.z + dz * along);
  if (aside >= block.r) return false;
  const lowest = Math.min(1, along + Math.sqrt((block.r ** 2 - aside ** 2) / long));
  return eye.y + (CHEST - eye.y) * lowest < block.high;
}

export function castAt(scene: Scene, { x, z }: Spot): Spot[] {
  return scene.heroes.filter((hero) => hero.out <= 0 && gap(hero.x, hero.z, x, z) < FIELD);
}

export function middleOf(cast: readonly Spot[], fallback: Spot): Spot {
  if (cast.length === 0) return fallback;
  return {
    x: cast.reduce((sum, { x }) => sum + x, 0) / cast.length,
    z: cast.reduce((sum, { z }) => sum + z, 0) / cast.length,
  };
}

export function vantage(scene: Scene, at: Spot, { y, far, pitch }: Lens = LENS): number {
  const blocks = blocksOf(scene);
  const cast = castAt(scene, at);
  const worth = (turn: number): number => {
    const eye = {
      x: at.x - sin(turn) * cos(pitch) * far,
      y: y + sin(pitch) * far,
      z: at.z + cos(turn) * cos(pitch) * far,
    };
    const hidden = cast.filter((hero) => blocks.some((block) => covers(block, eye, hero))).length;
    const shut = blocks.some((block) => covers(block, eye, at)) ? 1 : 0;
    const places = cast
      .map((hero) => hero.x * cos(turn) + hero.z * sin(turn))
      .toSorted((a, b) => a - b);
    const spread = places
      .slice(1)
      .reduce((sum, place, nth) => sum + Math.min(place - places[nth]!, 3), 0);
    return spread - hidden * 5 - shut * 6 - Math.abs(turn) * 0.8;
  };
  return TURNS.map((turn) => ({ turn, worth: worth(turn) })).toSorted(
    (a, b) => b.worth - a.worth,
  )[0]!.turn;
}
