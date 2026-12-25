import type { Area, Kit } from "#/rules/index.ts";

const SPOUT: Area = { form: "disc", size: 3.6, wide: 0 };
const SHELL: Area = { form: "disc", size: 5, wide: 0 };
const TIDE: Area = { form: "disc", size: 8, wide: 0 };

export const HAMAGURI: Kit = {
  hero: "hamaguri",
  name: "蛤",
  reading: "はまぐり",
  trait: "だしで味方を治す",
  line: "だしを吹いて味方をいちばん治す。生のうちは殻が固い",
  crust: { raw: 0.8 },
  body: { hp: 990, hpUp: 82, pace: 7.7, high: 3.2 },
  cook: { secs: 18, keep: 1.5, over: 0.6 },
  attack: [
    {
      name: "砂ぬき",
      glyph: "砂",
      note: "砂を吹きつける",
      cool: 0,
      windup: 0.16,
      recover: 0.4,
      pace: 0.72,
      aim: "ahead",
      reach: 8.5,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.shoot(by, {
          shot: "suna",
          speed: 24,
          reach: 8.5,
          radius: 0.65,
          blow: { harm: 47 },
        });
      },
    },
  ],
  a: {
    name: "だし吹き",
    glyph: "吹",
    note: "狙った場所にだしを吹き、味方を治し、相手を削る",
    cool: 7,
    windup: 0.24,
    recover: 0.24,
    pace: 0.5,
    aim: "spot",
    reach: 10,
    area: SPOUT,
    uses: ["help", "poke"],
    release: (verbs, by) => {
      verbs.lay(by, {
        zone: "dashi",
        area: SPOUT,
        at: { x: by.aimX, z: by.aimZ, face: 0 },
        arm: 0.4,
        blow: { harm: 82, heavy: true },
        help: { heal: by.prime ? 82 : 54 },
        paint: 3.8,
      });
    },
  },
  b: {
    name: "ふた閉じ",
    glyph: "閉",
    note: "口を閉じて身を固め、そばの味方にも殻をまとわせる",
    cool: 14,
    windup: 0.08,
    hold: 1.1,
    recover: 0.2,
    pace: 0.4,
    holdPace: 0.25,
    aim: "self",
    reach: 5,
    area: SHELL,
    uses: ["help", "escape"],
    release: (verbs, by) => {
      verbs.steel(by, 0.7, 1.2);
      verbs.aid(by, SHELL, { guard: { amount: by.prime ? 160 : 105, secs: 3.5 } });
    },
  },
  ult: {
    name: "はまつゆ",
    glyph: "潮",
    note: "口を大きく開いて5秒間だしをあふれさせ、味方を治しながら煮る",
    cool: 1,
    windup: 0.3,
    recover: 0.2,
    pace: 0.4,
    aim: "self",
    reach: 8,
    area: TIDE,
    uses: ["help", "area"],
    release: (verbs, by) => {
      verbs.lay(by, {
        zone: "tsuyu",
        area: TIDE,
        arm: 0,
        last: 5,
        follow: true,
        every: {
          secs: 0.5,
          blow: { harm: 18, slow: { share: 0.25, secs: 0.6 } },
          help: { heal: 17, cook: 4 },
        },
        paint: 6.5,
      });
    },
  },
  brain: { range: 7, courage: 0.85 },
};
