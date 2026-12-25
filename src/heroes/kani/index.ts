import type { Area, Kit } from "#/rules/index.ts";

const CLAW: Area = { form: "fan", size: 3.7, wide: 1 };
const PINCH: Area = { form: "lane", size: 4.4, wide: 1 };
const GRAB: Area = { form: "lane", size: 5.6, wide: 1.1 };
const SHELL: Area = { form: "disc", size: 5.4, wide: 0 };

export const KANI: Kit = {
  hero: "kani",
  name: "蟹",
  reading: "かに",
  trait: "はさんで煮る",
  line: "高い具なので箸にねらわれやすい。はさんだ相手を煮すぎにする",
  worth: 1.4,
  body: { hp: 1310, hpUp: 110, pace: 7.8, high: 3.4 },
  cook: { secs: 26, keep: 1.6, over: 0.5 },
  attack: [
    {
      name: "右ばさみ",
      glyph: "右",
      note: "右のはさみで払う",
      cool: 0,
      windup: 0.16,
      recover: 0.32,
      pace: 0.7,
      aim: "ahead",
      reach: 3.7,
      area: CLAW,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, CLAW, { harm: 60 });
      },
    },
    {
      name: "左ばさみ",
      glyph: "左",
      note: "左のはさみで払う",
      cool: 0,
      windup: 0.16,
      recover: 0.32,
      pace: 0.7,
      aim: "ahead",
      reach: 3.7,
      area: CLAW,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, CLAW, { harm: 60 });
      },
    },
    {
      name: "両ばさみ",
      glyph: "挟",
      note: "両方のはさみで突いて挟む",
      cool: 0,
      windup: 0.24,
      recover: 0.42,
      pace: 0.5,
      aim: "ahead",
      reach: 4.4,
      area: PINCH,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, PINCH, { harm: 104, heavy: true, stun: 0.2 });
      },
    },
  ],
  a: {
    name: "はさみ捕り",
    glyph: "捕",
    note: "はさんで引き寄せ、熱いだしに押しつけて煮る",
    cool: 11,
    windup: 0.3,
    recover: 0.3,
    pace: 0.4,
    aim: "ahead",
    reach: 5.6,
    area: GRAB,
    uses: ["engage", "burst"],
    release: (verbs, by) => {
      verbs.strike(by, GRAB, {
        harm: 98,
        heavy: true,
        stun: by.prime ? 1 : 0.7,
        push: { far: -2.6, secs: 0.2 },
        cook: 24,
      });
    },
  },
  b: {
    name: "横歩き",
    glyph: "横",
    note: "動いている向きへ横走りし、そのあと2秒速くなる",
    cool: 9,
    windup: 0.04,
    recover: 0.08,
    pace: 1,
    aim: "move",
    reach: 6,
    uses: ["escape", "engage"],
    release: (verbs, by) => {
      verbs.rush(by, by.face, 6, 0.24);
      verbs.haste(by, by.prime ? 0.4 : 0.25, 2);
    },
  },
  ult: {
    name: "甲羅返し",
    glyph: "甲",
    note: "跳び上がって甲羅で押しつぶし、周りを自分の色のだしに変える",
    cool: 1,
    windup: 0.24,
    hold: 0.5,
    recover: 0.36,
    pace: 0.2,
    holdPace: 0,
    aim: "spot",
    reach: 9,
    area: SHELL,
    uses: ["engage", "burst"],
    release: (verbs, by) => {
      verbs.hop(by, by.aimX, by.aimZ, 0.5);
      verbs.lay(by, {
        zone: "koura",
        area: SHELL,
        at: { x: by.aimX, z: by.aimZ, face: 0 },
        arm: 0.5,
        blow: { harm: 214, heavy: true, stun: 0.8, cook: 18 },
        paint: 7.5,
      });
      verbs.guard(by, 240, 4);
    },
  },
  brain: { range: 2.9, courage: 1.15 },
};
