import type { Kit } from "#/rules/index.ts";

export const FUTO: Kit = {
  hero: "futo",
  name: "埠頭",
  reading: "Futō",
  line: "積んで、投げて、潰す。",
  scrap: "futo",
  body: { pace: 41, high: 27, wide: 26 },
  attack: [
    {
      name: "右",
      cool: 0.06,
      windup: 0.2,
      recover: 0.24,
      pace: 0.25,
      aim: "ahead",
      reach: 20,
      lunge: 16,
      area: { form: "fan", size: 22, wide: 0.95 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, { harm: 48 });
      },
    },
    {
      name: "左",
      cool: 0.06,
      windup: 0.2,
      recover: 0.26,
      pace: 0.25,
      aim: "ahead",
      reach: 20,
      lunge: 16,
      area: { form: "fan", size: 22, wide: 0.95 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, { harm: 48 });
      },
    },
    {
      name: "両腕",
      cool: 0.2,
      windup: 0.36,
      recover: 0.4,
      pace: 0.1,
      aim: "ahead",
      reach: 22,
      lunge: 18,
      area: { form: "disc", size: 17, wide: 0, ahead: 14 },
      uses: ["poke"],
      release(verbs, by) {
        verbs.strike(by, this.area!, {
          harm: 82,
          heavy: true,
          fling: { far: 36, secs: 0.6, high: 9 },
        });
      },
    },
  ],
  a: {
    name: "荷投げ",
    cool: 7.5,
    windup: 0.42,
    recover: 0.34,
    pace: 0.2,
    aim: "spot",
    reach: 110,
    area: { form: "disc", size: 14, wide: 0 },
    uses: ["poke", "area"],
    release(verbs, by) {
      verbs.lay(by, {
        zone: "crate",
        area: this.area!,
        at: { x: by.aimX, z: by.aimZ, face: by.face },
        arm: 0.75,
        blow: { harm: 105, heavy: true, stun: 0.55, raze: 2.4 },
      });
    },
  },
  b: {
    name: "つかみ投げ",
    cool: 10,
    windup: 0.26,
    hold: 0.62,
    recover: 0.34,
    pace: 0.2,
    holdPace: 0.45,
    aim: "ahead",
    reach: 24,
    lunge: 26,
    area: { form: "fan", size: 22, wide: 0.85 },
    uses: ["engage", "finish"],
    release(verbs, by) {
      verbs.grab(by, {
        area: this.area!,
        hold: 0.6,
        blow: { harm: 95, heavy: true, fling: { far: 92, secs: 0.85, high: 15 } },
      });
    },
  },
  ult: {
    name: "山崩し",
    cool: 16,
    windup: 0.5,
    hold: 0.95,
    recover: 0.7,
    pace: 0,
    aim: "spot",
    reach: 96,
    area: { form: "disc", size: 38, wide: 0 },
    uses: ["engage", "area", "finish"],
    release(verbs, by) {
      verbs.steel(by, 0.5, 1.6);
      verbs.hop(by, {
        x: by.aimX,
        z: by.aimZ,
        secs: 0.95,
        high: 62,
        land: {
          area: this.area!,
          blow: {
            harm: 260,
            heavy: true,
            raze: 6,
            fling: { far: 34, secs: 0.7, high: 17 },
          },
        },
      });
    },
  },
  brain: { range: 24, courage: 0.75 },
};
