import type { Move } from "#/rules/index.ts";

export const LEAP: Move = {
  name: "跳ぶ",
  cool: 5,
  windup: 0.1,
  hold: 0.62,
  recover: 0.16,
  pace: 0,
  aim: "move",
  reach: 46,
  area: { form: "disc", size: 12, wide: 0 },
  uses: ["escape", "engage"],
  release(verbs, by) {
    verbs.hop(by, {
      x: by.aimX,
      z: by.aimZ,
      secs: 0.62,
      high: this.reach * 0.52,
      land: { area: this.area!, blow: { harm: 24, raze: 6 } },
    });
  },
};
