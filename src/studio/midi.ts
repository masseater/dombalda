export interface Struck {
  at: number;
  beats: number;
  pitch: number;
  force: number;
}

const TICKS = 480;

function counted(value: number): number[] {
  const bytes = [value & 127];
  for (let rest = value >> 7; rest > 0; rest >>= 7) bytes.unshift((rest & 127) | 128);
  return bytes;
}

function chunk(name: string, body: readonly number[]): Buffer {
  const head = Buffer.alloc(8);
  head.write(name, 0, "latin1");
  head.writeUInt32BE(body.length, 4);
  return Buffer.concat([head, Buffer.from(body)]);
}

function track(name: string, struck: readonly Struck[], drums: boolean): Buffer {
  const channel = drums ? 9 : 0;
  const events = struck.flatMap(({ at, beats, pitch, force }) => {
    const key = Math.round(Math.max(0, Math.min(127, pitch)));
    const from = Math.round(at * TICKS);
    const to = Math.max(from + 1, Math.round((at + beats) * TICKS));
    const loud = Math.round(Math.max(1, Math.min(127, force * 118)));
    return [
      { tick: from, order: 1, bytes: [0x90 | channel, key, loud] },
      { tick: to, order: 0, bytes: [0x80 | channel, key, 0] },
    ];
  });
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const title = [...Buffer.from(name, "utf8")];
  const body = [0, 0xff, 3, title.length, ...title];
  let last = 0;
  for (const { tick, bytes } of events) {
    body.push(...counted(tick - last), ...bytes);
    last = tick;
  }
  body.push(0, 0xff, 0x2f, 0);
  return chunk("MTrk", body);
}

export interface Pace {
  at: number;
  bpm: number;
}

function tempo(paces: readonly Pace[]): Buffer {
  const body: number[] = [];
  let last = 0;
  for (const { at, bpm } of paces) {
    const tick = Math.round(at * TICKS);
    const micros = Math.round(60_000_000 / bpm);
    body.push(
      ...counted(tick - last),
      0xff,
      0x51,
      3,
      (micros >> 16) & 255,
      (micros >> 8) & 255,
      micros & 255,
    );
    last = tick;
  }
  body.push(0, 0xff, 0x2f, 0);
  return chunk("MTrk", body);
}

export function midiOf(
  parts: readonly { name: string; struck: readonly Struck[]; drums: boolean }[],
  paces: readonly Pace[],
): Buffer {
  const head = [0, 1, 0, parts.length + 1, TICKS >> 8, TICKS & 255];
  return Buffer.concat([
    chunk("MThd", head),
    tempo(paces),
    ...parts.map(({ name, struck, drums }) => track(name, struck, drums)),
  ]);
}
