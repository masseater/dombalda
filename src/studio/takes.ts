import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { jarPath } from "./larder.ts";
import type { JarId } from "./shelf.ts";
import { RATE } from "./wave.ts";
import type { Wave } from "./wave.ts";

export interface Take {
  wave: Wave;
  rate: number;
}

function parsed(bytes: Buffer): Take {
  let at = 12;
  let format = 1;
  let channels = 1;
  let rate = RATE;
  let bits = 16;
  while (at + 8 <= bytes.length) {
    const name = bytes.toString("latin1", at, at + 4);
    const size = bytes.readUInt32LE(at + 4);
    const from = at + 8;
    if (name === "fmt ") {
      format = bytes.readUInt16LE(from);
      channels = bytes.readUInt16LE(from + 2);
      rate = bytes.readUInt32LE(from + 4);
      bits = bytes.readUInt16LE(from + 14);
      if (format === 0xfffe) format = bytes.readUInt16LE(from + 24);
    }
    if (name === "data") {
      const wide = bits / 8;
      const end = Math.min(bytes.length, from + size);
      const count = Math.floor((end - from) / (wide * channels));
      const read = (spot: number) =>
        format === 3
          ? bytes.readFloatLE(spot)
          : wide === 1
            ? (bytes.readUInt8(spot) - 128) / 128
            : bytes.readIntLE(spot, wide) / 2 ** (bits - 1);
      const left = new Float32Array(count);
      const right = channels > 1 ? new Float32Array(count) : left;
      for (let step = 0; step < count; step++) {
        const spot = from + step * wide * channels;
        left[step] = read(spot);
        if (channels > 1) right[step] = read(spot + wide);
      }
      return { wave: [left, right], rate };
    }
    at = from + size + (size % 2);
  }
  throw new Error("波形のない WAV");
}

const PLAIN = ["-f", "wav", "-c:a", "pcm_f32le", "-ar", RATE.toString(), "-"];

export function takeFrom(path: string): Take {
  if (path.endsWith(".wav")) return parsed(readFileSync(path));
  const bytes = execFileSync("ffmpeg", ["-v", "error", "-i", path, ...PLAIN], {
    maxBuffer: 2 ** 30,
  });
  return parsed(bytes);
}

function middle({ wave }: Take): Float32Array {
  const [left, right] = wave;
  return left === right ? left : left.map((value, at) => (value + right[at]!) / 2);
}

export function strikeOf(data: Float32Array, rate: number, within = 0.5): number {
  const hop = Math.round(rate / 1000);
  const span = Math.min(data.length, Math.round(within * rate));
  const envelope: number[] = [];
  for (let from = 0; from + hop <= span; from += hop) {
    let sum = 0;
    for (let at = from; at < from + hop; at++) sum += data[at]! ** 2;
    envelope.push(Math.sqrt(sum / hop));
  }
  const most = Math.max(...envelope);
  return (
    Math.max(
      0,
      envelope.findIndex((value) => value > most * 0.32),
    ) * hop
  );
}

const opened = new Map<JarId, Take>();

export function recorded(jar: JarId): { data: Float32Array; rate: number } {
  const take = opened.get(jar) ?? takeFrom(jarPath(jar));
  opened.set(jar, take);
  return { data: middle(take), rate: take.rate };
}
