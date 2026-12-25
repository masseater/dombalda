import type { Area, Kit } from "#/rules/index.ts";

const PUFF: Area = { form: "disc", size: 3.2, wide: 0 };
const ROOF: Area = { form: "disc", size: 3.4, wide: 0 };
const AROMA: Area = { form: "disc", size: 13, wide: 0 };
const GUST: Area = { form: "disc", size: 6, wide: 0 };

export const SHIITAKE: Kit = {
  hero: "shiitake",
  name: "椎茸",
  reading: "しいたけ",
  trait: "旨みで味方を煮る",
  line: "かさの下と旨みで、味方をいちばん早く食べごろにする",
  body: { hp: 930, hpUp: 78, pace: 7.9, high: 4.4 },
  cook: { secs: 24, keep: 1.6, over: 0.5 },
  attack: [
    {
      name: "胞子",
      glyph: "胞",
      note: "胞子の粒を飛ばす",
      cool: 0,
      windup: 0.17,
      recover: 0.42,
      pace: 0.72,
      aim: "ahead",
      reach: 10,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.shoot(by, {
          shot: "houshi",
          speed: 22,
          reach: 10,
          radius: 0.7,
          blow: { harm: 56 },
        });
      },
    },
  ],
  a: {
    name: "胞子だまり",
    glyph: "溜",
    note: "狙った場所で胞子を弾けさせ、2秒残る煙で遅くする",
    cool: 8,
    windup: 0.26,
    recover: 0.24,
    pace: 0.5,
    aim: "spot",
    reach: 12,
    area: PUFF,
    uses: ["poke", "area"],
    release: (verbs, by) => {
      verbs.lay(by, {
        zone: "kumo",
        area: PUFF,
        at: { x: by.aimX, z: by.aimZ, face: 0 },
        arm: 0.5,
        last: 2.6,
        blow: { harm: by.prime ? 146 : 113, heavy: true },
        every: { secs: 0.5, blow: { harm: 18, slow: { share: 0.35, secs: 0.7 } } },
        paint: 2.8,
      });
    },
  },
  b: {
    name: "かさ開き",
    glyph: "傘",
    note: "その場に大きなかさを残す。相手の弾を止め、下にいる味方を守りながら煮る",
    cool: 14,
    windup: 0.14,
    recover: 0.2,
    pace: 0.6,
    aim: "self",
    reach: 3.4,
    area: ROOF,
    uses: ["help", "escape"],
    release: (verbs, by) => {
      verbs.lay(by, {
        zone: "kasa",
        area: ROOF,
        arm: 0,
        last: by.prime ? 4.5 : 3.2,
        blocks: 3.4,
        every: { secs: 0.5, help: { guard: { amount: 70, secs: 0.8 }, cook: 3.5 } },
      });
    },
  },
  ult: {
    name: "旨み全開",
    glyph: "旨",
    note: "広く旨みを放ち、味方をいっきに煮て速くする。近くの相手は吹き飛ばす",
    cool: 1,
    windup: 0.45,
    recover: 0.3,
    pace: 0.3,
    aim: "self",
    reach: 13,
    area: AROMA,
    uses: ["help", "burst"],
    release: (verbs, by) => {
      verbs.aid(by, AROMA, {
        cook: 45,
        haste: { share: 0.25, secs: 4 },
        guard: { amount: 170, secs: 4 },
      });
      verbs.strike(by, GUST, {
        harm: 120,
        heavy: true,
        push: { far: 5, secs: 0.3 },
        slow: { share: 0.3, secs: 1.5 },
      });
      verbs.splash(by, by.x, by.z, 9);
    },
  },
  brain: { range: 8.5, courage: 0.85 },
};
