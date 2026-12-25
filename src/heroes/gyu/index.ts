import type { Area, Kit } from "#/rules/index.ts";

const FLAP: Area = { form: "fan", size: 3.1, wide: 0.95 };
const SLICE: Area = { form: "lane", size: 4, wide: 1 };
const SWISH: Area = { form: "lane", size: 6.5, wide: 1.2 };
const MARBLE: Area = { form: "disc", size: 4.2, wide: 0 };

export const GYU: Kit = {
  hero: "gyu",
  name: "薄切り牛",
  reading: "うすぎりぎゅう",
  trait: "一瞬で仕留める",
  line: "8秒で食べごろになるが、すぐ煮すぎる。さっと入って、さっと上がる",
  body: { hp: 1015, hpUp: 84, pace: 8.9, high: 3.6 },
  cook: { secs: 8.5, keep: 5, over: 1.4 },
  attack: [
    {
      name: "ひら打ち",
      glyph: "平",
      note: "身をひるがえして打つ",
      cool: 0,
      windup: 0.1,
      recover: 0.22,
      pace: 0.8,
      aim: "ahead",
      reach: 3.1,
      area: FLAP,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, FLAP, { harm: 53 });
      },
    },
    {
      name: "返し打ち",
      glyph: "返",
      note: "逆からもう1度打つ",
      cool: 0,
      windup: 0.1,
      recover: 0.22,
      pace: 0.8,
      aim: "ahead",
      reach: 3.1,
      area: FLAP,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, FLAP, { harm: 53 });
      },
    },
    {
      name: "そぎ切り",
      glyph: "削",
      note: "踏み込んで切り抜く",
      cool: 0,
      windup: 0.14,
      recover: 0.32,
      pace: 0.6,
      aim: "ahead",
      reach: 4,
      area: SLICE,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, SLICE, { harm: 98, heavy: true });
        verbs.rush(by, by.face, 1.6, 0.12);
      },
    },
  ],
  a: {
    name: "しゃぶしゃぶ",
    glyph: "泳",
    note: "狙った向きへすり抜けて切る。食べごろなら待ち時間が半分になる",
    cool: 7,
    windup: 0.06,
    hold: 0.16,
    recover: 0.1,
    pace: 0.6,
    holdPace: 0,
    aim: "ahead",
    reach: 6.5,
    area: SWISH,
    uses: ["engage", "burst", "escape"],
    release: (verbs, by) => {
      verbs.rush(by, by.face, 6.5, 0.16);
      verbs.lay(by, {
        zone: "shabu",
        area: SWISH,
        arm: 0.1,
        blow: { harm: by.prime ? 138 : 102, heavy: true },
        paint: 1.6,
      });
      if (by.prime) verbs.refund(by, "a", 0.5);
    },
  },
  b: {
    name: "巻きつき",
    glyph: "巻",
    note: "薄い身を飛ばして巻きつけ、足を止める",
    cool: 11,
    windup: 0.18,
    recover: 0.24,
    pace: 0.5,
    aim: "ahead",
    reach: 10,
    uses: ["engage", "poke"],
    release: (verbs, by) => {
      verbs.shoot(by, {
        shot: "hira",
        speed: 30,
        reach: 10,
        radius: 0.8,
        blow: { harm: 74, heavy: true, root: by.prime ? 1.4 : 0.9 },
      });
    },
  },
  ult: {
    name: "霜降り乱舞",
    glyph: "霜",
    note: "狙った場所へ飛び込み、姿を消しながら切り刻む",
    cool: 1,
    windup: 0.16,
    hold: 1.15,
    recover: 0.24,
    pace: 0.3,
    holdPace: 0.2,
    aim: "spot",
    reach: 9.5,
    area: MARBLE,
    uses: ["engage", "burst"],
    release: (verbs, by) => {
      verbs.hop(by, by.aimX, by.aimZ, 0.22);
      verbs.vanish(by, 0.9);
      verbs.lay(by, {
        zone: "shimofuri",
        area: MARBLE,
        at: { x: by.aimX, z: by.aimZ, face: 0 },
        arm: 0.24,
        last: 1.15,
        blow: { harm: 70, heavy: true, slow: { share: 0.3, secs: 0.5 } },
        every: { secs: 0.18, blow: { harm: 56, slow: { share: 0.3, secs: 0.4 } } },
        paint: 4,
      });
    },
  },
  brain: { range: 2.5, courage: 0.95 },
};
