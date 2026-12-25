import { cos, sin } from "#/math.ts";
import type { Area, Kit } from "#/rules/index.ts";

const SLAP: Area = { form: "fan", size: 3.4, wide: 1.05 };
const WHIP: Area = { form: "fan", size: 3.9, wide: 1.3 };
const SNAP: Area = { form: "fan", size: 5, wide: 0.7 };
const STOMP: Area = { form: "disc", size: 3.2, wide: 0 };
const WHEEL: Area = { form: "disc", size: 2.5, wide: 0 };

export const EBI: Kit = {
  hero: "ebi",
  name: "海老",
  reading: "えび",
  trait: "袋を割る",
  line: "煮えると丸まって転がる。もち巾着をいちばん速く割る",
  body: { hp: 1215, hpUp: 99, pace: 8.2, high: 3.4 },
  cook: { secs: 20, keep: 2, over: 0.55 },
  attack: [
    {
      name: "尾びれ",
      glyph: "尾",
      note: "尾で目の前を払う",
      cool: 0,
      windup: 0.12,
      recover: 0.26,
      pace: 0.72,
      aim: "ahead",
      reach: 3.4,
      area: SLAP,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, SLAP, { harm: 64 });
      },
    },
    {
      name: "返し尾びれ",
      glyph: "返",
      note: "尾で払い返す",
      cool: 0,
      windup: 0.12,
      recover: 0.26,
      pace: 0.72,
      aim: "ahead",
      reach: 3.4,
      area: SLAP,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, SLAP, { harm: 64 });
      },
    },
    {
      name: "そり打ち",
      glyph: "打",
      note: "体をそらせて打ち、押し飛ばす。もち巾着には2倍効く",
      cool: 0,
      windup: 0.2,
      recover: 0.4,
      pace: 0.6,
      aim: "ahead",
      reach: 3.9,
      area: WHIP,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, WHIP, {
          harm: 103,
          heavy: true,
          push: { far: 1.6, secs: 0.16 },
          siege: 2,
        });
      },
    },
  ],
  a: {
    name: "そり返り",
    glyph: "反",
    note: "前を蹴りつけ、その勢いで後ろへ飛ぶ。食べごろなら相手を短く気絶させる",
    cool: 9,
    windup: 0.12,
    recover: 0.24,
    pace: 0.4,
    aim: "ahead",
    reach: 5,
    area: SNAP,
    uses: ["poke", "escape"],
    release: (verbs, by) => {
      verbs.strike(by, SNAP, {
        harm: by.prime ? 138 : 104,
        heavy: true,
        slow: { share: 0.3, secs: 1.2 },
        ...(by.prime ? { stun: 0.5 } : {}),
      });
      verbs.splash(by, by.x + cos(by.face) * 2.4, by.z + sin(by.face) * 2.4, 2.4);
      verbs.rush(by, by.face + Math.PI, 7.5, 0.27);
    },
  },
  b: {
    name: "踊り跳ね",
    glyph: "跳",
    note: "狙った場所へ跳びかかり、周りを遅くする。食べごろなら打ち上げる",
    cool: 11,
    windup: 0.1,
    hold: 0.42,
    recover: 0.2,
    pace: 0.2,
    holdPace: 0,
    aim: "spot",
    reach: 8.5,
    area: STOMP,
    uses: ["engage", "burst"],
    release: (verbs, by) => {
      verbs.hop(by, by.aimX, by.aimZ, 0.42);
      verbs.lay(by, {
        zone: "slam",
        area: STOMP,
        at: { x: by.aimX, z: by.aimZ, face: 0 },
        arm: 0.42,
        blow: {
          harm: by.prime ? 140 : 112,
          heavy: true,
          slow: { share: 0.35, secs: 1.3 },
          ...(by.prime ? { stun: 0.6 } : {}),
        },
        paint: 3.2,
      });
    },
  },
  ult: {
    name: "丸まり大車輪",
    glyph: "輪",
    note: "煮えて丸まった体で転がり、相手を弾き飛ばす。もち巾着には2倍効く",
    cool: 1,
    windup: 0.3,
    hold: 2.6,
    recover: 0.3,
    pace: 0.3,
    holdPace: 1.62,
    aim: "ahead",
    reach: 13,
    area: WHEEL,
    uses: ["engage", "burst"],
    release: (verbs, by) => {
      verbs.steel(by, 0.4, 2.6);
      verbs.splash(by, by.x, by.z, 3);
    },
    during: (verbs, by, since) => {
      if (since % 9 !== 1) return;
      verbs.strike(by, WHEEL, {
        harm: 80,
        heavy: true,
        push: { far: 2.2, secs: 0.2 },
        siege: 2,
      });
      verbs.splash(by, by.x, by.z, 2.2);
    },
  },
  brain: { range: 2.8, courage: 1.1 },
};
