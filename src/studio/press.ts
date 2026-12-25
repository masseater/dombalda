import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { lengthOf, RATE } from "./wave.ts";
import type { Wave } from "./wave.ts";

const BITS = 24;

export function wavOf(wave: Wave): Buffer {
  const length = lengthOf(wave);
  const size = length * 2 * (BITS / 8);
  const bytes = Buffer.alloc(44 + size);
  bytes.write("RIFF", 0, "latin1");
  bytes.writeUInt32LE(36 + size, 4);
  bytes.write("WAVEfmt ", 8, "latin1");
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(RATE, 24);
  bytes.writeUInt32LE((RATE * 2 * BITS) / 8, 28);
  bytes.writeUInt16LE((2 * BITS) / 8, 32);
  bytes.writeUInt16LE(BITS, 34);
  bytes.write("data", 36, "latin1");
  bytes.writeUInt32LE(size, 40);
  const most = 2 ** (BITS - 1) - 1;
  for (let at = 0; at < length; at++)
    for (const side of [0, 1] as const)
      bytes.writeIntLE(
        Math.round(Math.max(-1, Math.min(1, wave[side][at]!)) * most),
        44 + (at * 2 + side) * 3,
        3,
      );
  return bytes;
}

export function saveWav(path: string, wave: Wave): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, wavOf(wave));
}

function encoded(path: string, wave: Wave, words: readonly string[]): void {
  mkdirSync(dirname(path), { recursive: true });
  const length = lengthOf(wave);
  const mixed = new Float32Array(length * 2);
  for (let at = 0; at < length; at++) {
    mixed[at * 2] = wave[0][at]!;
    mixed[at * 2 + 1] = wave[1][at]!;
  }
  const from = ["-f", "f32le", "-ar", RATE.toString(), "-ac", "2", "-i", "-"];
  const plain = ["-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact"];
  execFileSync("ffmpeg", ["-v", "error", "-y", ...from, ...plain, ...words, path], {
    input: Buffer.from(mixed.buffer),
    maxBuffer: 2 ** 30,
  });
}

export function saveMp3(path: string, wave: Wave, tags: Readonly<Record<string, string>>): void {
  const labels = Object.entries(tags).flatMap(([name, text]) => ["-metadata", `${name}=${text}`]);
  encoded(path, wave, ["-c:a", "libmp3lame", "-b:a", "320k", "-id3v2_version", "3", ...labels]);
}

export function saveWebm(path: string, wave: Wave, kbps: number, sides: 1 | 2): void {
  const words = ["-c:a", "libopus", "-b:a", `${kbps}k`, "-vbr", "on", "-compression_level", "10"];
  encoded(path, wave, [...words, "-frame_duration", "20", "-ac", sides.toString()]);
}
