import {
  blank,
  dress,
  echo,
  gainOf,
  hall,
  lay,
  lengthOf,
  samples,
  squeeze,
} from "#/studio/index.ts";
import type { Wave } from "#/studio/index.ts";
import { called, seatOf } from "./band.ts";
import type { Name, Room } from "./band.ts";
import type { Beat } from "./notation.ts";

export type Parts = Partial<Record<Name, readonly Beat[]>>;

export interface Cell {
  bars: number;
  parts: Parts;
}

export const METER = 4;

const ROOMS: Record<Room, Wave> = {
  hall: hall({ secs: 1.35, bright: 9000, dark: 2200, near: 0.42, before: 0.016, seed: 11 }),
  kitchen: hall({ secs: 0.42, bright: 11_000, dark: 4200, near: 0.6, before: 0.004, seed: 29 }),
};

export function namesOf(parts: Parts): Name[] {
  return Object.keys(parts) as Name[];
}

function played(
  name: Name,
  beats: readonly Beat[],
  pace: number,
  lead: number,
  secs: number,
): Wave {
  const { player, trim } = called(name);
  const { strip } = seatOf(name);
  const wave = blank(samples(secs));
  for (const { at, beats: long, pitches, force, grace, strokes } of beats) {
    const start = lead + at * pace;
    const span = long * pace;
    if (grace !== undefined)
      player.play(
        wave,
        { at: start - 0.034, secs: 0.03, pitch: grace, force: force * 0.8 },
        trim * 0.7,
      );
    const count = strokes ? Math.max(1, Math.round(long * strokes)) : 1;
    for (let stroke = 0; stroke < count; stroke++)
      for (const pitch of pitches)
        player.play(
          wave,
          {
            at: start + (stroke * span) / count,
            secs: span / count,
            pitch,
            force: count > 1 ? force * (stroke % 2 === 0 ? 0.92 : 0.8) : force,
          },
          trim,
        );
  }
  return dress(wave, strip);
}

export interface Session {
  waves: Map<Name, Wave>;
  secs: number;
}

export function perform(cell: Cell, bpm: number, lead = 0, tail = 1): Session {
  const pace = 60 / bpm;
  const secs = lead + cell.bars * METER * pace + tail;
  const waves = new Map<Name, Wave>();
  for (const name of namesOf(cell.parts))
    waves.set(name, played(name, cell.parts[name]!, pace, lead, secs));
  return { waves, secs };
}

type Balance = Partial<Record<Name, number>>;

function gathered(waves: ReadonlyMap<Name, Wave>, balance: Balance, length: number): Wave {
  const out = blank(length);
  const sends: Partial<Record<Room, Wave>> = {};
  for (const [name, wave] of waves) {
    const gain = gainOf(balance[name] ?? 0);
    const { room, send } = seatOf(name);
    lay(out, wave, 0, gain);
    const bus = (sends[room] ??= blank(length));
    lay(bus, wave, 0, gain * gainOf(send));
  }
  for (const [room, bus] of Object.entries(sends) as [Room, Wave][])
    lay(out, echo(bus, ROOMS[room]), 0);
  return out;
}

const YIELD = { over: -26, ratio: 2, attack: 0.02, release: 0.14, knee: 8 };
const AHEAD = 0.2;

function apart(waves: ReadonlyMap<Name, Wave>, names: readonly Name[]): Map<Name, Wave>[] {
  const [inside, outside] = [new Map<Name, Wave>(), new Map<Name, Wave>()];
  for (const [name, wave] of waves) (names.includes(name) ? inside : outside).set(name, wave);
  return [inside, outside];
}

export function blend(waves: ReadonlyMap<Name, Wave>, balance: Balance = {}): Wave {
  const length = Math.max(...[...waves.values()].map(lengthOf));
  const call = waves.get("call");
  if (!call) return gathered(waves, balance, length);
  const [fore, back] = apart(waves, ["call", "odaiko"]) as [Map<Name, Wave>, Map<Name, Wave>];
  const key = blank(length);
  lay(key, call, -samples(AHEAD));
  const out = squeeze(gathered(back, balance, length), YIELD, key);
  lay(out, gathered(fore, balance, length), 0);
  return out;
}
