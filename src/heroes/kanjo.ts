import type { Kit } from "#/rules/index.ts";
import { eating } from "./eating.ts";

export const KANJO: Kit = {
  hero: "kanjo",
  name: "環状",
  reading: "Kanjō",
  line: "まわって、まわって、とまらない。",
  scrap: "kanjo",
  body: { pace: 47, high: 24, wide: 18 },
  attack: [
    {
      name: "かみつき",
      cool: 0.05,
      windup: 0.18,
      recover: 0.2,
      pace: 0.35,
      aim: "ahead",
      reach: 22,
      lunge: 22,
      area: { form: "fan", size: 24, wide: 0.7 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, { harm: 40 });
      },
    },
    {
      name: "なぎ払い",
      cool: 0.05,
      windup: 0.2,
      recover: 0.22,
      pace: 0.35,
      aim: "ahead",
      reach: 22,
      lunge: 14,
      area: { form: "fan", size: 27, wide: 1.4 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, { harm: 42 });
      },
    },
    {
      name: "尾",
      cool: 0.2,
      windup: 0.46,
      recover: 0.64,
      pace: 0.2,
      aim: "ahead",
      reach: 22,
      lunge: 12,
      area: { form: "disc", size: 28, wide: 0 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, {
          harm: 66,
          heavy: true,
          fling: { far: 30, secs: 0.55, high: 8 },
        });
      },
    },
  ],
  eat: eating("かみちぎる"),
  a: {
    name: "急行",
    cool: 8.5,
    windup: 0.46,
    hold: 0.62,
    recover: 0.5,
    pace: 0,
    aim: "ahead",
    reach: 96,
    area: { form: "lane", size: 96, wide: 12 },
    uses: ["engage", "escape"],
    release(verbs, by) {
      verbs.rush(by, {
        face: by.face,
        far: this.reach,
        secs: 0.62,
        wide: this.area!.wide,
        blow: { harm: 92, heavy: true, fling: { far: 40, secs: 0.6, high: 9 } },
      });
    },
  },
  b: {
    name: "環",
    cool: 12,
    windup: 0.45,
    hold: 1.8,
    recover: 0.45,
    pace: 0.3,
    holdPace: 0.7,
    aim: "self",
    reach: 0,
    area: { form: "disc", size: 30, wide: 0 },
    uses: ["area"],
    release(verbs, by) {
      verbs.steel(by, 0.45, 1.9);
      verbs.lay(by, {
        zone: "ring",
        area: this.area!,
        arm: 0,
        last: 1.8,
        follow: true,
        every: { secs: 0.3, blow: { harm: 24, pull: 3.5, raze: 3 } },
      });
    },
  },
  ult: {
    name: "特急通過",
    cool: 16,
    windup: 0.62,
    hold: 0.9,
    recover: 0.5,
    pace: 0,
    aim: "ahead",
    reach: 210,
    area: { form: "lane", size: 210, wide: 11 },
    uses: ["area", "finish"],
    release(verbs, by) {
      verbs.lay(by, {
        zone: "express",
        area: this.area!,
        arm: 0.1,
        last: 1.3,
        every: {
          secs: 0.1,
          blow: { harm: 150, heavy: true, raze: 3, fling: { far: 60, secs: 0.8, high: 14 } },
        },
      });
    },
  },
  brain: { range: 26, courage: 0.6 },
};
