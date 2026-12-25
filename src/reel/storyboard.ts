import type { Match } from "./broadcast.ts";
import type { Track } from "./eye-track.ts";
import type { Gear, Landing } from "./pace.ts";
import type { Drama } from "./rehearsal.ts";

export interface Cut {
  name: string;
  secs: number;
  land: Landing;
  match?: Match;
  drama?: Drama;
  track?: Track;
  gears?: readonly Gear[];
  hud?: boolean;
}

const CLASH: Match = {
  seed: 1,
  heroes: [
    ["ebi", "tofu", "negi"],
    ["gyu", "kani", "shiitake"],
  ],
  you: 0,
};

export const STORYBOARD: readonly Cut[] = [
  {
    name: "sea",
    secs: 3,
    land: { tick: 1500, at: 0 },
    match: CLASH,
    track: {
      on: { hero: 0 },
      keys: [
        { at: 0, x: 0, y: 1.2, z: 0, far: 16, pitch: 0.16, turn: 0.5, fov: 30 },
        { at: 3, x: 0, y: 1.6, z: 0, far: 11, pitch: 0.24, turn: 0.1, fov: 30 },
      ],
    },
  },
];
