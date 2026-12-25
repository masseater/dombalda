import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  bill,
  clashes,
  cueSheet,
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
  file: string;
  secs: number;
  stretches: readonly Stretch[];
}

const CEILING = -1;
const LOUD = -14;

function songOf(title: string, file: string, stretches: readonly Stretch[], ring: number): Song {
  const last = stretches.at(-1)!;
  return {
    title,
    file,
    secs: last.at + (last.cell.bars * 240) / last.bpm + ring,
    stretches,
  };
}

export const SONGS: Record<string, Song> = {
  front: songOf("閉店後のショーケース", "01-front", showcase, 2),
  match: songOf("なべ合戦", "02-match", potBattle, 1.6),
  shime: songOf("シメ", "03-shime", shime, 2),
  win: songOf("ごちそうさま", "04-win", thanks, 2),
  lose: songOf("お会計", "05-lose", bill, 1.8),
  trailer: { title: "DOMBALDA", file: "06-trailer", secs: TRAILER_SECS, stretches: trailer },
};

export interface Listing extends Gauge {
  title: string;
  mp3: number;
  clashes: number;
  strays: number;
  octaves: Record<string, number>;
}

function savedMp3(path: string, wave: Wave, title: string): number {
  saveMp3(path, wave, title);
  const over = crestOf(takeFrom(path).wave) - CEILING;
  if (over <= 0) return over + CEILING;
  saveMp3(path, boost([wave[0].slice(), wave[1].slice()], -over - 0.05), title);
  return crestOf(takeFrom(path).wave);
}

export function pressAlbum(folder: string, names: readonly string[]): Listing[] {
  mkdirSync(folder, { recursive: true });
  return Object.entries(SONGS)
    .filter(([name]) => names.length === 0 || names.includes(name))
    .map(([name, { title, file, secs, stretches }]) => {
      const wave = sung(stretches, secs, {
        lufs: LOUD,
        ceiling: CEILING,
        bands: [{ kind: "highShelf", hz: 7000, db: 1.5 }],
      });
      saveWav(join(folder, [file, "wav"].join(".")), wave);
      const mp3 = savedMp3(join(folder, [file, "mp3"].join(".")), wave, title);
      writeFileSync(join(folder, [file, "mid"].join(".")), midi(stretches));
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
    });
}
