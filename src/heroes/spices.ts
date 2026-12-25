import type { Spice } from "#/rules/index.ts";

interface SpiceCard {
  name: string;
  note: string;
}

const CARDS: Record<Spice, SpiceCard> = {
  none: { name: "", note: "" },
  ponzu: { name: "ポン酢", note: "必殺技のあとも少し煮えたまま残る" },
  goma: { name: "ごまだれ", note: "与えたダメージの14%を回復" },
  rayu: { name: "ラー油", note: "重い攻撃で2秒の火傷を負わせる" },
  oroshi: { name: "大根おろし", note: "煮すぎてももろくならず、自分のだしで回復" },
  shichimi: { name: "七味", note: "通常攻撃が18%速くなる" },
  yuzu: { name: "ゆず胡椒", note: "技ともぐるの待ち時間が18%短くなる" },
  tamago: { name: "とき卵", note: "13秒ごとに体力15%ぶんの衣をまとう" },
  momiji: { name: "もみじおろし", note: "自分より値段の高い相手に14%強い" },
};

export function spiceOf(spice: Spice): SpiceCard {
  return CARDS[spice];
}
