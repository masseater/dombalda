import type { Area, Kit } from "#/rules/index.ts";

const RAIN: Area = { form: "disc", size: 6.4, wide: 0 };
const PEEL: Area = { form: "disc", size: 2.6, wide: 0 };

export const NEGI: Kit = {
  hero: "negi",
  name: "ねぎ",
  reading: "ねぎ",
  trait: "遠くから撃つ",
  line: "熱い芯を撃ち出し、遠くまで自分の色の道を通す",
  body: { hp: 930, hpUp: 78, pace: 8.1, high: 6.6 },
  cook: { secs: 25, keep: 1.8, over: 0.5 },
  attack: [
    {
      name: "輪切り",
      glyph: "切",
      note: "輪切りを投げつける",
      cool: 0,
      windup: 0.15,
      recover: 0.43,
      pace: 0.72,
      aim: "ahead",
      reach: 11.5,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.shoot(by, {
          shot: "wagiri",
          speed: 29,
          reach: 11.5,
          radius: 0.75,
          blow: { harm: 51 },
        });
      },
    },
  ],
  a: {
    name: "ねぎ鉄砲",
    glyph: "砲",
    note: "熱い芯を一直線に撃ち抜く。通り道が自分の色に染まる。食べごろなら火傷させる",
    cool: 8,
    windup: 0.48,
    recover: 0.24,
    pace: 0.3,
    aim: "ahead",
    reach: 19,
    area: { form: "lane", size: 19, wide: 0.9 },
    uses: ["poke", "burst"],
    release: (verbs, by) => {
      verbs.shoot(by, {
        shot: "teppo",
        speed: 48,
        reach: 19,
        radius: 0.9,
        pierce: true,
        paint: 1.7,
        blow: {
          harm: by.prime ? 126 : 104,
          heavy: true,
          ...(by.prime ? { burn: { harm: 66, secs: 3 } } : {}),
        },
      });
    },
  },
  b: {
    name: "ひと皮むけ",
    glyph: "皮",
    note: "皮を1枚脱いで滑り抜ける。残った皮は弾を止め、触れた相手を遅くする",
    cool: 12,
    windup: 0.05,
    recover: 0.2,
    pace: 1,
    aim: "move",
    reach: 6.5,
    uses: ["escape"],
    release: (verbs, by) => {
      verbs.lay(by, {
        zone: "peel",
        area: PEEL,
        arm: 0,
        last: by.prime ? 5 : 3.5,
        every: { secs: 0.4, blow: { harm: 12, slow: { share: 0.35, secs: 0.6 } } },
        blocks: 1.1,
      });
      verbs.rush(by, by.face, 6.5, 0.25);
    },
  },
  ult: {
    name: "白髪ねぎの雨",
    glyph: "雨",
    note: "離れた場所に白髪ねぎを降らせ、中の相手を削り続ける",
    cool: 1,
    windup: 0.4,
    recover: 0.3,
    pace: 0.3,
    aim: "spot",
    reach: 17,
    area: RAIN,
    uses: ["area", "burst"],
    release: (verbs, by) => {
      verbs.lay(by, {
        zone: "shiraga",
        area: RAIN,
        at: { x: by.aimX, z: by.aimZ, face: 0 },
        arm: 0.5,
        last: 3.6,
        every: { secs: 0.36, blow: { harm: 34, slow: { share: 0.35, secs: 0.5 } } },
        paint: 6.4,
      });
    },
  },
  brain: { range: 9.5, courage: 0.9 },
};
