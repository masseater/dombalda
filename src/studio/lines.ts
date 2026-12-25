export const CLERK = {
  title: "VOICEVOX:玄野武宏",
  by: "VOICEVOX（ヒホ）、VirVox Project（CV: ガロ）",
  terms:
    "「VOICEVOX:玄野武宏」の表記があれば、商用・非商用とも使える。機械学習への利用と、表記なしの利用は不可",
  page: "https://voicevox.hiroshiba.jp/product/kurono_takehiro/",
  rules: "https://www.virvoxproject.com/voicevoxの利用規約",
  engine: "voicevox/voicevox_engine:cpu-0.26.2",
  url: "https://mirror.gcr.io/v2/voicevox/voicevox_engine/blobs/sha256:920e8e05e3d53f63043f43011d65b15aa2b6b58b3126184638ae3e0a1d21198b",
  sha256: "920e8e05e3d53f63043f43011d65b15aa2b6b58b3126184638ae3e0a1d21198b",
  speaker: 11,
} as const;

interface Manner {
  speed: number;
  tone: number;
  bite?: number;
  open: number;
  hold: number;
  pause: number;
  lead: number;
  rest: number;
}

const CALLING: Manner = {
  speed: 0.95,
  tone: 1.3,
  open: 1.3,
  hold: 1.4,
  pause: 0.6,
  lead: 0.2,
  rest: 0.12,
};
const SHOUTING: Manner = { ...CALLING, bite: 1.6, hold: 2.6 };

const CALLS = {
  sayWelcome: "ヘ'イ、イラッシャイ'",
  sayFire: "ヒ'オ/イレルヨ'",
  sayRipe: "タベゴ'ロ",
  sayRipeNow: "イ'マガ/タベゴ'ロ",
  sayHashi: "オハ'シガ/ク'ルゾ",
  sayMarked: "ハ'シニ/ネラワレテル'ヨ",
  sayScum: "アクガ'/デ'タヨ",
  sayClosing: "ソ'ロソロ/シメ'ダヨ",
  sayBill: "ハ'イ、オカイケエ'",
  sayThanks: "マ'イド、アリガトオゴザイマ'_ス",
  sayAgain: "オカ'ワリ、モオイッチョ'オ",
} as const;
const SHOUTS = {
  sayDye: "ソメロ'",
  sayBoil: "ニエロ'",
  sayHunted: "ネラワレロ'",
} as const;

export const LINES = { ...CALLS, ...SHOUTS };
export type LineId = keyof typeof LINES;

export function mannerOf(id: LineId): Manner {
  return id in SHOUTS ? SHOUTING : CALLING;
}
