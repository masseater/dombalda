import type { Reader, Writer } from "./bytes.ts";
import type { RecordField } from "./fields.ts";

export interface Table<T extends { id: number }> {
  writeChange(out: Writer, now: readonly T[], base: readonly T[]): void;
  readChange(from: Reader, base: readonly T[]): T[];
}

export function table<T extends { id: number }>(row: RecordField<T>): Table<T> {
  return {
    writeChange(out, now, base) {
      const before = new Map(base.map((entry) => [entry.id, entry]));
      const after = new Set(now.map((entry) => entry.id));
      const gone = base.filter((entry) => !after.has(entry.id));
      const moved = now.filter((entry) => {
        const old = before.get(entry.id);
        return !old || !row.same(entry, old);
      });
      out.u8(gone.length);
      for (const entry of gone) out.u16(entry.id);
      out.u8(moved.length);
      for (const entry of moved) {
        out.u16(entry.id);
        const old = before.get(entry.id);
        if (old) row.writeChange(out, entry, old);
        else row.write(out, entry);
      }
    },
    readChange(from, base) {
      const rows = new Map(base.map((entry) => [entry.id, entry]));
      for (let left = from.u8(); left > 0; left--) rows.delete(from.u16());
      for (let left = from.u8(); left > 0; left--) {
        const id = from.u16();
        const old = rows.get(id);
        rows.set(id, old ? row.readChange(from, old) : row.read(from));
      }
      return [...rows.values()];
    },
  };
}

export function writeCells(out: Writer, now: Uint8Array, base: Uint8Array): void {
  const runs: { skip: number; cells: Uint8Array }[] = [];
  let last = 0;
  for (let at = 0; at < now.length; at++) {
    if (now[at] === base[at]) continue;
    let end = at + 1;
    while (end < now.length && end - at < 255 && now[end] !== base[end]) end++;
    let skip = at - last;
    while (skip > 255) {
      runs.push({ skip: 255, cells: now.subarray(0, 0) });
      skip -= 255;
    }
    runs.push({ skip, cells: now.subarray(at, end) });
    last = end;
    at = end - 1;
  }
  out.u16(runs.length);
  for (const run of runs) {
    out.u8(run.skip);
    out.u8(run.cells.length);
    for (let at = 0; at < run.cells.length; at += 2)
      out.u8((run.cells[at]! << 4) | (run.cells[at + 1] ?? 0));
  }
}

export function readCells(from: Reader, base: Uint8Array): Uint8Array {
  const next = base.slice();
  let at = 0;
  for (let left = from.u16(); left > 0; left--) {
    at += from.u8();
    const count = from.u8();
    for (let read = 0; read < count; read += 2) {
      const pair = from.u8();
      next[at + read] = pair >> 4;
      if (read + 1 < count) next[at + read + 1] = pair & 15;
    }
    at += count;
  }
  return next;
}
