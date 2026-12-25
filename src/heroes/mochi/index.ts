import type { Area, Kit } from "#/rules/index.ts";

const PAT: Area = { form: "fan", size: 3.3, wide: 1.1 };
const POUND: Area = { form: "disc", size: 2.7, wide: 0 };
const STICKY: Area = { form: "disc", size: 3.7, wide: 0 };
const PUFF: Area = { form: "disc", size: 5.6, wide: 0 };

export const MOCHI: Kit = {
  hero: "mochi",
  name: "餅",
  reading: "もち",
  trait: "捕まえて離さない",
  line: "煮えるほど伸びる。つかんで引き寄せ、ふくらんで弾ける",
  body: { hp: 1445, hpUp: 118, pace: 7.5, high: 3.8 },
  cook: { secs: 22, keep: 1, over: 0.8 },
  attack: [
    {
      name: "ぺったん",
      glyph: "平",
      note: "目の前へ体を打ちつける",
      cool: 0,
      windup: 0.16,
      recover: 0.32,
      pace: 0.7,
      aim: "ahead",
      reach: 3.3,
      area: PAT,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(by, PAT, { harm: 65 });
      },
    },
    {
      name: "きねつき",
      glyph: "杵",
      note: "高く伸びて真上からつく",
      cool: 0,
      windup: 0.3,
      recover: 0.42,
      pace: 0.4,
      aim: "spot",
      reach: 3.4,
      area: POUND,
      uses: ["poke"],
      release: (verbs, by) => {
        verbs.strike(
          by,
          POUND,
          { harm: 118, heavy: true, slow: { share: 0.25, secs: 0.8 } },
          { x: by.aimX, z: by.aimZ, face: 0 },
        );
        verbs.splash(by, by.aimX, by.aimZ, 2.2);
      },
    },
  ],
  a: {
    name: "のび餅",
    glyph: "伸",
    note: "体を伸ばして最初に当たった相手を引き寄せる。食べごろなら気絶もさせる",
    cool: 11,
    windup: 0.3,
    recover: 0.3,
    pace: 0.3,
    aim: "ahead",
    reach: 11,
    area: { form: "lane", size: 11, wide: 0.9 },
    uses: ["engage"],
    release: (verbs, by) => {
      verbs.shoot(by, {
        shot: "nobi",
        speed: 27,
        reach: 11,
        radius: 0.9,
        blow: {
          harm: 78,
          heavy: true,
          push: { far: -7.5, secs: 0.34 },
          ...(by.prime ? { stun: 0.7 } : { slow: { share: 0.4, secs: 1 } }),
        },
      });
    },
  },
  b: {
    name: "とりもち",
    glyph: "粘",
    note: "狙った場所に粘る餅を敷き、踏んだ相手を遅くする",
    cool: 12,
    windup: 0.22,
    recover: 0.24,
    pace: 0.5,
    aim: "spot",
    reach: 8,
    area: STICKY,
    uses: ["area", "escape"],
    release: (verbs, by) => {
      verbs.lay(by, {
        zone: "torimochi",
        area: STICKY,
        at: { x: by.aimX, z: by.aimZ, face: 0 },
        arm: 0.3,
        last: by.prime ? 5.5 : 4,
        every: { secs: 0.4, blow: { harm: 14, slow: { share: 0.5, secs: 0.6 } } },
      });
    },
  },
  ult: {
    name: "ふくれ餅",
    glyph: "膨",
    note: "周りを吸い寄せながらふくらみ、弾けて全員を気絶させる",
    cool: 1,
    windup: 0.2,
    hold: 1.5,
    recover: 0.4,
    pace: 0.3,
    holdPace: 0.45,
    aim: "self",
    reach: 5.6,
    area: PUFF,
    uses: ["engage", "burst"],
    release: (verbs, by) => {
      verbs.steel(by, 0.5, 1.8);
      verbs.lay(by, {
        zone: "fukure",
        area: PUFF,
        arm: 1.45,
        follow: true,
        blow: { harm: 260, heavy: true, stun: 0.9 },
        paint: 6,
      });
    },
    during: (verbs, by, since) => {
      if (since % 8 === 1) verbs.strike(by, PUFF, { harm: 16, push: { far: -1.3, secs: 0.22 } });
    },
  },
  brain: { range: 2.7, courage: 1.1 },
};
