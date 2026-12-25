import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  bill,
  clashes,
  cueSheet,
  menu,
  midi,
  potBattle,
  shime,
  showcase,
  strays,
  sung,
  thanks,
  trailer,
  TRAILER_SECS,
} from "#/score/index.ts";
import type { Stretch } from "#/score/index.ts";
import { boost, crestOf, gauge, octaves, saveMp3, saveWav, takeFrom } from "#/studio/index.ts";
import type { Gauge, Wave } from "#/studio/index.ts";

interface Song {
  title: string;
  secs: number;
  stretches: readonly Stretch[];
  lufs: number;
  hush: number;
  note?: string;
}

const ALBUM = "DOMBALDA サウンドトラック";
const CEILING = -1;
const LOUD = -14;
const CALM = -16;
const HUSH = 0.25;

function songOf(title: string, stretches: readonly Stretch[], ring: number, lufs = LOUD): Song {
  const last = stretches.at(-1)!;
  const secs = last.at + (last.cell.bars * 240) / last.bpm + ring;
  return { title, secs, stretches, lufs, hush: HUSH };
}

export const SONGS: Record<string, Song> = {
  front: songOf("閉店後のショーケース", showcase, 1, CALM),
  menu: songOf("本日のおすすめ", menu, 1.5),
  match: songOf("なべ合戦", potBattle, 2.5),
  shime: songOf("シメ", shime, 2.5),
  win: songOf("ごちそうさま", thanks, 2.5),
  lose: songOf("お会計", bill, 1.5, CALM),
  trailer: {
    title: "DOMBALDA",
    secs: TRAILER_SECS,
    stretches: trailer,
    lufs: LOUD,
    hush: 0,
    note: "VOICEVOX:玄野武宏",
  },
};

export interface Listing extends Gauge {
  title: string;
  mp3: number;
  clashes: number;
  strays: number;
  octaves: Record<string, number>;
}

type Tags = Parameters<typeof saveMp3>[2];

function savedMp3(path: string, wave: Wave, tags: Tags): number {
  for (let down = 0; ;) {
    saveMp3(path, down > 0 ? boost([wave[0].slice(), wave[1].slice()], -down) : wave, tags);
    const crest = crestOf(takeFrom(path).wave);
    if (crest <= CEILING) return crest;
    down += crest - CEILING + 0.05;
  }
}

function pressed(folder: string, name: string): Listing {
  const { title, secs, stretches, lufs, hush, note } = SONGS[name]!;
  const names = Object.keys(SONGS);
  const nth = names.indexOf(name) + 1;
  const file = (kind: string) =>
    join(folder, [[nth.toString().padStart(2, "0"), title].join("-"), kind].join("."));
  const delayed = stretches.map((stretch) => ({ ...stretch, at: stretch.at + hush }));
  const wave = sung(delayed, secs + hush, {
    lufs,
    ceiling: CEILING,
    bands: [{ kind: "highShelf", hz: 7000, db: 1.5 }],
  });
  saveWav(file("wav"), wave);
  const mp3 = savedMp3(file("mp3"), wave, {
    title,
    album: ALBUM,
    artist: "DOMBALDA",
    track: [nth, names.length].join("/"),
    ...(note ? { comment: note } : {}),
  });
  writeFileSync(file("mid"), midi(stretches));
  if (name === "trailer")
    writeFileSync(join(folder, "trailer.json"), JSON.stringify(cueSheet(), undefined, 1));
  const cells = stretches.map((stretch) => stretch.cell.parts);
  return {
    title,
    mp3,
    clashes: cells.reduce((sum, parts) => sum + clashes(parts).length, 0),
    strays: cells.reduce((sum, parts) => sum + strays(parts).length, 0),
    octaves: octaves(wave),
    ...gauge(wave),
  };
}

export function pressAlbum(folder: string, names: readonly string[]): Listing[] {
  mkdirSync(folder, { recursive: true });
  return Object.keys(SONGS)
    .filter((name) => names.length === 0 || names.includes(name))
    .map((name) => pressed(folder, name));
}
