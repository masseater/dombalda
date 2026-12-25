import { moment } from "./cut.ts";
import type { Moment } from "./cut.ts";

interface Sighting extends Moment {
  turn: number;
  pitch: number;
  far: number;
}

function sighting(
  seed: number,
  cast: string,
  tick: number,
  at: readonly [number, number],
  [turn, pitch, far]: readonly [number, number, number],
): Sighting {
  return { ...moment(seed, cast, tick, at), turn, pitch, far };
}

const HUNTED = "kani,mochi,ebi,negi,gyu,tofu";
const STORMY = "mochi,shiitake,tofu,gyu,negi,ebi";

export const MOMENTS = {
  dye: moment(6008, "shiitake,gyu,hamaguri,mochi,ebi,negi", 6390, [0, 0]),
  price: { ...moment(6061, HUNTED, 8196, [-5, 26], 5), was: 1187, now: 2013 },
  lift: moment(6061, HUNTED, 13633, [-26, 0], 5),
  brawl: moment(6053, STORMY, 12900, [-6, 3], 2),
  ladle: moment(6064, "mochi,kani,hamaguri,negi,gyu,ebi", 6609, [-19, 25]),
  shime: moment(6028, "kani,ebi,mochi,shiitake,gyu,hamaguri", 12692, [0, 0]),
  fights: [
    sighting(6050, "negi,gyu,hamaguri,kani,ebi,mochi", 12878, [5.5, -9.3], [-0.7, 0.56, 15]),
    sighting(6060, "kani,mochi,gyu,negi,shiitake,ebi", 5750, [-4.2, 3.4], [0.7, 0.5, 17]),
    sighting(6045, "negi,gyu,hamaguri,shiitake,mochi,ebi", 3879, [-7.3, 19.8], [-0.4, 0.5, 17]),
    sighting(6037, "kani,ebi,mochi,negi,gyu,tofu", 12894, [-0.5, -1.6], [0.1, 0.56, 18]),
    sighting(6055, "gyu,tofu,shiitake,mochi,hamaguri,kani", 6327, [4.9, 1.2], [-0.6, 0.46, 15]),
    sighting(6053, STORMY, 12889, [-5.2, 2.1], [1.3, 0.3, 17]),
    sighting(6070, "kani,gyu,shiitake,tofu,ebi,hamaguri", 9449, [-2.9, -1.8], [1, 0.56, 18]),
    sighting(6065, "gyu,tofu,hamaguri,ebi,shiitake,kani", 3308, [5.5, -5.7], [-0.5, 0.56, 15]),
  ],
  melt: moment(6047, "shiitake,kani,hamaguri,tofu,ebi,mochi", 11144, [46, 0]),
} as const;
