import type { GrooveId, Lane, Pantry } from "./pantry.ts";
import type { Rig } from "./rig.ts";

export type Track = "low" | "top" | "floor" | "lid" | "call";

interface Strand {
  track: Track;
  source: AudioBufferSourceNode;
  gain: GainNode;
  from: number;
  until: number;
}

export interface Start {
  at: number;
  bar?: number;
  rate?: number;
  skip?: number;
}

const LEAD = 0.05;
const HUSH = 0.022;
const SOON = 0.004;

export function barSecs(bpm: number, rate = 1): number {
  return 240 / bpm / rate;
}

export class Deck {
  readonly #rig: Rig;
  readonly #pantry: Pantry;
  readonly #tracks: Record<Track, GainNode>;
  #strands: Strand[] = [];

  constructor(rig: Rig, pantry: Pantry) {
    this.#rig = rig;
    this.#pantry = pantry;
    const track = () => {
      const gain = new GainNode(rig.context);
      gain.connect(rig.score);
      return gain;
    };
    this.#tracks = { low: track(), top: track(), floor: track(), lid: track(), call: track() };
  }

  fade(track: Track, share: number, secs = 0.15): void {
    this.#tracks[track].gain.setTargetAtTime(share, this.#rig.context.currentTime, secs);
  }

  play(track: Track, id: GrooveId, lane: Lane, { at, bar = 0, rate = 1, skip = 0 }: Start): number {
    const found = this.#pantry.take(id);
    if (!found) return 0;
    const { groove, disc } = found;
    const { context } = this.#rig;
    const secs = barSecs(groove.bpm);
    const gone = bar * secs + skip;
    const spot = groove.lanes[lane]! + gone + disc.slip;
    const long = groove.bars * secs - gone;
    const source = new AudioBufferSourceNode(context, { buffer: disc.buffer, playbackRate: rate });
    const gain = new GainNode(context);
    source.connect(gain).connect(this.#tracks[track]);
    const early = Math.max(at - LEAD / rate, context.currentTime);
    const into = spot - (at - early) * rate;
    if (gone > 0) {
      gain.gain.setValueAtTime(0, early);
      gain.gain.setValueAtTime(0, Math.max(early, at - 0.012));
      gain.gain.linearRampToValueAtTime(1, Math.max(early + 0.001, at));
    }
    const until = at + long / rate;
    source.start(early, into, (until - early) * rate + groove.tail);
    source.addEventListener("ended", () => {
      gain.disconnect();
      this.#strands = this.#strands.filter((strand) => strand.source !== source);
    });
    this.#strands.push({ track, source, gain, from: at, until });
    return until;
  }

  clear(at: number, tracks?: readonly Track[]): void {
    const now = this.#rig.context.currentTime;
    for (const { track, source, gain, from, until } of this.#strands) {
      if (tracks && !tracks.includes(track)) continue;
      if (until <= at + SOON) continue;
      if (from >= at - SOON) {
        gain.gain.cancelScheduledValues(0);
        gain.gain.value = 0;
        source.stop();
        continue;
      }
      const start = Math.max(now, at - HUSH);
      gain.gain.setValueAtTime(1, start);
      gain.gain.linearRampToValueAtTime(0, Math.max(start + 0.004, at - 0.002));
      source.stop(Math.max(start + 0.006, at));
    }
  }
}
