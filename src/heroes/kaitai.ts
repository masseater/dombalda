import type { Kit } from "#/rules/index.ts";
import { eating } from "./eating.ts";

export const KAITAI: Kit = {
  hero: "kaitai",
  name: "解体",
  reading: "Kaitai",
  line: "建てるより、壊すほうが早い。",
  scrap: "kaitai",
  body: { pace: 45, high: 26, wide: 17 },
  attack: [
    {
      name: "かみ砕き",
      cool: 0.05,
      windup: 0.2,
      recover: 0.22,
      pace: 0.3,
      aim: "ahead",
      reach: 20,
      lunge: 18,
      area: { form: "fan", size: 21, wide: 0.75 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, { harm: 54 });
      },
    },
    {
      name: "かみ返し",
      cool: 0.05,
      windup: 0.2,
      recover: 0.24,
      pace: 0.3,
      aim: "ahead",
      reach: 20,
      lunge: 14,
      area: { form: "fan", size: 21, wide: 0.75 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, { harm: 54 });
      },
    },
    {
      name: "尻尾",
      cool: 0.2,
      windup: 0.3,
      recover: 0.38,
      pace: 0.1,
      aim: "ahead",
      reach: 20,
      lunge: 10,
      area: { form: "disc", size: 25, wide: 0 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, {
          harm: 70,
          heavy: true,
          fling: { far: 34, secs: 0.55, high: 8 },
        });
      },
    },
  ],
  eat: eating("解体食い"),
  a: {
    name: "圧砕",
    cool: 9.5,
    windup: 0.32,
    hold: 0.3,
    recover: 0.3,
    pace: 0,
    aim: "ahead",
    reach: 78,
    area: { form: "lane", size: 78, wide: 6 },
    uses: ["engage", "poke"],
    release(verbs, by) {
      verbs.hook(by, {
        far: this.reach,
        wide: this.area!.wide,
        to: 4,
        secs: 0.32,
        blow: { harm: 84, heavy: true },
      });
    },
  },
  b: {
    name: "旋回",
    cool: 11,
    windup: 0.22,
    hold: 1.3,
    recover: 0.32,
    pace: 0.3,
    holdPace: 1.12,
    aim: "self",
    reach: 0,
    area: { form: "disc", size: 27, wide: 0 },
    uses: ["area"],
    release(verbs, by) {
      verbs.steel(by, 0.4, 1.3);
      verbs.lay(by, {
        zone: "spin",
        area: this.area!,
        arm: 0,
        last: 1.3,
        follow: true,
        every: { secs: 0.22, blow: { harm: 30, raze: 3 } },
      });
    },
  },
  ult: {
    name: "発破",
    cool: 16,
    windup: 0.75,
    hold: 0.7,
    recover: 0.5,
    pace: 0,
    aim: "ahead",
    reach: 105,
    area: { form: "fan", size: 105, wide: 0.55 },
    uses: ["area", "finish"],
    release(verbs, by) {
      verbs.steel(by, 0.4, 1.2);
      verbs.lay(by, {
        zone: "blast",
        area: this.area!,
        arm: 0.55,
        blow: { harm: 250, heavy: true, raze: 0, fling: { far: 42, secs: 0.8, high: 16 } },
      });
    },
  },
  brain: { range: 22, courage: 0.7 },
};
