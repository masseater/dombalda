import { DOTS, INK, ROAD, ROUND, across, disc, down, fill, lettersOf, shape } from "./pens.ts";
import type { Ctx, Design, Designs, Ink } from "./pens.ts";

type Inks = readonly [ground: Ink, letters: Ink, accent: Ink];

const onto = (ground: Ink): Ink =>
  ground === "yellow" || ground === "white" || ground === "cream" ? "black" : "white";

const downs: readonly (readonly [name: string, genre: string, inks: Inks, plan: number])[] = [
  ["ほしくず", "喫茶", ["brown", "cream", "yellow"], 0],
  ["かもめ丸", "居酒屋", ["red", "white", "yellow"], 1],
  ["七輪亭", "焼鳥", ["black", "yellow", "red"], 2],
  ["竜胆飯店", "中華", ["red", "yellow", "white"], 0],
  ["うたたね", "カラオケ", ["yellow", "red", "navy"], 1],
  ["しおかぜ", "歯科", ["white", "blue", "blue"], 2],
  ["汐見質店", "質", ["navy", "white", "yellow"], 3],
  ["千波薬局", "くすり", ["white", "green", "red"], 1],
  ["一筒荘", "麻雀", ["green", "white", "yellow"], 2],
  ["湯けむり館", "サウナ", ["rust", "white", "yellow"], 0],
  ["灯台ゼミ", "学習塾", ["yellow", "black", "red"], 1],
  ["ゆるり", "整体", ["moss", "white", "cream"], 2],
  ["みさき不動産", "賃貸", ["orange", "white", "black"], 3],
  ["印度屋", "カレー", ["yellow", "rust", "green"], 0],
  ["汐そば灯", "らーめん", ["white", "red", "black"], 1],
  ["鮨たつみ", "寿司", ["cream", "black", "red"], 2],
  ["なぎさ眼科", "3F", ["white", "navy", "green"], 1],
  ["東湾印刷", "名刺", ["gray", "black", "red"], 3],
  ["夕凪", "スナック", ["black", "white", "orange"], 0],
  ["駅うら", "立喰そば", ["navy", "white", "red"], 1],
  ["カメラ岬", "写真", ["red", "white", "black"], 3],
  ["さざなみ", "ホテル", ["white", "brown", "orange"], 0],
  ["貸会議室", "空室あり", ["green", "white", "white"], 1],
  ["大漁", "海鮮", ["blue", "white", "red"], 2],
  ["桟橋酒場", "立呑み", ["cream", "rust", "red"], 1],
];

const sleeve = ([
  name,
  genre,
  [ground, letters, accent],
  plan,
]: (typeof downs)[number]): Design => ({
  says: name + genre,
  paint(ctx, w, h) {
    fill(ctx, ground, -2, -2, w + 4, h + 4);
    if (plan === 0) {
      disc(ctx, accent, w / 2, w * 0.52, w * 0.4);
      across(ctx, genre, [w * 0.14, w * 0.32, w * 0.72, w * 0.36], { ink: ground });
      down(ctx, name, [w * 0.12, w * 1.05, w * 0.76, h - w * 1.35], { ink: letters });
      fill(ctx, accent, w * 0.1, h - w * 0.22, w * 0.8, 5);
    } else if (plan === 1) {
      fill(ctx, accent, -2, -2, w + 4, h * 0.17);
      across(ctx, genre, [w * 0.08, h * 0.05, w * 0.84, w * 0.42], { ink: onto(accent) });
      down(ctx, name, [w * 0.1, h * 0.2, w * 0.8, h * 0.76], { ink: letters });
    } else if (plan === 2) {
      fill(ctx, letters, 5, 5, w - 10, h - 10);
      fill(ctx, ground, 10, 10, w - 20, h - 20);
      const type = { ink: letters, face: ROUND, weight: 800 };
      down(ctx, name, [w * 0.14, h * 0.05, w * 0.72, h * 0.72], type);
      fill(ctx, accent, w * 0.12, h * 0.8, w * 0.76, h * 0.14);
      across(ctx, genre, [w * 0.16, h * 0.835, w * 0.68, w * 0.34], { ink: onto(accent) });
    } else {
      const marks = lettersOf(name);
      const cell = (h - 16) / Math.max(5, marks.length);
      marks.forEach((letter, n) => {
        const [back, ink] = n % 2 ? [ground, letters] : [accent, onto(accent)];
        fill(ctx, back, 8, 8 + n * cell, w - 16, cell - 6);
        across(ctx, letter, [8, 8 + n * cell + cell * 0.08, w - 16, cell * 0.8], { ink });
      });
      const from = 8 + marks.length * cell;
      if (from < h - 40)
        across(ctx, genre, [w * 0.08, (from + h) / 2 - w * 0.2, w * 0.84, w * 0.36], {
          ink: letters,
        });
    }
  },
});
export const DOWNS: Designs = downs.map(sleeve);

const stacks: readonly (readonly string[])[] = [
  [
    "波止場法律事務所",
    "スナック 夕凪",
    "カイリ設計",
    "灯台ゼミ 汐路校",
    "歯科 しおかぜ",
    "鮨 たつみ",
  ],
  ["ダーツ 三本指", "個室炭火 うみねこ", "まんが喫茶 ヨミホ", "カラオケ うたたね", "焼肉 牛若"],
  [
    "トキワ会計事務所",
    "東湾貿易",
    "ナミノ電機 営業所",
    "貸室 0000-1206",
    "整体 ゆるり",
    "喫茶 ほしくず",
  ],
  [
    "バー 十二海里",
    "麻雀 一筒荘",
    "タイ料理 サワディ",
    "もつ鍋 いろり火",
    "居酒屋 かもめ丸",
    "ダンス教室",
  ],
  ["眼科 なぎさ", "内科小児科 みなも", "調剤 千波薬局", "皮フ科 うしお", "整形外科 いかり"],
  ["劇団 夜船", "古書 月兎", "ギター教室 弦", "珈琲 時計台", "占い 北斗"],
];
const STRIPES: readonly (readonly [Ink, Ink])[] = [
  ["white", "black"],
  ["yellow", "black"],
  ["red", "white"],
  ["white", "green"],
  ["navy", "white"],
  ["white", "rust"],
  ["black", "yellow"],
];
export const STACKS: Designs = stacks.map((names, n) => ({
  says: names.join("") + "0123456789F",
  paint(ctx, w, h) {
    fill(ctx, "gray", -2, -2, w + 4, h + 4);
    const cell = h / names.length;
    names.forEach((name, k) => {
      const [ground, letters] = STRIPES[(k * 3 + n) % STRIPES.length]!;
      const top = k * cell;
      fill(ctx, ground, 3, top + 3, w - 6, cell - 6);
      const [first = "", last] = name.split(" ");
      const type = { ink: letters };
      const story = String(names.length + 1 - k) + "F";
      across(ctx, story, [8, top + 8, 30, 20], { ink: letters, face: ROAD });
      if (last) {
        across(ctx, first, [38, top + 8, w - 46, 20], type);
        across(ctx, last, [8, top + cell * 0.46, w - 16, cell * 0.36], type);
      } else across(ctx, first, [8, top + cell * 0.42, w - 16, cell * 0.34], type);
    });
  },
}));

const talls: readonly (readonly [string, Ink, Ink])[] = [
  ["夏の大市七日まで", "red", "white"],
  ["全館改装オープン", "navy", "white"],
  ["防災用品フェア三階", "yellow", "black"],
  ["海と山のうまいもの展", "white", "rust"],
  ["売りつくし総決算", "red", "yellow"],
  ["入居者募集中", "white", "red"],
  ["テナント募集", "yellow", "red"],
  ["祝開店十周年", "white", "navy"],
];
export const TALLS: Designs = talls.map(([text, ground, letters]) => ({
  says: text,
  paint(ctx, w, h) {
    fill(ctx, ground, -2, -2, w + 4, h + 4);
    fill(ctx, letters, 0, 12, w, 3);
    fill(ctx, letters, 0, h - 15, w, 3);
    down(ctx, text, [w * 0.12, 26, w * 0.76, h - 52], { ink: letters });
  },
}));

const BOTTLES: readonly Ink[] = [
  "red",
  "navy",
  "green",
  "orange",
  "yellow",
  "white",
  "brown",
  "blue",
  "black",
];
const vendor = (body: Ink, name: string): Design => ({
  says: name,
  paint(ctx, w, h) {
    fill(ctx, body, -2, -2, w + 4, h + 4);
    fill(ctx, "white", w * 0.07, h * 0.04, w * 0.86, h * 0.5);
    for (let row = 0; row < 3; row++)
      for (let n = 0; n < 9; n++) {
        const [x, y] = [w * (0.1 + n * 0.09), h * (0.065 + row * 0.16)];
        const one = BOTTLES[(n * 5 + row * 7 + name.length) % BOTTLES.length]!;
        fill(ctx, one, x, y + h * 0.02, w * 0.055, h * 0.085);
        fill(ctx, BOTTLES[(n * 3 + row) % BOTTLES.length]!, x + w * 0.012, y, w * 0.03, h * 0.025);
        fill(ctx, (n + row) % 4 ? "blue" : "red", x, y + h * 0.118, w * 0.055, h * 0.014);
      }
    across(ctx, name, [w * 0.08, h * 0.565, w * 0.6, h * 0.1], {
      ink: body === "white" ? "red" : "white",
    });
    fill(ctx, "gray", w * 0.72, h * 0.57, w * 0.2, h * 0.2);
    fill(ctx, "black", w * 0.75, h * 0.6, w * 0.14, h * 0.03);
    fill(ctx, "black", w * 0.12, h * 0.8, w * 0.52, h * 0.12);
  },
});

const tinted = (ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

const fan = (count: number): Design => ({
  says: "",
  paint(ctx, w, h) {
    tinted(ctx, "#d3d0c4", -2, -2, w + 4, h + 4);
    const each = h / count;
    for (let n = 0; n < count; n++) {
      const [x, y, r] = [w * 0.44, each * (n + 0.5), Math.min(w * 0.4, each * 0.45)];
      ctx.fillStyle = "#34332f";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b5b2a6";
      ctx.lineWidth = r * 0.045;
      for (let k = 1; k < 6; k++) {
        ctx.beginPath();
        ctx.arc(x, y, (r * k) / 5.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let k = 0; k < 8; k++) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos((k * Math.PI) / 4) * r, y + Math.sin((k * Math.PI) / 4) * r);
        ctx.stroke();
      }
    }
    tinted(ctx, "#8d8a80", w * 0.87, h * 0.08, w * 0.05, h * 0.84);
  },
});

const steelDoor: Design = {
  says: "",
  paint(ctx, w, h) {
    tinted(ctx, "#7c8078", -2, -2, w + 4, h + 4);
    tinted(ctx, "#62665f", w * 0.1, h * 0.05, w * 0.8, h * 0.9);
    tinted(ctx, "#8b8f86", w * 0.13, h * 0.07, w * 0.74, h * 0.87);
    tinted(ctx, "#2c2d2b", w * 0.72, h * 0.5, w * 0.1, h * 0.03);
    tinted(ctx, "#2c2d2b", w * 0.3, h * 0.14, w * 0.4, h * 0.16);
  },
};
const woodDoor: Design = {
  says: "",
  paint(ctx, w, h) {
    tinted(ctx, "#d9d5c8", -2, -2, w + 4, h + 4);
    tinted(ctx, "#4b2f1d", w * 0.2, h * 0.06, w * 0.6, h * 0.94);
    for (let n = 0; n < 4; n++)
      tinted(ctx, "#6a452b", w * (0.24 + n * 0.135), h * 0.1, w * 0.1, h * 0.86);
    tinted(ctx, "#c9c5b4", w * 0.71, h * 0.5, w * 0.04, h * 0.14);
  },
};
const cubicle: Design = {
  says: "高圧",
  paint(ctx, w, h) {
    tinted(ctx, "#c9c7bb", -2, -2, w + 4, h + 4);
    for (let n = 1; n < 3; n++) tinted(ctx, "#9c9a90", (w * n) / 3 - 1, 0, 3, h);
    for (let n = 0; n < 7; n++)
      tinted(ctx, "#9c9a90", w * 0.04, h * (0.76 + n * 0.028), w * 0.92, 2);
    fill(ctx, "yellow", w * 0.4, h * 0.16, w * 0.2, h * 0.13);
    across(ctx, "高圧", [w * 0.41, h * 0.18, w * 0.18, h * 0.07], { ink: "black" });
    for (let n = 0; n < 3; n++)
      tinted(ctx, "#3b3a37", w * (0.28 + n * 0.333), h * 0.46, w * 0.02, h * 0.1);
  },
};
const meters: Design = {
  says: "",
  paint(ctx, w, h) {
    tinted(ctx, "#b9b6ab", -2, -2, w + 4, h + 4);
    for (let row = 0; row < 3; row++)
      for (let n = 0; n < 3; n++) {
        const [x, y] = [w * (0.08 + n * 0.3), h * (0.06 + row * 0.31)];
        tinted(ctx, "#8f8c82", x, y, w * 0.24, h * 0.26);
        tinted(ctx, "#26282a", x + w * 0.04, y + h * 0.03, w * 0.16, h * 0.1);
      }
  },
};
const lattice: Design = {
  says: "",
  paint(ctx, w, h) {
    tinted(ctx, "#4a3120", -2, -2, w + 4, h + 4);
    tinted(ctx, "#c9b48a", w * 0.06, h * 0.1, w * 0.88, h * 0.8);
    for (let n = 0; n < 11; n++)
      tinted(ctx, "#54371f", w * (0.06 + n * 0.086), h * 0.1, w * 0.02, h * 0.8);
    tinted(ctx, "#54371f", w * 0.48, 0, w * 0.04, h);
  },
};

export const FACES: Designs = [
  fan(1),
  fan(2),
  steelDoor,
  woodDoor,
  cubicle,
  meters,
  lattice,
  vendor("red", "ナミコ"),
  vendor("white", "いずみ茶"),
  vendor("navy", "トビウオ"),
  vendor("green", "のみもの"),
];

const posters: readonly (readonly [string, string, Ink, Ink])[] = [
  ["テナント", "募集中", "yellow", "red"],
  ["本日", "避難訓練", "white", "green"],
  ["P", "空車", "navy", "white"],
  ["コイン", "ランドリー", "white", "blue"],
  ["24", "時間営業", "orange", "white"],
  ["酒", "たばこ", "red", "white"],
];
export const POSTERS: Designs = posters.map(([big, small, ground, letters]) => ({
  says: big + small,
  paint(ctx, w, h) {
    fill(ctx, ground, -2, -2, w + 4, h + 4);
    across(ctx, big, [w * 0.08, h * 0.1, w * 0.84, h * 0.44], { ink: letters });
    across(ctx, small, [w * 0.08, h * 0.62, w * 0.84, h * 0.24], { ink: letters });
  },
}));

type Emblem = (ctx: Ctx, ink: Ink, x: number, y: number, h: number) => void;

const waves: Emblem = (ctx, ink, x, y, h) => {
  ctx.strokeStyle = INK[ink];
  ctx.lineWidth = h * 0.16;
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let n = 0; n <= 40; n++)
      ctx.lineTo(
        x - h / 2 + (h * n) / 40,
        y + h * (0.2 + row * 0.3) + Math.sin(n * 0.62 + row) * h * 0.1,
      );
    ctx.stroke();
  }
};
const lighthouse: Emblem = (ctx, ink, x, y, h) => {
  shape(ctx, ink, [
    [x - h * 0.16, y + h],
    [x - h * 0.09, y + h * 0.3],
    [x + h * 0.09, y + h * 0.3],
    [x + h * 0.16, y + h],
  ]);
  fill(ctx, ink, x - h * 0.13, y + h * 0.22, h * 0.26, h * 0.06);
  fill(ctx, ink, x - h * 0.07, y + h * 0.06, h * 0.14, h * 0.14);
};
const fish: Emblem = (ctx, ink, x, y, h) => {
  const [cx, cy, s] = [x + h * 0.1, y + h / 2, h * 0.85];
  ctx.fillStyle = INK[ink];
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.62, s * 0.27, -0.2, 0, Math.PI * 2);
  ctx.fill();
  shape(ctx, ink, [
    [cx - s * 0.5, cy + s * 0.08],
    [cx - s * 0.95, cy - s * 0.16],
    [cx - s * 0.86, cy + s * 0.42],
  ]);
};
const sail: Emblem = (ctx, ink, x, y, h) => {
  shape(ctx, ink, [
    [x, y],
    [x + h * 0.55, y + h * 0.7],
    [x, y + h * 0.7],
  ]);
  shape(ctx, ink, [
    [x - h * 0.06, y + h * 0.16],
    [x - h * 0.06, y + h * 0.7],
    [x - h * 0.42, y + h * 0.7],
  ]);
  fill(ctx, ink, x - h * 0.5, y + h * 0.78, h * 1.1, h * 0.14);
};
const ring: Emblem = (ctx, ink, x, y, h) => {
  ctx.strokeStyle = INK[ink];
  ctx.lineWidth = h * 0.16;
  ctx.beginPath();
  ctx.arc(x, y + h * 0.5, h * 0.38, 0, Math.PI * 2);
  ctx.stroke();
  disc(ctx, ink, x, y + h * 0.5, h * 0.14);
};
const dot: Emblem = (ctx, ink, x, y, h) => disc(ctx, ink, x, y + h / 2, h * 0.42);

const tops: readonly (readonly [string, string, Inks, Emblem])[] = [
  ["大波百貨店", "OONAMI", ["rust", "cream", "cream"], waves],
  ["汐見屋", "SHIOMIYA", ["white", "brown", "rust"], ring],
  ["ナミノ電機", "暮らしに、静かな力を。", ["white", "red", "red"], ring],
  ["東湾ビール", "のどごし、満潮。", ["yellow", "black", "red"], dot],
  ["汐路銀行", "SHIOJI BANK", ["navy", "white", "yellow"], waves],
  ["灯台タクシー", "0000-1010", ["black", "yellow", "yellow"], lighthouse],
  ["トビウオ便", "あした届く。", ["blue", "white", "white"], fish],
  ["カイリ建設", "安全第一", ["green", "white", "yellow"], sail],
  ["シオサイ製菓", "塩バターサブレ", ["red", "white", "yellow"], ring],
  ["波音ラジオ", "FM 88.1", ["orange", "white", "black"], waves],
  ["ウミネコ生命", "いつも、そばに。", ["white", "navy", "orange"], fish],
  ["オオナミ不動産", "住まいの相談 毎日", ["cream", "green", "green"], sail],
];
export const TOPS: Designs = tops.map(([name, line, [ground, letters, accent], emblem]) => ({
  says: name + line,
  paint(ctx, w, h) {
    fill(ctx, ground, -2, -2, w + 4, h + 4);
    emblem(ctx, accent, h * 0.62, h * 0.18, h * 0.62);
    across(ctx, name, [h * 1.15, h * 0.14, w - h * 1.3, h * 0.5], { ink: letters });
    across(ctx, line, [h * 1.15, h * 0.7, w - h * 1.3, h * 0.17], { ink: letters });
  },
}));

const longs: readonly (readonly [string, string, Inks, number])[] = [
  ["こむぎ舎", "ベーカリー", ["brown", "cream", "orange"], 0],
  ["スーパーまるなみ", "生鮮 食品", ["green", "white", "yellow"], 1],
  ["ナミキドラッグ", "くすり 化粧品 日用品", ["yellow", "red", "red"], 1],
  ["デイリーポート", "24", ["white", "blue", "orange"], 2],
  ["お弁当のしおさい", "できたて", ["orange", "white", "red"], 1],
  ["しろくじら", "クリーニング", ["blue", "white", "white"], 0],
  ["サイクル岬", "自転車 修理", ["white", "black", "red"], 0],
  ["えんぴつ堂", "文具 事務用品", ["cream", "navy", "red"], 0],
  ["花のみぎわ", "生花", ["white", "green", "green"], 0],
  ["酔いどれ桟橋", "立呑み", ["rust", "white", "yellow"], 1],
  ["夜船書房", "古本 買取", ["moss", "cream", "cream"], 0],
  ["みなも食堂", "定食 丼 カレー", ["white", "red", "red"], 1],
  ["豚波", "らーめん", ["red", "yellow", "white"], 1],
  ["肉のはまや", "精肉 揚物", ["red", "white", "white"], 0],
  ["入江商店", "酒 たばこ 塩", ["navy", "white", "red"], 1],
  ["いかり屋金物店", "合鍵 工具", ["gray", "black", "red"], 0],
  ["トキワ堂", "時計 メガネ", ["black", "white", "yellow"], 0],
  ["うみかぜ接骨院", "各種保険", ["white", "green", "orange"], 1],
  ["コインランドリー波", "24時間", ["blue", "white", "yellow"], 2],
  ["牛若", "焼肉 ホルモン", ["black", "red", "red"], 1],
  ["おもちゃのクジラ", "プラモデル", ["yellow", "blue", "red"], 0],
  ["貸ビル 1階 空室", "0000-2417", ["white", "red", "red"], 1],
  ["パーラー大波", "本日休業", ["red", "yellow", "yellow"], 2],
  ["ミツワ理容", "カット 顔そり", ["white", "navy", "red"], 2],
];
export const LONGS: Designs = longs.map(([name, line, [ground, letters, accent], plan]) => ({
  says: name + line,
  paint(ctx, w, h) {
    fill(ctx, ground, -2, -2, w + 4, h + 4);
    if (plan === 1) {
      fill(ctx, accent, -2, -2, w * 0.24, h + 4);
      across(ctx, line, [w * 0.015, h * 0.3, w * 0.21, h * 0.4], { ink: onto(accent) });
      across(ctx, name, [w * 0.27, h * 0.1, w * 0.7, h * 0.8], { ink: letters });
      return;
    }
    if (plan === 2) for (const y of [0.05, 0.87]) fill(ctx, accent, -2, h * y, w + 4, h * 0.08);
    const type = plan ? { ink: letters, face: ROUND, weight: 800 } : { ink: letters };
    across(ctx, name, [w * 0.03, h * 0.12, w * 0.6, h * 0.76], type);
    across(ctx, line, [w * 0.66, h * 0.3, w * 0.31, h * 0.42], { ink: plan ? accent : letters });
  },
}));

const names = [
  "第三汐路ビル",
  "カイリビル",
  "東湾第二ビル",
  "メゾン入船",
  "グランコート岬",
  "パレス潮騒",
  "ハイツみなも",
  "コーポ灯",
  "トキワ会館",
  "波止場スクエア",
  "汐見マンション",
  "シーサイド千波",
];
const GROUNDS: readonly Ink[] = ["brown", "black", "white"];
export const NAMES: Designs = names.map((name, n) => ({
  says: name,
  paint(ctx, w, h) {
    const ground = GROUNDS[n % 3]!;
    fill(ctx, ground, -2, -2, w + 4, h + 4);
    across(ctx, name, [w * 0.06, h * 0.16, w * 0.88, h * 0.68], { ink: onto(ground) });
  },
}));

const words: readonly (readonly [string, string, Ink])[] = [
  ["東湾倉庫", "第七号棟", "navy"],
  ["カイリ物流", "KAIRI", "green"],
  ["No.12", "TOWAN PIER", "red"],
  ["ハトバ運輸", "汐路営業所", "rust"],
  ["シオジ冷蔵", "-25℃", "blue"],
  ["汐路駅", "SHIOJI", "green"],
];
export const WORDS: Designs = words.map(([name, line, ink], n) => ({
  says: name + line,
  paint(ctx, w, h) {
    tinted(ctx, n % 2 ? "#cfcdc2" : "#dcd8cb", -2, -2, w + 4, h + 4);
    fill(ctx, ink, -2, h * 0.93, w + 4, h * 0.09);
    across(ctx, name, [w * 0.03, h * 0.08, w * 0.62, h * 0.78], { ink });
    across(
      ctx,
      line,
      [w * 0.68, h * 0.4, w * 0.29, h * 0.34],
      n === 5 ? { ink, face: DOTS, weight: 400 } : { ink, face: ROAD },
    );
  },
}));
