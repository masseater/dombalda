import type { Area, Kit } from "#/rules/index.ts";

const EDGE: Area = { form: "fan", size: 3.3, wide: 1 };
const SHOVE: Area = { form: "lane", size: 3.8, wide: 1.4 };
const CHILL: Area = { form: "disc", size: 5, wide: 0 };
const CORNER: Area = { form: "lane", size: 8.5, wide: 1.5 };
const CRUMBS: Area = { form: "disc", size: 7, wide: 0 };

export const TOFU: Kit = {
  hero: "tofu",
  name: "豆腐",
  reading: "とうふ",
  trait: "味方をかばう",
  line: "味方の傷を代わりに受ける。相手を冷やして食べごろを逃させる",
  body: { hp: 1450, hpUp: 118, pace: 7.4, high: 4 },
  cook: { secs: 28, keep: 1.2, over: 0.35 },
  attack: [
    {
      name: "角打ち",
      glyph: "角",
      note: "角で目の前をなぐ",
      cool: 0,
      windup: 0.16,
      recover: 0.36,
      pace: 0.7,
      aim: "ahead",
      reach: 3.3,
      area: EDGE,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, EDGE, { harm: 55 });
      },
    },
    {
      name: "押し出し",
      glyph: "押",
      note: "体ごと押して突き放す",
      cool: 0,
      windup: 0.24,
      recover: 0.44,
      pace: 0.6,
      aim: "ahead",
      reach: 3.8,
      area: SHOVE,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, SHOVE, { harm: 86, heavy: true, push: { far: 1.8, secs: 0.18 } });
      },
    },
  ],
  a: {
    name: "冷ややっこ",
    glyph: "冷",
    note: "周りの相手の煮え具合を下げて遅くし、3秒のあいだ味方の傷を4割引き受ける",
    cool: 10,
    windup: 0.3,
    recover: 0.24,
    pace: 0.5,
    aim: "self",
    reach: 5,
    area: CHILL,
    uses: ["burst", "help", "escape"],
    release: (verbs, by) => {
      verbs.strike(by, CHILL, {
        harm: 84,
        heavy: true,
        cook: by.prime ? -34 : -22,
        slow: { share: 0.35, secs: 1.6 },
      });
      verbs.aid(by, CHILL, { ward: { share: 0.4, secs: 3 } });
      verbs.splash(by, by.x, by.z, 3.4);
    },
  },
  b: {
    name: "豆腐の角",
    glyph: "突",
    note: "一直線に突進し、角をぶつけた相手を気絶させる",
    cool: 12,
    windup: 0.28,
    hold: 0.28,
    recover: 0.26,
    pace: 0.2,
    holdPace: 0,
    aim: "ahead",
    reach: 8.5,
    area: CORNER,
    uses: ["engage"],
    release: (verbs, by) => {
      verbs.rush(by, by.face, 8, 0.28);
      verbs.lay(by, {
        zone: "kado",
        area: CORNER,
        arm: 0.22,
        blow: { harm: 96, heavy: true, stun: by.prime ? 1 : 0.7 },
        paint: 2.4,
      });
    },
  },
  ult: {
    name: "崩し豆腐",
    glyph: "崩",
    note: "体を崩してかけらをまき、周りの味方を4秒間治し続ける",
    cool: 1,
    windup: 0.35,
    recover: 0.2,
    pace: 0.4,
    aim: "self",
    reach: 7,
    area: CRUMBS,
    uses: ["help", "area"],
    release: (verbs, by) => {
      verbs.steel(by, 0.45, 4);
      verbs.lay(by, {
        zone: "kuzushi",
        area: CRUMBS,
        arm: 0,
        last: 4,
        follow: true,
        every: {
          secs: 0.5,
          blow: { harm: 26, slow: { share: 0.2, secs: 0.6 } },
          help: { heal: 34 },
        },
        paint: 5,
      });
    },
  },
  brain: { range: 2.7, courage: 1.2 },
};
